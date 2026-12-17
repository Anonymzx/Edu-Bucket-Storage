import { useEffect, useState } from 'react';
import { AlertCircle, Download, FileQuestion, Loader2 } from 'lucide-react';
import { api, downloadFile, getErrorMessage } from '../lib/api';
import { formatBytes, formatDateTime, FILE_TYPE_LABELS } from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { FileItem } from '../types';
import { FileIcon } from './FileIcon';
import { Modal } from './Modal';

interface FilePreviewModalProps {
  open: boolean;
  file: FileItem | null;
  onClose: () => void;
}

export function FilePreviewModal({ open, file, onClose }: FilePreviewModalProps) {
  const toast = useToast();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const previewable = file?.fileType === 'pdf' || file?.fileType === 'jpg';

  useEffect(() => {
    setBlobUrl(null);
    setError(null);
    if (!open || !file || !previewable) {
      setLoading(false);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    setLoading(true);
    api
      .getBlob(`/files/${file.id}/content`)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch((caught) => {
        if (active) setError(getErrorMessage(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, file?.id, file?.fileType, previewable, attempt]);

  if (!file) return null;

  const handleDownload = async () => {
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={
        <span className="flex items-center gap-3">
          <FileIcon type={file.fileType} />
          <span className="min-w-0 break-all">{file.fileName}</span>
        </span>
      }
      description={`${FILE_TYPE_LABELS[file.fileType]} • ${formatBytes(file.fileSize)} • ${file.bucketName}${
        file.folderPath ? `/${file.folderPath}` : ''
      } • ${formatDateTime(file.createdAt)}`}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Tutup
          </button>
          <button type="button" className="btn-primary" onClick={handleDownload} disabled={downloading}>
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download
          </button>
        </>
      }
    >
      {previewable ? (
        loading ? (
          <div className="flex h-[55vh] flex-col items-center justify-center gap-3 rounded-xl bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
            <p className="text-sm font-medium">Memuat pratinjau…</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-6 py-14 text-center dark:border-rose-900/60 dark:bg-rose-950/30">
            <AlertCircle className="h-7 w-7 text-rose-500" />
            <div>
              <p className="text-sm font-bold text-rose-700 dark:text-rose-200">Pratinjau gagal dimuat</p>
              <p className="mt-1 text-sm text-rose-600/80 dark:text-rose-300/80">{error}</p>
            </div>
            <button type="button" className="btn-secondary" onClick={() => setAttempt((value) => value + 1)}>
              Coba lagi
            </button>
          </div>
        ) : blobUrl ? (
          file.fileType === 'pdf' ? (
            <iframe
              src={blobUrl}
              title={file.fileName}
              className="h-[62vh] w-full rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-950"
            />
          ) : (
            <div className="flex max-h-[62vh] items-center justify-center overflow-auto rounded-xl bg-slate-100 p-3 dark:bg-slate-950">
              <img src={blobUrl} alt={file.fileName} className="max-h-[58vh] rounded-lg object-contain shadow-sm" />
            </div>
          )
        ) : null
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-950/40">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-500 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
            <FileQuestion className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">Pratinjau tidak tersedia untuk {FILE_TYPE_LABELS[file.fileType]}</h3>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Pratinjau langsung hanya tersedia untuk PDF dan JPG. Silakan unduh file {FILE_TYPE_LABELS[file.fileType]} untuk membukanya di aplikasi
            Office atau aplikasi spreadsheet.
          </p>
        </div>
      )}
    </Modal>
  );
}
