import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Database,
  Files,
  FolderOpen,
  FolderTree,
  HardDrive,
  Lock,
  Plus,
  RefreshCw,
  Search,
  SearchX,
  Server,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { formatBytes, formatDate } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { Bucket } from '../types';
import { CardGridSkeleton } from '../components/Skeleton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CreateBucketModal } from '../components/CreateBucketModal';
import { EmptyState } from '../components/EmptyState';

export function BucketsPage() {
  const { buckets, loading, error, refresh } = useWorkspace();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Bucket | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return buckets;
    return buckets.filter((bucket) => `${bucket.name} ${bucket.description}`.toLowerCase().includes(query));
  }, [buckets, search]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/buckets/${deleteTarget.id}`);
      toast.success(`Bucket ${deleteTarget.name} beserta isinya berhasil dihapus.`);
      setDeleteTarget(null);
      await refresh();
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  const initialLoading = loading && buckets.length === 0;

  return (
    <div className="space-y-6">
      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Daftar Bucket</h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {buckets.length} bucket tersedia • {buckets.filter((bucket) => bucket.isProtected).length} bucket inti dilindungi sistem
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari bucket…"
              aria-label="Cari bucket"
              className="input !pl-10"
            />
          </div>
          <button type="button" className="btn-primary shrink-0" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Bucket Baru
          </button>
        </div>
      </div>

      {initialLoading ? (
        <CardGridSkeleton count={6} />
      ) : error && buckets.length === 0 ? (
        <EmptyState
          icon={Server}
          title="Daftar bucket gagal dimuat"
          description={error}
          action={
            <button type="button" className="btn-primary" onClick={() => void refresh()}>
              <RefreshCw className="h-4 w-4" /> Coba Lagi
            </button>
          }
        />
      ) : buckets.length === 0 ? (
        <EmptyState
          icon={Database}
          title="Belum ada bucket"
          description="Buat bucket pertama untuk mulai mengorganisasi dokumen akademik."
          action={
            <button type="button" className="btn-primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Tambah Bucket
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Bucket tidak ditemukan"
          description={`Tidak ada bucket yang cocok dengan kata kunci "${search}".`}
          action={
            <button type="button" className="btn-secondary" onClick={() => setSearch('')}>
              Hapus Pencarian
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((bucket) => (
            <article key={bucket.id} className="card card-hover flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-soft">
                  <Database className="h-5 w-5" />
                </span>
                {bucket.isProtected ? (
                  <span className="badge bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900/60">
                    <ShieldCheck className="h-3 w-3" /> Bucket Inti
                  </span>
                ) : (
                  <span className="badge bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">Custom</span>
                )}
              </div>

              <div className="mt-4 min-w-0 flex-1">
                <h3 className="truncate text-base font-extrabold tracking-tight text-slate-900 dark:text-white" title={bucket.name}>
                  {bucket.name}
                </h3>
                <p className="mt-1.5 line-clamp-2 min-h-[40px] text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  {bucket.description || 'Belum ada deskripsi untuk bucket ini.'}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-100 dark:bg-slate-950/50 dark:ring-slate-800">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Files className="h-3 w-3" /> File
                  </p>
                  <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">{bucket.fileCount}</p>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-100 dark:bg-slate-950/50 dark:ring-slate-800">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <FolderTree className="h-3 w-3" /> Folder
                  </p>
                  <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">{bucket.folderCount}</p>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-100 dark:bg-slate-950/50 dark:ring-slate-800">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <HardDrive className="h-3 w-3" /> Ukuran
                  </p>
                  <p className="mt-1 truncate text-sm font-extrabold text-slate-900 dark:text-white" title={formatBytes(bucket.totalSize)}>
                    {formatBytes(bucket.totalSize)}
                  </p>
                </div>
              </div>

              <p className="mt-3.5 flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
                <CalendarDays className="h-3.5 w-3.5" /> Dibuat {formatDate(bucket.createdAt)}
              </p>

              <div className="mt-5 flex items-center gap-2">
                <Link to={`/buckets/${bucket.id}`} className="btn-primary flex-1">
                  <FolderOpen className="h-4 w-4" /> Open
                </Link>
                <button
                  type="button"
                  className="btn-danger-soft !px-3"
                  onClick={() => setDeleteTarget(bucket)}
                  disabled={bucket.isProtected}
                  title={bucket.isProtected ? 'Bucket inti dilindungi dan tidak dapat dihapus.' : `Hapus ${bucket.name}`}
                  aria-label={bucket.isProtected ? 'Bucket inti dilindungi' : `Hapus bucket ${bucket.name}`}
                >
                  {bucket.isProtected ? <Lock className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                  <span>{bucket.isProtected ? 'Dilindungi' : 'Delete'}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <CreateBucketModal open={createOpen} onClose={() => setCreateOpen(false)} />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleDelete}
        loading={deleting}
        title="Hapus bucket ini?"
        confirmLabel="Hapus Bucket"
        description={
          deleteTarget ? (
            <>
              <p>
                Bucket <span className="font-bold text-slate-800 dark:text-slate-100">{deleteTarget.name}</span> akan dihapus
                permanen.
              </p>
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                Seluruh <span className="font-bold">{deleteTarget.folderCount} folder</span> dan{' '}
                <span className="font-bold">{deleteTarget.fileCount} file</span> ({formatBytes(deleteTarget.totalSize)}) di dalamnya
                juga akan dihapus, termasuk objek di cloud storage. Tindakan ini tidak dapat dibatalkan.
              </div>
            </>
          ) : null
        }
      />
    </div>
  );
}
