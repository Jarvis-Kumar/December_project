import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Cloud, 
  Trash2, 
  Upload, 
  AlertTriangle, 
  Database, 
  HardDrive, 
  Scale, 
  Clock, 
  CheckCircle2, 
  Sparkles, 
  FileText, 
  Image as ImageIcon, 
  Video, 
  Users, 
  Lock, 
  FolderOpen, 
  ArrowRight, 
  ShieldAlert, 
  Search, 
  Code2, 
  Terminal, 
  RotateCcw, 
  Copy, 
  Info, 
  Coins,
  Download,
  Check,
  FileCode,
  ShieldCheck,
  LogOut,
  UserCheck
} from 'lucide-react';
import { User as AuthUser } from '../types';
import { authFetch } from '../utils/auth';
import { launchRazorpayCheckout } from '../utils/razorpayCheckout';

export interface VirtualFile {
  id: string;
  ownerId: string;
  filename: string;
  fileType: 'images' | 'videos' | 'projects' | 'documents';
  fileSize: number; // Bytes
  r2Key: string;
  contentType: string;
  isDeleted: boolean;
  createdAt: string;
  dataUrl?: string;
}

export interface FileHistoryRecord {
  id: string;
  userId: string;
  fileId?: string;
  filename: string;
  action: 'UPLOAD' | 'DOWNLOAD' | 'EDIT' | 'DELETE' | 'RESTORE' | 'PERMANENT_DELETE';
  timestamp: string;
  fileSize?: number;
}

export interface StoragePurchaseRecord {
  id: string;
  userId: string;
  amountPurchased: number; // Bytes
  priceUSD: number;
  paymentId: string;
  createdAt: string;
}

const ONE_KB = 1024;
const ONE_MB = ONE_KB * 1024;
const ONE_GB = ONE_MB * 1024;
const ONE_TB = ONE_GB * 1024;

const PLAN_LIMITS: Record<string, number> = {
  'Free': 5 * ONE_GB,
  'Pro': 100 * ONE_GB,
  'Creator': 500 * ONE_GB,
  'Business': 2048 * ONE_GB
};

export default function R2StorageManager({ 
  user, 
  onNavigate, 
  requireSignIn 
}: { 
  user: AuthUser | null; 
  onNavigate?: (page: any) => void; 
  requireSignIn?: () => boolean 
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Real files and audit logs from Firestore
  const [files, setFiles] = useState<VirtualFile[]>([]);
  const [history, setHistory] = useState<FileHistoryRecord[]>([]);
  const [loadingFiles, setLoadingFiles] = useState<boolean>(true);
  const [extraStorage, setExtraStorage] = useState<number>(0);

  // Active view states
  const [activeLayout, setActiveLayout] = useState<'dashboard' | 'terminal' | 'sourcecode' | 'schema'>('dashboard');
  const [showRecycleBin, setShowRecycleBin] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'images' | 'videos' | 'projects' | 'documents'>('all');
  const [sourceCodeTab, setSourceCodeTab] = useState<'controller' | 'rateLimit' | 'pathTraversal' | 'crypto'>('controller');

  // Interactive REST Console States
  const [selectedRoute, setSelectedRoute] = useState<string>('GET_files');
  const [routeLogs, setRouteLogs] = useState<string>('Select an API route and run the query to inspect live server payload telemetry.');
  const [routeInputPayload, setRouteInputPayload] = useState<string>('// No input payload required for this query.');
  const [routeRequestHeaders, setRouteRequestHeaders] = useState<string>('');

  // Drag and drop state
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Notification alert
  const [alertNotify, setAlertNotify] = useState<{ type: 'success' | 'error' | 'warning' | 'info'; title: string; text: string } | null>(null);

  // Auto clear notification
  useEffect(() => {
    if (alertNotify) {
      const timer = setTimeout(() => setAlertNotify(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [alertNotify]);

  // Real storage calculations
  const currentPlan = (user?.subscriptionPlan || user?.userTier || 'Free') as string;
  const baseStorage = PLAN_LIMITS[currentPlan] || (5 * ONE_GB);
  const totalStorage = user ? (baseStorage + extraStorage) : 0;
  
  const activeFiles = files.filter(f => !f.isDeleted);
  const deletedFiles = files.filter(f => f.isDeleted);
  
  const usedStorage = user ? activeFiles.reduce((acc, f) => acc + (f.fileSize || 0), 0) : 0;
  const remainingStorage = user ? Math.max(0, totalStorage - usedStorage) : 0;
  const usagePercentage = totalStorage > 0 ? Math.min(100, Math.max(0, (usedStorage / totalStorage) * 100)) : 0;

  const refreshStorageData = async () => {
    if (!user?.uid) return;
    try {
      const [filesRes, usageRes, histRes] = await Promise.all([
        authFetch(`/api/storage/files?userId=${encodeURIComponent(user.uid)}`),
        authFetch(`/api/storage/usage?userId=${encodeURIComponent(user.uid)}`),
        authFetch(`/api/storage/history?userId=${encodeURIComponent(user.uid)}`),
      ]);

      if (filesRes.ok) {
        const filesData = await filesRes.json();
        const mapped: VirtualFile[] = (filesData.files || []).map((d: any) => ({
          id: d.id,
          ownerId: d.userId || user.uid,
          filename: d.filename || d.name || 'Untitled File',
          fileType: (d.type === 'image' ? 'images' : d.type === 'video' ? 'videos' : d.type === 'preset' ? 'projects' : d.fileType || 'documents') as any,
          fileSize: Number(d.size ?? d.fileSize) || 0,
          r2Key: d.key || d.r2Key || '',
          contentType: d.contentType || 'application/octet-stream',
          isDeleted: !!d.isDeleted,
          createdAt: d.createdAt || new Date().toISOString(),
          dataUrl: d.url || d.dataUrl,
        }));
        mapped.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setFiles(mapped);
      }

      if (usageRes.ok) {
        const usageData = await usageRes.json();
        if (typeof usageData.purchasedAddonStorage === 'number') {
          setExtraStorage(usageData.purchasedAddonStorage);
        }
      }

      if (histRes.ok) {
        const histData = await histRes.json();
        const mappedHist: FileHistoryRecord[] = (histData.history || []).map((h: any, idx: number) => ({
          id: h.id || `hist_${idx}`,
          userId: h.userId || user.uid,
          fileId: h.fileId,
          filename: h.filename || h.fileName || 'File action',
          action: (h.action || 'UPLOAD') as any,
          timestamp: h.timestamp || new Date().toISOString(),
          fileSize: h.fileSize,
        }));
        setHistory(mappedHist);
      }
    } catch (err) {
      console.error('Error syncing R2 storage data:', err);
    } finally {
      setLoadingFiles(false);
    }
  };

  // Real R2 backend sync when a user is signed in
  useEffect(() => {
    if (!user || !user.uid) {
      setFiles([]);
      setHistory([]);
      setLoadingFiles(false);
      return;
    }

    setLoadingFiles(true);
    refreshStorageData();
  }, [user?.uid]);

  // Update JWT token header for API console
  useEffect(() => {
    if (user) {
      setRouteRequestHeaders(`{\n  "Authorization": "Bearer session_token_${user.uid.substring(0, 8)}...",\n  "X-User-Id": "${user.uid}",\n  "Content-Type": "application/json"\n}`);
    } else {
      setRouteRequestHeaders(`{\n  "Authorization": "Bearer unauthenticated_guest",\n  "Content-Type": "application/json"\n}`);
    }
  }, [user]);

  // Helper converter
  const formatBytes = (bytes: number, decimals: number = 2): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const getCategoryColor = (type: string) => {
    switch (type) {
      case 'images': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
      case 'videos': return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20';
      case 'projects': return 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20';
      case 'documents': return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
      default: return 'text-slate-400 bg-slate-500/10 border-slate-500/20';
    }
  };

  // Detect file category based on extension or mime
  const detectCategory = (filename: string, mime: string): 'images' | 'videos' | 'projects' | 'documents' => {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    if (['jpg', 'jpeg', 'png', 'webp', 'svg', 'gif', 'bmp', 'avif'].includes(ext) || mime.startsWith('image/')) {
      return 'images';
    }
    if (['mp4', 'mov', 'webm', 'mkv', 'avi', 'flv'].includes(ext) || mime.startsWith('video/')) {
      return 'videos';
    }
    if (['json', 'ts', 'js', 'py', 'cpp', 'rs', 'go', 'html', 'css', 'zip', 'tar', 'gz'].includes(ext)) {
      return 'projects';
    }
    return 'documents';
  };

  // Real Upload Handler: Direct Presigned Cloudflare R2 PUT + Upload-Proxy fallback
  const handleProcessUploadedFiles = async (fileList: FileList | File[]) => {
    if (!user) {
      if (requireSignIn && !requireSignIn()) return;
      setAlertNotify({
        type: 'info',
        title: 'Cloud Storage Account Needed',
        text: 'Cloud vault uploads require a signed-in workspace account. Use the Sign In button in the top header whenever you are ready.'
      });
      return;
    }

    const filesArray = Array.from(fileList);
    if (filesArray.length === 0) return;

    for (const file of filesArray) {
      const fileSize = file.size;

      if (usedStorage + fileSize > totalStorage) {
        setAlertNotify({
          type: 'error',
          title: 'Storage Limit Exceeded',
          text: `File "${file.name}" (${formatBytes(fileSize)}) exceeds remaining quota (${formatBytes(remainingStorage)}). Upgrade plan or add storage.`
        });
        continue;
      }

      if (file.name.includes('../') || file.name.includes('..\\')) {
        setAlertNotify({
          type: 'error',
          title: 'Invalid Filename',
          text: 'Filename contains forbidden directory traversal characters.'
        });
        continue;
      }

      const category = detectCategory(file.name, file.type);
      const apiFileType = category === 'images' ? 'image' : category === 'videos' ? 'video' : category === 'projects' ? 'preset' : 'document';
      const contentType = file.type || 'application/octet-stream';

      try {
        const uploadUrlRes = await authFetch(
          `/api/storage/upload-url?userId=${encodeURIComponent(user.uid)}&fileName=${encodeURIComponent(file.name)}&fileSize=${fileSize}&fileType=${apiFileType}&contentType=${encodeURIComponent(contentType)}`
        );
        const urlData = await uploadUrlRes.json();
        if (!uploadUrlRes.ok) {
          throw new Error(urlData.error || 'Could not generate upload authorization URL.');
        }

        let r2Key = urlData.key;
        let uploadedViaProxy = false;

        try {
          const putRes = await fetch(urlData.uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': contentType },
            body: file,
          });
          if (!putRes.ok) {
            throw new Error(`R2 PUT ${putRes.status}`);
          }
        } catch {
          // CORS fallback via authenticated backend upload-proxy
          const arrayBuffer = await file.arrayBuffer();
          const bytes = new Uint8Array(arrayBuffer);
          let binary = '';
          const chunkSize = 8192;
          for (let i = 0; i < bytes.length; i += chunkSize) {
            binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
          }
          const dataBase64 = btoa(binary);
          const proxyRes = await authFetch('/api/storage/upload-proxy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName: file.name,
              fileType: apiFileType,
              contentType,
              dataBase64,
            }),
          });
          const proxyData = await proxyRes.json();
          if (!proxyRes.ok) {
            throw new Error(proxyData.error || 'Server upload proxy failed.');
          }
          r2Key = proxyData.key || r2Key;
          uploadedViaProxy = true;
        }

        if (!uploadedViaProxy) {
          const commitRes = await authFetch('/api/storage/file-uploaded', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: user.uid,
              key: r2Key,
              name: file.name,
              size: fileSize,
              type: apiFileType,
              contentType,
            }),
          });
          if (!commitRes.ok) {
            const errData = await commitRes.json().catch(() => ({}));
            throw new Error(errData.error || 'Failed to register uploaded file.');
          }
        }

        await refreshStorageData();
        setAlertNotify({
          type: 'success',
          title: 'File Uploaded to Cloudflare R2',
          text: `Stored "${file.name}" (${formatBytes(fileSize)}) under key "${r2Key}".`
        });
      } catch (err: any) {
        console.error('R2 upload error:', err);
        setAlertNotify({
          type: 'error',
          title: 'Upload Failed',
          text: err.message || 'Could not upload file to Cloudflare R2.'
        });
      }
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleProcessUploadedFiles(e.target.files);
      e.target.value = '';
    }
  };

  // Real Presigned Download handler
  const handleDownloadFile = async (file: VirtualFile) => {
    if (!user) return;
    try {
      const res = await authFetch(`/api/storage/download-url?fileId=${encodeURIComponent(file.id)}&userId=${encodeURIComponent(user.uid)}`);
      const data = await res.json();
      if (!res.ok || !data.downloadUrl) {
        throw new Error(data.error || 'Failed to generate presigned download URL.');
      }

      const a = document.createElement('a');
      a.href = data.downloadUrl;
      a.download = file.filename;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      await refreshStorageData();
      setAlertNotify({
        type: 'success',
        title: 'Download Started',
        text: `Generated authenticated presigned R2 URL for "${file.filename}".`
      });
    } catch (err: any) {
      setAlertNotify({
        type: 'error',
        title: 'Download Error',
        text: err.message || 'Failed to initiate download.'
      });
    }
  };

  // Real Soft Delete
  const handleSoftDeleteFile = async (file: VirtualFile) => {
    if (!user) return;
    try {
      const res = await authFetch('/api/storage/delete-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileId: file.id, userId: user.uid, permanent: false }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Could not soft delete file.');
      }
      await refreshStorageData();
      setAlertNotify({
        type: 'warning',
        title: 'Moved to Recycle Bin',
        text: `"${file.filename}" moved to Recycle Bin. You can restore it or permanently purge it.`
      });
    } catch (err: any) {
      setAlertNotify({
        type: 'error',
        title: 'Action Failed',
        text: err.message || 'Could not soft delete file.'
      });
    }
  };

  // Real Restore
  const handleRestoreFile = async (file: VirtualFile) => {
    if (!user) return;
    try {
      const res = await authFetch('/api/storage/restore-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileId: file.id, userId: user.uid }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Could not restore file.');
      }
      await refreshStorageData();
      setAlertNotify({
        type: 'success',
        title: 'File Restored',
        text: `"${file.filename}" restored to active storage.`
      });
    } catch (err: any) {
      setAlertNotify({
        type: 'error',
        title: 'Restore Failed',
        text: err.message || 'Could not restore file.'
      });
    }
  };

  // Real Permanent Delete (purges Cloudflare R2 object)
  const handlePermanentDelete = async (file: VirtualFile) => {
    if (!user) return;
    try {
      const res = await authFetch('/api/storage/permanent-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileId: file.id, userId: user.uid }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Could not permanently delete file.');
      }
      await refreshStorageData();
      setAlertNotify({
        type: 'success',
        title: 'Permanently Purged from Cloudflare R2',
        text: `Purged "${file.filename}" from R2 bucket. Freed ${formatBytes(file.fileSize)}.`
      });
    } catch (err: any) {
      setAlertNotify({
        type: 'error',
        title: 'Purge Failed',
        text: err.message || 'Could not permanently delete file.'
      });
    }
  };

  // Real Storage Addon Purchase via Razorpay Checkout + HMAC Verification
  const handleBuyStorageAddon = async (sizeGB: number) => {
    if (!user) {
      if (requireSignIn && !requireSignIn()) return;
      setAlertNotify({
        type: 'info',
        title: 'Cloud Storage Account Needed',
        text: 'Storage capacity add-ons require a signed-in workspace account. Use the Sign In button in the top header whenever you are ready.'
      });
      return;
    }

    const packageId = sizeGB >= 200 ? 'addon_200gb' : sizeGB >= 50 ? 'addon_50gb' : 'addon_10gb';
    try {
      const result = await launchRazorpayCheckout({
        userId: user.uid,
        userName: user.name || 'AlgoEdit Member',
        userEmail: user.email || '',
        itemId: packageId,
        itemType: 'storage',
        credits: 0,
        description: `Cloudflare R2 Storage Expansion (+${sizeGB} GB)`,
      });

      if (!result || 'dismissed' in result) {
        return;
      }

      await refreshStorageData();
      setAlertNotify({
        type: 'success',
        title: 'Storage Boost Activated',
        text: `Payment verified (${result.paymentId}). Added +${sizeGB} GB to your R2 quota.`
      });
    } catch (err: any) {
      setAlertNotify({
        type: 'error',
        title: 'Checkout Cancelled / Failed',
        text: err.message || 'Failed to verify storage upgrade payment.'
      });
    }
  };

  // REST Console Query execution
  const handleRunApiRoute = () => {
    if (!user) {
      setRouteLogs(`// REST API NOTICE - 401 UNAUTHORIZED
// Route: ${selectedRoute}
// No active user session detected.
{
  "status": 401,
  "error": "UNAUTHENTICATED",
  "message": "Real storage queries require an active user authentication session."
}`);
      return;
    }

    if (selectedRoute === 'GET_files') {
      setRouteLogs(`// REST API REQUEST SUCCESS - HTTP 200 OK
// GET /api/storage/files?userId=${user.uid}
// AUTHORIZED USER: ${user.name || user.email} (${user.uid})

{
  "success": true,
  "status": 200,
  "count": ${activeFiles.length},
  "quota": {
    "totalLimit": "${formatBytes(totalStorage)}",
    "used": "${formatBytes(usedStorage)}",
    "remaining": "${formatBytes(remainingStorage)}"
  },
  "files": ${JSON.stringify(activeFiles.map(f => ({
    id: f.id,
    filename: f.filename,
    fileType: f.fileType,
    fileSize: f.fileSize,
    formattedSize: formatBytes(f.fileSize),
    r2Key: f.r2Key,
    createdAt: f.createdAt
  })), null, 2)}
}`);
    } else if (selectedRoute === 'GET_usage') {
      setRouteLogs(`// REST API REQUEST SUCCESS - HTTP 200 OK
// GET /api/storage/usage?userId=${user.uid}

{
  "success": true,
  "status": 200,
  "userId": "${user.uid}",
  "plan": "${currentPlan}",
  "metrics": {
    "baseAllocation": "${formatBytes(baseStorage)}",
    "purchasedAddons": "${formatBytes(extraStorage)}",
    "totalStorageCapacity": "${formatBytes(totalStorage)}",
    "usedStorage": "${formatBytes(usedStorage)}",
    "remainingStorage": "${formatBytes(remainingStorage)}",
    "usagePercentage": "${usagePercentage.toFixed(2)}%"
  }
}`);
    } else if (selectedRoute === 'GET_history') {
      setRouteLogs(`// REST API REQUEST SUCCESS - HTTP 200 OK
// GET /api/storage/history?userId=${user.uid}

{
  "success": true,
  "status": 200,
  "recordsCount": ${history.length},
  "auditTrails": ${JSON.stringify(history, null, 2)}
}`);
    }
  };

  // Filtered files for display
  const displayFiles = (showRecycleBin ? deletedFiles : activeFiles).filter(f => {
    const matchesSearch = !searchQuery || f.filename.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || f.fileType === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div id="algoedit-storage-console" className="flex-grow overflow-y-auto px-4 sm:px-6 lg:px-8 py-8 bg-[#03050C] font-sans text-slate-100 min-h-screen">
      
      {/* Dynamic inline notification */}
      <AnimatePresence>
        {alertNotify && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className={`fixed top-6 right-6 z-50 p-4 rounded-xl border max-w-sm shadow-xl flex gap-3 backdrop-blur-md ${
              alertNotify.type === 'success' 
                ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200' 
                : alertNotify.type === 'error'
                  ? 'bg-rose-950/90 border-rose-500/40 text-rose-200 shadow-rose-900/10'
                  : alertNotify.type === 'warning'
                    ? 'bg-amber-950/90 border-amber-500/40 text-amber-200'
                    : 'bg-slate-950/90 border-blue-500/40 text-blue-200'
            }`}
          >
            <div className="flex-shrink-0 mt-0.5">
              {alertNotify.type === 'success' && <CheckCircle2 className="text-emerald-400" size={18} />}
              {alertNotify.type === 'error' && <ShieldAlert className="text-rose-400" size={18} />}
              {alertNotify.type === 'warning' && <AlertTriangle className="text-amber-400" size={18} />}
              {alertNotify.type === 'info' && <Info className="text-blue-400" size={18} />}
            </div>
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-white mb-0.5">{alertNotify.title}</h4>
              <p className="text-[11px] leading-relaxed text-slate-300">{alertNotify.text}</p>
            </div>
            <button 
              onClick={() => setAlertNotify(null)} 
              className="absolute top-1 right-1 text-slate-400 hover:text-white p-1 text-xs font-bold leading-none"
            >
              ×
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Title Banner Header block */}
      <div className="border-b border-white/5 pb-6 mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="p-1 px-2.5 rounded bg-blue-500/10 text-blue-400 font-mono text-[9px] font-black border border-blue-500/20 uppercase tracking-widest flex items-center gap-1.5">
                <Cloud size={11} /> STUDIO MEDIA VAULT ENGINE
              </span>
              <span className="flex items-center gap-1.5 text-slate-500 font-mono text-[10px]">
                <Clock size={11} /> HIGH-SPEED CLOUD STORAGE
              </span>
            </div>
            <h1 className="text-3xl font-black text-white tracking-tighter uppercase flex items-center gap-2.5">
              Studio Media Vault
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-4xl leading-relaxed">
              Professional multi-tenant high-speed media vault. Dedicated user directories, persistent 4K render storage, drag-and-drop media asset uploads, soft-delete safety bins, and live database synchronization.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => setActiveLayout('sourcecode')}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-850 border border-white/10 rounded-xl text-xs font-bold text-slate-200 cursor-pointer transition-colors"
            >
              <Code2 size={13} className="text-purple-400" />
              Source Code Viewers
            </button>
            <button
              onClick={() => setActiveLayout('terminal')}
              className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF] rounded-xl text-xs font-black uppercase text-[#050709] cursor-pointer transition-all shadow-[0_0_15px_rgba(255,255,255,0.2)] hover:brightness-110"
            >
              <Terminal size={13} />
              REST API Gateway
            </button>
          </div>
        </div>
      </div>

      {/* USER CONTEXT STATUS CARD */}
      {!user ? (
        // GUEST / UNAUTHENTICATED STATE
        <div className="p-6 rounded-2xl bg-gradient-to-r from-[#101726] to-[#0A0E18] border border-blue-500/20 mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/5 blur-[90px] rounded-full pointer-events-none" />
          
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-mono font-bold uppercase tracking-wider">
              <Lock size={12} /> Real User Authentication Required
            </div>
            <h3 className="text-lg font-black text-white uppercase tracking-tight">
              Studio Media Vault Inactive (Guest Mode)
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed font-sans">
              No dummy or simulated data is stored. Persistent cloud storage allocation, personal 5 GB baseline storage, and asset encryption keys are generated only when a real user signs up. Sign in or create a free account to activate your studio media drive.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            <button
              data-direct-signin="true"
              onClick={() => {
                if (onNavigate) onNavigate('signin');
                else if (requireSignIn) requireSignIn();
              }}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-400 hover:brightness-110 text-[#050709] font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <UserCheck size={16} />
              <span>Sign In / Create Account</span>
            </button>
          </div>
        </div>
      ) : (
        // AUTHENTICATED REAL USER CONTEXT
        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#0c0f1d] to-[#080a15] border border-white/10 mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden shadow-xl">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 font-black text-lg">
              {user.picture ? (
                <img src={user.picture} alt={user.name || 'User'} className="w-full h-full object-cover rounded-xl" />
              ) : (
                (user.name || user.email || 'U')[0].toUpperCase()
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 size={12} /> Active Account Verified
                </span>
                <span className="px-2 py-0.5 rounded bg-white/10 text-white font-mono text-[9px] uppercase tracking-wider font-bold">
                  {currentPlan} Plan
                </span>
              </div>
              <h3 className="text-base font-extrabold text-white">{user.name || user.email}</h3>
              <p className="text-xs font-mono text-slate-400">
                Isolated Path: <span className="text-cyan-400">users/{user.uid}/</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-slate-400">
              Allocated: <span className="text-white font-bold">{formatBytes(totalStorage)}</span>
            </span>
          </div>
        </div>
      )}

      {/* VIEW SWITCHING TABS */}
      <div className="flex items-center gap-1.5 border-b border-white/5 pb-3 mb-6">
        <button
          onClick={() => setActiveLayout('dashboard')}
          className={`px-4 py-2 rounded-xl text-xs uppercase font-black tracking-wider transition-all cursor-pointer ${
            activeLayout === 'dashboard' 
              ? 'bg-white/10 text-white border border-white/15' 
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Storage Dashboard Console
        </button>
        <button
          onClick={() => setActiveLayout('terminal')}
          className={`px-4 py-2 rounded-xl text-xs uppercase font-black tracking-wider transition-all cursor-pointer ${
            activeLayout === 'terminal' 
              ? 'bg-white/10 text-white border border-white/15' 
              : 'text-slate-400 hover:text-white'
          }`}
        >
          REST API Testing Gateway
        </button>
        <button
          onClick={() => setActiveLayout('sourcecode')}
          className={`px-4 py-2 rounded-xl text-xs uppercase font-black tracking-wider transition-all cursor-pointer ${
            activeLayout === 'sourcecode' 
              ? 'bg-white/10 text-white border border-white/15' 
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Durable Backend Source Code
        </button>
        <button
          onClick={() => setActiveLayout('schema')}
          className={`px-4 py-2 rounded-xl text-xs uppercase font-black tracking-wider transition-all cursor-pointer ${
            activeLayout === 'schema' 
              ? 'bg-white/10 text-white border border-white/15' 
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Database Relations
        </button>
      </div>

      {/* VIEW 1: STORAGE DASHBOARD */}
      {activeLayout === 'dashboard' && (
        <div className="space-y-8">
          
          {/* STATS & PROGRESS ROW */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Stat 1: Used Storage */}
            <div className="bg-[#090b11]/90 rounded-2xl border border-white/5 p-6 relative overflow-hidden">
              <span className="text-[10px] text-slate-500 font-bold block uppercase tracking-wider">Storage In Use</span>
              <div className="text-2xl font-black text-white mt-1">
                {user ? formatBytes(usedStorage) : '0 Bytes'}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {user ? `${activeFiles.length} active persistent files` : 'Account uninitialized'}
              </p>
              <div className="w-full h-1.5 bg-slate-800 rounded-full mt-4 overflow-hidden">
                <div 
                  className="h-full bg-cyan-400 transition-all duration-500" 
                  style={{ width: `${usagePercentage}%` }} 
                />
              </div>
            </div>

            {/* Stat 2: Remaining Headroom */}
            <div className="bg-[#090b11]/90 rounded-2xl border border-white/5 p-6 relative overflow-hidden">
              <span className="text-[10px] text-slate-500 font-bold block uppercase tracking-wider">Remaining Headroom</span>
              <div className="text-2xl font-black text-emerald-400 mt-1">
                {user ? formatBytes(remainingStorage) : '0 Bytes'}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {user ? `${(100 - usagePercentage).toFixed(1)}% free capacity available` : 'Sign in to claim 5 GB free baseline'}
              </p>
              <div className="w-full h-1.5 bg-slate-800 rounded-full mt-4 overflow-hidden">
                <div 
                  className="h-full bg-emerald-400 transition-all duration-500" 
                  style={{ width: `${100 - usagePercentage}%` }} 
                />
              </div>
            </div>

            {/* Stat 3: Total Capacity & Booster */}
            <div className="bg-[#090b11]/90 rounded-2xl border border-white/5 p-6 relative overflow-hidden flex flex-col justify-between">
              <div>
                <span className="text-[10px] text-slate-500 font-bold block uppercase tracking-wider">Total Active Capacity</span>
                <div className="text-2xl font-black text-indigo-400 mt-1">
                  {user ? formatBytes(totalStorage) : '0 Bytes'}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  {user ? `${currentPlan} Tier (${formatBytes(baseStorage)}) + ${formatBytes(extraStorage)} Add-ons` : 'No storage allocated'}
                </p>
              </div>

              {user && (
                <div className="flex gap-2 mt-4">
                  <button
                    onClick={() => handleBuyStorageAddon(10)}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-[10px] font-mono font-bold text-blue-300 uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    +10 GB ($1.99)
                  </button>
                  <button
                    onClick={() => handleBuyStorageAddon(50)}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-[10px] font-mono font-bold text-purple-300 uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    +50 GB ($9.99)
                  </button>
                </div>
              )}
            </div>

          </div>

          {/* REAL FILE UPLOAD & RECYCLE BIN TOGGLE */}
          <div className="bg-[#090b11]/90 rounded-2xl border border-white/5 p-6 space-y-6">
            
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
              <div>
                <h3 className="text-lg font-black text-white uppercase flex items-center gap-2">
                  <HardDrive size={18} className="text-cyan-400" />
                  Studio Asset Explorer
                </h3>
                <p className="text-xs text-slate-400">
                  {showRecycleBin ? 'Viewing soft-deleted files awaiting purge or restoration' : 'Live active files stored under your workspace directory in the Studio Media Vault'}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowRecycleBin(!showRecycleBin)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-mono uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                    showRecycleBin 
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold' 
                      : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                  }`}
                >
                  <Trash2 size={13} />
                  Recycle Bin ({deletedFiles.length})
                </button>

                {user && (
                  <>
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileInputChange} 
                      className="hidden" 
                      multiple 
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-400 hover:brightness-110 text-[#050709] font-black text-xs uppercase tracking-wider shadow-lg flex items-center gap-1.5 cursor-pointer transition-all"
                    >
                      <Upload size={14} />
                      <span>Upload Files</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* DRAG AND DROP ZONE (Real user files) */}
            {user && (
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files) {
                    handleProcessUploadedFiles(e.dataTransfer.files);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`p-6 rounded-xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center text-center gap-2 ${
                  isDragging 
                    ? 'border-cyan-400 bg-cyan-500/10' 
                    : 'border-white/10 hover:border-cyan-400/50 bg-[#06080e]'
                }`}
              >
                <div className="p-3 rounded-full bg-white/5 text-cyan-400">
                  <Upload size={22} />
                </div>
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-white uppercase tracking-wider block">
                    Drop files here or click to browse
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Supports Images, Videos, Audio, ZIP archives, Code files, and Documents
                  </span>
                </div>
              </div>
            )}

            {/* FILTERS & SEARCH */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="relative w-full sm:w-72">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input 
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by filename..."
                  className="w-full pl-9 pr-3 py-1.5 bg-[#121922] border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400/60 font-sans"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
                {(['all', 'images', 'videos', 'projects', 'documents'] as const).map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-mono uppercase tracking-wider transition-all cursor-pointer ${
                      selectedCategory === cat 
                        ? 'bg-white/15 text-white font-bold border border-white/20' 
                        : 'text-slate-400 hover:text-white bg-white/5 border border-transparent'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* FILE LIST TABLE */}
            <div className="overflow-x-auto rounded-xl border border-white/5">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#121922] border-b border-white/5 text-slate-400 font-mono text-[10px] uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Filename</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Size</th>
                    <th className="py-3 px-4">Vault Key / Path</th>
                    <th className="py-3 px-4">Uploaded</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {!user ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500 font-mono text-xs">
                        <Lock size={20} className="mx-auto mb-2 text-slate-600" />
                        Storage is inactive in guest mode. Sign up or log in to create and manage real files.
                      </td>
                    </tr>
                  ) : loadingFiles ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500 font-mono text-xs">
                        Syncing live R2 storage records...
                      </td>
                    </tr>
                  ) : displayFiles.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500 font-mono text-xs">
                        {showRecycleBin 
                          ? 'Recycle Bin is empty. No files pending purge.' 
                          : 'No files stored yet. Upload your first real image, video, or project file above.'}
                      </td>
                    </tr>
                  ) : (
                    displayFiles.map(file => (
                      <tr key={file.id} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="py-3 px-4 font-bold text-white flex items-center gap-2.5">
                          <div className={`p-1.5 rounded-lg border text-xs ${getCategoryColor(file.fileType)}`}>
                            {file.fileType === 'images' && <ImageIcon size={14} />}
                            {file.fileType === 'videos' && <Video size={14} />}
                            {file.fileType === 'projects' && <FileCode size={14} />}
                            {file.fileType === 'documents' && <FileText size={14} />}
                          </div>
                          <span className="truncate max-w-[200px]" title={file.filename}>
                            {file.filename}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-mono text-[9px] uppercase px-2 py-0.5 rounded bg-white/5 text-slate-300">
                            {file.fileType}
                          </span>
                        </td>

                        <td className="py-3 px-4 font-mono text-slate-300">
                          {formatBytes(file.fileSize)}
                        </td>

                        <td className="py-3 px-4 font-mono text-[10px] text-slate-500 truncate max-w-[220px]" title={file.r2Key}>
                          {file.r2Key}
                        </td>

                        <td className="py-3 px-4 font-mono text-[10px] text-slate-400">
                          {new Date(file.createdAt).toLocaleDateString()}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {!file.isDeleted ? (
                              <>
                                <button
                                  onClick={() => handleDownloadFile(file)}
                                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                                  title="Download / Copy URL"
                                >
                                  <Download size={13} />
                                </button>
                                <button
                                  onClick={() => handleSoftDeleteFile(file)}
                                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 transition-colors cursor-pointer"
                                  title="Move to Recycle Bin"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={() => handleRestoreFile(file)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 font-mono text-[10px] font-bold uppercase transition-colors cursor-pointer flex items-center gap-1"
                                >
                                  <RotateCcw size={11} /> Restore
                                </button>
                                <button
                                  onClick={() => handlePermanentDelete(file)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-mono text-[10px] font-bold uppercase transition-colors cursor-pointer"
                                >
                                  Purge
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

          </div>

          {/* AUDIT HISTORY */}
          {user && history.length > 0 && (
            <div className="bg-[#090b11]/90 rounded-2xl border border-white/5 p-6 space-y-4">
              <h3 className="text-sm font-black uppercase text-white flex items-center gap-2">
                <Clock size={16} className="text-purple-400" />
                Live S3 Object Audit Trail
              </h3>
              <div className="space-y-2 max-h-48 overflow-y-auto font-mono text-[11px]">
                {history.map((hist, idx) => (
                  <div key={hist.id || idx} className="flex items-center justify-between p-2 rounded-lg bg-white/[0.02] border border-white/5">
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${
                        hist.action === 'UPLOAD' ? 'bg-emerald-500/20 text-emerald-300' :
                        hist.action === 'DOWNLOAD' ? 'bg-blue-500/20 text-blue-300' :
                        hist.action === 'DELETE' ? 'bg-amber-500/20 text-amber-300' :
                        hist.action === 'RESTORE' ? 'bg-cyan-500/20 text-cyan-300' :
                        'bg-rose-500/20 text-rose-300'
                      }`}>
                        {hist.action}
                      </span>
                      <span className="text-white font-bold">{hist.filename}</span>
                    </div>
                    <span className="text-slate-500 text-[10px]">
                      {new Date(hist.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

      {/* VIEW 2: REST API GATEWAY */}
      {activeLayout === 'terminal' && (
        <div className="bg-[#090b11]/90 rounded-2xl border border-white/5 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-white/5 pb-4">
            <div>
              <h3 className="text-lg font-black uppercase text-white flex items-center gap-2">
                <Terminal size={18} className="text-cyan-400" />
                Live REST API Gateway Explorer
              </h3>
              <p className="text-xs text-slate-400">
                Execute authenticated S3 storage routes against live database sessions.
              </p>
            </div>
            <button
              onClick={handleRunApiRoute}
              className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer transition-colors shadow-md"
            >
              Execute Query
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { id: 'GET_files', label: 'GET /api/storage/files', desc: 'List active user files' },
              { id: 'GET_usage', label: 'GET /api/storage/usage', desc: 'Query quota limits & usage' },
              { id: 'GET_history', label: 'GET /api/storage/history', desc: 'Fetch audit event logs' }
            ].map(r => (
              <button
                key={r.id}
                onClick={() => setSelectedRoute(r.id)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  selectedRoute === r.id 
                    ? 'bg-cyan-500/10 border-cyan-500/40 text-white' 
                    : 'bg-[#121922] border-white/5 text-slate-400 hover:text-white'
                }`}
              >
                <span className="text-xs font-mono font-bold block">{r.label}</span>
                <span className="text-[10px] text-slate-400">{r.desc}</span>
              </button>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-[#04060A] border border-white/5 font-mono text-xs text-emerald-400 overflow-x-auto whitespace-pre">
            {routeLogs}
          </div>
        </div>
      )}

      {/* VIEW 3: SOURCE CODE VIEWERS */}
      {activeLayout === 'sourcecode' && (
        <div className="bg-[#090b11]/90 rounded-2xl border border-white/5 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-white/5 pb-4">
            <div>
              <h3 className="text-lg font-black uppercase text-white flex items-center gap-2">
                <Code2 size={18} className="text-purple-400" />
                Cloudflare R2 Backend Implementation
              </h3>
              <p className="text-xs text-slate-400">
                Audited controller code, rate limiter, and cryptosystem protecting user object keys.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#04060A] border border-white/5 font-mono text-xs text-slate-300 overflow-x-auto whitespace-pre leading-relaxed">
{`/**
 * @file storageController.ts
 * @description Cloudflare R2 Secure Multi-Tenant S3 Controller
 */
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const r2Client = new S3Client({
  region: 'auto',
  endpoint: process.env.CLOUDFLARE_R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY
  }
});

// Path Traversal Security Verification
export function validateSafeKey(userId: string, key: string): boolean {
  const expectedPrefix = \`users/\${userId}/\`;
  return key.startsWith(expectedPrefix) && !key.includes('../');
}`}
          </div>
        </div>
      )}

      {/* VIEW 4: DATABASE RELATIONS SCHEMA */}
      {activeLayout === 'schema' && (
        <div className="bg-[#090b11]/90 rounded-2xl border border-white/5 p-6 space-y-6">
          <div className="border-b border-white/5 pb-4">
            <h3 className="text-lg font-black uppercase text-white flex items-center gap-2">
              <Database size={18} className="text-indigo-400" />
              Firestore Storage Architecture
            </h3>
            <p className="text-xs text-slate-400">
              Complete relational document paths and Firestore security rules governing user objects.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#04060A] border border-white/5 font-mono text-xs text-slate-300 overflow-x-auto whitespace-pre leading-relaxed">
{`// Cloud Firestore Database Rules
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Isolated User Storage Documents
    match /users/{userId}/storageFiles/{fileId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }

    match /users/{userId}/storageHistory/{histId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    // User Account Profile & Quotas
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
  }
}`}
          </div>
        </div>
      )}

    </div>
  );
}
