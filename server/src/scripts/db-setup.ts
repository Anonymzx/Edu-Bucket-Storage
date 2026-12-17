import fs from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';
import { config } from '../config.js';

async function main(): Promise<void> {
  const url = config.supabase.databaseUrl || process.env.DATABASE_URL || '';
  if (!url) {
    throw new Error('DATABASE_URL belum diisi di server/.env. Ambil connection string dari Supabase → Project Settings → Database.');
  }
  const schemaPath = path.join(config.serverRoot, 'supabase', 'schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');
  const needsSsl = /supabase\.co|sslmode=require/i.test(url);
  const client = new Client({
    connectionString: url,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });
  await client.connect();
  try {
    console.log('[db:setup] Menjalankan supabase/schema.sql ...');
    await client.query(sql);
    console.log('[db:setup] Selesai. Tabel, index, RLS policy, dan bucket storage sudah siap.');
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error('[db:setup] Gagal:', error instanceof Error ? error.message : error);
  process.exit(1);
});
