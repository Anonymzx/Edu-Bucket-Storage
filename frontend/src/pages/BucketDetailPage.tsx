import { Fragment, useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  Database,
  FolderOpen,
  FolderPlus,
  Loader2,
  PencilLine,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { ApiError, api, getErrorMessage } from '../lib/api';
import { formatBytes } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { BucketContents, FolderSummary, FolderTreeItem } from '../types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { FileTable } from '../components/FileTable';
import { Modal } from '../components/Modal';
import { Skeleton } from '../components/Skeleton';
import { UploadModal } from '../components/UploadModal';

export function BucketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const folderId = searchParams.get('folder');
  const toast = useToast();
  const { refresh: refreshWorkspace } = useWorkspace();

  const [data, setData] = useState<BucketContents | null>(null);
  const [folderTree, setFolderTree] = useState<FolderTreeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<FolderSummary | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FolderSummary | null>(null);
  const [folderBusy, setFolderBusy] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const dragCounter = useRef(0);

  const load = useCallback(
    async (silent = false) => {
      if (!id) return;
      if (!silent) setLoading(true);
      try {
        const query = folderId ? `?folderId=${encodeURIComponent(folderId)}` : '';
        const [contents, tree] = await Promise.all([
          api.get<BucketContents>(`/buckets/${id}/contents${query}`),
          api.get<{ items: FolderTreeItem[] }>(`/buckets/${id}/folder-tree`),
        ]);
        setData(contents);
        setFolderTree(tree.items);
        setError(null);
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 404 && folderId) {
          toast.info('Folder tidak ditemukan. Kembali ke root bucket.');
          setSearchParams({}, { replace: true });
          return;
        }
        setError(getErrorMessage(caught));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id, folderId, setSearchParams, toast],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const refreshAll = useCallback(async () => {
    await Promise.all([load(true), refreshWorkspace()]);
  }, [load, refreshWorkspace]);

  const goFolder = (nextFolderId: string | null) => {
    if (nextFolderId) setSearchParams({ folder: nextFolderId });
    else setSearchParams({});
  };

  const openUpload = (files: File[] = []) => {
    setUploadFiles(files);
    setUploadOpen(true);
  };

  const closeUpload = () => {
    setUploadOpen(false);
    setUploadFiles([]);
  };

  // Drag & drop file dari mana saja di halaman bucket
  const isFileDrag = (event: DragEvent<HTMLDivElement>) => Array.from(event.dataTransfer.types ?? []).includes('Files');

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event) || uploadOpen) return;
    event.preventDefault();
    dragCounter.current += 1;
    setDragging(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event) || uploadOpen) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragCounter.current = Math.max(0, dragCounter.current - 1);
    if (dragCounter.current === 0) setDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragCounter.current = 0;
    setDragging(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length > 0) openUpload(files);
  };

  const handleCreateFolder = async (event: FormEvent) => {
    event.preventDefault();
    if (!id || !data) return;
    const name = newFolderName.trim();
    if (!name) {
      toast.error('Nama folder wajib diisi.');
      return;
    }
    setFolderBusy(true);
    try {
      await api.post('/folders', { bucketId: id, parentFolderId: data.folder?.id ?? null, name });
      toast.success(`Folder ${name} berhasil dibuat.`);
      setCreateFolderOpen(false);
      setNewFolderName('');
      await refreshAll();
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setFolderBusy(false);
    }
  };

  const handleRenameFolder = async (event: FormEvent) => {
    event.preventDefault();
    if (!renameTarget) return;
    const name = renameValue.trim();
    if (!name) {
      toast.error('Nama folder wajib diisi.');
      return;
    }
    setFolderBusy(true);
    try {
      await api.patch(`/folders/${renameTarget.id}`, { name });
      toast.success('Nama folder berhasil diperbarui.');
      setRenameTarget(null);
      await refreshAll();
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setFolderBusy(false);
    }
  };

  const handleDeleteFolder = async () => {
    if (!deleteTarget) return;
    setFolderBusy(true);
    try {
      const result = await api.delete<{ folderName: string; deletedFiles: number }>(`/folders/${deleteTarget.id}`);
      toast.success(`Folder ${result.folderName} dihapus${result.deletedFiles > 0 ? ` beserta ${result.deletedFiles} file` : ''}.`);
      setDeleteTarget(null);
      await refreshAll();
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setFolderBusy(false);
    }
  };

  if (!id) return null;

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="card p-6">
          <Skeleton className="h-4 w-64" />
          <div className="mt-6 flex items-center gap-4">
            <Skeleton className="h-12 w-12 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-56" />
              <Skeleton className="h-3.5 w-80 max-w-full" />
            </div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="card p-6">
          <Skeleton className="h-5 w-32" />
          <div className="mt-6 space-y-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <EmptyState
        icon={Server}
        title="Bucket tidak dapat dibuka"
        description={error}
        action={
          <>
            <button type="button" className="btn-primary" onClick={() => void load()}>
              <RefreshCw className="h-4 w-4" /> Coba Lagi
            </button>
            <Link to="/buckets" className="btn-secondary">
              Kembali ke My Buckets
            </Link>
          </>
        }
      />
    );
  }

  if (!data) return null;
  const { bucket, folder, breadcrumbs, folders, files } = data;
  const isEmpty = folders.length === 0 && files.length === 0;
  const locationLabel = folder ? `${bucket.name} / ${breadcrumbs.map((item) => item.name).join(' / ')}` : bucket.name;

  return (
    <div
      className="space-y-6"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-teal-950/45 p-6 backdrop-blur-sm">
          <div className="flex max-w-md flex-col items-center rounded-3xl border-2 border-dashed border-teal-300 bg-white/95 px-8 py-10 text-center shadow-2xl dark:bg-slate-900/95">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-soft">
              <UploadCloud className="h-6 w-6" />
            </span>
            <p className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">Lepaskan file untuk mengunggah</p>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">Tujuan: {locationLabel}</p>
          </div>
        </div>
      )}

      {/* Header bucket + breadcrumb */}
      <section className="card p-5 sm:p-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm">
          <Link to="/buckets" className="rounded-md px-1.5 py-0.5 font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-300">
            My Buckets
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-slate-600" />
          <button
            type="button"
            onClick={() => goFolder(null)}
            className={`rounded-md px-1.5 py-0.5 transition ${
              !folder
                ? 'font-bold text-slate-900 dark:text-white'
                : 'font-semibold text-slate-500 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-300'
            }`}
          >
            {bucket.name}
          </button>
          {breadcrumbs.map((crumb, index) => {
            const current = index === breadcrumbs.length - 1;
            return (
              <Fragment key={crumb.id}>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-slate-600" />
                <button
                  type="button"
                  onClick={() => goFolder(crumb.id)}
                  aria-current={current ? 'page' : undefined}
                  className={`max-w-[200px] truncate rounded-md px-1.5 py-0.5 transition ${
                    current
                      ? 'font-bold text-slate-900 dark:text-white'
                      : 'font-semibold text-slate-500 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-300'
                  }`}
                >
                  {crumb.name}
                </button>
              </Fragment>
            );
          })}
        </nav>

        <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-soft">
              <Database className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="break-all text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{bucket.name}</h2>
                {bucket.isProtected && (
                  <span className="badge bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900/60">
                    <ShieldCheck className="h-3 w-3" /> Dilindungi
                  </span>
                )}
              </div>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                {bucket.description || 'Belum ada deskripsi untuk bucket ini.'}
              </p>
              <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-400 dark:text-slate-500">
                <span>{bucket.fileCount} file</span>
                <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                <span>{bucket.folderCount} folder</span>
                <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                <span>{formatBytes(bucket.totalSize)} terpakai</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary" onClick={() => { setNewFolderName(''); setCreateFolderOpen(true); }}>
              <FolderPlus className="h-4 w-4" /> Folder Baru
            </button>
            <button type="button" className="btn-primary" onClick={() => openUpload([])}>
              <UploadCloud className="h-4 w-4" /> Upload File
            </button>
          </div>
        </div>
      </section>

      {isEmpty ? (
        <EmptyState
          icon={FolderOpen}
          title={folder ? 'Folder ini masih kosong' : 'Bucket ini masih kosong'}
          description={
            folder
              ? 'Unggah file ke folder ini atau buat subfolder untuk merapikan dokumen.'
              : 'Mulai dengan membuat folder atau mengunggah dokumen langsung ke root bucket. Tarik & lepas file ke area ini juga bisa.'
          }
          action={
            <>
              <button type="button" className="btn-primary" onClick={() => openUpload([])}>
                <UploadCloud className="h-4 w-4" /> Upload File
              </button>
              <button type="button" className="btn-secondary" onClick={() => { setNewFolderName(''); setCreateFolderOpen(true); }}>
                <FolderPlus className="h-4 w-4" /> Folder Baru
              </button>
            </>
          }
        />
      ) : (
        <>
          {folders.length > 0 && (
            <section aria-label="Daftar folder">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Folder <span className="ml-1 font-semibold text-slate-400">({folders.length})</span>
                </h3>
                <p className="hidden text-xs text-slate-400 sm:block">Klik folder untuk membuka • gunakan ikon pensil / tempat sampah untuk mengelola</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {folders.map((item) => (
                  <div key={item.id} className="card card-hover group relative">
                    <button
                      type="button"
                      onClick={() => goFolder(item.id)}
                      className="flex w-full items-start gap-3 rounded-2xl p-4 pr-16 text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/15"
                      aria-label={`Buka folder ${item.name}`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-500 ring-1 ring-amber-100 transition group-hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900/60">
                        <FolderOpen className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-sm font-bold leading-snug text-slate-900 dark:text-slate-100" title={item.name}>
                          {item.name}
                        </span>
                        <span className="mt-1 block text-xs text-slate-400 dark:text-slate-500">
                          {item.fileCount} file • {item.folderCount} subfolder
                        </span>
                        <span className="mt-0.5 block text-[11px] font-semibold text-slate-400 dark:text-slate-500">{formatBytes(item.totalSize)}</span>
                      </span>
                    </button>
                    <div className="absolute right-2.5 top-3 flex items-center gap-0.5">
                      <button
                        type="button"
                        className="icon-btn !h-8 !w-8"
                        title={`Ganti nama folder ${item.name}`}
                        aria-label={`Ganti nama folder ${item.name}`}
                        onClick={() => {
                          setRenameTarget(item);
                          setRenameValue(item.name);
                        }}
                      >
                        <PencilLine className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn !h-8 !w-8 hover:!bg-rose-50 hover:!text-rose-600 dark:hover:!bg-rose-950/40"
                        title={`Hapus folder ${item.name}`}
                        aria-label={`Hapus folder ${item.name}`}
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="card overflow-hidden" aria-label="Daftar file">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 sm:px-6">
              <div>
                <h3 className="section-title">
                  File <span className="ml-1 text-sm font-semibold text-slate-400">({data.totalFiles})</span>
                </h3>
                <p className="section-subtitle">
                  Lokasi: <span className="font-semibold text-slate-600 dark:text-slate-300">{breadcrumbs.length > 0 ? breadcrumbs.map((item) => item.name).join(' / ') : 'Root bucket'}</span>
                </p>
              </div>
              <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400 sm:inline-flex">
                Tarik & lepas file ke halaman ini untuk upload cepat
              </span>
            </div>
            {files.length === 0 ? (
              <div className="px-5 pb-5 sm:px-6">
                <EmptyState
                  compact
                  icon={UploadCloud}
                  title="Belum ada file di lokasi ini"
                  description="File yang Anda unggah akan muncul di sini beserta aksi preview, download, rename, move, dan delete."
                  action={
                    <button type="button" className="btn-primary" onClick={() => openUpload([])}>
                      <UploadCloud className="h-4 w-4" /> Upload File
                    </button>
                  }
                />
              </div>
            ) : (
              <FileTable files={files} onChanged={refreshAll} showLocation={false} />
            )}
          </section>
        </>
      )}

      {/* Modal buat folder */}
      <Modal
        open={createFolderOpen}
        onClose={() => {
          if (!folderBusy) setCreateFolderOpen(false);
        }}
        title="Folder Baru"
        description={`Lokasi: ${locationLabel}`}
        size="sm"
        closeDisabled={folderBusy}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setCreateFolderOpen(false)} disabled={folderBusy}>
              Batal
            </button>
            <button type="submit" form="create-folder-form" className="btn-primary" disabled={folderBusy || !newFolderName.trim()}>
              {folderBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderPlus className="h-4 w-4" />}
              Buat Folder
            </button>
          </>
        }
      >
        <form id="create-folder-form" onSubmit={handleCreateFolder} className="space-y-3">
          <div>
            <label className="label" htmlFor="new-folder-name">
              Nama folder
            </label>
            <input
              id="new-folder-name"
              className="input"
              value={newFolderName}
              onChange={(event) => setNewFolderName(event.target.value)}
              placeholder="Contoh: Tugas_Akhir"
              maxLength={80}
              autoFocus
            />
          </div>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Folder dibuat di dalam <span className="font-semibold">{locationLabel}</span>. Karakter \ / : * ? &quot; &lt; &gt; | tidak
            diperbolehkan.
          </p>
        </form>
      </Modal>

      {/* Modal rename folder */}
      <Modal
        open={renameTarget !== null}
        onClose={() => {
          if (!folderBusy) setRenameTarget(null);
        }}
        title="Ganti Nama Folder"
        description={renameTarget ? `Mengganti nama folder ${renameTarget.name}` : undefined}
        size="sm"
        closeDisabled={folderBusy}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setRenameTarget(null)} disabled={folderBusy}>
              Batal
            </button>
            <button type="submit" form="rename-folder-form" className="btn-primary" disabled={folderBusy || !renameValue.trim()}>
              {folderBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Nama
            </button>
          </>
        }
      >
        <form id="rename-folder-form" onSubmit={handleRenameFolder} className="space-y-3">
          <div>
            <label className="label" htmlFor="rename-folder-name">
              Nama folder baru
            </label>
            <input
              id="rename-folder-name"
              className="input"
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              maxLength={80}
              autoFocus
            />
          </div>
          <p className="rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-500 dark:bg-slate-950/50 dark:text-slate-400">
            Path objek di cloud storage untuk semua file di dalam folder ini (termasuk subfolder) ikut diperbarui otomatis.
          </p>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!folderBusy) setDeleteTarget(null);
        }}
        onConfirm={handleDeleteFolder}
        loading={folderBusy}
        title="Hapus folder ini?"
        confirmLabel="Hapus Folder"
        description={
          deleteTarget ? (
            <>
              <p>
                Folder <span className="font-bold text-slate-800 dark:text-slate-100">{deleteTarget.name}</span> akan dihapus
                permanen dari bucket <span className="font-semibold">{bucket.name}</span>.
              </p>
              <p className="mt-2">
                Seluruh subfolder dan file di dalamnya juga dihapus, termasuk objek terkait di cloud storage. Tindakan ini tidak
                dapat dibatalkan.
              </p>
            </>
          ) : null
        }
      />

      <UploadModal
        open={uploadOpen}
        onClose={closeUpload}
        bucketId={bucket.id}
        bucketName={bucket.name}
        initialFolderId={folder?.id ?? null}
        folderTree={folderTree}
        initialFiles={uploadFiles}
        onUploaded={refreshAll}
      />
    </div>
  );
}
