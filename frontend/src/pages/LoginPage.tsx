import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  FolderKanban,
  Loader2,
  LockKeyhole,
  Search,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { HealthInfo } from '../types';
import { Logo } from '../components/Logo';

const FEATURES = [
  { icon: FolderKanban, title: 'Bucket & folder terstruktur', text: 'Kelompokkan dokumen akademik per kategori dan folder.' },
  { icon: UploadCloud, title: 'Upload nyata ke storage', text: 'File tersimpan sebagai objek di bucket privat, bukan data dummy.' },
  { icon: Search, title: 'Pencarian global', text: 'Temukan dokumen berdasarkan nama, ekstensi, atau folder.' },
  { icon: ShieldCheck, title: 'Akses administrator', text: 'Dashboard terlindungi autentikasi dan kebijakan akses.' },
];

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const from = (location.state as { from?: string } | null)?.from || '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getHealth()
      .then((info) => {
        if (active) setHealth(info);
      })
      .catch(() => {
        /* biarkan kosong bila server belum siap */
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loading && user) return <Navigate to={from} replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Email dan password wajib diisi.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
      toast.success('Berhasil masuk. Selamat datang di EDU CLOUD STORAGE.');
      navigate(from, { replace: true });
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Panel branding */}
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-emerald-300/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-[420px] w-[420px] rounded-full bg-teal-400/20 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.8) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
          aria-hidden="true"
        />

        <div className="relative">
          <Logo light />
        </div>

        <div className="relative max-w-xl py-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-teal-50 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" />
            Cloud Bucket Storage untuk Institusi Pendidikan
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.12] tracking-tight xl:text-[44px]">
            Dokumen akademik, tertata rapi di satu awan.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-teal-50/85">
            EDU CLOUD STORAGE membantu administrator mengelola data mahasiswa, dosen, materi perkuliahan, administrasi, dan
            arsip dalam bucket yang aman dan terorganisasi.
          </p>

          <ul className="mt-9 space-y-4">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <li key={feature.title} className="flex items-start gap-3.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 ring-1 ring-white/20 backdrop-blur">
                    <Icon className="h-4 w-4 text-teal-50" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-white">{feature.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-teal-50/75">{feature.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative flex items-center justify-between text-xs text-teal-100/70">
          <p>© 2026 EDU CLOUD STORAGE</p>
          <p>UAS Cloud Computing</p>
        </div>
      </section>

      {/* Panel login */}
      <section className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-10 lg:px-14 xl:px-20">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <Logo />
          </div>

          <div className="mb-8">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 ring-1 ring-teal-100 dark:bg-teal-950/50 dark:text-teal-300 dark:ring-teal-900">
              <LockKeyhole className="h-5 w-5" />
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Masuk ke Dashboard</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Gunakan akun administrator untuk mengelola bucket dan dokumen akademik.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label htmlFor="login-email" className="label">
                ID atau email administrator
              </label>
              <input
                id="login-email"
                type="text"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin"
                className="input !py-3"
                disabled={submitting}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'login-error' : undefined}
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="login-password" className="label">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Masukkan password"
                  className="input !py-3 !pr-12"
                  disabled={submitting}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'login-error' : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  aria-pressed={showPassword}
                  aria-controls="login-password"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                id="login-error"
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium leading-relaxed text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
              >
                {error}
              </div>
            )}

            <button type="submit" className="btn-primary w-full !py-3 !text-[15px]" disabled={submitting || loading}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
              {submitting ? 'Memeriksa akun…' : 'Masuk ke Dashboard'}
            </button>
          </form>

          <div className="mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
            <p className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                Akses terbatas untuk administrator. Tidak ada pendaftaran publik.
                {health?.mode === 'local' &&
                  (health.storage === 'vercel-blob' ? (
                    ' Muhammad Thoriq - 241011700671 - 05SIFK003'
                  ) : (
                    <>
                      {' '}
                      Mode demo lokal aktif — gunakan{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-200">admin</span> dan{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-200">admin</span> dari{' '}
                      <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px] dark:bg-slate-800">server/.env</code>.
                    </>
                  ))}
                {health?.mode === 'supabase' && ' Akun administrator diverifikasi melalui Supabase Auth.'}
              </span>
            </p>
          </div>

          <p className="mt-8 text-center text-xs text-slate-400 dark:text-slate-500">
            EDU CLOUD STORAGE • Cloud Bucket Storage untuk institusi pendidikan
          </p>
        </div>
      </section>
    </div>
  );
}
