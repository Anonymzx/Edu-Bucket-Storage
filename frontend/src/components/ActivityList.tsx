import {
  Activity,
  FolderInput,
  FolderMinus,
  FolderPen,
  FolderPlus,
  PencilLine,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { timeAgo } from '../lib/format';
import type { ActivityLog } from '../types';

const ACTION_STYLES: Record<string, { icon: typeof Activity; wrap: string }> = {
  'file.upload': { icon: UploadCloud, wrap: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300' },
  'file.rename': { icon: PencilLine, wrap: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300' },
  'file.move': { icon: FolderInput, wrap: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300' },
  'file.delete': { icon: Trash2, wrap: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300' },
  'folder.create': { icon: FolderPlus, wrap: 'bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300' },
  'folder.rename': { icon: FolderPen, wrap: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300' },
  'folder.delete': { icon: FolderMinus, wrap: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300' },
  'bucket.create': { icon: FolderPlus, wrap: 'bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300' },
  'bucket.delete': { icon: Trash2, wrap: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300' },
};

interface ActivityListProps {
  items: ActivityLog[];
  emptyText?: string;
}

export function ActivityList({ items, emptyText = 'Belum ada aktivitas.' }: ActivityListProps) {
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">{emptyText}</p>;
  }

  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const style = ACTION_STYLES[item.action] ?? {
          icon: Activity,
          wrap: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
        };
        const Icon = style.icon;
        return (
          <li key={item.id} className="flex items-start gap-3 rounded-xl px-1 py-2.5">
            <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.wrap}`}>
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-medium leading-snug text-slate-700 dark:text-slate-200">
                {item.description}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500" title={item.createdAt}>
                {timeAgo(item.createdAt)}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
