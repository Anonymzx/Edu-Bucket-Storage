import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock3, Files, RefreshCw } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { useWorkspace } from '../context/WorkspaceContext';
import type { PaginatedFiles } from '../types';
import { EmptyState } from '../components/EmptyState';
import { FileTable } from '../components/FileTable';
import { Pagination } from '../components/Pagination';
import { TableSkeleton } from '../components/Skeleton';

const PAGE_SIZE = 6;

export function RecentPage() {
  const { refresh: refreshWorkspace } = useWorkspace();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PaginatedFiles | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchFiles = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get<PaginatedFiles>(`/files?recent=1&limit=${PAGE_SIZE}&page=${page}`);
      setResult(response);
      setError(null);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void fetchFiles();
  }, [fetchFiles]);

  const handleChanged = async () => {
    await Promise.all([fetchFiles(), refreshWorkspace()]);
  };

  return (
    <div className="space-y-6">
      <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300">
            <Clock3 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Files</h2>
            <p className="mt-0.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Dokumen yang paling baru diunggah ke seluruh bucket, diurutkan dari tanggal upload terbaru.
            </p>
          </div>
        </div>
        <button type="button" className="btn-secondary shrink-0" onClick={() => void fetchFiles()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Muat Ulang
        </button>
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <div>
            <h3 className="section-title">Daftar File Terbaru</h3>
            <p className="section-subtitle">
              {loading ? 'Memuat…' : `${result?.total ?? 0} file • halaman ${result?.page ?? 1} dari ${result?.totalPages ?? 1}`}
            </p>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={PAGE_SIZE} />
        ) : error && !result ? (
          <div className="px-5 pb-5 sm:px-6">
            <EmptyState
              compact
              icon={RefreshCw}
              title="Gagal memuat file terbaru"
              description={error}
              action={
                <button type="button" className="btn-primary" onClick={() => void fetchFiles()}>
                  Coba Lagi
                </button>
              }
            />
          </div>
        ) : !result || result.items.length === 0 ? (
          <div className="px-5 pb-5 sm:px-6">
            <EmptyState
              compact
              icon={Files}
              title="Belum ada file terbaru"
              description="File yang Anda unggah ke bucket akan muncul di halaman ini."
              action={
                <Link to="/buckets" className="btn-primary">
                  Buka My Buckets
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <FileTable files={result.items} onChanged={handleChanged} showLocation />
            <Pagination
              page={result.page}
              totalPages={result.totalPages}
              total={result.total}
              limit={result.limit}
              onPageChange={setPage}
            />
          </>
        )}
      </section>
    </div>
  );
}
