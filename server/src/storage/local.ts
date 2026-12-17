import fs from 'node:fs/promises';
import path from 'node:path';
import { AppError, notFound } from '../errors.js';
import type { StorageAdapter } from './storage.js';

/** Mode lokal/demo: file benar-benar ditulis ke disk di dalam LOCAL_STORAGE_DIR. */
export class LocalStorageAdapter implements StorageAdapter {
  private readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  async ensureRoot(): Promise<void> {
    await fs.mkdir(this.root, { recursive: true });
  }

  private resolve(storagePath: string): string {
    const normalized = storagePath.replace(/\\/g, '/').replace(/^\/+/, '');
    const target = path.resolve(this.root, normalized);
    if (target !== this.root && !target.startsWith(this.root + path.sep)) {
      throw new AppError(400, 'Lokasi penyimpanan tidak valid.', 'INVALID_STORAGE_PATH');
    }
    return target;
  }

  async upload(storagePath: string, buffer: Buffer): Promise<void> {
    const target = this.resolve(storagePath);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, buffer);
  }

  async download(storagePath: string): Promise<Buffer> {
    try {
      return await fs.readFile(this.resolve(storagePath));
    } catch {
      throw notFound('File tidak ditemukan di penyimpanan lokal.');
    }
  }

  async remove(storagePaths: string[]): Promise<void> {
    await Promise.all(storagePaths.map((item) => fs.rm(this.resolve(item), { force: true })));
  }

  async move(fromPath: string, toPath: string): Promise<void> {
    const source = this.resolve(fromPath);
    const target = this.resolve(toPath);
    await fs.mkdir(path.dirname(target), { recursive: true });
    try {
      await fs.rename(source, target);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'ENOENT') throw notFound('File tidak ditemukan di penyimpanan lokal.');
      if (code === 'EXDEV') {
        await fs.copyFile(source, target);
        await fs.unlink(source);
        return;
      }
      throw error;
    }
  }
}
