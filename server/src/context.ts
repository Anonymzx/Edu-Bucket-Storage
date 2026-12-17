import { config } from './config.js';
import { LocalAuthService, SupabaseAuthService, type AuthService } from './auth.js';
import { createBlobSyncedRepository } from './db/blob-synced.js';
import type { Repository } from './db/repository.js';
import { SqliteRepository } from './db/sqlite.js';
import { SupabaseRepository } from './db/supabase.js';
import { VercelBlobStorageAdapter } from './storage/blob.js';
import { LocalStorageAdapter } from './storage/local.js';
import type { StorageAdapter } from './storage/storage.js';
import { SupabaseStorageAdapter } from './storage/supabase.js';

export interface AppContext {
  mode: 'local' | 'supabase';
  repo: Repository;
  storage: StorageAdapter;
  auth: AuthService;
}

export function buildContext(): AppContext {
  if (config.mode === 'supabase') {
    return {
      mode: 'supabase',
      repo: new SupabaseRepository(config.supabase.url, config.supabase.serviceKey),
      storage: new SupabaseStorageAdapter(config.supabase.url, config.supabase.serviceKey, config.supabase.storageBucket),
      auth: new SupabaseAuthService(),
    };
  }

  if (config.vercelBlob.enabled) {
    const sqlite = new SqliteRepository(config.local.dbPath);
    return {
      mode: 'local',
      repo: createBlobSyncedRepository(sqlite, config.local.dbPath, config.vercelBlob.dbRemotePath),
      storage: new VercelBlobStorageAdapter(config.vercelBlob.storagePrefix),
      auth: new LocalAuthService(),
    };
  }

  return {
    mode: 'local',
    repo: new SqliteRepository(config.local.dbPath),
    storage: new LocalStorageAdapter(config.local.storageDir),
    auth: new LocalAuthService(),
  };
}

export async function initContext(ctx: AppContext): Promise<void> {
  await ctx.repo.init();
  if (ctx.storage instanceof LocalStorageAdapter) await ctx.storage.ensureRoot();
}
