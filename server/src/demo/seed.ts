import type { AppContext } from '../context.js';
import type { Repository } from '../db/repository.js';
import type { BucketRecord, FolderRecord } from '../types.js';
import { buildStoragePath } from '../utils.js';
import { ensureDemoAssets, readDemoAsset } from './assets.js';
import { DEFAULT_BUCKETS, DEMO_FILES } from './demo-data.js';

export interface SeedResult {
  bucketsCreated: number;
  foldersCreated: number;
  filesCreated: number;
  filesSkipped: number;
  totalDemoFiles: number;
}

interface PendingDemoFile {
  demo: (typeof DEMO_FILES)[number];
  bucket: BucketRecord;
  folder: FolderRecord;
  buffer: Buffer;
  storagePath: string;
  mime: string;
}

interface BatchableRepository extends Repository {
  runBatched?<T>(fn: () => Promise<T>): Promise<T>;
}

/**
 * Idempoten: bucket inti, struktur folder, dan file demo hanya dibuat bila belum ada.
 * File demo benar-benar diunggah ke storage (lokal pada mode demo, Supabase Storage / Vercel Blob pada produksi).
 *
 * Pada mode yang mendukung batch (Vercel Blob), seluruh proses seeding dijalankan
 * dalam satu siklus unduh-ubah-unggah agar tidak boros request dan tidak melewati
 * batas waktu function.
 */
export async function seedDefaults(
  ctx: AppContext,
  options: { log?: (message: string) => void } = {},
): Promise<SeedResult> {
  const repo = ctx.repo as BatchableRepository;
  if (typeof repo.runBatched === 'function') {
    return repo.runBatched(() => seedDefaultsInner(ctx, options));
  }
  return seedDefaultsInner(ctx, options);
}

async function seedDefaultsInner(
  ctx: AppContext,
  options: { log?: (message: string) => void } = {},
): Promise<SeedResult> {
  const log = options.log ?? (() => undefined);
  const result: SeedResult = {
    bucketsCreated: 0,
    foldersCreated: 0,
    filesCreated: 0,
    filesSkipped: 0,
    totalDemoFiles: DEMO_FILES.length,
  };

  await ensureDemoAssets();

  for (const definition of DEFAULT_BUCKETS) {
    let bucket = await ctx.repo.findBucketByName(definition.name);
    if (!bucket) {
      bucket = await ctx.repo.createBucket({
        name: definition.name,
        description: definition.description,
        isProtected: true,
      });
      result.bucketsCreated += 1;
      log(`[seed] Bucket dibuat: ${bucket.name}`);
    } else if (!bucket.isProtected) {
      await ctx.repo.setBucketProtected(bucket.id, true);
    }

    for (const folderName of definition.folders) {
      const existing = await ctx.repo.findFolderByName(bucket.id, null, folderName);
      if (!existing) {
        await ctx.repo.createFolder({ bucketId: bucket.id, parentFolderId: null, name: folderName });
        result.foldersCreated += 1;
        log(`[seed] Folder dibuat: ${bucket.name}/${folderName}`);
      }
    }
  }

  const mimetypeByType = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    jpg: 'image/jpeg',
  } as const;

  const pending: PendingDemoFile[] = [];
  for (const demo of DEMO_FILES) {
    const bucket = await ctx.repo.findBucketByName(demo.bucket);
    if (!bucket) throw new Error(`Bucket default ${demo.bucket} tidak ditemukan saat seeding.`);
    const folder = await ctx.repo.findFolderByName(bucket.id, null, demo.folder);
    if (!folder) throw new Error(`Folder default ${demo.folder} tidak ditemukan saat seeding.`);

    const existingFile = await ctx.repo.findFileByName(bucket.id, folder.id, demo.fileName);
    if (existingFile) {
      result.filesSkipped += 1;
      continue;
    }

    const buffer = await readDemoAsset(demo.fileName);
    pending.push({
      demo,
      bucket,
      folder,
      buffer,
      storagePath: buildStoragePath(bucket.name, folder.name, demo.fileName),
      mime: mimetypeByType[demo.type],
    });
  }

  // Unggah file demo secara paralel agar seeding di serverless tetap cepat.
  await Promise.all(pending.map((item) => ctx.storage.upload(item.storagePath, item.buffer, item.mime)));

  for (const item of pending) {
    const { demo, bucket, folder, buffer, storagePath } = item;
    const record = await ctx.repo.createFile({
      bucketId: bucket.id,
      folderId: folder.id,
      fileName: demo.fileName,
      fileType: demo.type,
      fileSize: buffer.length,
      storagePath,
    });
    await ctx.repo.logActivity({
      userId: null,
      action: 'file.upload',
      description: `[DEMO] Mengunggah ${demo.fileName} ke ${bucket.name}/${folder.name}`,
      metadata: {
        demo: true,
        fileId: record.id,
        fileName: demo.fileName,
        fileType: demo.type,
        fileSize: record.fileSize,
        bucketId: bucket.id,
        bucketName: bucket.name,
        folderPath: folder.name,
      },
    });
    result.filesCreated += 1;
    log(`[seed] File demo diunggah: ${bucket.name}/${folder.name}/${demo.fileName}`);
  }

  return result;
}
