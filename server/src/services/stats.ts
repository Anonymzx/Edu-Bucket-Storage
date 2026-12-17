import { config } from '../config.js';
import type { AppContext } from '../context.js';
import type { DashboardStats } from '../types.js';

export async function getDashboardStats(ctx: AppContext): Promise<DashboardStats> {
  const [buckets, totals, recent, storageByType, recentActivity] = await Promise.all([
    ctx.repo.listBuckets(),
    ctx.repo.getTotals(),
    ctx.repo.listFiles({ limit: 5, recent: true }),
    ctx.repo.getTypeBreakdown(),
    ctx.repo.listActivity(6),
  ]);

  return {
    totalBuckets: buckets.length,
    totalFiles: totals.fileCount,
    totalFolders: totals.folderCount,
    totalStorageUsed: totals.totalSize,
    quotaBytes: config.storageQuotaBytes,
    recentFiles: recent.items,
    bucketOverview: buckets,
    storageByType,
    recentActivity,
  };
}
