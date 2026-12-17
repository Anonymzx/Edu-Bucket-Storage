import type { AppContext } from '../context.js';
import { badRequest, forbidden, notFound } from '../errors.js';
import type { AuthUser, BucketRecord, BucketSummary } from '../types.js';
import { isValidBucketName, slugifyBucketName } from '../utils.js';
import { logActivity } from './activity.js';

export async function createBucket(
  ctx: AppContext,
  user: AuthUser,
  input: { name: string; description?: string },
): Promise<BucketSummary> {
  const name = slugifyBucketName(input.name);
  if (!isValidBucketName(name)) {
    throw badRequest('Nama bucket harus 3–50 karakter: huruf kecil, angka, dan tanda hubung.');
  }
  const description = (input.description ?? '').trim().slice(0, 280);
  const bucket = await ctx.repo.createBucket({ name, description, isProtected: false });
  await logActivity(ctx, user, 'bucket.create', `Membuat bucket ${name}`, { bucketId: bucket.id, bucketName: bucket.name });
  const summary = await ctx.repo.getBucket(bucket.id);
  return summary ?? { ...bucket, fileCount: 0, folderCount: 0, totalSize: 0 };
}

export async function deleteBucket(ctx: AppContext, user: AuthUser, id: string): Promise<{ bucketName: string; deletedFiles: number }> {
  const bucket = await ctx.repo.getBucket(id);
  if (!bucket) throw notFound('Bucket tidak ditemukan.');
  if (bucket.isProtected) {
    throw forbidden('Bucket inti dilindungi dan tidak dapat dihapus.');
  }

  const files = await ctx.repo.listAllFiles(id);
  if (files.length > 0) {
    await ctx.storage.remove(files.map((file) => file.storagePath));
  }
  await ctx.repo.deleteBucket(id);
  await logActivity(ctx, user, 'bucket.delete', `Menghapus bucket ${bucket.name} beserta ${files.length} file`, {
    bucketId: id,
    bucketName: bucket.name,
    deletedFiles: files.length,
    deletedFolders: bucket.folderCount,
  });
  return { bucketName: bucket.name, deletedFiles: files.length };
}

export async function requireBucket(ctx: AppContext, id: string): Promise<BucketRecord> {
  const bucket = await ctx.repo.getBucket(id);
  if (!bucket) throw notFound('Bucket tidak ditemukan.');
  return bucket;
}
