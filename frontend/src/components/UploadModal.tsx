import { useEffect, useRef, useState, type DragEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Trash2, UploadCloud, X } from 'lucide-react';
import { getErrorMessage, uploadFile } from '../lib/api';
import { extensionOf, formatBytes } from '../lib/format';
import { validateUploadFile } from '../lib/validation';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { FileType, FolderTreeItem } from '../types';
import { FileIcon } from './FileIcon';
import { Modal } from './Modal';

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  bucketId: string;
  bucketName: string;
  initialFolderId: string | null;
  folderTree: FolderTreeItem[];
  initialFiles?: File[];
  onUploaded: () => Promise<void> | void;
}

interface QueueItem {
  id: string;
  file: File;
  error: string | null;
  progress: number;
  done: boolean;
}

function toFileType(fileName: string): FileType {
  const ext = extensionOf(fileName);
  return ext === 'docx' || ext === 'xlsx' || ext === 'jpg' ? ext : 'pdf';
}

function makeQueueItem(file: File, maxFileSizeMb: number): QueueItem {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    file,
    error: validateUploadFile(file, maxFileSizeMb),
    progress: 0,
    done: false,
  };
}

export function UploadModal({
  open,
  onClose,
  bucketId,
  bucketName,
  initialFolderId,
  folderTree,
  initialFiles = [],
  onUploaded,
}: UploadModalProps) {
  const toast = useToast();
  const { health } = useWorkspace();
  const maxFileSizeMb = health?.maxFileSizeMb ?? 20;
  const [selectedFolderId, setSelectedFolderId] = useState(initialFolderId ?? '');
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedFolderId(initialFolderId ?? '');
    setQueue(initialFiles.map((file) => makeQueueItem(file, maxFileSizeMb)));
    setDragActive(false);
    setUploading(false);
    // initialFiles sengaja hanya dibaca saat modal dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFolderId]);

  const addFiles = (fileList: File[]) => {
    if (uploading || fileList.length === 0) return;
    setQueue((previous) => [...previous, ...fileList.map((file) => makeQueueItem(file, maxFileSizeMb))]);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    addFiles(Array.from(event.dataTransfer.files));
  };

  const removeItem = (id: string) => {
    if (uploading) return;
    setQueue((previous) => previous.filter((item) => item.id !== id));
  };

  const handleClose = () => {
    if (uploading) return;
    onClose();
  };

  const pendingItems = queue.filter((item) => !item.error && !item.done);
  const doneCount = queue.filter((item) => item.done).length;
  const overallProgress =
    queue.length === 0
      ? 0
      : Math.round(queue.reduce((sum, item) => sum + (item.done ? 100 : item.error ? 0 : item.progress), 0) / queue.length);

  const handleUpload = async () => {
    if (pendingItems.length === 0 || uploading) return;
    setUploading(true);
    let success = 0;
    let failed = 0;

    for (const item of pendingItems) {
      setQueue((previous) => previous.map((entry) => (entry.id === item.id ? { ...entry, progress: 0, error: null } : entry)));
      try {
        await uploadFile(item.file, bucketId, selectedFolderId || null, (percent) => {
          setQueue((previous) => previous.map((entry) => (entry.id === item.id ? { ...entry, progress: percent } : entry)));
        });
        success += 1;
        setQueue((previous) =>
          previous.map((entry) => (entry.id === item.id ? { ...entry, progress: 100, done: true, error: null } : entry)),
        );
      } catch (caught) {
        failed += 1;
        const message = getErrorMessage(caught);
        setQueue((previous) =>
          previous.map((entry) => (entry.id === item.id ? { ...entry, error: message } : entry)),
        );
      }
    }

    try {
      if (success > 0) await onUploaded();
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    }

    if (failed === 0) {
      toast.success(`${success} file berhasil diunggah ke ${bucketName}.`);
      setUploading(false);
      onClose();
      return;
    }

    setQueue((previous) => previous.filter((entry) => !entry.done));
    toast.error(`${failed} file gagal diunggah. Periksa pesan pada daftar file.`);
    if (success > 0) toast.success(`${success} file berhasil diunggah.`);
    setUploading(false);
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Upload File"
      description={
        <>
          Tujuan: <span className="font-semibold text-slate-700 dark:text-slate-200">{bucketName}</span>
        </>
      }
      size="lg"
      closeDisabled={uploading}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={handleClose} disabled={uploading}>
            Batal
          </button>
          <button type="button" className="btn-primary" onClick={handleUpload} disabled={uploading || pendingItems.length === 0}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
            {uploading ? 'Mengunggah…' : `Upload ${pendingItems.length > 0 ? pendingItems.length : ''} File`}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="upload-folder">
            Folder tujuan
          </label>
          <select
            id="upload-folder"
            className="input"
            value={selectedFolderId}
            onChange={(event) => setSelectedFolderId(event.target.value)}
            disabled={uploading}
          >
            <option value="">Root bucket (tanpa folder)</option>
            {folderTree.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.path}
              </option>
            ))}
          </select>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            if (!uploading) inputRef.current?.click();
          }}
          onKeyDown={(event) => {
            if ((event.key === 'Enter' || event.key === ' ') && !uploading) {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            if (!uploading) setDragActive(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            if (event.currentTarget === event.target) setDragActive(false);
          }}
          onDrop={handleDrop}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center outline-none transition focus-visible:ring-4 focus-visible:ring-teal-500/15 ${
            dragActive
              ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40'
              : 'border-slate-200 bg-slate-50/60 hover:border-teal-300 hover:bg-teal-50/40 dark:border-slate-700 dark:bg-slate-950/40 dark:hover:border-teal-700 dark:hover:bg-teal-950/20'
          } ${uploading ? 'pointer-events-none opacity-60' : ''}`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-soft">
            <UploadCloud className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">
            {dragActive ? 'Lepaskan file di sini' : 'Tarik & lepas file di sini'}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            atau <span className="font-semibold text-teal-700 underline decoration-teal-300 underline-offset-2 dark:text-teal-300">klik untuk memilih file</span>
          </p>
          <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
            PDF, DOCX, XLSX, JPG • Maksimal {maxFileSizeMb} MB per file
          </p>
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            multiple
            accept=".pdf,.docx,.xlsx,.jpg,.jpeg"
            onChange={(event) => {
              addFiles(Array.from(event.target.files ?? []));
              event.target.value = '';
            }}
          />
        </div>

        {queue.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/40">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Daftar file <span className="ml-1 font-medium text-slate-400">({queue.length})</span>
              </p>
              {uploading && (
                <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                  {doneCount}/{queue.length} selesai • {overallProgress}%
                </p>
              )}
            </div>
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {queue.map((item) => (
                <li key={item.id} className="flex items-start gap-3 px-4 py-3">
                  <FileIcon type={toFileType(item.file.name)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100" title={item.file.name}>
                        {item.file.name}
                      </p>
                      <span className="shrink-0 text-xs text-slate-400">{formatBytes(item.file.size)}</span>
                    </div>
                    {item.error ? (
                      <p className="mt-1 flex items-start gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-300">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        {item.error}
                      </p>
                    ) : item.done ? (
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Tersimpan di penyimpanan
                      </p>
                    ) : uploading ? (
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-teal-500 transition-all duration-200"
                            style={{ width: `${Math.max(item.progress, 4)}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-xs font-semibold text-slate-500 dark:text-slate-400">{item.progress}%</span>
                      </div>
                    ) : (
                      <p className="mt-0.5 text-xs text-slate-400">Siap diunggah</p>
                    )}
                  </div>
                  {!uploading && !item.done && (
                    <button
                      type="button"
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Hapus ${item.file.name} dari daftar`}
                    >
                      {item.error ? <X className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="text-xs leading-relaxed text-slate-400 dark:text-slate-500">
          File divalidasi berdasarkan format, ukuran, dan isi file sebelum disimpan ke{' '}
          {health?.mode === 'supabase' ? 'Supabase Storage (bucket privat)' : 'penyimpanan lokal mode demo'}. Metadata file
          dicatat di database.
        </p>
      </div>
    </Modal>
  );
}
