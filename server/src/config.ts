import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const isVercel = Boolean(process.env.VERCEL);
// Saat dev: src/ → naik satu folder. Saat build: dist/ → naik satu folder.
// Di Vercel function, file bundle berada di /var/task sehingga root proyek
// tidak dapat ditulis; gunakan penyimpanan sementara /tmp.
const serverRoot = isVercel ? process.cwd() : path.resolve(here, '..');
const writableRoot = isVercel ? path.join('/tmp', 'edu-cloud-storage') : serverRoot;

dotenv.config({ path: path.join(serverRoot, '.env') });

function intEnv(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function resolveFromServer(value: string): string {
  return path.isAbsolute(value) ? value : path.resolve(serverRoot, value);
}

const supabaseUrl = (process.env.SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY ?? '').trim();
const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();

const hasSupabase = Boolean(supabaseUrl && supabaseAnonKey && supabaseServiceKey);
const blobToken = (process.env.BLOB_READ_WRITE_TOKEN ?? '').trim();
const blobPrefix = (process.env.BLOB_PREFIX ?? 'edu-cloud-storage').replace(/^\/+|\/+$/g, '') || 'edu-cloud-storage';
const requestedBackend = (process.env.DATA_BACKEND ?? 'local').toLowerCase();
const mode: 'local' | 'supabase' =
  requestedBackend === 'supabase' ? 'supabase' : 'local';

if (requestedBackend === 'supabase' && !hasSupabase) {
  throw new Error(
    'DATA_BACKEND=supabase tetapi SUPABASE_URL, SUPABASE_ANON_KEY, atau SUPABASE_SERVICE_ROLE_KEY belum diisi.',
  );
}

const configuredOrigins = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

const vercelOrigins = [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
]
  .filter((value): value is string => Boolean(value))
  .map((host) => `https://${host}`);

export const config = {
  serverRoot,
  isVercel,
  port: intEnv('PORT', 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  mode,
  clientOrigins: Array.from(new Set([...configuredOrigins, ...vercelOrigins])),
  maxFileSizeBytes: intEnv('MAX_FILE_SIZE_MB', 20) * 1024 * 1024,
  maxFileSizeMb: intEnv('MAX_FILE_SIZE_MB', 20),
  storageQuotaBytes: intEnv('STORAGE_QUOTA_BYTES', 5 * 1024 * 1024 * 1024),
  local: {
    adminEmail: (process.env.LOCAL_ADMIN_EMAIL ?? 'admin').trim().toLowerCase(),
    adminPassword: process.env.LOCAL_ADMIN_PASSWORD ?? 'admin',
    jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me-please-32chars',
    dbPath: resolveFromServer(
      process.env.LOCAL_DB_PATH ?? (isVercel ? path.join(writableRoot, 'data', 'educloud.db') : './data/educloud.db'),
    ),
    storageDir: resolveFromServer(
      process.env.LOCAL_STORAGE_DIR ?? (isVercel ? path.join(writableRoot, 'storage') : './storage'),
    ),
    demoAssetsDir: process.env.DEMO_ASSETS_DIR
      ? resolveFromServer(process.env.DEMO_ASSETS_DIR)
      : path.join(writableRoot, 'demo-assets'),
  },
  vercelBlob: {
    // Di Vercel tanpa Supabase, SQLite & file disimpan di Vercel Blob agar
    // konsisten antar instance Function dan tidak hilang saat cold start.
    enabled: isVercel && Boolean(blobToken),
    prefix: blobPrefix,
    dbRemotePath: `${blobPrefix}/database/educloud.db`,
    storagePrefix: `${blobPrefix}/storage`,
  },
  supabase: {
    url: supabaseUrl,
    anonKey: supabaseAnonKey,
    serviceKey: supabaseServiceKey,
    storageBucket: process.env.SUPABASE_STORAGE_BUCKET ?? 'edu-cloud-storage',
    databaseUrl: process.env.DATABASE_URL ?? '',
    adminEmails: (process.env.ADMIN_EMAILS ?? '')
      .split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  },
  serveClient: (process.env.SERVE_CLIENT ?? 'false').toLowerCase() === 'true',
  clientDist: resolveFromServer(process.env.CLIENT_DIST ?? '../frontend/dist'),
} as const;

/**
 * Origin diizinkan bila terdaftar di CLIENT_ORIGIN, merupakan domain Vercel
 * (production/preview alias apa pun untuk project ini), atau localhost untuk dev.
 */
export function isOriginAllowed(origin: string): boolean {
  if (config.clientOrigins.includes('*') || config.clientOrigins.includes(origin)) return true;
  try {
    const url = new URL(origin);
    if (url.protocol === 'https:' && url.hostname.endsWith('.vercel.app')) return true;
    if (url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')) return true;
  } catch {
    return false;
  }
  return false;
}

export type AppConfig = typeof config;
