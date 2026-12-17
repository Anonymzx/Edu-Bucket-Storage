import type { AppContext } from '../context.js';
import { badRequest, notFound } from '../errors.js';
import type { AuthUser, FileRecord, FolderRecord } from '../types.js';
import { buildStoragePath, sanitizeFolderName } from '../utils.js';
import { logActivity } from './activity.js';
import { requireBucket } from './buckets.js';

export async function createFolder(
  ctx: AppContext,
  user: AuthUser,
  input: { bucketId: string; parentFolderId?: string | null; name: string },
): Promise<FolderRecord> {
  const bucket = await requireBucket(ctx, input.bucketId);
  const parentFolderId = input.parentFolderId ?? null;
  if (parentFolderId) {
    const parent = await ctx.repo.getFolder(parentFolderId);
    if (!parent || parent.bucketId !== bucket.id) throw notFound('Folder induk tidak ditemukan di bucket ini.');
  }
  const name = sanitizeFolderName(input.name);
  const folder = await ctx.repo.createFolder({ bucketId: bucket.id, parentFolderId, name });
  const chain = await ctx.repo.getFolderPath(folder.id);
  const path = chain.map((item) => item.name).join('/');
  await logActivity(ctx, user, 'folder.create', `Membuat folder ${path} di ${bucket.name}`, {
    bucketId: bucket.id,
    bucketName: bucket.name,
    folderId: folder.id,
    folderName: name,
    path,
  });
  return folder;
}

export async function renameFolder(
  ctx: AppContext,
  user: AuthUser,
  id: string,
  rawName: string,
): Promise<FolderRecord> {
  const folder = await ctx.repo.getFolder(id);
  if (!folder) throw notFound('Folder tidak ditemukan.');
  const bucket = await requireBucket(ctx, folder.bucketId);
  const nextName = sanitizeFolderName(rawName);
  if (nextName === folder.name) return folder;

  const oldChain = await ctx.repo.getFolderPath(id);
  const oldPath = oldChain.map((item) => item.name).join('/');
  const affected = await ctx.repo.listFilesInFolderTree(id);

  await ctx.repo.renameFolder(id, nextName);
  const newChain = await ctx.repo.getFolderPath(id);
  const newPath = newChain.map((item) => item.name).join('/');

  interface Moved {
    file: FileRecord;
    from: string;
    to: string;
    dbUpdated: boolean;
  }
  const moved: Moved[] = [];

  try {
    for (const file of affected) {
      if (!file.folderId) continue;
      const chain = await ctx.repo.getFolderPath(file.folderId);
      const fileFolderPath = chain.map((item) => item.name).join('/');
      const suffix = fileFolderPath === oldPath ? '' : fileFolderPath.slice(oldPath.length + 1);
      const newFolderPath = suffix ? `${newPath}/${suffix}` : newPath;
      const nextStoragePath = buildStoragePath(bucket.name, newFolderPath, file.fileName);
      if (nextStoragePath === file.storagePath) continue;

      await ctx.storage.move(file.storagePath, nextStoragePath);
      const record: Moved = { file, from: file.storagePath, to: nextStoragePath, dbUpdated: false };
      moved.push(record);
      await ctx.repo.updateFile(file.id, { storagePath: nextStoragePath });
      record.dbUpdated = true;
    }
  } catch (error) {
    for (const record of [...moved].reverse()) {
      try {
        if (record.dbUpdated) await ctx.repo.updateFile(record.file.id, { storagePath: record.from });
        await ctx.storage.move(record.to, record.from);
      } catch (rollbackError) {
        console.error('[rollback folder rename]', rollbackError);
      }
    }
    await ctx.repo.renameFolder(id, folder.name).catch((rollbackError) => {
      console.error('[rollback folder name]', rollbackError);
    });
    throw error;
  }

  await logActivity(ctx, user, 'folder.rename', `Mengganti nama folder ${oldPath} menjadi ${nextName}`, {
    bucketId: bucket.id,
    bucketName: bucket.name,
    folderId: id,
    oldName: oldPath,
    newName: newPath,
    movedFiles: moved.length,
  });
  return { ...folder, name: nextName };
}

export async function deleteFolder(
  ctx: AppContext,
  user: AuthUser,
  id: string,
): Promise<{ folderName: string; deletedFiles: number }> {
  const folder = await ctx.repo.getFolder(id);
  if (!folder) throw notFound('Folder tidak ditemukan.');
  const bucket = await requireBucket(ctx, folder.bucketId);
  const chain = await ctx.repo.getFolderPath(id);
  const path = chain.map((item) => item.name).join('/');
  if (!path) throw badRequest('Folder tidak valid.');

  const files = await ctx.repo.listFilesInFolderTree(id);
  if (files.length > 0) {
    await ctx.storage.remove(files.map((file) => file.storagePath));
  }
  await ctx.repo.deleteFolder(id);
  await logActivity(ctx, user, 'folder.delete', `Menghapus folder ${path} beserta ${files.length} file`, {
    bucketId: bucket.id,
    bucketName: bucket.name,
    folderId: id,
    folderName: folder.name,
    path,
    deletedFiles: files.length,
  });
  return { folderName: path, deletedFiles: files.length };
}
