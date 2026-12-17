import path from 'node:path';
import { config } from '../config.js';
import type { AppContext } from '../context.js';
import { AppError, badRequest, notFound } from '../errors.js';
import type { AuthUser, FileRecord, FileType, FileWithMeta } from '../types.js';
import { MIME_BY_TYPE } from '../types.js';
import {
  buildStoragePath,
  fileTypeFromName,
  makeUniqueFileName,
  normalizeRenameFileName,
  sanitizeFileName,
} from '../utils.js';
import { logActivity } from './activity.js';
import { requireBucket } from './buckets.js';

function validateSignature(buffer: Buffer, type: FileType): void {
  if (buffer.length < 8) throw badRequest('File kosong atau rusak.');
  if (type === 'pdf' && buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw badRequest('Isi file tidak sesuai dengan format PDF.');
  }
  if (type === 'jpg' && !(buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)) {
    throw badRequest('Isi file tidak sesuai dengan format JPG.');
  }
  if ((type === 'docx' || type === 'xlsx') && !(buffer[0] === 0x50 && buffer[1] === 0x4b)) {
    throw badRequest(`Isi file tidak sesuai dengan format ${type.toUpperCase()}.`);
  }
}

async function folderPathOf(ctx: AppContext, folderId: string | null): Promise<string> {
  if (!folderId) return '';
  const chain = await ctx.repo.getFolderPath(folderId);
  if (chain.length === 0) throw notFound('Folder tujuan tidak ditemukan.');
  return chain.map((folder) => folder.name).join('/');
}

async function assertFolderInBucket(ctx: AppContext, folderId: string | null, bucketId: string): Promise<void> {
  if (!folderId) return;
  const folder = await ctx.repo.getFolder(folderId);
  if (!folder || folder.bucketId !== bucketId) throw notFound('Folder tujuan tidak ditemukan di bucket ini.');
}

async function namesInFolder(ctx: AppContext, bucketId: string, folderId: string | null, excludeId?: string): Promise<Set<string>> {
  const files = await ctx.repo.listAllFiles(bucketId);
  return new Set(
    files
      .filter((file) => file.folderId === folderId && file.id !== excludeId)
      .map((file) => file.fileName.toLowerCase()),
  );
}

export async function uploadFile(
  ctx: AppContext,
  user: AuthUser,
  input: { bucketId: string; folderId: string | null; originalName: string; buffer: Buffer },
): Promise<FileWithMeta> {
  const bucket = await requireBucket(ctx, input.bucketId);
  await assertFolderInBucket(ctx, input.folderId, bucket.id);

  const fileType = fileTypeFromName(input.originalName);
  if (!fileType) throw badRequest('Format file tidak didukung. Gunakan PDF, DOCX, XLSX, atau JPG.');
  if (input.buffer.length === 0) throw badRequest('File kosong tidak dapat diunggah.');
  if (input.buffer.length > config.maxFileSizeBytes) {
    throw new AppError(413, `Ukuran file melebihi batas ${config.maxFileSizeMb} MB.`, 'FILE_TOO_LARGE');
  }
  validateSignature(input.buffer, fileType);

  const totals = await ctx.repo.getTotals();
  if (totals.totalSize + input.buffer.length > config.storageQuotaBytes) {
    throw new AppError(413, 'Kapasitas penyimpanan tidak cukup untuk file ini.', 'QUOTA_EXCEEDED');
  }

  const desiredName = sanitizeFileName(input.originalName);
  const existingNames = await namesInFolder(ctx, bucket.id, input.folderId);
  const fileName = makeUniqueFileName(desiredName, existingNames);
  const folderPath = await folderPathOf(ctx, input.folderId);
  const storagePath = buildStoragePath(bucket.name, folderPath, fileName);

  await ctx.storage.upload(storagePath, input.buffer, MIME_BY_TYPE[fileType]);

  let record: FileRecord;
  try {
    record = await ctx.repo.createFile({
      bucketId: bucket.id,
      folderId: input.folderId,
      fileName,
      fileType,
      fileSize: input.buffer.length,
      storagePath,
    });
  } catch (error) {
    await ctx.storage.remove([storagePath]).catch((cleanupError) => console.error('[upload cleanup]', cleanupError));
    throw error;
  }

  await logActivity(ctx, user, 'file.upload', `Mengunggah ${fileName} ke ${bucket.name}${folderPath ? `/${folderPath}` : ''}`, {
    fileId: record.id,
    fileName,
    fileType,
    fileSize: record.fileSize,
    bucketId: bucket.id,
    bucketName: bucket.name,
    folderPath,
  });

  return (await ctx.repo.getFile(record.id)) ?? { ...record, bucketName: bucket.name, folderPath, folderName: folderPath.split('/').pop() ?? null, url: `/api/files/${record.id}/content` };
}

export async function getFileContent(ctx: AppContext, id: string): Promise<{ file: FileWithMeta; buffer: Buffer }> {
  const file = await ctx.repo.getFile(id);
  if (!file) throw notFound('File tidak ditemukan.');
  const buffer = await ctx.storage.download(file.storagePath);
  return { file, buffer };
}

export async function renameFile(ctx: AppContext, user: AuthUser, id: string, rawName: string): Promise<FileWithMeta> {
  const existing = await ctx.repo.getFileRecord(id);
  if (!existing) throw notFound('File tidak ditemukan.');
  const bucket = await requireBucket(ctx, existing.bucketId);
  const nextName = normalizeRenameFileName(rawName, existing);
  const existingNames = await namesInFolder(ctx, bucket.id, existing.folderId, existing.id);
  const uniqueName = makeUniqueFileName(nextName, existingNames);

  if (uniqueName === existing.fileName) return (await ctx.repo.getFile(id)) as FileWithMeta;

  const folderPath = await folderPathOf(ctx, existing.folderId);
  const nextStoragePath = buildStoragePath(bucket.name, folderPath, uniqueName);
  await ctx.storage.move(existing.storagePath, nextStoragePath);
  try {
    await ctx.repo.updateFile(id, { fileName: uniqueName, storagePath: nextStoragePath });
  } catch (error) {
    await ctx.storage.move(nextStoragePath, existing.storagePath).catch((rollbackError) => console.error('[rollback rename]', rollbackError));
    throw error;
  }

  await logActivity(ctx, user, 'file.rename', `Mengganti nama ${existing.fileName} menjadi ${uniqueName}`, {
    fileId: id,
    oldName: existing.fileName,
    newName: uniqueName,
    bucketName: bucket.name,
    folderPath,
  });
  return (await ctx.repo.getFile(id)) as FileWithMeta;
}

export async function moveFile(
  ctx: AppContext,
  user: AuthUser,
  id: string,
  input: { bucketId?: string; folderId?: string | null },
): Promise<FileWithMeta> {
  const existing = await ctx.repo.getFileRecord(id);
  if (!existing) throw notFound('File tidak ditemukan.');
  const sourceBucket = await requireBucket(ctx, existing.bucketId);

  const targetBucketId = input.bucketId ?? existing.bucketId;
  const targetFolderId =
    input.folderId === undefined ? (targetBucketId === existing.bucketId ? existing.folderId : null) : input.folderId;
  const targetBucket = await requireBucket(ctx, targetBucketId);
  await assertFolderInBucket(ctx, targetFolderId, targetBucket.id);

  if (targetBucket.id === existing.bucketId && targetFolderId === existing.folderId) {
    return (await ctx.repo.getFile(id)) as FileWithMeta;
  }

  const existingNames = await namesInFolder(ctx, targetBucket.id, targetFolderId, existing.id);
  const targetName = makeUniqueFileName(existing.fileName, existingNames);
  const targetFolderPath = await folderPathOf(ctx, targetFolderId);
  const targetStoragePath = buildStoragePath(targetBucket.name, targetFolderPath, targetName);

  await ctx.storage.move(existing.storagePath, targetStoragePath);
  try {
    await ctx.repo.updateFile(id, {
      bucketId: targetBucket.id,
      folderId: targetFolderId,
      fileName: targetName,
      storagePath: targetStoragePath,
    });
  } catch (error) {
    await ctx.storage.move(targetStoragePath, existing.storagePath).catch((rollbackError) => console.error('[rollback move]', rollbackError));
    throw error;
  }

  await logActivity(
    ctx,
    user,
    'file.move',
    `Memindahkan ${existing.fileName} ke ${targetBucket.name}${targetFolderPath ? `/${targetFolderPath}` : ''}`,
    {
      fileId: id,
      fileName: targetName,
      fromBucketName: sourceBucket.name,
      toBucketName: targetBucket.name,
      toFolderPath: targetFolderPath,
    },
  );
  return (await ctx.repo.getFile(id)) as FileWithMeta;
}

export async function deleteFile(ctx: AppContext, user: AuthUser, id: string): Promise<{ fileName: string }> {
  const file = await ctx.repo.getFile(id);
  if (!file) throw notFound('File tidak ditemukan.');

  await ctx.storage.remove([file.storagePath]);
  await ctx.repo.deleteFile(id);
  await logActivity(ctx, user, 'file.delete', `Menghapus file ${file.fileName} dari ${file.bucketName}${file.folderPath ? `/${file.folderPath}` : ''}`, {
    fileId: id,
    fileName: file.fileName,
    fileType: file.fileType,
    fileSize: file.fileSize,
    bucketId: file.bucketId,
    bucketName: file.bucketName,
    folderPath: file.folderPath,
  });
  return { fileName: file.fileName };
}

export function extensionLabel(fileName: string): string {
  return path.extname(fileName).replace('.', '').toUpperCase() || 'FILE';
}
