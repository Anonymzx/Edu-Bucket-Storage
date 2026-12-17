import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderPlus, Info, Loader2, ShieldCheck } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { slugifyBucketName } from '../lib/format';
import { isValidBucketName } from '../lib/validation';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { Bucket } from '../types';
import { Modal } from './Modal';

interface CreateBucketModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateBucketModal({ open, onClose }: CreateBucketModalProps) {
  const toast = useToast();
  const navigate = useNavigate();
  const { refresh } = useWorkspace();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  const slug = slugifyBucketName(name);
  const valid = isValidBucketName(slug);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid) {
      setError('Nama bucket harus 3–50 karakter: huruf kecil, angka, dan tanda hubung, serta tidak diawali atau diakhiri tanda hubung.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const bucket = await api.post<Bucket>('/buckets', { name: slug, description: description.trim() });
      toast.success(`Bucket ${bucket.name} berhasil dibuat.`);
      await refresh();
      onClose();
      navigate(`/buckets/${bucket.id}`);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tambah Bucket Baru"
      description="Bucket adalah wadah utama untuk folder dan dokumen akademik."
      closeDisabled={submitting}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Batal
          </button>
          <button type="submit" form="create-bucket-form" className="btn-primary" disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderPlus className="h-4 w-4" />}
            Buat Bucket
          </button>
        </>
      }
    >
      <form id="create-bucket-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="bucket-name">
            Nama bucket
          </label>
          <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-500/10 dark:border-slate-700 dark:bg-slate-950">
            <span className="pl-3.5 text-slate-400" aria-hidden="true">
              <FolderPlus className="h-4 w-4" />
            </span>
            <input
              id="bucket-name"
              className="w-full border-0 bg-transparent px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
              value={name}
              onChange={(event) => {
                const next = event.target.value
                  .toLowerCase()
                  .replace(/[^a-z0-9-]+/g, '-')
                  .replace(/^-+/, '');
                setName(next.slice(0, 50));
              }}
              placeholder="bucket-tugas-akhir"
              maxLength={50}
              autoFocus
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {name ? (
              <>
                Nama tersimpan: <span className="font-semibold text-teal-700 dark:text-teal-300">{slug || '—'}</span>
                {!valid && slug.length > 0 ? ' (minimal 3 karakter)' : ''}
              </>
            ) : (
              'Gunakan huruf kecil, angka, dan tanda hubung. Contoh: bucket-tugas-akhir.'
            )}
          </p>
        </div>

        <div>
          <label className="label" htmlFor="bucket-description">
            Deskripsi <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <textarea
            id="bucket-description"
            className="input min-h-[92px] resize-y"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Contoh: Penyimpanan dokumen tugas akhir mahasiswa."
            maxLength={280}
          />
          <p className="mt-1 text-right text-[11px] text-slate-400">{description.length}/280</p>
        </div>

        <div className="flex gap-3 rounded-xl bg-teal-50/70 px-3.5 py-3 text-xs leading-relaxed text-teal-800 ring-1 ring-teal-100 dark:bg-teal-950/30 dark:text-teal-200 dark:ring-teal-900/60">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Bucket baru dapat dihapus. Lima bucket inti (akademik, dosen, materi, administrasi, arsip) tetap dilindungi sistem.</p>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}
      </form>
    </Modal>
  );
}
