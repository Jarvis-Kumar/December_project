import crypto from 'crypto';
import { adminDb } from '../firebaseAdmin';
import { canUseFirestoreAdmin, markFirestoreAdminError, withFirestoreTimeout } from '../firestoreHealth';
import { redisGet, redisSet } from '../../lib/redis';
import { storageService } from './storageService';
import { SIGNUP_BONUS_TOKENS } from '../billing/creditLedgerService';

export const ONE_KB = 1024;
export const ONE_MB = ONE_KB * 1024;
export const ONE_GB = ONE_MB * 1024;
export const ONE_TB = ONE_GB * 1024;

export interface StorageQuotaInfo {
  userId: string;
  plan: 'Free' | 'Pro' | 'Creator' | 'Business';
  storageUsed: number;
  storageLimit: number;
  baseStorage: number;
  purchasedAddonStorage: number;
  totalFiles: number;
  lastStorageUpdate: string;
  usagePercentage: number;
  remainingStorage: number;
}

export interface StorageAddonPurchase {
  addonId: string;
  userId: string;
  storageAmount: number;
  purchaseDate: string;
  expirationDate: string | null;
  paymentStatus: 'paid' | 'pending' | 'failed';
  packageId: string;
  pricePaidUSD: number;
  paymentRef?: string;
}

export interface StorageFileRecord {
  id: string;
  userId: string;
  name: string;
  key: string;
  size: number;
  type: 'image' | 'video' | 'preset' | 'document';
  contentType: string;
  url: string;
  createdAt: string;
  isDeleted?: boolean;
  deletedAt?: string | null;
}

export interface StorageHistoryEvent {
  id: string;
  userId: string;
  action: 'UPLOAD' | 'DELETE' | 'RESTORE' | 'ADDON_PURCHASE' | 'PLAN_UPGRADE' | 'RENAME';
  fileName?: string;
  sizeBytes?: number;
  details: string;
  timestamp: string;
}

export const PLAN_LIMITS: Record<string, number> = {
  'Free': 5 * ONE_GB,
  'Pro': 100 * ONE_GB,
  'Creator': 500 * ONE_GB,
  'Business': 2048 * ONE_GB,
};

export interface AddonPackage {
  id: string;
  name: string;
  sizeGB: number;
  priceUSD: number;
}

export const ADDON_PACKAGES: Record<string, AddonPackage[]> = {
  'Free': [
    { id: 'free-plus-10gb', name: '+10 GB Storage', sizeGB: 10, priceUSD: 1.99 },
    { id: 'free-plus-25gb', name: '+25 GB Storage', sizeGB: 25, priceUSD: 2.99 },
    { id: 'free-plus-50gb', name: '+50 GB Storage', sizeGB: 50, priceUSD: 3.99 },
  ],
  'Pro': [
    { id: 'pro-plus-100gb', name: '+100 GB Storage', sizeGB: 100, priceUSD: 9.99 },
    { id: 'pro-plus-250gb', name: '+250 GB Storage', sizeGB: 250, priceUSD: 19.99 },
    { id: 'pro-plus-500gb', name: '+500 GB Storage', sizeGB: 500, priceUSD: 34.99 },
  ],
  'Creator': [
    { id: 'creator-plus-500gb', name: '+500 GB Storage', sizeGB: 500, priceUSD: 29.99 },
    { id: 'creator-plus-1tb', name: '+1 TB Storage', sizeGB: 1024, priceUSD: 49.99 },
    { id: 'creator-plus-2tb', name: '+2 TB Storage', sizeGB: 2048, priceUSD: 89.99 },
  ],
  'Business': [
    { id: 'business-plus-1tb', name: '+1 TB Storage', sizeGB: 1024, priceUSD: 39.99 },
    { id: 'business-plus-2tb', name: '+2 TB Storage', sizeGB: 2048, priceUSD: 69.99 },
    { id: 'business-plus-5tb', name: '+5 TB Storage', sizeGB: 5120, priceUSD: 149.99 },
  ],
};

export function findAddonPackageById(packageId: string): { plan: StorageQuotaInfo['plan']; pack: AddonPackage } | null {
  for (const [plan, packs] of Object.entries(ADDON_PACKAGES)) {
    const match = packs.find(p => p.id === packageId);
    if (match) {
      return { plan: plan as StorageQuotaInfo['plan'], pack: match };
    }
  }
  return null;
}

export class StorageQuotaService {
  private quotaKey(userId: string) { return `storage:quota:${userId}`; }
  private filesKey(userId: string) { return `storage:files:${userId}`; }
  private addonsKey(userId: string) { return `storage:addons:${userId}`; }
  private historyKey(userId: string) { return `storage:history:${userId}`; }

  static formatBytes(bytes: number, decimals: number = 2): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  private async mirrorUserQuota(userId: string, patch: Record<string, unknown>) {
    if (!canUseFirestoreAdmin()) return;
    try {
      await withFirestoreTimeout(adminDb.collection('users').doc(userId).set(patch, { merge: true }), 1500);
    } catch (err) {
      markFirestoreAdminError(err);
    }
  }

  private async appendHistory(userId: string, event: Omit<StorageHistoryEvent, 'id' | 'userId' | 'timestamp'>) {
    const list = (await redisGet<StorageHistoryEvent[]>(this.historyKey(userId))) || [];
    const entry: StorageHistoryEvent = {
      id: `sh_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId,
      timestamp: new Date().toISOString(),
      ...event,
    };
    list.unshift(entry);
    await redisSet(this.historyKey(userId), list.slice(0, 150));
  }

  async getOrCreateQuota(userId: string): Promise<StorageQuotaInfo> {
    const cached = await redisGet<StorageQuotaInfo>(this.quotaKey(userId));
    if (cached) {
      const storageLimit = (cached.baseStorage || PLAN_LIMITS[cached.plan] || PLAN_LIMITS['Free']) + (cached.purchasedAddonStorage || 0);
      const storageUsed = Math.max(0, cached.storageUsed || 0);
      return {
        ...cached,
        storageLimit,
        storageUsed,
        usagePercentage: storageLimit > 0 ? parseFloat(((storageUsed / storageLimit) * 100).toFixed(2)) : 0,
        remainingStorage: Math.max(0, storageLimit - storageUsed),
      };
    }

    if (canUseFirestoreAdmin()) {
      try {
        const doc = await withFirestoreTimeout(adminDb.collection('users').doc(userId).get(), 1500);
        if (doc.exists) {
          const data = doc.data() || {};
          const plan: StorageQuotaInfo['plan'] = data.plan || data.subscriptionPlan || 'Free';
          const baseStorage = data.baseStorage || PLAN_LIMITS[plan] || PLAN_LIMITS['Free'];
          const purchasedAddonStorage = data.purchasedAddonStorage || 0;
          const storageLimit = baseStorage + purchasedAddonStorage;
          const storageUsed = Math.max(0, data.storageUsed || 0);
          const totalFiles = Math.max(0, data.totalFiles || 0);
          const quota: StorageQuotaInfo = {
            userId,
            plan,
            storageUsed,
            storageLimit,
            baseStorage,
            purchasedAddonStorage,
            totalFiles,
            lastStorageUpdate: data.lastStorageUpdate || new Date().toISOString(),
            usagePercentage: storageLimit > 0 ? parseFloat(((storageUsed / storageLimit) * 100).toFixed(2)) : 0,
            remainingStorage: Math.max(0, storageLimit - storageUsed),
          };
          await redisSet(this.quotaKey(userId), quota);
          return quota;
        }
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }

    const defaultQuota: StorageQuotaInfo = {
      userId,
      plan: 'Free',
      storageUsed: 0,
      storageLimit: PLAN_LIMITS['Free'],
      baseStorage: PLAN_LIMITS['Free'],
      purchasedAddonStorage: 0,
      totalFiles: 0,
      lastStorageUpdate: new Date().toISOString(),
      usagePercentage: 0,
      remainingStorage: PLAN_LIMITS['Free'],
    };

    await redisSet(this.quotaKey(userId), defaultQuota);
    await this.mirrorUserQuota(userId, {
      ...defaultQuota,
      tokens: SIGNUP_BONUS_TOKENS,
      creatorTier: 'Explorer',
      joinedAt: defaultQuota.lastStorageUpdate,
    });
    return defaultQuota;
  }

  async validateQuotaBeforeUpload(userId: string, fileSize: number): Promise<{ allowed: boolean; quota: StorageQuotaInfo; message?: string }> {
    const quota = await this.getOrCreateQuota(userId);
    const prospectiveUsage = quota.storageUsed + fileSize;

    if (prospectiveUsage > quota.storageLimit) {
      let upgradeRecommendation = '';
      if (quota.plan === 'Free') upgradeRecommendation = 'Your 5 GB storage limit has been reached. Upgrade to Pro for 100 GB.';
      else if (quota.plan === 'Pro') upgradeRecommendation = 'Your 100 GB storage limit has been reached. Upgrade to Creator for 500 GB.';
      else if (quota.plan === 'Creator') upgradeRecommendation = 'Your 500 GB storage limit has been reached. Upgrade to Business for 2 TB.';
      else upgradeRecommendation = 'Your 2 TB storage limit has been reached. Contact support for enterprise storage options.';

      return {
        allowed: false,
        quota,
        message: `Upload Blocked: Adding this file (${StorageQuotaService.formatBytes(fileSize)}) will exceed your available storage quota limit. ${upgradeRecommendation}`,
      };
    }

    return { allowed: true, quota };
  }

  async registerUploadedFile(userId: string, file: Omit<StorageFileRecord, 'createdAt' | 'url'>): Promise<StorageFileRecord> {
    const quota = await this.getOrCreateQuota(userId);
    const files = await this.listUserFiles(userId);
    const fileId = file.id || `file_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const existing = files.find(f => f.id === fileId || f.key === file.key);
    if (existing) {
      return existing;
    }

    const fileUrl = await storageService.getDownloadUrl(file.key);
    const newRecord: StorageFileRecord = {
      ...file,
      id: fileId,
      url: fileUrl,
      createdAt: new Date().toISOString(),
    };

    files.unshift(newRecord);
    await redisSet(this.filesKey(userId), files);

    const updatedUsed = Math.max(0, quota.storageUsed + (Number(file.size) || 0));
    const updatedFiles = files.length;
    const updatedQuota: StorageQuotaInfo = {
      ...quota,
      storageUsed: updatedUsed,
      totalFiles: updatedFiles,
      lastStorageUpdate: newRecord.createdAt,
      usagePercentage: quota.storageLimit > 0 ? parseFloat(((updatedUsed / quota.storageLimit) * 100).toFixed(2)) : 0,
      remainingStorage: Math.max(0, quota.storageLimit - updatedUsed),
    };

    await redisSet(this.quotaKey(userId), updatedQuota);
    await this.appendHistory(userId, {
      action: 'UPLOAD',
      fileName: newRecord.name,
      sizeBytes: newRecord.size,
      details: `Uploaded ${newRecord.name} (${StorageQuotaService.formatBytes(newRecord.size)}) to Cloudflare R2`,
    });
    await this.mirrorUserQuota(userId, {
      storageUsed: updatedUsed,
      totalFiles: updatedFiles,
      lastStorageUpdate: newRecord.createdAt,
    });

    return newRecord;
  }

  async renameFileRecord(userId: string, fileId: string, newName: string): Promise<StorageFileRecord> {
    const files = await this.listUserFiles(userId);
    const idx = files.findIndex(f => f.id === fileId);
    if (idx === -1) {
      throw new Error('File metadata record not found.');
    }
    const oldName = files[idx].name;
    files[idx] = { ...files[idx], name: newName.trim() };
    await redisSet(this.filesKey(userId), files);
    await this.appendHistory(userId, {
      action: 'RENAME',
      fileName: files[idx].name,
      details: `Renamed ${oldName} to ${files[idx].name}`,
    });
    return files[idx];
  }

  async softDeleteFileRecord(userId: string, fileId: string): Promise<StorageFileRecord> {
    const files = await this.listUserFiles(userId);
    const idx = files.findIndex(f => f.id === fileId);
    if (idx === -1) {
      throw new Error('File metadata record not found.');
    }

    const nowIso = new Date().toISOString();
    files[idx] = { ...files[idx], isDeleted: true, deletedAt: nowIso };
    await redisSet(this.filesKey(userId), files);

    await this.appendHistory(userId, {
      action: 'DELETE',
      fileName: files[idx].name,
      sizeBytes: files[idx].size,
      details: `Moved ${files[idx].name} to Recycle Bin`,
    });
    return files[idx];
  }

  async restoreFileRecord(userId: string, fileId: string): Promise<StorageFileRecord> {
    const files = await this.listUserFiles(userId);
    const idx = files.findIndex(f => f.id === fileId);
    if (idx === -1) {
      throw new Error('File metadata record not found.');
    }

    files[idx] = { ...files[idx], isDeleted: false, deletedAt: null };
    await redisSet(this.filesKey(userId), files);

    await this.appendHistory(userId, {
      action: 'RESTORE',
      fileName: files[idx].name,
      sizeBytes: files[idx].size,
      details: `Restored ${files[idx].name} from Recycle Bin`,
    });
    return files[idx];
  }

  async deleteFileRecord(userId: string, fileId: string): Promise<boolean> {
    const files = await this.listUserFiles(userId);
    const idx = files.findIndex(f => f.id === fileId);
    if (idx === -1) {
      throw new Error('File metadata record not found.');
    }

    const fileData = files[idx];
    await storageService.deleteFile(fileData.key);

    files.splice(idx, 1);
    await redisSet(this.filesKey(userId), files);

    const quota = await this.getOrCreateQuota(userId);
    const activeFiles = files.filter(f => !f.isDeleted);
    const updatedUsed = Math.max(0, quota.storageUsed - (Number(fileData.size) || 0));
    const nowIso = new Date().toISOString();
    const updatedQuota: StorageQuotaInfo = {
      ...quota,
      storageUsed: updatedUsed,
      totalFiles: activeFiles.length,
      lastStorageUpdate: nowIso,
      usagePercentage: quota.storageLimit > 0 ? parseFloat(((updatedUsed / quota.storageLimit) * 100).toFixed(2)) : 0,
      remainingStorage: Math.max(0, quota.storageLimit - updatedUsed),
    };

    await redisSet(this.quotaKey(userId), updatedQuota);
    await this.appendHistory(userId, {
      action: 'DELETE',
      fileName: fileData.name,
      sizeBytes: fileData.size,
      details: `Permanently deleted ${fileData.name} (${StorageQuotaService.formatBytes(fileData.size)}) from Cloudflare R2`,
    });
    await this.mirrorUserQuota(userId, {
      storageUsed: updatedUsed,
      totalFiles: activeFiles.length,
      lastStorageUpdate: nowIso,
    });

    return true;
  }

  async listUserFiles(userId: string): Promise<StorageFileRecord[]> {
    const files = await redisGet<StorageFileRecord[]>(this.filesKey(userId));
    if (Array.isArray(files)) {
      return files;
    }
    if (canUseFirestoreAdmin()) {
      try {
        const filesSnap = await withFirestoreTimeout(
          adminDb.collection(`users/${userId}/storageFiles`).orderBy('createdAt', 'desc').get(),
          1500
        );
        const mapped = filesSnap.docs.map(doc => doc.data() as StorageFileRecord);
        await redisSet(this.filesKey(userId), mapped);
        return mapped;
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }
    return [];
  }

  async listFileHistory(userId: string): Promise<StorageHistoryEvent[]> {
    return (await redisGet<StorageHistoryEvent[]>(this.historyKey(userId))) || [];
  }

  async updatePlanTier(userId: string, newPlan: 'Free' | 'Pro' | 'Creator' | 'Business'): Promise<StorageQuotaInfo> {
    const quota = await this.getOrCreateQuota(userId);
    const baseStorage = PLAN_LIMITS[newPlan] || PLAN_LIMITS['Free'];
    const storageLimit = baseStorage + quota.purchasedAddonStorage;
    const nowIso = new Date().toISOString();

    const updatedQuota: StorageQuotaInfo = {
      ...quota,
      plan: newPlan,
      baseStorage,
      storageLimit,
      lastStorageUpdate: nowIso,
      usagePercentage: storageLimit > 0 ? parseFloat(((quota.storageUsed / storageLimit) * 100).toFixed(2)) : 0,
      remainingStorage: Math.max(0, storageLimit - quota.storageUsed),
    };

    await redisSet(this.quotaKey(userId), updatedQuota);
    await this.appendHistory(userId, {
      action: 'PLAN_UPGRADE',
      details: `Updated storage plan tier to ${newPlan} (${StorageQuotaService.formatBytes(storageLimit)} total limit)`,
    });
    await this.mirrorUserQuota(userId, {
      plan: newPlan,
      subscriptionPlan: newPlan,
      baseStorage,
      storageLimit,
      lastStorageUpdate: nowIso,
    });

    return updatedQuota;
  }

  async purchaseAddonPack(
    userId: string,
    packageId: string,
    paymentRef?: string
  ): Promise<{ success: boolean; addon: StorageAddonPurchase; quota: StorageQuotaInfo }> {
    const quota = await this.getOrCreateQuota(userId);
    const activePlan = quota.plan;

    const availablePacks = ADDON_PACKAGES[activePlan] || [];
    const targetPack = availablePacks.find(p => p.id === packageId) || findAddonPackageById(packageId)?.pack;

    if (!targetPack) {
      throw new Error(`The requested storage package (${packageId}) was not found.`);
    }

    const existingAddons = await this.listAddonPurchases(userId);
    if (paymentRef) {
      const dup = existingAddons.find(a => a.paymentRef === paymentRef);
      if (dup) {
        return { success: true, addon: dup, quota };
      }
    }

    const addonId = `addon_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const addedBytes = targetPack.sizeGB * ONE_GB;

    const addon: StorageAddonPurchase = {
      addonId,
      userId,
      storageAmount: addedBytes,
      purchaseDate: new Date().toISOString(),
      expirationDate: null,
      paymentStatus: 'paid',
      packageId,
      pricePaidUSD: targetPack.priceUSD,
      ...(paymentRef ? { paymentRef } : {}),
    };

    existingAddons.unshift(addon);
    await redisSet(this.addonsKey(userId), existingAddons);

    const purchasedAddonStorage = quota.purchasedAddonStorage + addedBytes;
    const storageLimit = quota.baseStorage + purchasedAddonStorage;
    const nowIso = new Date().toISOString();

    const updatedQuota: StorageQuotaInfo = {
      ...quota,
      purchasedAddonStorage,
      storageLimit,
      lastStorageUpdate: nowIso,
      usagePercentage: storageLimit > 0 ? parseFloat(((quota.storageUsed / storageLimit) * 100).toFixed(2)) : 0,
      remainingStorage: Math.max(0, storageLimit - quota.storageUsed),
    };

    await redisSet(this.quotaKey(userId), updatedQuota);
    await this.appendHistory(userId, {
      action: 'ADDON_PURCHASE',
      sizeBytes: addedBytes,
      details: `Purchased storage expansion ${targetPack.name} (+${targetPack.sizeGB} GB)`,
    });
    await this.mirrorUserQuota(userId, {
      purchasedAddonStorage,
      storageLimit,
      lastStorageUpdate: nowIso,
    });

    return { success: true, addon, quota: updatedQuota };
  }

  async listAddonPurchases(userId: string): Promise<StorageAddonPurchase[]> {
    const addons = await redisGet<StorageAddonPurchase[]>(this.addonsKey(userId));
    if (Array.isArray(addons)) {
      return addons;
    }
    if (canUseFirestoreAdmin()) {
      try {
        const addonsSnap = await withFirestoreTimeout(
          adminDb.collection(`users/${userId}/storageAddons`).orderBy('purchaseDate', 'desc').get(),
          1500
        );
        const mapped = addonsSnap.docs.map(doc => doc.data() as StorageAddonPurchase);
        await redisSet(this.addonsKey(userId), mapped);
        return mapped;
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }
    return [];
  }
}

export const storageQuotaService = new StorageQuotaService();
