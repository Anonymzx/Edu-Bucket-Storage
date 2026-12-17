import type {
  ActivityLog,
  BucketRecord,
  BucketSummary,
  FileQuery,
  FileRecord,
  FileWithMeta,
  FolderRecord,
  FolderSummary,
  FolderTreeItem,
  NewFileRecord,
  PaginatedFiles,
  Totals,
  TypeBreakdown,
} from '../types.js';

export interface Repository {
  init(): Promise<void>;
  close?(): Promise<void> | void;

  // Buckets
  listBuckets(): Promise<BucketSummary[]>;
  getBucket(id: string): Promise<BucketSummary | null>;
  findBucketByName(name: string): Promise<BucketRecord | null>;
  createBucket(input: { name: string; description: string; isProtected?: boolean }): Promise<BucketRecord>;
  setBucketProtected(id: string, isProtected: boolean): Promise<void>;
  deleteBucket(id: string): Promise<void>;

  // Folders
  listFolders(bucketId: string, parentId: string | null): Promise<FolderSummary[]>;
  listFolderTree(bucketId: string): Promise<FolderTreeItem[]>;
  getFolder(id: string): Promise<FolderRecord | null>;
  getFolderPath(folderId: string): Promise<FolderRecord[]>;
  findFolderByName(bucketId: string, parentId: string | null, name: string, excludeId?: string): Promise<FolderRecord | null>;
  createFolder(input: { bucketId: string; parentFolderId: string | null; name: string }): Promise<FolderRecord>;
  renameFolder(id: string, name: string): Promise<FolderRecord>;
  deleteFolder(id: string): Promise<void>;
  listFilesInFolderTree(folderId: string): Promise<FileRecord[]>;

  // Files
  listFiles(query: FileQuery): Promise<PaginatedFiles>;
  listAllFiles(bucketId?: string): Promise<FileWithMeta[]>;
  getFile(id: string): Promise<FileWithMeta | null>;
  getFileRecord(id: string): Promise<FileRecord | null>;
  findFileByName(bucketId: string, folderId: string | null, fileName: string, excludeId?: string): Promise<FileRecord | null>;
  createFile(input: NewFileRecord): Promise<FileRecord>;
  updateFile(
    id: string,
    patch: Partial<Pick<FileRecord, 'bucketId' | 'folderId' | 'fileName' | 'fileSize' | 'storagePath' | 'fileType'>>,
  ): Promise<FileRecord>;
  deleteFile(id: string): Promise<void>;
  getTotals(): Promise<Totals>;
  getTypeBreakdown(): Promise<TypeBreakdown[]>;

  // Activity
  logActivity(input: { userId: string | null; action: string; description: string; metadata?: Record<string, unknown> }): Promise<void>;
  listActivity(limit: number): Promise<ActivityLog[]>;
  listTrash(limit: number): Promise<ActivityLog[]>;
}
