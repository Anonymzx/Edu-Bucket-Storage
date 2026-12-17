import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, Info, RefreshCw, Trash2 } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { FILE_TYPE_LABELS, formatBytes, formatDateTime, timeAgo } from '../lib/format';
import type { ActivityLog, FileType, TrashMetadata } from '../types';
import { EmptyState } from '../components/EmptyState';
import { FileIcon } from '../components/FileIcon';
import { TableSkeleton } from '../components/Skeleton';

const VALID_TYPES: FileType[] = ['pdf', 'docx', 'xlsx', 'jpg'];

export function TrashPage() {
  const [items, setItems] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get<{ items: ActivityLog[] }>('/trash?limit=50');
      setItems(response.items);
      setError(null);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
            <Trash2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Riwayat Penghapusan Permanen</h2>
            <p className="mt-0.5 max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Sesuai kebijakan penyimpanan, file yang dihapus langsung dibersihkan dari bucket dan cloud storage. Daftar ini
              menampilkan jejak penghapusan dari activity log.
            </p>
          </div>
        </div>
        <button type="button" className="btn-secondary shrink-0" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Muat Ulang
        </button>
      </section>

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3.5 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="leading-relaxed">
          File di tempat sampah tidak dapat dipulihkan dari aplikasi ini. Untuk mengembalikan dokumen, unggah ulang file asli
          dari perangkat Anda.
        </p>
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <div>
            <h3 className="section-title">File Terhapus</h3>
            <p className="section-subtitle">
              {loading ? 'Memuat riwayat…' : `${items.length} file tercatat pernah dihapus permanen`}
            </p>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : error ? (
          <div className="px-5 pb-5 sm:px-6">
            <EmptyState
              compact
              icon={RefreshCw}
              title="Gagal memuat riwayat"
              description={error}
              action={
                <button type="button" className="btn-primary" onClick={() => void load()}>
                  Coba Lagi
                </button>
              }
            />
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 pb-5 sm:px-6">
            <EmptyState
              compact
              icon={Trash2}
              title="Belum ada file yang dihapus"
              description="Saat Anda menghapus file dari bucket, jejaknya akan tercatat di halaman ini."
              action={
                <Link to="/buckets" className="btn-primary">
                  <FolderOpen className="h-4 w-4" /> Buka My Buckets
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead className="bg-slate-50/80 dark:bg-slate-950/40">
                <tr>
                  <th className="table-th">Nama File</th>
                  <th className="table-th">Jenis</th>
                  <th className="table-th">Lokasi Terakhir</th>
                  <th className="table-th">Ukuran</th>
                  <th className="table-th">Waktu Dihapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => {
                  const meta = item.metadata as TrashMetadata;
                  const type: FileType = VALID_TYPES.includes(meta.fileType as FileType) ? (meta.fileType as FileType) : 'pdf';
                  const fileName = meta.fileName || 'File tanpa nama';
                  return (
                    <tr key={item.id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="table-td">
                        <div className="flex items-center gap-3">
                          <FileIcon type={type} />
                          <p className="max-w-[280px] truncate font-semibold text-slate-900 dark:text-slate-100" title={fileName}>
                            {fileName}
                          </p>
                        </div>
                      </td>
                      <td className="table-td">
                        <span className="badge bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {FILE_TYPE_LABELS[type]}
                        </span>
                      </td>
                      <td className="table-td">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">{meta.bucketName || '—'}</p>
                        <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{meta.folderPath || 'Root bucket'}</p>
                      </td>
                      <td className="table-td whitespace-nowrap font-medium text-slate-700 dark:text-slate-200">
                        {typeof meta.fileSize === 'number' ? formatBytes(meta.fileSize) : '—'}
                      </td>
                      <td className="table-td whitespace-nowrap">
                        <p>{formatDateTime(item.createdAt)}</p>
                        <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{timeAgo(item.createdAt)}</p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
