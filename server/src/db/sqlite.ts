import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { conflict, notFound } from '../errors.js';
import type {
  ActivityLog,
  BucketRecord,
  BucketSummary,
  FileQuery,
  FileRecord,
  FileType,
  FileWithMeta,
  FolderRecord,
  FolderSummary,
  FolderTreeItem,
  NewFileRecord,
  PaginatedFiles,
  Totals,
  TypeBreakdown,
} from '../types.js';
import { FILE_TYPES } from '../types.js';
import { isoNow, toIso } from '../utils.js';
import type { Repository } from './repository.js';
import { assembleFiles, buildFolderTree, paginateFiles, summarizeFolders } from './shared.js';

interface BucketRow {
  id: string;
  name: string;
  description: string;
  is_protected: number;
  created_at: string;
}
interface FolderRow {
  id: string;
  bucket_id: string;
  parent_folder_id: string | null;
  name: string;
  created_at: string;
}
interface FileRow {
  id: string;
  bucket_id: string;
  folder_id: string | null;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  created_at: string;
}
interface ActivityRow {
  id: string;
  user_id: string | null;
  action: string;
  description: string;
  metadata: string | null;
  created_at: string;
}
interface SizeRow {
  file_size: number;
}
interface TypeRow {
  file_type: string;
  file_size: number;
}
interface CountRow {
  total: number;
}

const SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS buckets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  description TEXT NOT NULL DEFAULT '',
  is_protected INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY,
  bucket_id TEXT NOT NULL REFERENCES buckets(id) ON DELETE CASCADE,
  parent_folder_id TEXT REFERENCES folders(id) ON DELETE CASCADE,
  name TEXT NOT NULL COLLATE NOCASE,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_folders_unique_name
  ON folders (bucket_id, IFNULL(parent_folder_id, ''), name COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_folders_bucket_parent ON folders (bucket_id, parent_folder_id);
CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  bucket_id TEXT NOT NULL REFERENCES buckets(id) ON DELETE CASCADE,
  folder_id TEXT REFERENCES folders(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('pdf','docx','xlsx','jpg')),
  file_size INTEGER NOT NULL CHECK (file_size >= 0),
  storage_path TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_files_bucket ON files (bucket_id);
CREATE INDEX IF NOT EXISTS idx_files_folder ON files (folder_id);
CREATE INDEX IF NOT EXISTS idx_files_created_at ON files (created_at);
CREATE INDEX IF NOT EXISTS idx_files_name ON files (file_name COLLATE NOCASE);
CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  action TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity_created_at ON activity_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_activity_action ON activity_logs (action);
`;

function mapBucket(row: BucketRow): BucketRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isProtected: Boolean(row.is_protected),
    createdAt: toIso(row.created_at),
  };
}

function mapFolder(row: FolderRow): FolderRecord {
  return {
    id: row.id,
    bucketId: row.bucket_id,
    parentFolderId: row.parent_folder_id,
    name: row.name,
    createdAt: toIso(row.created_at),
  };
}

function mapFile(row: FileRow): FileRecord {
  return {
    id: row.id,
    bucketId: row.bucket_id,
    folderId: row.folder_id,
    fileName: row.file_name,
    fileType: row.file_type as FileType,
    fileSize: Number(row.file_size),
    storagePath: row.storage_path,
    createdAt: toIso(row.created_at),
  };
}

function mapActivity(row: ActivityRow): ActivityLog {
  let metadata: Record<string, unknown> = {};
  try {
    metadata = row.metadata ? (JSON.parse(row.metadata) as Record<string, unknown>) : {};
  } catch {
    metadata = {};
  }
  return {
    id: row.id,
    userId: row.user_id,
    action: row.action,
    description: row.description,
    metadata,
    createdAt: toIso(row.created_at),
  };
}

/** Mode lokal/demo: metadata di SQLite (node:sqlite), file fisik di folder lokal. */
export class SqliteRepository implements Repository {
  private db: DatabaseSync | null = null;

  constructor(private readonly dbPath: string) {}

  private get database(): DatabaseSync {
    if (!this.db) throw new Error('Database belum diinisialisasi.');
    return this.db;
  }

  async init(): Promise<void> {
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec(SCHEMA);
  }

  async close(): Promise<void> {
    this.db?.close();
    this.db = null;
  }

  private bucketRows(): BucketRow[] {
    return this.database.prepare('SELECT * FROM buckets ORDER BY created_at ASC, name ASC').all() as unknown as BucketRow[];
  }

  private folderRows(): FolderRow[] {
    return this.database.prepare('SELECT * FROM folders ORDER BY created_at ASC').all() as unknown as FolderRow[];
  }

  private fileRows(): FileRow[] {
    return this.database.prepare('SELECT * FROM files ORDER BY created_at DESC').all() as unknown as FileRow[];
  }

  private buckets(): BucketRecord[] {
    return this.bucketRows().map(mapBucket);
  }

  private folders(): FolderRecord[] {
    return this.folderRows().map(mapFolder);
  }

  private files(): FileRecord[] {
    return this.fileRows().map(mapFile);
  }

  async listBuckets(): Promise<BucketSummary[]> {
    const folders = this.folders();
    const files = this.files();
    return this.buckets().map((bucket) => {
      const ownFiles = files.filter((file) => file.bucketId === bucket.id);
      return {
        ...bucket,
        fileCount: ownFiles.length,
        folderCount: folders.filter((folder) => folder.bucketId === bucket.id).length,
        totalSize: ownFiles.reduce((sum, file) => sum + file.fileSize, 0),
      };
    });
  }

  async getBucket(id: string): Promise<BucketSummary | null> {
    return (await this.listBuckets()).find((bucket) => bucket.id === id) ?? null;
  }

  async findBucketByName(name: string): Promise<BucketRecord | null> {
    const row = this.database
      .prepare('SELECT * FROM buckets WHERE name = ? COLLATE NOCASE LIMIT 1')
      .get(name) as unknown as BucketRow | undefined;
    return row ? mapBucket(row) : null;
  }

  async createBucket(input: { name: string; description: string; isProtected?: boolean }): Promise<BucketRecord> {
    if (await this.findBucketByName(input.name)) throw conflict('Nama bucket sudah digunakan.');
    const row: BucketRow = {
      id: crypto.randomUUID(),
      name: input.name,
      description: input.description,
      is_protected: input.isProtected ? 1 : 0,
      created_at: isoNow(),
    };
    try {
      this.database
        .prepare('INSERT INTO buckets (id, name, description, is_protected, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(row.id, row.name, row.description, row.is_protected, row.created_at);
    } catch {
      throw conflict('Nama bucket sudah digunakan.');
    }
    return mapBucket(row);
  }

  async setBucketProtected(id: string, isProtected: boolean): Promise<void> {
    this.database.prepare('UPDATE buckets SET is_protected = ? WHERE id = ?').run(isProtected ? 1 : 0, id);
  }

  async deleteBucket(id: string): Promise<void> {
    this.database.prepare('DELETE FROM buckets WHERE id = ?').run(id);
  }

  async listFolders(bucketId: string, parentId: string | null): Promise<FolderSummary[]> {
    return summarizeFolders(this.folders(), this.files(), bucketId, parentId);
  }

  async listFolderTree(bucketId: string): Promise<FolderTreeItem[]> {
    return buildFolderTree(this.folders(), bucketId);
  }

  async getFolder(id: string): Promise<FolderRecord | null> {
    const row = this.database.prepare('SELECT * FROM folders WHERE id = ?').get(id) as unknown as FolderRow | undefined;
    return row ? mapFolder(row) : null;
  }

  async getFolderPath(folderId: string): Promise<FolderRecord[]> {
    const chain: FolderRecord[] = [];
    const seen = new Set<string>();
    let current: string | null = folderId;
    while (current && !seen.has(current)) {
      seen.add(current);
      const folder = await this.getFolder(current);
      if (!folder) break;
      chain.unshift(folder);
      current = folder.parentFolderId;
    }
    return chain;
  }

  async findFolderByName(
    bucketId: string,
    parentId: string | null,
    name: string,
    excludeId?: string,
  ): Promise<FolderRecord | null> {
    const row = this.database
      .prepare(
        'SELECT * FROM folders WHERE bucket_id = ? AND parent_folder_id IS ? AND name = ? COLLATE NOCASE AND id != ? LIMIT 1',
      )
      .get(bucketId, parentId, name, excludeId ?? '') as unknown as FolderRow | undefined;
    return row ? mapFolder(row) : null;
  }

  async createFolder(input: { bucketId: string; parentFolderId: string | null; name: string }): Promise<FolderRecord> {
    if (await this.findFolderByName(input.bucketId, input.parentFolderId, input.name)) {
      throw conflict('Folder dengan nama tersebut sudah ada di lokasi ini.');
    }
    const row: FolderRow = {
      id: crypto.randomUUID(),
      bucket_id: input.bucketId,
      parent_folder_id: input.parentFolderId,
      name: input.name,
      created_at: isoNow(),
    };
    try {
      this.database
        .prepare('INSERT INTO folders (id, bucket_id, parent_folder_id, name, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(row.id, row.bucket_id, row.parent_folder_id, row.name, row.created_at);
    } catch {
      throw conflict('Folder dengan nama tersebut sudah ada di lokasi ini.');
    }
    return mapFolder(row);
  }

  async renameFolder(id: string, name: string): Promise<FolderRecord> {
    const existing = await this.getFolder(id);
    if (!existing) throw notFound('Folder tidak ditemukan.');
    const duplicate = await this.findFolderByName(existing.bucketId, existing.parentFolderId, name, id);
    if (duplicate) throw conflict('Folder dengan nama tersebut sudah ada di lokasi ini.');
    try {
      this.database.prepare('UPDATE folders SET name = ? WHERE id = ?').run(name, id);
    } catch {
      throw conflict('Folder dengan nama tersebut sudah ada di lokasi ini.');
    }
    return { ...existing, name };
  }

  async deleteFolder(id: string): Promise<void> {
    this.database.prepare('DELETE FROM folders WHERE id = ?').run(id);
  }

  async listFilesInFolderTree(folderId: string): Promise<FileRecord[]> {
    const folders = this.folders();
    const ids = new Set<string>([folderId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const folder of folders) {
        if (folder.parentFolderId && ids.has(folder.parentFolderId) && !ids.has(folder.id)) {
          ids.add(folder.id);
          changed = true;
        }
      }
    }
    return this.files().filter((file) => file.folderId !== null && ids.has(file.folderId));
  }

  async listFiles(query: FileQuery): Promise<PaginatedFiles> {
    return paginateFiles(assembleFiles(this.files(), this.buckets(), this.folders()), query);
  }

  async listAllFiles(bucketId?: string): Promise<FileWithMeta[]> {
    const files = assembleFiles(this.files(), this.buckets(), this.folders());
    return bucketId ? files.filter((file) => file.bucketId === bucketId) : files;
  }

  async getFile(id: string): Promise<FileWithMeta | null> {
    const row = this.database.prepare('SELECT * FROM files WHERE id = ?').get(id) as unknown as FileRow | undefined;
    if (!row) return null;
    return assembleFiles([mapFile(row)], this.buckets(), this.folders())[0] ?? null;
  }

  async getFileRecord(id: string): Promise<FileRecord | null> {
    const row = this.database.prepare('SELECT * FROM files WHERE id = ?').get(id) as unknown as FileRow | undefined;
    return row ? mapFile(row) : null;
  }

  async findFileByName(
    bucketId: string,
    folderId: string | null,
    fileName: string,
    excludeId?: string,
  ): Promise<FileRecord | null> {
    const row = this.database
      .prepare(
        'SELECT * FROM files WHERE bucket_id = ? AND folder_id IS ? AND file_name = ? COLLATE NOCASE AND id != ? LIMIT 1',
      )
      .get(bucketId, folderId, fileName, excludeId ?? '') as unknown as FileRow | undefined;
    return row ? mapFile(row) : null;
  }

  async createFile(input: NewFileRecord): Promise<FileRecord> {
    const row: FileRow = {
      id: crypto.randomUUID(),
      bucket_id: input.bucketId,
      folder_id: input.folderId,
      file_name: input.fileName,
      file_type: input.fileType,
      file_size: input.fileSize,
      storage_path: input.storagePath,
      created_at: isoNow(),
    };
    try {
      this.database
        .prepare(
          'INSERT INTO files (id, bucket_id, folder_id, file_name, file_type, file_size, storage_path, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .run(row.id, row.bucket_id, row.folder_id, row.file_name, row.file_type, row.file_size, row.storage_path, row.created_at);
    } catch {
      throw conflict('File dengan lokasi penyimpanan yang sama sudah ada.');
    }
    return mapFile(row);
  }

  async updateFile(
    id: string,
    patch: Partial<Pick<FileRecord, 'bucketId' | 'folderId' | 'fileName' | 'fileSize' | 'storagePath' | 'fileType'>>,
  ): Promise<FileRecord> {
    const existing = await this.getFileRecord(id);
    if (!existing) throw notFound('File tidak ditemukan.');
    const next: FileRecord = { ...existing, ...patch };
    try {
      this.database
        .prepare(
          'UPDATE files SET bucket_id = ?, folder_id = ?, file_name = ?, file_type = ?, file_size = ?, storage_path = ? WHERE id = ?',
        )
        .run(next.bucketId, next.folderId, next.fileName, next.fileType, next.fileSize, next.storagePath, id);
    } catch {
      throw conflict('Perubahan file bentrok dengan data yang sudah ada.');
    }
    return next;
  }

  async deleteFile(id: string): Promise<void> {
    this.database.prepare('DELETE FROM files WHERE id = ?').run(id);
  }

  async getTotals(): Promise<Totals> {
    const files = this.database.prepare('SELECT file_size FROM files').all() as unknown as SizeRow[];
    const folders = this.database.prepare('SELECT COUNT(*) AS total FROM folders').get() as unknown as CountRow;
    return {
      fileCount: files.length,
      folderCount: Number(folders.total),
      totalSize: files.reduce((sum, file) => sum + Number(file.file_size), 0),
    };
  }

  async getTypeBreakdown(): Promise<TypeBreakdown[]> {
    const rows = this.database.prepare('SELECT file_type, file_size FROM files').all() as unknown as TypeRow[];
    return FILE_TYPES.map((type) => {
      const own = rows.filter((row) => row.file_type === type);
      return { type, count: own.length, size: own.reduce((sum, row) => sum + Number(row.file_size), 0) };
    });
  }

  async logActivity(input: {
    userId: string | null;
    action: string;
    description: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    this.database
      .prepare('INSERT INTO activity_logs (id, user_id, action, description, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(crypto.randomUUID(), input.userId, input.action, input.description, JSON.stringify(input.metadata ?? {}), isoNow());
  }

  async listActivity(limit: number): Promise<ActivityLog[]> {
    const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
    const rows = this.database
      .prepare('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT ?')
      .all(safeLimit) as unknown as ActivityRow[];
    return rows.map(mapActivity);
  }

  async listTrash(limit: number): Promise<ActivityLog[]> {
    const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
    const rows = this.database
      .prepare("SELECT * FROM activity_logs WHERE action = 'file.delete' ORDER BY created_at DESC LIMIT ?")
      .all(safeLimit) as unknown as ActivityRow[];
    return rows.map(mapActivity);
  }
}
