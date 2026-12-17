export type FileType = 'pdf' | 'docx' | 'xlsx' | 'jpg';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'admin';
}

export interface HealthInfo {
  status: string;
  app: string;
  mode: 'local' | 'supabase';
  authMode: string;
  storage: string;
  database: string;
  maxFileSizeMb: number;
  quotaBytes: number;
  allowedTypes: FileType[];
}

export interface Bucket {
  id: string;
  name: string;
  description: string;
  isProtected: boolean;
  createdAt: string;
  fileCount: number;
  folderCount: number;
  totalSize: number;
}

export interface FolderSummary {
  id: string;
  bucketId: string;
  parentFolderId: string | null;
  name: string;
  createdAt: string;
  fileCount: number;
  folderCount: number;
  totalSize: number;
}

export interface FolderTreeItem {
  id: string;
  bucketId: string;
  parentFolderId: string | null;
  name: string;
  path: string;
  createdAt: string;
}

export interface FileItem {
  id: string;
  bucketId: string;
  folderId: string | null;
  fileName: string;
  fileType: FileType;
  fileSize: number;
  createdAt: string;
  bucketName: string;
  folderPath: string;
  folderName: string | null;
  url: string;
}

export interface PaginatedFiles {
  items: FileItem[];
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
  recentFiles: FileItem[];
  bucketOverview: Bucket[];
  storageByType: TypeBreakdown[];
  recentActivity: ActivityLog[];
}

export interface BucketContents {
  bucket: Bucket;
  folder: FolderSummary | null;
  breadcrumbs: { id: string; name: string }[];
  folders: FolderSummary[];
  files: FileItem[];
  totalFiles: number;
}

export interface TrashMetadata {
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  bucketName?: string;
  folderPath?: string;
}
