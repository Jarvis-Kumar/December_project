import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import crypto from 'crypto';
import { config } from '../config';
import { apiProviderRegistry } from '../apiProviderRegistry';

export interface StorageConfig {
  region: string;
  bucket: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export class StorageService {
  private _s3: S3Client | null = null;
  private _clientSignature = '';
  private storageConfig: StorageConfig;

  private resolveLiveConfig(): StorageConfig {
    const cf = apiProviderRegistry.requireProviderConfig('cloudflare');
    return {
      region: config.r2.region || this.storageConfig.region || 'auto',
      bucket: cf.bucket || config.r2.bucket || this.storageConfig.bucket || 'algoedit2026',
      endpoint: cf.endpoint || config.r2.endpoint || this.storageConfig.endpoint,
      accessKeyId: cf.accessKeyId || config.r2.accessKeyId || this.storageConfig.accessKeyId,
      secretAccessKey: cf.secretAccessKey || config.r2.secretAccessKey || this.storageConfig.secretAccessKey,
    };
  }

  private get s3(): S3Client {
    const live = this.resolveLiveConfig();
    if (!live.accessKeyId || !live.secretAccessKey || !live.endpoint) {
      throw new Error('Cloudflare R2 credentials are not configured. Set CLOUDFLARE_R2_ACCESS_KEY_ID, CLOUDFLARE_R2_SECRET_ACCESS_KEY, and CLOUDFLARE_R2_ENDPOINT.');
    }
    const signature = `${live.region}|${live.endpoint}|${live.accessKeyId}|${live.secretAccessKey}`;
    if (!this._s3 || this._clientSignature !== signature) {
      this._clientSignature = signature;
      this._s3 = new S3Client({
        region: live.region,
        endpoint: live.endpoint,
        credentials: {
          accessKeyId: live.accessKeyId,
          secretAccessKey: live.secretAccessKey
        }
      });
    }
    return this._s3;
  }

  constructor(storageConfig: StorageConfig) {
    this.storageConfig = storageConfig;
  }

  public get bucket(): string {
    return this.resolveLiveConfig().bucket;
  }

  /**
   * Generate a signed URL for direct client-side upload.
   */
  async getUploadUrl(key: string, contentType: string, expires: number = 3600): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType || 'application/octet-stream',
      Metadata: {
        'x-amz-meta-uploaded-at': new Date().toISOString()
      }
    });

    return getSignedUrl(this.s3, command, { expiresIn: expires });
  }

  /**
   * Upload a binary Buffer directly from the backend to Cloudflare R2.
   */
  async uploadBuffer(key: string, body: Buffer, contentType: string): Promise<{ key: string; url: string; size: number }> {
    const start = Date.now();
    try {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType || 'application/octet-stream',
        Metadata: {
          'x-amz-meta-uploaded-at': new Date().toISOString()
        }
      });
      await this.s3.send(command);
      const url = await this.getDownloadUrl(key);
      apiProviderRegistry.recordSuccess('cloudflare', Date.now() - start);
      return { key, url, size: body.length };
    } catch (err) {
      apiProviderRegistry.recordFailure('cloudflare', err, Date.now() - start);
      throw err;
    }
  }

  /**
   * Downloads a remote AI-generated asset URL (or decodes a data URI) and persists it in Cloudflare R2.
   */
  async persistRemoteMediaToR2(params: {
    userId: string;
    sourceUrl: string;
    folder?: string;
    extension?: string;
  }): Promise<{ key: string; url: string; size: number; contentType: string } | null> {
    const { userId, sourceUrl, folder = 'generated', extension } = params;
    if (!sourceUrl || !userId || !apiProviderRegistry.isProviderAvailable('cloudflare')) return null;

    let buffer: Buffer;
    let contentType = 'application/octet-stream';

    if (sourceUrl.startsWith('data:')) {
      const match = sourceUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) return null;
      contentType = match[1] || 'image/png';
      buffer = Buffer.from(match[2], 'base64');
    } else if (/^https?:\/\//i.test(sourceUrl)) {
      const resp = await fetch(sourceUrl);
      if (!resp.ok) return null;
      contentType = resp.headers.get('content-type') || 'image/png';
      const arr = await resp.arrayBuffer();
      buffer = Buffer.from(arr);
    } else {
      return null;
    }

    const inferredExt =
      extension ||
      (contentType.includes('video/mp4') ? 'mp4'
        : contentType.includes('video/webm') ? 'webm'
          : contentType.includes('audio/mpeg') ? 'mp3'
            : contentType.includes('image/jpeg') ? 'jpg'
              : contentType.includes('image/webp') ? 'webp'
                : 'png');

    const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const key = `users/${safeUid}/${folder}/${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${inferredExt}`;
    const uploaded = await this.uploadBuffer(key, buffer, contentType);
    return { ...uploaded, contentType };
  }

  /**
   * Generate a signed URL for secure file access.
   */
  async getDownloadUrl(key: string, expires: number = 3600): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key
    });

    return getSignedUrl(this.s3, command, { expiresIn: expires });
  }

  /**
   * Delete a file from storage.
   */
  async deleteFile(key: string): Promise<void> {
    const start = Date.now();
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key
      });
      await this.s3.send(command);
      apiProviderRegistry.recordSuccess('cloudflare', Date.now() - start);
    } catch (err) {
      apiProviderRegistry.recordFailure('cloudflare', err, Date.now() - start);
      throw err;
    }
  }

  /**
   * List files in a folder or project prefix.
   */
  async listProjectFiles(projectId: string): Promise<string[]> {
    const start = Date.now();
    try {
      const command = new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: `projects/${projectId}/`
      });

      const response = await this.s3.send(command);
      apiProviderRegistry.recordSuccess('cloudflare', Date.now() - start);
      return response.Contents?.map(c => c.Key!).filter(Boolean) || [];
    } catch (err) {
      apiProviderRegistry.recordFailure('cloudflare', err, Date.now() - start);
      throw err;
    }
  }
}

export const storageService = new StorageService({
  region: config.r2.region,
  bucket: config.r2.bucket,
  endpoint: config.r2.endpoint,
  accessKeyId: config.r2.accessKeyId,
  secretAccessKey: config.r2.secretAccessKey
});
