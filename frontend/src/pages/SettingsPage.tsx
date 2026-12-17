import { useNavigate } from 'react-router-dom';
import {
  Check,
  Cloud,
  Database,
  FileUp,
  HardDrive,
  Info,
  LogOut,
  Moon,
  Server,
  ShieldCheck,
  Sun,
  UserRound,
} from 'lucide-react';
import { formatBytes, initials } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { health } = useWorkspace();
  const toast = useToast();
  const navigate = useNavigate();

  const isSupabase = health?.mode === 'supabase';
  const isBlob = health?.storage === 'vercel-blob';
  const isBlobDatabase = health?.database === 'sqlite-vercel-blob';

  const storageItems = [
    {
      icon: Server,
      label: 'Mode backend',
      value: health ? (isSupabase ? 'Supabase Cloud' : isBlob ? 'Vercel (Express + Vercel Blob)' : 'Lokal (SQLite + disk)') : 'Memuat…',
      hint: isSupabase ? 'DATA_BACKEND=supabase' : isBlob ? 'Vercel Services + Blob privat' : 'DATA_BACKEND=local / auto',
    },
    {
      icon: Database,
      label: 'Database',
      value: health
        ? isSupabase
          ? 'Supabase PostgreSQL'
          : isBlobDatabase
            ? 'SQLite (tersinkron ke Vercel Blob)'
            : 'SQLite (node:sqlite)'
        : 'Memuat…',
      hint: 'Metadata bucket, folder, file, aktivitas',
    },
    {
      icon: Cloud,
      label: 'Cloud storage',
      value: health
        ? isSupabase
          ? 'Supabase Storage (bucket privat)'
          : isBlob
            ? 'Vercel Blob (privat)'
            : 'Penyimpanan lokal (mode demo)'
        : 'Memuat…',
      hint: isSupabase
        ? 'Objek disimpan di bucket edu-cloud-storage'
        : isBlob
          ? 'Objek diakses lewat backend dari Blob privat'
          : 'File fisik ada di server/storage',
    },
    {
      icon: HardDrive,
      label: 'Kuota penyimpanan',
      value: health ? formatBytes(health.quotaBytes) : 'Memuat…',
      hint: 'Dapat diatur lewat STORAGE_QUOTA_BYTES',
    },
    {
      icon: FileUp,
      label: 'Batas ukuran file',
      value: health ? `${health.maxFileSizeMb} MB per file` : 'Memuat…',
      hint: 'Dapat diatur lewat MAX_FILE_SIZE_MB',
    },
    {
      icon: ShieldCheck,
      label: 'Format didukung',
      value: health ? health.allowedTypes.map((type) => type.toUpperCase()).join(', ') : 'PDF, DOCX, XLSX, JPG',
      hint: 'Validasi ekstensi, MIME, dan signature file',
    },
  ];

  const handleLogout = () => {
    logout();
    toast.info('Anda telah keluar dari dashboard.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-6">
        {/* Profil */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300">
              <UserRound className="h-4 w-4" />
            </span>
            <div>
              <h2 className="section-title">Profil Administrator</h2>
              <p className="section-subtitle">Akun yang sedang mengelola workspace.</p>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center gap-4 rounded-2xl bg-slate-50/80 p-5 text-center ring-1 ring-slate-100 dark:bg-slate-950/50 dark:ring-slate-800 sm:flex-row sm:text-left">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-500 text-xl font-extrabold text-white shadow-soft">
              {initials(user?.name ?? 'Administrator')}
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-extrabold text-slate-900 dark:text-white">{user?.name ?? 'Administrator'}</p>
              <p className="truncate text-sm text-slate-500 dark:text-slate-400">{user?.email}</p>
              <span className="badge mt-2 bg-teal-50 text-teal-700 ring-1 ring-teal-100 dark:bg-teal-950/50 dark:text-teal-300 dark:ring-teal-900/60">
                <ShieldCheck className="h-3 w-3" /> Administrator
              </span>
            </div>
          </div>

          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {isSupabase
              ? 'Akun diverifikasi melalui Supabase Auth. Peran administrator ditentukan oleh app_metadata.role = "admin" atau daftar ADMIN_EMAILS di server.'
              : 'Mode lokal: akun diverifikasi dari LOCAL_ADMIN_EMAIL dan LOCAL_ADMIN_PASSWORD di environment server, lalu diberi token JWT bertanda tangan.'}
          </p>
        </section>

        {/* Penyimpanan */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300">
              <HardDrive className="h-4 w-4" />
            </span>
            <div>
              <h2 className="section-title">Penyimpanan &amp; Upload</h2>
              <p className="section-subtitle">Konfigurasi aktif yang dibaca dari backend.</p>
            </div>
          </div>

          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            {storageItems.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                  <dt className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <Icon className="h-3.5 w-3.5" /> {item.label}
                  </dt>
                  <dd className="mt-1.5 text-sm font-bold leading-snug text-slate-900 dark:text-white">{item.value}</dd>
                  <dd className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">{item.hint}</dd>
                </div>
              );
            })}
          </dl>
        </section>
      </div>

      <div className="space-y-6">
        {/* Tampilan */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300">
              <Sun className="h-4 w-4" />
            </span>
            <div>
              <h2 className="section-title">Tampilan</h2>
              <p className="section-subtitle">Pilih tema yang nyaman untuk mata Anda.</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2" role="group" aria-label="Pilihan tema">
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              className={`relative flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${
                theme === 'light'
                  ? 'border-teal-500 bg-teal-50/50 shadow-sm dark:bg-teal-950/30'
                  : 'border-slate-200 hover:border-teal-200 dark:border-slate-700 dark:hover:border-teal-800'
              }`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-500 shadow-sm ring-1 ring-slate-200">
                <Sun className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-bold text-slate-900 dark:text-white">Mode Terang</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Bersih, putih, dan hijau teal.
                </span>
              </span>
              {theme === 'light' && (
                <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-white">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`relative flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${
                theme === 'dark'
                  ? 'border-teal-500 bg-teal-50/50 shadow-sm dark:bg-teal-950/30'
                  : 'border-slate-200 hover:border-teal-200 dark:border-slate-700 dark:hover:border-teal-800'
              }`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-teal-300 shadow-sm ring-1 ring-slate-700">
                <Moon className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-bold text-slate-900 dark:text-white">Mode Gelap</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Nyaman untuk ruangan minim cahaya.
                </span>
              </span>
              {theme === 'dark' && (
                <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-white">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">Preferensi tema disimpan di browser ini.</p>
        </section>

        {/* Sesi */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
              <LogOut className="h-4 w-4" />
            </span>
            <div>
              <h2 className="section-title">Sesi Administrator</h2>
              <p className="section-subtitle">Keluar dari dashboard pada perangkat ini.</p>
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Token akses disimpan di penyimpanan browser. Setelah keluar, halaman dashboard tidak dapat diakses tanpa login
              kembali.
            </p>
            <button type="button" className="btn-danger-soft shrink-0" onClick={handleLogout}>
              <LogOut className="h-4 w-4" /> Keluar
            </button>
          </div>
        </section>

        {/* Tentang */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              <Info className="h-4 w-4" />
            </span>
            <div>
              <h2 className="section-title">Tentang Aplikasi</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-200">EDU CLOUD STORAGE v1.0.0</span> — simulasi
                Cloud Bucket Storage untuk institusi pendidikan. Dibangun dengan React, Vite, TypeScript, Tailwind CSS,
                Express.js, dan Supabase (PostgreSQL, Storage, Auth) untuk memenuhi tugas UAS Cloud Computing.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
