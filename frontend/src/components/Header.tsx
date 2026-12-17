import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, ChevronDown, LogOut, Menu, Plus, Search, Settings, X } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { initials, timeAgo } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { ActivityLog } from '../types';
import { ActivityList } from './ActivityList';

interface HeaderProps {
  onMenu: () => void;
  onAddBucket: () => void;
}

const PAGE_META: { test: (pathname: string) => boolean; title: string; subtitle: string }[] = [
  { test: (p) => p === '/', title: 'Dashboard', subtitle: 'Ringkasan penyimpanan dokumen akademik' },
  { test: (p) => /^\/buckets\/[^/]+$/.test(p), title: 'Bucket Explorer', subtitle: 'Kelola folder dan dokumen di dalam bucket' },
  { test: (p) => p === '/buckets', title: 'My Buckets', subtitle: 'Semua bucket penyimpanan institusi' },
  { test: (p) => p === '/files', title: 'All Files', subtitle: 'Cari dan kelola seluruh dokumen' },
  { test: (p) => p === '/recent', title: 'Recent Files', subtitle: 'Dokumen yang terakhir diunggah' },
  { test: (p) => p === '/trash', title: 'Trash', subtitle: 'Riwayat file yang dihapus permanen' },
  { test: (p) => p === '/settings', title: 'Settings', subtitle: 'Profil, penyimpanan, dan tampilan' },
];

const SEEN_KEY = 'edu-cloud-activity-seen';

export function Header({ onMenu, onAddBucket }: HeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, logout } = useAuth();
  const { stats } = useWorkspace();
  const toast = useToast();

  const meta = PAGE_META.find((item) => item.test(pathname)) ?? {
    title: 'EDU CLOUD STORAGE',
    subtitle: 'Cloud Bucket Storage untuk institusi pendidikan',
  };

  const qParam = searchParams.get('q') ?? '';
  const [search, setSearch] = useState(qParam);
  useEffect(() => {
    if (pathname === '/files') setSearch(qParam);
  }, [pathname, qParam]);

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<ActivityLog[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [seenAt, setSeenAt] = useState<number>(() => {
    try {
      return Number.parseInt(localStorage.getItem(SEEN_KEY) ?? '0', 10) || 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    setNotifOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  const hasUnread = (stats?.recentActivity ?? []).some((item) => new Date(item.createdAt).getTime() > seenAt);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/files?q=${encodeURIComponent(query)}` : '/files');
  };

  const openNotifications = async () => {
    if (notifOpen) {
      setNotifOpen(false);
      return;
    }
    setProfileOpen(false);
    setNotifOpen(true);
    setNotifLoading(true);
    setNotifications(stats?.recentActivity ?? []);
    try {
      const response = await api.get<{ items: ActivityLog[] }>('/activity?limit=6');
      setNotifications(response.items);
      const now = Date.now();
      setSeenAt(now);
      try {
        localStorage.setItem(SEEN_KEY, String(now));
      } catch {
        /* abaikan */
      }
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setNotifLoading(false);
    }
  };

  const searchForm = (id: string) => (
    <form onSubmit={submitSearch} className="relative w-full" role="search">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
      <input
        id={id}
        type="text"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Cari nama file, ekstensi, atau folder…"
        aria-label="Pencarian global dokumen"
        className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-11 pr-14 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-900"
      />
      {search ? (
        <button
          type="button"
          onClick={() => setSearch('')}
          className="absolute right-11 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          aria-label="Hapus kata kunci"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
      <button
        type="submit"
        className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg bg-teal-600 text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/25"
        aria-label="Cari"
      >
        <Search className="h-[18px] w-[18px]" strokeWidth={2.25} />
      </button>
    </form>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85">
      <div className="flex h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button type="button" className="icon-btn lg:hidden" onClick={onMenu} aria-label="Buka menu navigasi">
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-xl">{meta.title}</h1>
          <p className="hidden truncate text-xs text-slate-500 dark:text-slate-400 sm:block">{meta.subtitle}</p>
        </div>

        <div className="hidden min-w-0 max-w-sm flex-1 md:block">{searchForm('global-search-desktop')}</div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <div className="relative">
            <button
              type="button"
              className="icon-btn relative"
              onClick={openNotifications}
              aria-label="Notifikasi aktivitas"
              aria-expanded={notifOpen}
            >
              <Bell className="h-[18px] w-[18px]" />
              {hasUnread && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-950" />
              )}
            </button>
            {notifOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} aria-hidden="true" />
                <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-[330px] max-w-[calc(100vw-2rem)] animate-scale-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-dropdown dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">Notifikasi</p>
                      <p className="text-xs text-slate-400">Aktivitas terbaru di workspace</p>
                    </div>
                    {notifLoading && <span className="text-[11px] font-medium text-teal-600">Memuat…</span>}
                  </div>
                  <div className="max-h-80 overflow-y-auto px-2 py-2">
                    <ActivityList items={notifications} emptyText="Belum ada aktivitas terbaru." />
                  </div>
                  <Link
                    to="/"
                    onClick={() => setNotifOpen(false)}
                    className="block border-t border-slate-100 px-4 py-3 text-center text-xs font-bold text-teal-700 transition hover:bg-teal-50 dark:border-slate-800 dark:text-teal-300 dark:hover:bg-teal-950/30"
                  >
                    Lihat semua di Dashboard
                  </Link>
                </div>
              </>
            )}
          </div>

          <button type="button" className="btn-primary !px-3 sm:!px-4" onClick={onAddBucket}>
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Tambah Bucket</span>
            <span className="sr-only sm:hidden">Tambah Bucket</span>
          </button>

          <div className="relative ml-0.5">
            <button
              type="button"
              className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/15 dark:hover:bg-slate-800"
              onClick={() => {
                setProfileOpen((value) => !value);
                setNotifOpen(false);
              }}
              aria-label="Menu profil administrator"
              aria-expanded={profileOpen}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-500 text-xs font-extrabold text-white shadow-sm">
                {initials(user?.name ?? 'Administrator')}
              </span>
              <span className="hidden text-left xl:block">
                <span className="block max-w-[120px] truncate text-xs font-bold leading-tight text-slate-800 dark:text-slate-100">
                  {user?.name ?? 'Administrator'}
                </span>
                <span className="block text-[10px] font-medium text-slate-400">Administrator</span>
              </span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 xl:block" />
            </button>
            {profileOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} aria-hidden="true" />
                <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-64 animate-scale-in rounded-2xl border border-slate-200 bg-white p-2 shadow-dropdown dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center gap-3 px-2.5 py-2">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-500 text-sm font-extrabold text-white">
                      {initials(user?.name ?? 'Administrator')}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{user?.name ?? 'Administrator'}</p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400" title={user?.email}>
                        {user?.email}
                      </p>
                    </div>
                  </div>
                  <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />
                  <Link to="/settings" className="menu-item" onClick={() => setProfileOpen(false)}>
                    <Settings className="h-4 w-4 text-slate-400" /> Pengaturan
                  </Link>
                  <button
                    type="button"
                    className="menu-item text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                      toast.info('Anda telah keluar dari dashboard.');
                      navigate('/login', { replace: true });
                    }}
                  >
                    <LogOut className="h-4 w-4" /> Keluar
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 pb-3 md:hidden">{searchForm('global-search-mobile')}</div>
    </header>
  );
}
