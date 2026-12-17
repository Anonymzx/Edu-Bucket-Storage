import path from 'node:path';
import { badRequest } from './errors.js';
import type { FileType } from './types.js';

const EXTENSION_TO_TYPE: Record<string, FileType> = {
  pdf: 'pdf',
  docx: 'docx',
  xlsx: 'xlsx',
  jpg: 'jpg',
  jpeg: 'jpg',
};

export function extensionOf(fileName: string): string {
  const ext = path.extname(fileName).replace('.', '').toLowerCase();
  return ext === 'jpeg' ? 'jpg' : ext;
}

export function rawExtensionOf(fileName: string): string {
  return path.extname(fileName).replace('.', '').toLowerCase();
}

export function fileTypeFromName(fileName: string): FileType | null {
  return EXTENSION_TO_TYPE[rawExtensionOf(fileName)] ?? null;
}

export function sanitizeFileName(input: string): string {
  let name = String(input ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  name = name.replace(/^\.+/, '').replace(/[. ]+$/g, '');
  if (!name) return 'file';
  if (name.length > 180) {
    const ext = path.extname(name);
    const base = name.slice(0, 180 - ext.length);
    name = `${base}${ext}`;
  }
  return name;
}

export function sanitizeFolderName(input: string): string {
  const name = String(input ?? '').replace(/\s+/g, ' ').trim();
  if (!name) throw badRequest('Nama folder wajib diisi.');
  if (name === '.' || name === '..') throw badRequest('Nama folder tidak valid.');
  if (/[\\/:*?"<>|\u0000-\u001f\u007f]/.test(name)) {
    throw badRequest('Nama folder tidak boleh mengandung karakter \\ / : * ? " < > |.');
  }
  if (name.length > 80) throw badRequest('Nama folder maksimal 80 karakter.');
  return name;
}

export function slugifyBucketName(input: string): string {
  return String(input ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function isValidBucketName(name: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(name);
}

export function buildStoragePath(bucketName: string, folderPath: string, fileName: string): string {
  return [bucketName, ...folderPath.split('/').filter(Boolean), fileName].join('/');
}

export function normalizeRenameFileName(input: string, current: { fileName: string; fileType: FileType }): string {
  let next = sanitizeFileName(input);
  const newType = fileTypeFromName(next);
  if (!newType) {
    const currentRawExt = rawExtensionOf(current.fileName).replace(/[^a-z0-9]/g, '') || current.fileType;
    next = `${next}.${currentRawExt}`;
  }
  const normalizedType = fileTypeFromName(next);
  if (!normalizedType) throw badRequest('Ekstensi file tidak dikenali. Gunakan PDF, DOCX, XLSX, atau JPG.');
  if (normalizedType !== current.fileType) {
    throw badRequest(`Ekstensi file tidak boleh diubah. File ini bertipe .${current.fileType}.`);
  }
  return next;
}

export function makeUniqueFileName(desired: string, existingLowercase: Set<string>): string {
  if (!existingLowercase.has(desired.toLowerCase())) return desired;
  const ext = path.extname(desired);
  const base = ext ? desired.slice(0, -ext.length) : desired;
  for (let i = 1; i < 10_000; i += 1) {
    const candidate = `${base} (${i})${ext}`;
    if (!existingLowercase.has(candidate.toLowerCase())) return candidate;
  }
  return `${base} (${Date.now()})${ext}`;
}

export function isoNow(): string {
  return new Date().toISOString();
}

export function toIso(value: unknown): string {
  if (typeof value === 'string') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toISOString();
  }
  return new Date().toISOString();
}

export function folderPathFromAncestors(folder: { name: string }[]): string {
  return folder.map((item) => item.name).join('/');
}
