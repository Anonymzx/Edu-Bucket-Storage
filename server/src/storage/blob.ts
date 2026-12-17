import { BlobNotFoundError, del, get, put } from '@vercel/blob';
import { AppError, notFound } from '../errors.js';
import type { StorageAdapter } from './storage.js';

function normalizePath(pathname: string): string {
  return pathname
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .join('/');
}

function isBlobNotFound(error: unknown): boolean {
  return (
    error instanceof BlobNotFoundError ||
    (error as { name?: string } | null)?.name === 'BlobNotFoundError'
  );
}

/**
 * Mode Vercel: file disimpan di Vercel Blob (private store) agar dapat diakses
 * oleh semua instance serverless, bukan hanya instance yang menangani upload.
 *
 * Nama blob memakai path apa adanya (tanpa encodeURIComponent) karena SDK
 * @vercel/blob sudah melakukan encoding saat membentuk URL. Meng-encode manual
 * membuat nama file dengan spasi/karakter khusus tersimpan sebagai "%20" dan
 * tidak bisa ditemukan kembali saat diunduh.
 */
export class VercelBlobStorageAdapter implements StorageAdapter {
  constructor(private readonly prefix = 'storage') {}

  private resolve(storagePath: string): string {
    const normalized = normalizePath(storagePath);
    if (!normalized) throw new AppError(400, 'Lokasi penyimpanan tidak valid.', 'INVALID_STORAGE_PATH');
    return `${this.prefix}/${normalized}`;
  }

  /**
   * Path lama (sebelum perbaikan encoding) tersimpan dengan "%20" literal.
   * Untuk membacanya, path perlu di-encode dua kali agar URL SDK menunjuk ke
   * nama blob yang sama.
   */
  private legacyResolve(storagePath: string): string | null {
    const normalized = normalizePath(storagePath);
    if (!normalized) return null;
    const encoded = normalized
      .split('/')
      .map((segment) => encodeURIComponent(encodeURIComponent(segment)))
      .join('/');
    const candidate = `${this.prefix}/${encoded}`;
    return candidate === this.resolve(storagePath) ? null : candidate;
  }

  private async tryGet(pathname: string): Promise<Buffer | null> {
    try {
      const result = await get(pathname, { access: 'private', useCache: false });
      if (!result || result.statusCode !== 200 || !result.stream) return null;
      return Buffer.from(await new Response(result.stream).arrayBuffer());
    } catch (error) {
      if (isBlobNotFound(error)) return null;
      throw error;
    }
  }

  async upload(storagePath: string, buffer: Buffer, contentType: string): Promise<void> {
    await put(this.resolve(storagePath), buffer, {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
    });
  }

  async download(storagePath: string): Promise<Buffer> {
    const primary = await this.tryGet(this.resolve(storagePath));
    if (primary) return primary;
    const legacy = this.legacyResolve(storagePath);
    if (legacy) {
      const fallback = await this.tryGet(legacy);
      if (fallback) return fallback;
    }
    throw notFound('File tidak ditemukan di penyimpanan cloud.');
  }

  async remove(storagePaths: string[]): Promise<void> {
    if (storagePaths.length === 0) return;
    const targets = new Set<string>();
    for (const item of storagePaths) {
      targets.add(this.resolve(item));
      const legacy = this.legacyResolve(item);
      if (legacy) targets.add(legacy);
    }
    try {
      await del(Array.from(targets));
    } catch (error) {
      if (isBlobNotFound(error)) return;
      throw error;
    }
  }

  async move(fromPath: string, toPath: string): Promise<void> {
    const buffer = await this.download(fromPath);
    await this.upload(toPath, buffer, 'application/octet-stream');
    await this.remove([fromPath]);
  }
}
