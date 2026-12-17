import { Link, useLocation } from 'react-router-dom';
import {
  Clock3,
  Database,
  Files,
  HardDrive,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { formatBytes } from '../lib/format';
import { useWorkspace } from '../context/WorkspaceContext';
import { Logo } from './Logo';

interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  badge?: number;
  exact?: boolean;
}

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

function isActivePath(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.to;
  if (item.to === '/buckets') return pathname === '/buckets' || pathname.startsWith('/buckets/');
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const { pathname } = useLocation();
  const { stats, health } = useWorkspace();

  const used = stats?.totalStorageUsed ?? 0;
  const quota = stats?.quotaBytes ?? health?.quotaBytes ?? 0;
  const percent = quota > 0 ? Math.min(100, (used / quota) * 100) : 0;

  const workspaceItems: NavItem[] = [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard, exact: true },
    { label: 'My Buckets', to: '/buckets', icon: Database, badge: stats?.totalBuckets },
    { label: 'All Files', to: '/files', icon: Files, badge: stats?.totalFiles },
    { label: 'Recent Files', to: '/recent', icon: Clock3 },
  ];

  const managementItems: NavItem[] = [
    { label: 'Trash', to: '/trash', icon: Trash2 },
    { label: 'Settings', to: '/settings', icon: Settings },
  ];

  const content = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-slate-100 px-5 dark:border-slate-800">
        <Link to="/" onClick={onClose} aria-label="EDU CLOUD STORAGE — Dashboard">
          <Logo />
        </Link>
        {mobileOpen && (
          <button type="button" className="icon-btn lg:hidden" onClick={onClose} aria-label="Tutup menu">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3.5 py-5" aria-label="Navigasi utama">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">Workspace</p>
        <ul className="space-y-1">
          {workspaceItems.map((item) => {
            const active = isActivePath(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={onClose}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      active ? 'text-teal-600 dark:text-teal-300' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'
                    }`}
                  />
                  <span className="flex-1">{item.label}</span>
                  {typeof item.badge === 'number' && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        active
                          ? 'bg-white text-teal-700 dark:bg-teal-900/70 dark:text-teal-200'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden="true" />}
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="px-3 pb-2 pt-7 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">Management</p>
        <ul className="space-y-1">
          {managementItems.map((item) => {
            const active = isActivePath(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={onClose}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      active ? 'text-teal-600 dark:text-teal-300' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'
                    }`}
                  />
                  <span className="flex-1">{item.label}</span>
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden="true" />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 p-4">
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
              <HardDrive className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              Penyimpanan
            </span>
            <span className="badge bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
              {stats ? `${percent.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%` : '—'}
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-400 transition-all duration-500"
              style={{ width: `${used > 0 ? Math.max(percent, 2) : 0}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">{formatBytes(used)}</span> dari {formatBytes(quota)} terpakai
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Total Bucket</p>
              <p className="mt-0.5 text-lg font-extrabold leading-tight text-slate-900 dark:text-white">{stats ? stats.totalBuckets : '—'}</p>
            </div>
            <div className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Total File</p>
              <p className="mt-0.5 text-lg font-extrabold leading-tight text-slate-900 dark:text-white">{stats ? stats.totalFiles : '—'}</p>
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[10px] font-medium text-slate-400 dark:text-slate-500">
            <ShieldCheck className="h-3 w-3" />
            {health?.mode === 'supabase'
              ? 'Terhubung ke Supabase Cloud'
              : health?.storage === 'vercel-blob'
                ? 'Mode lokal • Vercel Blob'
                : 'Mode lokal (SQLite + disk)'}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-slate-200/80 lg:block dark:border-slate-800">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
          <div className="absolute inset-0 animate-fade-in bg-slate-950/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 w-[290px] max-w-[86vw] animate-slide-in-left shadow-2xl">{content}</div>
        </div>
      )}
    </>
  );
}
