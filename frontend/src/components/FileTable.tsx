import { FolderOpen } from 'lucide-react';
import { FILE_TYPE_COLORS, FILE_TYPE_LABELS, formatBytes, formatDate } from '../lib/format';
import type { FileItem } from '../types';
import { FileRowActions } from './FileActions';
import { FileIcon } from './FileIcon';
import { TableSkeleton } from './Skeleton';

interface FileTableProps {
  files: FileItem[];
  loading?: boolean;
  onChanged: () => Promise<void> | void;
  showLocation?: boolean;
}

export function FileTable({ files, loading = false, onChanged, showLocation = true }: FileTableProps) {
  if (loading) return <TableSkeleton rows={5} />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead className="bg-slate-50/80 dark:bg-slate-950/40">
          <tr>
            <th className="table-th">Nama File</th>
            <th className="table-th">Jenis</th>
            {showLocation && <th className="table-th">Lokasi</th>}
            <th className="table-th">Ukuran</th>
            <th className="table-th">Tanggal Upload</th>
            <th className="table-th text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {files.map((file) => {
            const colors = FILE_TYPE_COLORS[file.fileType] ?? FILE_TYPE_COLORS.pdf;
            return (
              <tr key={file.id} className="group transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="table-td">
                  <div className="flex items-center gap-3">
                    <FileIcon type={file.fileType} />
                    <div className="min-w-0">
                      <p
                        className="max-w-[280px] truncate font-semibold text-slate-900 dark:text-slate-100 lg:max-w-[360px]"
                        title={file.fileName}
                      >
                        {file.fileName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">ID {file.id.slice(0, 8)}</p>
                    </div>
                  </div>
                </td>
                <td className="table-td">
                  <span className={`badge ring-1 ${colors.chip}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${colors.dot}`} />
                    {FILE_TYPE_LABELS[file.fileType]}
                  </span>
                </td>
                {showLocation && (
                  <td className="table-td">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{file.bucketName}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
                      <FolderOpen className="h-3 w-3 shrink-0" />
                      <span className="max-w-[180px] truncate" title={file.folderPath || 'Root bucket'}>
                        {file.folderPath || 'Root bucket'}
                      </span>
                    </p>
                  </td>
                )}
                <td className="table-td whitespace-nowrap font-medium text-slate-700 dark:text-slate-200">
                  {formatBytes(file.fileSize)}
                </td>
                <td className="table-td whitespace-nowrap">{formatDate(file.createdAt)}</td>
                <td className="table-td text-right">
                  <FileRowActions file={file} onChanged={onChanged} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
