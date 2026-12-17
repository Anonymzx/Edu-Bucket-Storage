import { createClient } from '@supabase/supabase-js';
import { AppError, conflict, notFound } from '../errors.js';
import type { StorageAdapter } from './storage.js';

/** Mode produksi: file disimpan di bucket privat Supabase Storage. */
export class SupabaseStorageAdapter implements StorageAdapter {
  private readonly client;

  constructor(
    url: string,
    serviceRoleKey: string,
    private readonly bucket: string,
  ) {
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private storageError(context: string, error: { message: string }): never {
    console.error(`[storage:${context}]`, error.message);
    if (/bucket not found/i.test(error.message)) {
      throw new AppError(
        500,
        `Bucket storage "${this.bucket}" belum ada. Jalankan supabase/schema.sql di Supabase SQL Editor.`,
        'STORAGE_BUCKET_MISSING',
      );
    }
    if (/already exists|duplicate/i.test(error.message)) {
      throw conflict('Objek dengan lokasi yang sama sudah ada di cloud storage.');
    }
    throw new AppError(502, 'Gagal memproses file di cloud storage.', 'STORAGE_ERROR');
  }

  async upload(storagePath: string, buffer: Buffer, contentType: string): Promise<void> {
    const { error } = await this.client.storage.from(this.bucket).upload(storagePath, buffer, {
      contentType,
      upsert: false,
    });
    if (error) this.storageError('upload', error);
  }

  async download(storagePath: string): Promise<Buffer> {
    const { data, error } = await this.client.storage.from(this.bucket).download(storagePath);
    if (error) {
      if (/not found/i.test(error.message)) throw notFound('File tidak ditemukan di cloud storage.');
      this.storageError('download', error);
    }
    return Buffer.from(await data.arrayBuffer());
  }

  async remove(storagePaths: string[]): Promise<void> {
    if (storagePaths.length === 0) return;
    const { error } = await this.client.storage.from(this.bucket).remove(storagePaths);
    if (error) this.storageError('remove', error);
  }

  async move(fromPath: string, toPath: string): Promise<void> {
    const { error } = await this.client.storage.from(this.bucket).move(fromPath, toPath);
    if (error) this.storageError('move', error);
  }
}
