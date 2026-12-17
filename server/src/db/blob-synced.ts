import fs from 'node:fs/promises';
import path from 'node:path';
import { BlobNotFoundError, BlobPreconditionFailedError, get, put } from '@vercel/blob';
import type { Repository } from './repository.js';
import type { SqliteRepository } from './sqlite.js';

const MUTATING_METHODS = new Set([
  'createBucket',
  'setBucketProtected',
  'deleteBucket',
  'createFolder',
  'renameFolder',
  'deleteFolder',
  'createFile',
  'updateFile',
  'deleteFile',
  'logActivity',
]);

const DB_CONTENT_TYPE = 'application/octet-stream';

/**
 * GET Blob mengembalikan ETag weak (W/"..."). Header If-Match pada PUT
 * membutuhkan ETag strong, jadi prefix W/ harus dilepas.
 */
function strongEtag(value: string): string {
  return value.replace(/^W\//, '');
}

function isNotFound(error: unknown): boolean {
  return (
    error instanceof BlobNotFoundError ||
    (error as { name?: string })?.name === 'BlobNotFoundError'
  );
}

function isPreconditionFailed(error: unknown): boolean {
  return (
    error instanceof BlobPreconditionFailedError ||
    (error as { name?: string })?.name === 'BlobPreconditionFailedError'
  );
}

/**
 * Membungkus SqliteRepository agar file database SQLite selalu disinkronkan
 * dengan Vercel Blob. Di Vercel, setiap instance Function punya /tmp sendiri,
 * sehingga tanpa sinkronisasi data yang ditulis di satu instance tidak terlihat
 * oleh instance lain (penyebab "Bucket tidak ditemukan").
 *
 * Sebelum operasi: unduh versi terbaru dari Blob (304 bila tidak berubah).
 * Setelah operasi yang mengubah data: unggah snapshot SQLite ke Blob dengan
 * ifMatch (optimistic concurrency); bila bentrok, muat ulang lalu ulangi operasi.
 */
export function createBlobSyncedRepository(inner: SqliteRepository, dbPath: string, remotePath: string): Repository {
  let etag: string | null = null;
  let opened = false;
  let queue: Promise<unknown> = Promise.resolve();
  let lastSyncAt = 0;
  let batching = false;
  let dirty = false;

  async function openFresh(): Promise<void> {
    if (opened) {
      await inner.close();
      opened = false;
    }
    await inner.init();
    opened = true;
  }

  async function syncFromRemote(force = false): Promise<void> {
    if (!force && opened && Date.now() - lastSyncAt < 50) return;
    let result: Awaited<ReturnType<typeof get>> | null = null;
    try {
      result = await get(remotePath, {
        access: 'private',
        useCache: false,
        ...(etag ? { ifNoneMatch: etag } : {}),
      });
    } catch (error) {
      if (isNotFound(error)) {
        result = null;
      } else {
        throw error;
      }
    }

    if (result === null) {
      // Belum ada database di Blob (pertama kali) atau terhapus: mulai dari
      // database bersih, jangan pakai sisa file lokal /tmp yang mungkin basi.
      if (opened) {
        await inner.close();
        opened = false;
      }
      etag = null;
      await fs.rm(dbPath, { force: true });
      await openFresh();
      lastSyncAt = Date.now();
      return;
    }

    if (result.statusCode === 304) {
      if (process.env.BLOB_DEBUG) console.log('[blob-sync] sync 304 etag=', etag);
      lastSyncAt = Date.now();
      return;
    }

    const buffer = Buffer.from(await new Response(result.stream).arrayBuffer());
    if (opened) {
      await inner.close();
      opened = false;
    }
    await fs.mkdir(path.dirname(dbPath), { recursive: true });
    const tempPath = `${dbPath}.download-${process.pid}`;
    await fs.writeFile(tempPath, buffer);
    await fs.rename(tempPath, dbPath);
    await openFresh();
    etag = result.blob.etag;
    if (process.env.BLOB_DEBUG) console.log('[blob-sync] sync 200 etag=', etag, 'bytes=', buffer.length);
    lastSyncAt = Date.now();
  }

  async function pushToRemote(): Promise<void> {
    const buffer = await fs.readFile(dbPath);
    if (process.env.BLOB_DEBUG) console.log('[blob-sync] push etag=', etag, 'bytes=', buffer.length);
    let result;
    try {
      result = await put(remotePath, buffer, {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: DB_CONTENT_TYPE,
        ...(etag ? { ifMatch: strongEtag(etag) } : {}),
      });
    } catch (error) {
      if (process.env.BLOB_DEBUG) console.error('[blob-sync] push error', (error as Error).name, (error as Error).message);
      throw error;
    }
    etag = result.etag;
    if (process.env.BLOB_DEBUG) console.log('[blob-sync] push ok etag=', etag);
    lastSyncAt = Date.now();
  }

  async function runMethod(name: string, fn: (...args: unknown[]) => Promise<unknown>, args: unknown[]): Promise<unknown> {
    if (name === 'close') {
      if (opened) {
        await inner.close();
        opened = false;
      }
      return undefined;
    }
    if (name === 'init') {
      await syncFromRemote(true);
      return undefined;
    }

    if (batching) {
      const result = await fn(...args);
      if (MUTATING_METHODS.has(name)) dirty = true;
      return result;
    }

    const maxAttempts = 5;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      await syncFromRemote(attempt > 0);
      const result = await fn(...args);
      if (!MUTATING_METHODS.has(name)) return result;
      dirty = false;
      try {
        await pushToRemote();
        return result;
      } catch (error) {
        if (!isPreconditionFailed(error) || attempt === maxAttempts - 1) throw error;
      }
    }
    throw new Error('Gagal menyimpan perubahan data ke penyimpanan cloud.');
  }

  /**
   * Menjalankan banyak operasi (mis. seeding awal) dalam satu batch: data
   * hanya diunduh sekali di awal dan diunggah sekali di akhir, lalu
   * diulang bila ada instance lain yang lebih dulu mengubah Blob.
   */
  async function runBatched(fn: () => Promise<unknown>): Promise<unknown> {
    const maxAttempts = 5;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      await syncFromRemote(true);
      batching = true;
      dirty = false;
      let result: unknown;
      try {
        result = await fn();
      } finally {
        batching = false;
      }
      if (!dirty) return result;
      dirty = false;
      try {
        await pushToRemote();
        return result;
      } catch (error) {
        if (!isPreconditionFailed(error) || attempt === maxAttempts - 1) throw error;
      }
    }
    throw new Error('Gagal menyimpan perubahan data ke penyimpanan cloud.');
  }

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = queue.then(task, task);
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  const specialMethods: Record<string, (...args: unknown[]) => Promise<unknown>> = {
    syncFromCloud: () => enqueue(() => syncFromRemote(true)),
    runBatched: (fn) => enqueue(() => runBatched(fn as () => Promise<unknown>)),
  };

  return new Proxy(inner as unknown as Repository, {
    get(target, prop, receiver) {
      const name = String(prop);
      if (name in specialMethods) return specialMethods[name];
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== 'function') return value;
      const bound = value.bind(target) as (...a: unknown[]) => Promise<unknown>;
      return (...args: unknown[]) => {
        // Saat batch sedang berjalan, operasi sudah berada di dalam antrean;
        // jangan enqueue ulang (akan deadlock menunggu dirinya sendiri).
        if (batching) return runMethod(name, bound, args);
        return enqueue(() => runMethod(name, bound, args));
      };
    },
  });
}
