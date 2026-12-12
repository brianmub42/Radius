import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface PresignedUrlResult {
  uploadUrl: string;
  fileKey: string;
  expiresAt: string;
}

export class StorageService {
  private static readonly SIGNING_SECRET = process.env.STORAGE_SIGNING_SECRET || 'radius-storage-secret-2026';
  private static readonly DEFAULT_EXPIRY_SEC = 15 * 60; // 15 mins
  private static readonly STORAGE_ROOT = path.resolve(
    process.env.STORAGE_DIR || path.join(process.cwd(), 'uploads')
  );

  /**
   * Generates a signed upload URL (PUT) for securely storing license documents or job photos.
   */
  public static getPresignedUploadUrl(
    userId: string,
    fileType: 'LICENSE' | 'JOB_PHOTO' | 'ID_DOCUMENT',
    fileExtension: string = 'jpg'
  ): PresignedUrlResult {
    const cleanExt = fileExtension.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg';
    const timestamp = Date.now();
    const nonce = Math.random().toString(36).substring(2, 8);
    const fileKey = `${fileType.toLowerCase()}s/${userId}/${timestamp}-${nonce}.${cleanExt}`;
    const expires = Math.floor(timestamp / 1000) + this.DEFAULT_EXPIRY_SEC;

    const signature = this.generateSignature('PUT', fileKey, expires);
    const baseUrl = process.env.S3_PUBLIC_URL || '/api/v1/storage';
    const uploadUrl = `${baseUrl}/upload?key=${encodeURIComponent(fileKey)}&expires=${expires}&sig=${signature}`;

    return {
      uploadUrl,
      fileKey,
      expiresAt: new Date(expires * 1000).toISOString(),
    };
  }

  /**
   * Generates a signed download URL (GET) for private documents (licenses, IDs).
   */
  public static getPresignedDownloadUrl(fileKey: string, expirySeconds: number = this.DEFAULT_EXPIRY_SEC): string {
    const expires = Math.floor(Date.now() / 1000) + expirySeconds;
    const signature = this.generateSignature('GET', fileKey, expires);
    const baseUrl = process.env.S3_PUBLIC_URL || '/api/v1/storage';

    return `${baseUrl}/download?key=${encodeURIComponent(fileKey)}&expires=${expires}&sig=${signature}`;
  }

  /**
   * Verifies an incoming signed URL request.
   */
  public static verifySignedUrl(method: string, fileKey: string, expires: number, signature: string): boolean {
    if (Math.floor(Date.now() / 1000) > expires) {
      return false;
    }

    const expectedSig = this.generateSignature(method, fileKey, expires);
    return signature === expectedSig;
  }

  private static resolveSafePath(fileKey: string): string {
    const normalized = path.normalize(fileKey).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.resolve(this.STORAGE_ROOT, normalized);
    if (!fullPath.startsWith(this.STORAGE_ROOT)) {
      throw new Error('Invalid storage file key');
    }
    return fullPath;
  }

  public static saveFile(fileKey: string, data: Buffer): { fileKey: string; sizeBytes: number } {
    const targetPath = this.resolveSafePath(fileKey);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, data);
    return { fileKey, sizeBytes: data.length };
  }

  public static readFile(fileKey: string): { data: Buffer; contentType: string } | null {
    const targetPath = this.resolveSafePath(fileKey);
    if (!fs.existsSync(targetPath)) {
      return null;
    }
    const ext = path.extname(targetPath).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.pdf': 'application/pdf',
      '.txt': 'text/plain',
    };
    return {
      data: fs.readFileSync(targetPath),
      contentType: mimeMap[ext] || 'application/octet-stream',
    };
  }

  private static generateSignature(method: string, fileKey: string, expires: number): string {
    return crypto
      .createHmac('sha256', this.SIGNING_SECRET)
      .update(`${method}:${fileKey}:${expires}`)
      .digest('hex');
  }
}
