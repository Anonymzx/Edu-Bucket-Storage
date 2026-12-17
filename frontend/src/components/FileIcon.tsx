import { FileSpreadsheet, FileText, Image as ImageIcon } from 'lucide-react';
import type { FileType } from '../types';

const STYLES: Record<FileType, { icon: typeof FileText; wrap: string; iconSize: string; boxSize: string }> = {
  pdf: {
    icon: FileText,
    wrap: 'bg-rose-50 text-rose-600 ring-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-900/60',
    iconSize: 'h-4 w-4',
    boxSize: 'h-9 w-9 rounded-xl',
  },
  docx: {
    icon: FileText,
    wrap: 'bg-sky-50 text-sky-600 ring-sky-100 dark:bg-sky-950/40 dark:text-sky-300 dark:ring-sky-900/60',
    iconSize: 'h-4 w-4',
    boxSize: 'h-9 w-9 rounded-xl',
  },
  xlsx: {
    icon: FileSpreadsheet,
    wrap: 'bg-emerald-50 text-emerald-600 ring-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900/60',
    iconSize: 'h-4 w-4',
    boxSize: 'h-9 w-9 rounded-xl',
  },
  jpg: {
    icon: ImageIcon,
    wrap: 'bg-amber-50 text-amber-600 ring-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900/60',
    iconSize: 'h-4 w-4',
    boxSize: 'h-9 w-9 rounded-xl',
  },
};

interface FileIconProps {
  type: FileType;
  size?: 'sm' | 'md' | 'lg';
}

export function FileIcon({ type, size = 'md' }: FileIconProps) {
  const style = STYLES[type] ?? STYLES.pdf;
  const Icon = style.icon;
  const dimensions =
    size === 'lg'
      ? 'h-12 w-12 rounded-2xl'
      : size === 'sm'
        ? 'h-8 w-8 rounded-lg'
        : style.boxSize;
  const iconDimensions = size === 'lg' ? 'h-5 w-5' : size === 'sm' ? 'h-3.5 w-3.5' : style.iconSize;

  return (
    <span className={`inline-flex shrink-0 items-center justify-center ring-1 ${dimensions} ${style.wrap}`}>
      <Icon className={iconDimensions} strokeWidth={2} />
    </span>
  );
}
