import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppError, conflict, notFound } from '../errors.js';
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

/* eslint-disable @typescript-eslint/no-explicit-any */

function mapBucket(row: any): BucketRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    isProtected: Boolean(row.is_protected),
    createdAt: toIso(row.created_at),
  };
}

function mapFolder(row: any): FolderRecord {
  return {
    id: row.id,
    bucketId: row.bucket_id,
    parentFolderId: row.parent_folder_id ?? null,
    name: row.name,
    createdAt: toIso(row.created_at),
  };
}

function mapFile(row: any): FileRecord {
  return {
    id: row.id,
    bucketId: row.bucket_id,
    folderId: row.folder_id ?? null,
    fileName: row.file_name,
    fileType: row.file_type as FileType,
    fileSize: Number(row.file_size),
    storagePath: row.storage_path,
    createdAt: toIso(row.created_at),
  };
}

function mapActivity(row: any): ActivityLog {
  return {
    id: row.id,
    userId: row.user_id ?? null,
    action: row.action,
    description: row.description,
    metadata: row.metadata && typeof row.metadata === 'object' ? (row.metadata as Record<string, unknown>) : {},
    createdAt: toIso(row.created_at),
  };
}

function fail(context: string, error: { message: string; code?: string }): never {
  console.error(`[supabase:${context}]`, error.message);
  if (error.code === '23505') throw conflict('Data dengan nama yang sama sudah ada.');
  throw new AppError(500, 'Terjadi kesalahan pada database. Periksa log server.', 'DB_ERROR');
}

/** Mode produksi: metadata di Supabase PostgreSQL, file di Supabase Storage (service role). */
export class SupabaseRepository implements Repository {
  private readonly client: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async init(): Promise<void> {
    for (const table of ['buckets', 'folders', 'files', 'activity_logs']) {
      const { error } = await this.client.from(table).select('id').limit(1);
      if (error) {
        throw new Error(
          `Tabel "${table}" belum dapat diakses (${error.message}). Jalankan skema supabase/schema.sql lalu "npm run db:setup".`,
        );
      }
    }
  }

  private async selectAll<T = any>(table: string, ascending = false): Promise<T[]> {
    const rows: T[] = [];
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await this.client
        .from(table)
        .select('*')
        .order('created_at', { ascending })
        .range(from, from + pageSize - 1);
      if (error) fail(`select:${table}`, error);
      rows.push(...((data ?? []) as T[]));
      if (!data || data.length < pageSize) break;
    }
    return rows;
  }

  private async buckets(): Promise<BucketRecord[]> {
    return (await this.selectAll('buckets', true)).map(mapBucket);
  }

  private async folders(): Promise<FolderRecord[]> {
    return (await this.selectAll('folders', true)).map(mapFolder);
  }

  private async files(): Promise<FileRecord[]> {
    return (await this.selectAll('files', false)).map(mapFile);
  }

  private async summaries(): Promise<BucketSummary[]> {
    const [buckets, folders, files] = await Promise.all([this.buckets(), this.folders(), this.files()]);
    return buckets.map((bucket) => {
      const ownFiles = files.filter((file) => file.bucketId === bucket.id);
      return {
        ...bucket,
        fileCount: ownFiles.length,
        folderCount: folders.filter((folder) => folder.bucketId === bucket.id).length,
        totalSize: ownFiles.reduce((sum, file) => sum + file.fileSize, 0),
      };
    });
  }

  async listBuckets(): Promise<BucketSummary[]> {
    return this.summaries();
  }

  async getBucket(id: string): Promise<BucketSummary | null> {
    return (await this.summaries()).find((bucket) => bucket.id === id) ?? null;
  }

  async findBucketByName(name: string): Promise<BucketRecord | null> {
    const { data, error } = await this.client.from('buckets').select('*').ilike('name', name).limit(1).maybeSingle();
    if (error) fail('findBucketByName', error);
    return data ? mapBucket(data) : null;
  }

  async createBucket(input: { name: string; description: string; isProtected?: boolean }): Promise<BucketRecord> {
    if (await this.findBucketByName(input.name)) throw conflict('Nama bucket sudah digunakan.');
    const { data, error } = await this.client
      .from('buckets')
      .insert({ name: input.name, description: input.description, is_protected: Boolean(input.isProtected) })
      .select('*')
      .single();
    if (error) fail('createBucket', error);
    return mapBucket(data);
  }

  async setBucketProtected(id: string, isProtected: boolean): Promise<void> {
    const { error } = await this.client.from('buckets').update({ is_protected: isProtected }).eq('id', id);
    if (error) fail('setBucketProtected', error);
  }

  async deleteBucket(id: string): Promise<void> {
    const { error } = await this.client.from('buckets').delete().eq('id', id);
    if (error) fail('deleteBucket', error);
  }

  async listFolders(bucketId: string, parentId: string | null): Promise<FolderSummary[]> {
    const [folders, files] = await Promise.all([this.folders(), this.files()]);
    return summarizeFolders(
      folders,
      files.filter((file) => file.bucketId === bucketId),
      bucketId,
      parentId,
    );
  }

  async listFolderTree(bucketId: string): Promise<FolderTreeItem[]> {
    return buildFolderTree(await this.folders(), bucketId);
  }

  async getFolder(id: string): Promise<FolderRecord | null> {
    const { data, error } = await this.client.from('folders').select('*').eq('id', id).maybeSingle();
    if (error) fail('getFolder', error);
    return data ? mapFolder(data) : null;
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
    let query = this.client.from('folders').select('*').eq('bucket_id', bucketId).ilike('name', name);
    query = parentId ? query.eq('parent_folder_id', parentId) : query.is('parent_folder_id', null);
    if (excludeId) query = query.neq('id', excludeId);
    const { data, error } = await query.limit(1).maybeSingle();
    if (error) fail('findFolderByName', error);
    return data ? mapFolder(data) : null;
  }

  async createFolder(input: { bucketId: string; parentFolderId: string | null; name: string }): Promise<FolderRecord> {
    if (await this.findFolderByName(input.bucketId, input.parentFolderId, input.name)) {
      throw conflict('Folder dengan nama tersebut sudah ada di lokasi ini.');
    }
    const { data, error } = await this.client
      .from('folders')
      .insert({ bucket_id: input.bucketId, parent_folder_id: input.parentFolderId, name: input.name })
      .select('*')
      .single();
    if (error) fail('createFolder', error);
    return mapFolder(data);
  }

  async renameFolder(id: string, name: string): Promise<FolderRecord> {
    const existing = await this.getFolder(id);
    if (!existing) throw notFound('Folder tidak ditemukan.');
    if (await this.findFolderByName(existing.bucketId, existing.parentFolderId, name, id)) {
      throw conflict('Folder dengan nama tersebut sudah ada di lokasi ini.');
    }
    const { data, error } = await this.client.from('folders').update({ name }).eq('id', id).select('*').single();
    if (error) fail('renameFolder', error);
    return mapFolder(data);
  }

  async deleteFolder(id: string): Promise<void> {
    const { error } = await this.client.from('folders').delete().eq('id', id);
    if (error) fail('deleteFolder', error);
  }

  async listFilesInFolderTree(folderId: string): Promise<FileRecord[]> {
    const { data: folderRow, error: folderError } = await this.client
      .from('folders')
      .select('*')
      .eq('id', folderId)
      .maybeSingle();
    if (folderError) fail('listFilesInFolderTree:folder', folderError);
    if (!folderRow) return [];

    const { data: folderRows, error: foldersError } = await this.client
      .from('folders')
      .select('*')
      .eq('bucket_id', folderRow.bucket_id);
    if (foldersError) fail('listFilesInFolderTree:folders', foldersError);

    const folders = (folderRows ?? []).map(mapFolder);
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

    const { data, error } = await this.client.from('files').select('*').in('folder_id', [...ids]);
    if (error) fail('listFilesInFolderTree:files', error);
    return (data ?? []).map(mapFile);
  }

  async listFiles(query: FileQuery): Promise<PaginatedFiles> {
    const [files, buckets, folders] = await Promise.all([this.files(), this.buckets(), this.folders()]);
    return paginateFiles(assembleFiles(files, buckets, folders), query);
  }

  async listAllFiles(bucketId?: string): Promise<FileWithMeta[]> {
    const [files, buckets, folders] = await Promise.all([this.files(), this.buckets(), this.folders()]);
    const assembled = assembleFiles(files, buckets, folders);
    return bucketId ? assembled.filter((file) => file.bucketId === bucketId) : assembled;
  }

  async getFile(id: string): Promise<FileWithMeta | null> {
    const record = await this.getFileRecord(id);
    if (!record) return null;
    const [buckets, folders] = await Promise.all([this.buckets(), this.folders()]);
    return assembleFiles([record], buckets, folders)[0] ?? null;
  }

  async getFileRecord(id: string): Promise<FileRecord | null> {
    const { data, error } = await this.client.from('files').select('*').eq('id', id).maybeSingle();
    if (error) fail('getFileRecord', error);
    return data ? mapFile(data) : null;
  }

  async findFileByName(
    bucketId: string,
    folderId: string | null,
    fileName: string,
    excludeId?: string,
  ): Promise<FileRecord | null> {
    let query = this.client.from('files').select('*').eq('bucket_id', bucketId).ilike('file_name', fileName);
    query = folderId ? query.eq('folder_id', folderId) : query.is('folder_id', null);
    if (excludeId) query = query.neq('id', excludeId);
    const { data, error } = await query.limit(1).maybeSingle();
    if (error) fail('findFileByName', error);
    return data ? mapFile(data) : null;
  }

  async createFile(input: NewFileRecord): Promise<FileRecord> {
    const { data, error } = await this.client
      .from('files')
      .insert({
        bucket_id: input.bucketId,
        folder_id: input.folderId,
        file_name: input.fileName,
        file_type: input.fileType,
        file_size: input.fileSize,
        storage_path: input.storagePath,
        created_at: isoNow(),
      })
      .select('*')
      .single();
    if (error) fail('createFile', error);
    return mapFile(data);
  }

  async updateFile(
    id: string,
    patch: Partial<Pick<FileRecord, 'bucketId' | 'folderId' | 'fileName' | 'fileSize' | 'storagePath' | 'fileType'>>,
  ): Promise<FileRecord> {
    const payload: Record<string, unknown> = {};
    if (patch.bucketId !== undefined) payload.bucket_id = patch.bucketId;
    if (patch.folderId !== undefined) payload.folder_id = patch.folderId;
    if (patch.fileName !== undefined) payload.file_name = patch.fileName;
    if (patch.fileSize !== undefined) payload.file_size = patch.fileSize;
    if (patch.storagePath !== undefined) payload.storage_path = patch.storagePath;
    if (patch.fileType !== undefined) payload.file_type = patch.fileType;

    const { data, error } = await this.client.from('files').update(payload).eq('id', id).select('*').single();
    if (error) fail('updateFile', error);
    return mapFile(data);
  }

  async deleteFile(id: string): Promise<void> {
    const { error } = await this.client.from('files').delete().eq('id', id);
    if (error) fail('deleteFile', error);
  }

  async getTotals(): Promise<Totals> {
    const [files, folders] = await Promise.all([this.selectAll('files', false), this.selectAll('folders', true)]);
    return {
      fileCount: files.length,
      folderCount: folders.length,
      totalSize: files.reduce((sum, row) => sum + Number(row.file_size ?? 0), 0),
    };
  }

  async getTypeBreakdown(): Promise<TypeBreakdown[]> {
    const rows = await this.selectAll('files', false);
    return FILE_TYPES.map((type) => {
      const own = rows.filter((row) => row.file_type === type);
      return { type, count: own.length, size: own.reduce((sum, row) => sum + Number(row.file_size ?? 0), 0) };
    });
  }

  async logActivity(input: {
    userId: string | null;
    action: string;
    description: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    const { error } = await this.client.from('activity_logs').insert({
      user_id: input.userId,
      action: input.action,
      description: input.description,
      metadata: input.metadata ?? {},
    });
    if (error) fail('logActivity', error);
  }

  async listActivity(limit: number): Promise<ActivityLog[]> {
    const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
    const { data, error } = await this.client
      .from('activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(safeLimit);
    if (error) fail('listActivity', error);
    return (data ?? []).map(mapActivity);
  }

  async listTrash(limit: number): Promise<ActivityLog[]> {
    const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
    const { data, error } = await this.client
      .from('activity_logs')
      .select('*')
      .eq('action', 'file.delete')
      .order('created_at', { ascending: false })
      .limit(safeLimit);
    if (error) fail('listTrash', error);
    return (data ?? []).map(mapActivity);
  }
}
