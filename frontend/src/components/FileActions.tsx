import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Eye,
  FolderInput,
  Loader2,
  MoreHorizontal,
  PencilLine,
  Trash2,
} from 'lucide-react';
import { api, downloadFile, getErrorMessage } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { FileItem, FolderTreeItem } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { FilePreviewModal } from './FilePreviewModal';
import { Modal } from './Modal';

type FileAction = 'preview' | 'rename' | 'move' | 'delete' | null;

interface FileRowActionsProps {
  file: FileItem;
  onChanged: () => Promise<void> | void;
}

export function FileRowActions({ file, onChanged }: FileRowActionsProps) {
  const toast = useToast();
  const { buckets } = useWorkspace();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [action, setAction] = useState<FileAction>(null);
  const [downloading, setDownloading] = useState(false);

  // Rename
  const [renameValue, setRenameValue] = useState(file.fileName);

  // Move
  const [moveBucketId, setMoveBucketId] = useState(file.bucketId);
  const [moveFolderId, setMoveFolderId] = useState<string>(file.folderId ?? '');
  const [folderTree, setFolderTree] = useState<FolderTreeItem[]>([]);
  const [treeLoading, setTreeLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (action !== 'move') return;
    let active = true;
    setTreeLoading(true);
    api
      .get<{ items: FolderTreeItem[] }>(`/buckets/${moveBucketId}/folder-tree`)
      .then((response) => {
        if (active) setFolderTree(response.items);
      })
      .catch((caught) => {
        if (active) {
          setFolderTree([]);
          toast.error(getErrorMessage(caught));
        }
      })
      .finally(() => {
        if (active) setTreeLoading(false);
      });
    return () => {
      active = false;
    };
  }, [action, moveBucketId, toast]);

  const openMenu = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 208;
    const height = 238;
    const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8);
    let top = rect.bottom + 6;
    if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6);
    setMenuPos({ top, left });
    setMenuOpen(true);
  };

  const choose = (next: Exclude<FileAction, null>) => {
    setMenuOpen(false);
    if (next === 'rename') setRenameValue(file.fileName);
    if (next === 'move') {
      setMoveBucketId(file.bucketId);
      setMoveFolderId(file.folderId ?? '');
    }
    setAction(next);
  };

  const handleDownload = async () => {
    setMenuOpen(false);
    setDownloading(true);
    try {
      await downloadFile(file);
      toast.success(`Mengunduh ${file.fileName}.`);
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setDownloading(false);
    }
  };

  const handleRename = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) {
      toast.error('Nama file wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await api.patch(`/files/${file.id}`, { fileName: trimmed });
      toast.success('Nama file berhasil diperbarui.');
      setAction(null);
      await onChanged();
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMove = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api.patch(`/files/${file.id}/move`, {
        bucketId: moveBucketId,
        folderId: moveFolderId ? moveFolderId : null,
      });
      toast.success('File berhasil dipindahkan.');
      setAction(null);
      await onChanged();
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await api.delete(`/files/${file.id}`);
      toast.success(`${file.fileName} dihapus permanen.`);
      setAction(null);
      await onChanged();
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  const moveUnchanged =
    moveBucketId === file.bucketId && (moveFolderId || null) === (file.folderId ?? null);

  return (
    <>
      <div className="flex items-center justify-end gap-0.5">
        <button type="button" className="icon-btn" onClick={() => choose('preview')} title="Preview" aria-label={`Preview ${file.fileName}`}>
          <Eye className="h-4 w-4" />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={handleDownload}
          disabled={downloading}
          title="Download"
          aria-label={`Download ${file.fileName}`}
        >
          {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        </button>
        <button
          ref={buttonRef}
          type="button"
          className="icon-btn"
          onClick={() => (menuOpen ? setMenuOpen(false) : openMenu())}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title="Aksi lainnya"
          aria-label={`Aksi untuk ${file.fileName}`}
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>

      {menuOpen &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[70]" onClick={() => setMenuOpen(false)} aria-hidden="true" />
            <div
              role="menu"
              style={{ top: menuPos.top, left: menuPos.left }}
              className="fixed z-[80] w-52 animate-scale-in rounded-xl border border-slate-200 bg-white p-1.5 shadow-dropdown dark:border-slate-700 dark:bg-slate-900"
            >
              <button type="button" role="menuitem" className="menu-item" onClick={() => choose('preview')}>
                <Eye className="h-4 w-4 text-slate-400" /> Preview
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={handleDownload}>
                <Download className="h-4 w-4 text-slate-400" /> Download
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => choose('rename')}>
                <PencilLine className="h-4 w-4 text-slate-400" /> Rename
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => choose('move')}>
                <FolderInput className="h-4 w-4 text-slate-400" /> Move
              </button>
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <button
                type="button"
                role="menuitem"
                className="menu-item text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                onClick={() => choose('delete')}
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            </div>
          </>,
          document.body,
        )}

      <FilePreviewModal open={action === 'preview'} file={file} onClose={() => setAction(null)} />

      <Modal
        open={action === 'rename'}
        onClose={() => setAction(null)}
        title="Ganti Nama File"
        description={`Ekstensi .${file.fileType} harus tetap sama.`}
        size="sm"
        closeDisabled={submitting}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setAction(null)} disabled={submitting}>
              Batal
            </button>
            <button
              type="submit"
              form="rename-file-form"
              className="btn-primary"
              disabled={submitting || !renameValue.trim()}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Nama
            </button>
          </>
        }
      >
        <form id="rename-file-form" onSubmit={handleRename} className="space-y-3">
          <div>
            <label className="label" htmlFor="rename-file-input">
              Nama file
            </label>
            <input
              id="rename-file-input"
              className="input"
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              maxLength={180}
              autoFocus
            />
          </div>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Jika sudah ada file dengan nama yang sama di folder ini, sistem menambahkan akhiran (1), (2), dan seterusnya.
            Lokasi objek di cloud storage ikut diperbarui.
          </p>
        </form>
      </Modal>

      <Modal
        open={action === 'move'}
        onClose={() => setAction(null)}
        title="Pindahkan File"
        description={file.fileName}
        size="md"
        closeDisabled={submitting}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setAction(null)} disabled={submitting}>
              Batal
            </button>
            <button
              type="submit"
              form="move-file-form"
              className="btn-primary"
              disabled={submitting || treeLoading || moveUnchanged}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Pindahkan
            </button>
          </>
        }
      >
        <form id="move-file-form" onSubmit={handleMove} className="space-y-4">
          <div>
            <label className="label" htmlFor="move-bucket-select">
              Bucket tujuan
            </label>
            <select
              id="move-bucket-select"
              className="input"
              value={moveBucketId}
              onChange={(event) => {
                setMoveBucketId(event.target.value);
                setMoveFolderId('');
              }}
              disabled={submitting}
            >
              {buckets.map((bucket) => (
                <option key={bucket.id} value={bucket.id}>
                  {bucket.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="move-folder-select">
              Folder tujuan
            </label>
            <select
              id="move-folder-select"
              className="input"
              value={moveFolderId}
              onChange={(event) => setMoveFolderId(event.target.value)}
              disabled={submitting || treeLoading}
            >
              <option value="">Root bucket (tanpa folder)</option>
              {folderTree.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.path}
                </option>
              ))}
            </select>
            {treeLoading && <p className="mt-1.5 text-xs text-slate-400">Memuat daftar folder…</p>}
          </div>
          <p className="rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-500 dark:bg-slate-950/50 dark:text-slate-400">
            File dipindahkan ke bucket dan folder tujuan. Objek di cloud storage dan path metadata ikut diperbarui.
          </p>
        </form>
      </Modal>

      <ConfirmDialog
        open={action === 'delete'}
        onClose={() => setAction(null)}
        onConfirm={handleDelete}
        loading={submitting}
        title="Hapus file ini?"
        confirmLabel="Hapus Permanen"
        description={
          <>
            <p>
              File <span className="font-bold text-slate-800 dark:text-slate-100">{file.fileName}</span> akan dihapus
              permanen dari bucket <span className="font-semibold">{file.bucketName}</span>
              {file.folderPath ? (
                <>
                  {' '}
                  folder <span className="font-semibold">{file.folderPath}</span>
                </>
              ) : null}
              .
            </p>
            <p className="mt-2">
              Objek terkait di cloud storage juga dihapus. Tindakan ini tidak dapat dibatalkan dan file tidak masuk ke
              tempat sampah.
            </p>
          </>
        }
      />
    </>
  );
}
