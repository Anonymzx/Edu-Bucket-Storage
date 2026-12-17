import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Files, Loader2, RefreshCw, RotateCcw, Search, SearchX } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { useWorkspace } from '../context/WorkspaceContext';
import type { PaginatedFiles } from '../types';
import { EmptyState } from '../components/EmptyState';
import { FileTable } from '../components/FileTable';
import { Pagination } from '../components/Pagination';
import { TableSkeleton } from '../components/Skeleton';

const PAGE_SIZE = 8;

export function FilesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { buckets, refresh: refreshWorkspace } = useWorkspace();

  const q = searchParams.get('q') ?? '';
  const type = searchParams.get('type') ?? '';
  const bucketId = searchParams.get('bucketId') ?? '';
  const sort = searchParams.get('sort') ?? 'date';
  const order = searchParams.get('order') ?? 'desc';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(q);
  const [result, setResult] = useState<PaginatedFiles | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  const fetchFiles = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set('search', q);
    if (type) params.set('type', type);
    if (bucketId) params.set('bucketId', bucketId);
    params.set('sort', sort);
    params.set('order', order);
    params.set('page', String(page));
    params.set('limit', String(PAGE_SIZE));
    try {
      const response = await api.get<PaginatedFiles>(`/files?${params.toString()}`);
      setResult(response);
      setError(null);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [q, type, bucketId, sort, order, page]);

  useEffect(() => {
    void fetchFiles();
  }, [fetchFiles]);

  const updateParams = (patch: Record<string, string | undefined>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    if (resetPage) next.delete('page');
    setSearchParams(next);
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    updateParams({ q: searchInput.trim() || undefined });
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  };

  const hasFilters = Boolean(q || type || bucketId || sort !== 'date' || order !== 'desc');
  const orderOptions =
    sort === 'name'
      ? [
          ['asc', 'A → Z'],
          ['desc', 'Z → A'],
        ]
      : sort === 'size'
        ? [
            ['desc', 'Terbesar dulu'],
            ['asc', 'Terkecil dulu'],
          ]
        : [
            ['desc', 'Terbaru dulu'],
            ['asc', 'Terlama dulu'],
          ];

  const handleChanged = async () => {
    await Promise.all([fetchFiles(), refreshWorkspace()]);
  };

  const selectClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 shadow-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200';

  return (
    <div className="space-y-6">
      <section className="card p-4 sm:p-5">
        <form onSubmit={submitSearch} className="flex flex-col gap-2.5 sm:flex-row" role="search">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Cari berdasarkan nama file, ekstensi (pdf, xlsx), atau nama folder…"
              aria-label="Cari dokumen"
              className="input !pl-10"
            />
          </div>
          <button type="submit" className="btn-primary shrink-0">
            <Search className="h-4 w-4" /> Cari
          </button>
        </form>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto]">
          <div>
            <label htmlFor="filter-type" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Jenis file
            </label>
            <select id="filter-type" value={type} onChange={(event) => updateParams({ type: event.target.value || undefined })} className={selectClass}>
              <option value="">Semua jenis</option>
              <option value="pdf">PDF</option>
              <option value="docx">DOCX</option>
              <option value="xlsx">XLSX</option>
              <option value="jpg">JPG</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-bucket" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Bucket
            </label>
            <select
              id="filter-bucket"
              value={bucketId}
              onChange={(event) => updateParams({ bucketId: event.target.value || undefined })}
              className={selectClass}
            >
              <option value="">Semua bucket</option>
              {buckets.map((bucket) => (
                <option key={bucket.id} value={bucket.id}>
                  {bucket.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-sort" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Urutkan
            </label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(event) => updateParams({ sort: event.target.value === 'date' ? undefined : event.target.value, order: undefined })}
              className={selectClass}
            >
              <option value="date">Tanggal upload</option>
              <option value="name">Nama file</option>
              <option value="size">Ukuran file</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-order" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Arah urutan
            </label>
            <select
              id="filter-order"
              value={order}
              onChange={(event) => updateParams({ order: event.target.value === 'desc' ? undefined : event.target.value })}
              className={selectClass}
            >
              {orderOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button type="button" className="btn-secondary w-full sm:w-auto xl:w-full" onClick={resetFilters} disabled={!hasFilters && !searchInput}>
              <RotateCcw className="h-4 w-4" /> Reset
            </button>
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 sm:px-6">
          <div>
            <h2 className="section-title">{q ? 'Hasil Pencarian' : 'Semua File'}</h2>
            <p className="section-subtitle">
              {loading
                ? 'Mencari dokumen…'
                : `${result?.total ?? 0} file ditemukan${q ? ` untuk "${q}"` : ''}${
                    result && result.total > 0 ? ` • halaman ${result.page} dari ${result.totalPages}` : ''
                  }`}
            </p>
          </div>
          {loading && <Loader2 className="h-5 w-5 animate-spin text-teal-600" />}
        </div>

        {error && !loading ? (
          <div className="px-5 pb-5 sm:px-6">
            <EmptyState
              compact
              icon={RefreshCw}
              title="Gagal memuat daftar file"
              description={error}
              action={
                <button type="button" className="btn-primary" onClick={() => void fetchFiles()}>
                  <RefreshCw className="h-4 w-4" /> Coba Lagi
                </button>
              }
            />
          </div>
        ) : loading ? (
          <TableSkeleton rows={5} />
        ) : !result || result.items.length === 0 ? (
          <div className="px-5 pb-5 sm:px-6">
            <EmptyState
              icon={hasFilters || q ? SearchX : Files}
              title={hasFilters || q ? 'Tidak ada file yang cocok' : 'Belum ada file'}
              description={
                hasFilters || q
                  ? 'Coba kata kunci lain, ubah filter jenis file atau bucket, atau reset pencarian.'
                  : 'Unggah dokumen pertama Anda melalui salah satu bucket.'
              }
              action={
                hasFilters || searchInput ? (
                  <button type="button" className="btn-primary" onClick={resetFilters}>
                    <RotateCcw className="h-4 w-4" /> Reset Pencarian & Filter
                  </button>
                ) : (
                  <Link to="/buckets" className="btn-primary">
                    Pilih Bucket
                  </Link>
                )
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
              onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : undefined }, false)}
            />
          </>
        )}
      </section>
    </div>
  );
}
