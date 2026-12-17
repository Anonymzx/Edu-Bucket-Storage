import { extensionOf } from './format';

const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'xlsx', 'jpg', 'jpeg']);

/** Validasi di sisi klien sebelum upload. Backend tetap memvalidasi ulang. */
export function validateUploadFile(file: File, maxFileSizeMb: number): string | null {
  const ext = extensionOf(file.name);
  if (!ALLOWED_EXTENSIONS.has(ext)) return 'Format tidak didukung. Gunakan PDF, DOCX, XLSX, atau JPG.';
  if (file.size === 0) return 'File kosong tidak dapat diunggah.';
  if (file.size > maxFileSizeMb * 1024 * 1024) return `Ukuran file melebihi batas ${maxFileSizeMb} MB.`;
  return null;
}

export function isValidBucketName(name: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(name);
}
