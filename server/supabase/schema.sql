-- ════════════════════════════════════════════════════════════════
-- EDU CLOUD STORAGE — skema Supabase PostgreSQL + Storage + RLS
-- Jalankan di Supabase Dashboard → SQL Editor (atau: npm run db:setup)
-- ════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── TABEL ───────────────────────────────────────────────────────
create table if not exists public.buckets (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
    check (name ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$'),
  description text not null default '',
  is_protected boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  bucket_id uuid not null references public.buckets(id) on delete cascade,
  parent_folder_id uuid references public.folders(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  bucket_id uuid not null references public.buckets(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete cascade,
  file_name text not null check (char_length(trim(file_name)) between 1 and 180),
  file_type text not null check (file_type in ('pdf', 'docx', 'xlsx', 'jpg')),
  file_size bigint not null check (file_size >= 0),
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  action text not null,
  description text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ── INDEX & CONSTRAINT ──────────────────────────────────────────
create unique index if not exists folders_unique_name_idx
  on public.folders (bucket_id, coalesce(parent_folder_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));
create index if not exists folders_bucket_parent_idx on public.folders (bucket_id, parent_folder_id);
create index if not exists files_bucket_idx on public.files (bucket_id);
create index if not exists files_folder_idx on public.files (folder_id);
create index if not exists files_created_at_idx on public.files (created_at desc);
create index if not exists files_name_idx on public.files (lower(file_name));
create index if not exists activity_created_at_idx on public.activity_logs (created_at desc);
create index if not exists activity_action_idx on public.activity_logs (action);

-- ── HELPER: apakah JWT pengguna adalah administrator? ───────────
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ── ROW LEVEL SECURITY ──────────────────────────────────────────
alter table public.buckets enable row level security;
alter table public.folders enable row level security;
alter table public.files enable row level security;
alter table public.activity_logs enable row level security;

revoke all on public.buckets, public.folders, public.files, public.activity_logs from anon;
grant select, insert, update, delete on public.buckets, public.folders, public.files, public.activity_logs to authenticated;
grant all on public.buckets, public.folders, public.files, public.activity_logs to service_role;

drop policy if exists "admin_all_buckets" on public.buckets;
create policy "admin_all_buckets" on public.buckets
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_folders" on public.folders;
create policy "admin_all_folders" on public.folders
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_files" on public.files;
create policy "admin_all_files" on public.files
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_activity" on public.activity_logs;
create policy "admin_all_activity" on public.activity_logs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ── SUPABASE STORAGE: bucket privat ─────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'edu-cloud-storage',
  'edu-cloud-storage',
  false,
  52428800,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Objek hanya boleh diakses administrator yang sudah login.
-- Backend memakai service_role key (tetap di server) untuk upload/download.
drop policy if exists "admin_read_edu_cloud_objects" on storage.objects;
create policy "admin_read_edu_cloud_objects" on storage.objects
  for select to authenticated
  using (bucket_id = 'edu-cloud-storage' and public.is_admin());

drop policy if exists "admin_insert_edu_cloud_objects" on storage.objects;
create policy "admin_insert_edu_cloud_objects" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'edu-cloud-storage' and public.is_admin());

drop policy if exists "admin_update_edu_cloud_objects" on storage.objects;
create policy "admin_update_edu_cloud_objects" on storage.objects
  for update to authenticated
  using (bucket_id = 'edu-cloud-storage' and public.is_admin())
  with check (bucket_id = 'edu-cloud-storage' and public.is_admin());

drop policy if exists "admin_delete_edu_cloud_objects" on storage.objects;
create policy "admin_delete_edu_cloud_objects" on storage.objects
  for delete to authenticated
  using (bucket_id = 'edu-cloud-storage' and public.is_admin());

-- ── CATATAN ADMIN ───────────────────────────────────────────────
-- 1. Buat user di Authentication → Users → Add user (email + password).
-- 2. Jadikan administrator dengan salah satu cara:
--    a) Authentication → Users → user → app_metadata: {"role":"admin"}
--    b) isi ADMIN_EMAILS di server/.env dengan email user tersebut
-- 3. Nonaktifkan "Allow new users to sign up" di Authentication → Providers → Email.
