export const FILE_TYPES = ['pdf', 'docx', 'xlsx', 'jpg'] as const;
export type FileType = (typeof FILE_TYPES)[number];

export const MIME_BY_TYPE: Record<FileType, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  jpg: 'image/jpeg',
};

export const ALLOWED_MIME_TYPES = [
  MIME_BY_TYPE.pdf,
  MIME_BY_TYPE.docx,
  MIME_BY_TYPE.xlsx,
  MIME_BY_TYPE.jpg,
  'application/octet-stream',
];

export interface BucketRecord {
  id: string;
  name: string;
  description: string;
  isProtected: boolean;
  createdAt: string;
}

export interface BucketSummary extends BucketRecord {
  fileCount: number;
  folderCount: number;
  totalSize: number;
}

export interface FolderRecord {
  id: string;
  bucketId: string;
  parentFolderId: string | null;
  name: string;
  createdAt: string;
}

export interface FolderSummary extends FolderRecord {
  fileCount: number;
  folderCount: number;
  totalSize: number;
}

export interface FolderTreeItem extends FolderRecord {
  path: string;
}

export interface FileRecord {
  id: string;
  bucketId: string;
  folderId: string | null;
  fileName: string;
  fileType: FileType;
  fileSize: number;
  storagePath: string;
  createdAt: string;
}

export interface FileWithMeta extends FileRecord {
  bucketName: string;
  folderPath: string;
  folderName: string | null;
  url: string;
}

export interface NewFileRecord {
  bucketId: string;
  folderId: string | null;
  fileName: string;
  fileType: FileType;
  fileSize: number;
  storagePath: string;
}

export type FileSort = 'name' | 'date' | 'size';
export type SortOrder = 'asc' | 'desc';

export interface FileQuery {
  search?: string;
  type?: FileType;
  bucketId?: string;
  folderId?: string;
  rootOnly?: boolean;
  sort?: FileSort;
  order?: SortOrder;
  page?: number;
  limit?: number;
  recent?: boolean;
}

export interface PaginatedFiles {
  items: FileWithMeta[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ActivityLog {
  id: string;
  userId: string | null;
  action: string;
  description: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface Totals {
  fileCount: number;
  folderCount: number;
  totalSize: number;
}

export interface TypeBreakdown {
  type: FileType;
  count: number;
  size: number;
}

export interface DashboardStats {
  totalBuckets: number;
  totalFiles: number;
  totalFolders: number;
  totalStorageUsed: number;
  quotaBytes: number;
  recentFiles: FileWithMeta[];
  bucketOverview: BucketSummary[];
  storageByType: TypeBreakdown[];
  recentActivity: ActivityLog[];
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'admin';
}
