import { CloudUpload } from 'lucide-react';

interface LogoProps {
  light?: boolean;
  compact?: boolean;
}

export function Logo({ light = false, compact = false }: LogoProps) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-soft ${
          light ? 'bg-white/15 text-white ring-1 ring-white/25' : 'bg-gradient-to-br from-teal-600 to-emerald-500 text-white'
        }`}
      >
        <CloudUpload className="h-5 w-5" strokeWidth={2.2} />
      </div>
      {!compact && (
        <div className="leading-none">
          <p className={`text-[15px] font-extrabold tracking-tight ${light ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
            EDU <span className={light ? 'text-teal-100' : 'text-teal-600 dark:text-teal-400'}>CLOUD</span>
          </p>
          <p
            className={`mt-1 text-[9.5px] font-bold uppercase tracking-[0.24em] ${
              light ? 'text-teal-100/80' : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            Storage
          </p>
        </div>
      )}
    </div>
  );
}
