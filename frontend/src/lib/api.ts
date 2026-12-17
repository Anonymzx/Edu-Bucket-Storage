import type { FileItem, HealthInfo } from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const TOKEN_KEY = 'edu-cloud-token';

export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string): void {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* penyimpanan browser tidak tersedia */
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* abaikan */
    }
  },
};

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Terjadi kesalahan. Coba lagi.';
}

function notifyIfUnauthorized(status: number, path: string): void {
  if (status === 401 && !path.startsWith('/auth/login')) {
    window.dispatchEvent(new Event('auth:expired'));
  }
}

async function parseError(response: Response): Promise<ApiError> {
  let message = `Permintaan gagal (HTTP ${response.status}).`;
  let code = 'API_ERROR';
  try {
    const data = (await response.json()) as { error?: string; code?: string };
    if (data.error) message = data.error;
    if (data.code) code = data.code;
  } catch {
    /* respons bukan JSON */
  }
  return new ApiError(response.status, message, code);
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (auth) {
    const token = tokenStore.get();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'Tidak dapat terhubung ke server. Periksa koneksi Anda dan pastikan backend berjalan.');
  }
  if (!response.ok) {
    const error = await parseError(response);
    notifyIfUnauthorized(response.status, path);
    throw error;
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function fetchBlob(path: string): Promise<Blob> {
  const token = tokenStore.get();
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new ApiError(0, 'Tidak dapat terhubung ke server.');
  }
  if (!response.ok) {
    const error = await parseError(response);
    notifyIfUnauthorized(response.status, path);
    throw error;
  }
  return response.blob();
}

export const api = {
  base: API_BASE,
  getHealth: () => request<HealthInfo>('/health', { auth: false }),
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  getBlob: fetchBlob,
};

export function uploadFile(
  file: File,
  bucketId: string,
  folderId: string | null,
  onProgress: (percent: number) => void,
): Promise<FileItem> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/files/upload`);
    const token = tokenStore.get();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.responseType = 'json';

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Koneksi terputus saat mengunggah file.'));
    xhr.onload = () => {
      const status = xhr.status;
      const body = (xhr.response ?? {}) as { file?: FileItem; error?: string; code?: string };
      if (status >= 200 && status < 300 && body.file) {
        onProgress(100);
        resolve(body.file);
        return;
      }
      notifyIfUnauthorized(status, '/files/upload');
      reject(new ApiError(status || 0, body.error || `Upload gagal (HTTP ${status}).`, body.code));
    };

    const form = new FormData();
    form.append('bucketId', bucketId);
    form.append('folderId', folderId ?? '');
    form.append('file', file);
    xhr.send(form);
  });
}

export async function downloadFile(file: Pick<FileItem, 'id' | 'fileName'>): Promise<void> {
  const blob = await fetchBlob(`/files/${file.id}/content?download=1`);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
