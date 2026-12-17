import type {
  BucketRecord,
  FileQuery,
  FileRecord,
  FileWithMeta,
  FolderRecord,
  FolderSummary,
  FolderTreeItem,
  PaginatedFiles,
} from '../types.js';

/**
 * Menyusun path folder (mis. "Data_Mahasiswa/2026") dari rantai parent.
 * Aman terhadap data yang tidak konsisten (cycle) karena memakai batas iterasi.
 */
export function folderPathOf(
  folderId: string | null,
  folderMap: Map<string, FolderRecord>,
  cache: Map<string, string> = new Map(),
): string {
  if (!folderId) return '';
  const cached = cache.get(folderId);
  if (cached !== undefined) return cached;

  const parts: string[] = [];
  const seen = new Set<string>();
  let current: string | null = folderId;
  while (current && !seen.has(current)) {
    seen.add(current);
    const folder = folderMap.get(current);
    if (!folder) break;
    parts.unshift(folder.name);
    current = folder.parentFolderId;
  }
  const result = parts.join('/');
  cache.set(folderId, result);
  return result;
}

export function assembleFiles(
  files: FileRecord[],
  buckets: BucketRecord[],
  folders: FolderRecord[],
): FileWithMeta[] {
  const bucketMap = new Map(buckets.map((bucket) => [bucket.id, bucket]));
  const folderMap = new Map(folders.map((folder) => [folder.id, folder]));
  const cache = new Map<string, string>();

  return files.map((file) => {
    const folderPath = folderPathOf(file.folderId, folderMap, cache);
    return {
      ...file,
      bucketName: bucketMap.get(file.bucketId)?.name ?? 'bucket-tidak-dikenal',
      folderPath,
      folderName: folderPath ? folderPath.split('/').pop() ?? null : null,
      url: `/api/files/${file.id}/content`,
    };
  });
}

export function paginateFiles(items: FileWithMeta[], query: FileQuery): PaginatedFiles {
  const search = (query.search ?? '').trim().toLowerCase();
  const type = query.type;
  const bucketId = query.bucketId;
  const folderId = query.folderId;

  let filtered = items.filter((file) => {
    if (bucketId && file.bucketId !== bucketId) return false;
    if (folderId && file.folderId !== folderId) return false;
    if (query.rootOnly && file.folderId !== null) return false;
    if (type && file.fileType !== type) return false;
    if (search) {
      const haystack = `${file.fileName} ${file.fileType} .${file.fileType} ${file.folderPath} ${file.bucketName}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  const sort = query.recent ? 'date' : query.sort ?? 'date';
  const order = query.recent ? 'desc' : query.order ?? 'desc';
  const direction = order === 'asc' ? 1 : -1;

  filtered = [...filtered].sort((a, b) => {
    let result = 0;
    if (sort === 'name') result = a.fileName.localeCompare(b.fileName, 'id', { sensitivity: 'base' });
    else if (sort === 'size') result = a.fileSize - b.fileSize;
    else result = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    if (result === 0) result = a.id.localeCompare(b.id);
    return result * direction;
  });

  const total = filtered.length;
  const limit = Math.min(Math.max(Math.trunc(query.limit ?? 8), 1), 100);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(Math.max(Math.trunc(query.page ?? 1), 1), totalPages);
  const start = (page - 1) * limit;

  return { items: filtered.slice(start, start + limit), total, page, limit, totalPages };
}

export function summarizeFolders(
  folders: FolderRecord[],
  files: Pick<FileRecord, 'folderId' | 'fileSize'>[],
  bucketId: string,
  parentId: string | null,
): FolderSummary[] {
  const directFolders = folders.filter(
    (folder) => folder.bucketId === bucketId && (folder.parentFolderId ?? null) === parentId,
  );

  return directFolders
    .map((folder) => {
      const ownFiles = files.filter((file) => file.folderId === folder.id);
      return {
        ...folder,
        fileCount: ownFiles.length,
        totalSize: ownFiles.reduce((sum, file) => sum + Number(file.fileSize), 0),
        folderCount: folders.filter((candidate) => candidate.parentFolderId === folder.id).length,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
}

export function buildFolderTree(folders: FolderRecord[], bucketId: string): FolderTreeItem[] {
  const folderMap = new Map(folders.map((folder) => [folder.id, folder]));
  const cache = new Map<string, string>();
  return folders
    .filter((folder) => folder.bucketId === bucketId)
    .map((folder) => ({ ...folder, path: folderPathOf(folder.id, folderMap, cache) }))
    .sort((a, b) => a.path.localeCompare(b.path, 'id', { sensitivity: 'base' }));
}
