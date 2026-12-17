import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Database,
  Download,
  Eye,
  Files,
  FolderOpen,
  FolderTree,
  HardDrive,
  Loader2,
  RefreshCw,
  Server,
} from 'lucide-react';
import { downloadFile, getErrorMessage } from '../lib/api';
import { FILE_TYPE_COLORS, FILE_TYPE_LABELS, formatBytes, formatDate, formatLongDate } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { FileItem } from '../types';
import { ActivityList } from '../components/ActivityList';
import { EmptyState } from '../components/EmptyState';
import { FileIcon } from '../components/FileIcon';
import { FilePreviewModal } from '../components/FilePreviewModal';
import { Skeleton } from '../components/Skeleton';

export function DashboardPage() {
  const { user } = useAuth();
  const { stats, loading, error, refresh } = useWorkspace();
  const toast = useToast();
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleDownload = async (file: FileItem) => {
    setDownloadingId(file.id);
    try {
      await downloadFile(file);
      toast.success(`Mengunduh ${file.fileName}.`);
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card p-5">
              <Skeleton className="h-11 w-11 rounded-xl" />
              <Skeleton className="mt-5 h-8 w-20" />
              <Skeleton className="mt-2 h-3.5 w-28" />
              <Skeleton className="mt-4 h-3 w-3/4" />
            </div>
          ))}
        </div>
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="card p-6 xl:col-span-2">
            <Skeleton className="h-5 w-40" />
            <div className="mt-6 space-y-4">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          </div>
          <div className="card p-6">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="mx-auto mt-8 h-36 w-36 rounded-full" />
            <Skeleton className="mt-8 h-3 w-full" />
            <Skeleton className="mt-3 h-3 w-5/6" />
          </div>
        </div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <EmptyState
        icon={Server}
        title="Dashboard belum dapat dimuat"
        description={error}
        action={
          <button type="button" className="btn-primary" onClick={() => void refresh()}>
            <RefreshCw className="h-4 w-4" /> Coba Lagi
          </button>
        }
      />
    );
  }

  if (!stats) return null;

  const storagePercent = stats.quotaBytes > 0 ? Math.min(100, (stats.totalStorageUsed / stats.quotaBytes) * 100) : 0;
  const protectedCount = stats.bucketOverview.filter((bucket) => bucket.isProtected).length;

  const statCards = [
    {
      label: 'Total Buckets',
      value: stats.totalBuckets.toLocaleString('id-ID'),
      icon: Database,
      iconWrap: 'bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300',
      detail: `${protectedCount} bucket inti dilindungi`,
    },
    {
      label: 'Total Files',
      value: stats.totalFiles.toLocaleString('id-ID'),
      icon: Files,
      iconWrap: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300',
      detail: 'Tersimpan di cloud storage',
    },
    {
      label: 'Total Storage Used',
      value: formatBytes(stats.totalStorageUsed),
      icon: HardDrive,
      iconWrap: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300',
      detail: `${storagePercent.toLocaleString('id-ID', { maximumFractionDigits: 1 })}% dari ${formatBytes(stats.quotaBytes)}`,
    },
    {
      label: 'Total Folders',
      value: stats.totalFolders.toLocaleString('id-ID'),
      icon: FolderTree,
      iconWrap: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300',
      detail: 'Terorganisir di dalam bucket',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sambutan */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-600 px-6 py-6 text-white shadow-soft sm:px-8 sm:py-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-emerald-300/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 right-40 h-52 w-52 rounded-full bg-teal-300/15 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-100/80">
              <CalendarDays className="h-3.5 w-3.5" /> {formatLongDate()}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-[28px]">
              Selamat datang kembali, {user?.name ?? 'Administrator'}!
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-teal-50/85">
              Semua dokumen akademik institusi terpusat di sini. Pantau kapasitas, unggah dokumen baru, dan kelola bucket dengan
              cepat.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              to="/buckets"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-teal-800 shadow-sm transition hover:bg-teal-50"
            >
              <FolderOpen className="h-4 w-4" /> Buka Bucket
            </Link>
            <Link
              to="/files"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20"
            >
              <Files className="h-4 w-4" /> Semua File
            </Link>
          </div>
        </div>
      </section>

      {/* Statistik */}
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4" aria-label="Statistik penyimpanan">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <article key={card.label} className="card card-hover p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">{card.label}</p>
                  <p className="mt-2.5 text-[26px] font-extrabold leading-none tracking-tight text-slate-900 dark:text-white">
                    {card.value}
                  </p>
                </div>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconWrap}`}>
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-4 border-t border-slate-100 pt-3 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                {card.detail}
              </p>
            </article>
          );
        })}
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {/* Recent Files */}
          <section className="card overflow-hidden">
            <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6">
              <div>
                <h3 className="section-title">Recent Files</h3>
                <p className="section-subtitle">Dokumen yang terakhir diunggah ke penyimpanan.</p>
              </div>
              <Link to="/recent" className="btn-ghost shrink-0 !px-3 !py-2 !text-xs">
                Lihat semua <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-4">
              {stats.recentFiles.length === 0 ? (
                <div className="px-5 pb-5 sm:px-6">
                  <EmptyState
                    compact
                    icon={Files}
                    title="Belum ada file"
                    description="Unggah dokumen pertama Anda melalui salah satu bucket."
                    action={
                      <Link to="/buckets" className="btn-primary">
                        <FolderOpen className="h-4 w-4" /> Pilih Bucket
                      </Link>
                    }
                  />
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stats.recentFiles.map((file) => (
                    <li key={file.id} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50/70 sm:px-6 dark:hover:bg-slate-800/40">
                      <FileIcon type={file.fileType} />
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setPreviewFile(file)}
                          className="block max-w-full truncate text-left text-sm font-semibold text-slate-900 transition hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-300"
                          title={`Preview ${file.fileName}`}
                        >
                          {file.fileName}
                        </button>
                        <p className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">
                          {file.bucketName} / {file.folderPath || 'Root bucket'}
                        </p>
                      </div>
                      <div className="hidden shrink-0 text-right sm:block">
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{formatBytes(file.fileSize)}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">{formatDate(file.createdAt)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button type="button" className="icon-btn" onClick={() => setPreviewFile(file)} title="Preview" aria-label={`Preview ${file.fileName}`}>
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => void handleDownload(file)}
                          disabled={downloadingId === file.id}
                          title="Download"
                          aria-label={`Download ${file.fileName}`}
                        >
                          {downloadingId === file.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Bucket Overview */}
          <section className="card overflow-hidden">
            <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6">
              <div>
                <h3 className="section-title">Bucket Overview</h3>
                <p className="section-subtitle">Ringkasan isi dan kapasitas setiap bucket.</p>
              </div>
              <Link to="/buckets" className="btn-ghost shrink-0 !px-3 !py-2 !text-xs">
                Kelola <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {stats.bucketOverview.map((bucket) => {
                const share = stats.totalStorageUsed > 0 ? (bucket.totalSize / stats.totalStorageUsed) * 100 : 0;
                return (
                  <div key={bucket.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-6">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300">
                        <Database className="h-[18px] w-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">{bucket.name}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">{bucket.description || 'Tanpa deskripsi'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-5 sm:w-[300px] sm:shrink-0">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          <span>
                            {bucket.fileCount} file • {bucket.folderCount} folder
                          </span>
                          <span className="font-bold text-slate-700 dark:text-slate-200">{formatBytes(bucket.totalSize)}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-teal-500"
                            style={{ width: `${bucket.totalSize > 0 ? Math.max(share, 3) : 0}%` }}
                          />
                        </div>
                      </div>
                      <Link
                        to={`/buckets/${bucket.id}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-teal-700 transition hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/40"
                      >
                        Open <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          {/* Storage Usage */}
          <section className="card p-5 sm:p-6">
            <h3 className="section-title">Storage Usage</h3>
            <p className="section-subtitle">Pemakaian kapasitas cloud storage.</p>

            <div className="mt-6 flex flex-col items-center gap-3">
              <div
                className="relative flex h-40 w-40 items-center justify-center rounded-full"
                style={{
                  background:
                    storagePercent > 0
                      ? `conic-gradient(#0d9488 0 ${storagePercent}%, #e2e8f0 ${storagePercent}% 100%)`
                      : '#e2e8f0',
                }}
                role="img"
                aria-label={`Kapasitas terpakai ${storagePercent.toFixed(1)} persen`}
              >
                <div className="flex h-[118px] w-[118px] flex-col items-center justify-center rounded-full bg-white shadow-inner dark:bg-slate-900">
                  <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {storagePercent.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%
                  </span>
                  <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Terpakai</span>
                </div>
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="font-bold text-slate-800 dark:text-slate-200">{formatBytes(stats.totalStorageUsed)}</span> dari{' '}
                {formatBytes(stats.quotaBytes)}
              </p>
            </div>

            <div className="mt-6 space-y-3.5">
              {stats.storageByType.map((item) => {
                const colors = FILE_TYPE_COLORS[item.type];
                const share = stats.totalStorageUsed > 0 ? (item.size / stats.totalStorageUsed) * 100 : 0;
                return (
                  <div key={item.type}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                        <span className={`h-2 w-2 rounded-full ${colors.dot}`} />
                        {FILE_TYPE_LABELS[item.type]}
                        <span className="font-normal text-slate-400">({item.count} file)</span>
                      </span>
                      <span className="font-bold text-slate-600 dark:text-slate-300">{formatBytes(item.size)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className={`h-full rounded-full ${colors.bar}`} style={{ width: `${item.size > 0 ? Math.max(share, 2) : 0}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Recent Activity */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="section-title">Aktivitas Terbaru</h3>
                <p className="section-subtitle">Jejak perubahan terakhir di workspace.</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Clock3 className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3">
              <ActivityList items={stats.recentActivity} emptyText="Belum ada aktivitas tercatat." />
            </div>
          </section>
        </div>
      </div>

      <FilePreviewModal open={previewFile !== null} file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
}
