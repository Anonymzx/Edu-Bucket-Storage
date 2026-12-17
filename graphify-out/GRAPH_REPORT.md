# Graph Report - Edu Bucket Storage  (2026-12-17)

## Corpus Check
- 81 files · ~36,347 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: .example 2, (none) 1, .css 1)

## Summary
- 699 nodes · 1860 edges · 35 communities (28 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- DashboardPage.tsx
- routes.ts
- sqlite.ts
- frontend/package.json
- SupabaseRepository
- SqliteRepository
- server/package.json
- Repository
- dependencies
- config.ts
- FolderRecord
- compilerOptions
- scripts
- assets.ts
- services
- compilerOptions
- EDU CLOUD STORAGE
- Dokumentasi UAS — EDU CLOUD STORAGE
- toIso
- Panduan Deployment — EDU CLOUD STORAGE
- scripts
- 5. Alur Proses
- edu-cloud-api
- ThemeContext.tsx
- frontend/vercel.json
- BucketRecord
- 4. Struktur Database
- 7. Hasil Pengujian
- 4. Deploy backend ke Render
- express.d.ts
- jpeg-js.d.ts

## God Nodes (most connected - your core abstractions)
1. `SqliteRepository` - 42 edges
2. `SupabaseRepository` - 39 edges
3. `Repository` - 37 edges
4. `notFound()` - 28 edges
5. `lucide-react` - 27 edges
6. `getErrorMessage()` - 27 edges
7. `FolderRecord` - 25 edges
8. `FileRecord` - 25 edges
9. `react` - 23 edges
10. `useWorkspace()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `5.6 Seed idempoten` --references--> `seedDefaults()`  [INFERRED]
  docs/DOKUMENTASI_UAS.md → server/src/demo/seed.ts
- `ActivityListProps` --references--> `ActivityLog`  [EXTRACTED]
  frontend/src/components/ActivityList.tsx → frontend/src/types.ts
- `FileRowActionsProps` --references--> `FileItem`  [EXTRACTED]
  frontend/src/components/FileActions.tsx → frontend/src/types.ts
- `FileIconProps` --references--> `FileType`  [EXTRACTED]
  frontend/src/components/FileIcon.tsx → frontend/src/types.ts
- `FilePreviewModalProps` --references--> `FileItem`  [EXTRACTED]
  frontend/src/components/FilePreviewModal.tsx → frontend/src/types.ts

## Import Cycles
- None detected.

## Communities (35 total, 7 thin omitted)

### Community 0 - "DashboardPage.tsx"
Cohesion: 0.06
Nodes (114): App(), ACTION_STYLES, ActivityList(), ActivityListProps, ConfirmDialog(), ConfirmDialogProps, CreateBucketModal(), CreateBucketModalProps (+106 more)

### Community 1 - "routes.ts"
Cohesion: 0.06
Nodes (65): express, AuthResult, AuthService, digest(), LocalAuthService, requireAuth(), safeEqual(), SupabaseAuthService (+57 more)

### Community 2 - "sqlite.ts"
Cohesion: 0.12
Nodes (25): assembleFiles(), buildFolderTree(), folderPathOf(), paginateFiles(), summarizeFolders(), ActivityRow, BucketRow, CountRow (+17 more)

### Community 3 - "frontend/package.json"
Cohesion: 0.08
Nodes (31): dependencies, lucide-react@^0.475.0, react@^18.3.1, react-dom@^18.3.1, react-router-dom@^6.28.2, devDependencies, autoprefixer@^10.4.20, postcss@^8.5.2 (+23 more)

### Community 4 - "SupabaseRepository"
Cohesion: 0.15
Nodes (4): fail(), mapBucket(), mapFile(), SupabaseRepository

### Community 5 - "SqliteRepository"
Cohesion: 0.12
Nodes (3): mapFile(), SqliteRepository, BucketSummary

### Community 6 - "server/package.json"
Cohesion: 0.11
Nodes (25): tsup, tsx, @types/cors, @types/express, @types/jsonwebtoken, @types/multer, @types/node, @types/pdfkit (+17 more)

### Community 7 - "Repository"
Cohesion: 0.11
Nodes (5): Repository, FileRecord, FileWithMeta, NewFileRecord, isoNow()

### Community 8 - "dependencies"
Cohesion: 0.08
Nodes (24): cors, docx, dotenv, exceljs, jpeg-js, jsonwebtoken, multer, pdfkit (+16 more)

### Community 9 - "config.ts"
Cohesion: 0.11
Nodes (14): AppConfig, hasSupabase, here, requestedBackend, serverRoot, supabaseAnonKey, supabaseServiceKey, supabaseUrl (+6 more)

### Community 10 - "FolderRecord"
Cohesion: 0.20
Nodes (4): mapFolder(), mapFolder(), conflict(), FolderRecord

### Community 11 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 12 - "scripts"
Cohesion: 0.12
Nodes (16): description, devDependencies, concurrently@^9.1.2, name, private, scripts, build, dev (+8 more)

### Community 13 - "assets.ts"
Cohesion: 0.22
Nodes (13): buildDemoAsset(), buildDocx(), buildJpg(), buildPdf(), buildXlsx(), DEMO_ASSETS_DIR, ensureDemoAssets(), readDemoAsset() (+5 more)

### Community 14 - "services"
Cohesion: 0.13
Nodes (14): generateValue, key, sync, value, services, buildCommand, envVars, healthCheckPath (+6 more)

### Community 15 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution, noEmit, resolveJsonModule (+5 more)

### Community 16 - "EDU CLOUD STORAGE"
Cohesion: 0.15
Nodes (13): Dokumentasi, EDU CLOUD STORAGE, Endpoint API, Environment variable, Fitur, Keamanan dan batasan, Menjalankan secara lokal, Mode backend (+5 more)

### Community 17 - "Dokumentasi UAS — EDU CLOUD STORAGE"
Cohesion: 0.18
Nodes (11): 10. Checklist screenshot, 11. Kesimpulan, 1. Latar Belakang, 2.1 Kebutuhan fungsional, 2.2 Kebutuhan non-fungsional, 2. Kebutuhan, 3. Arsitektur Sistem, 6. Struktur Kode (+3 more)

### Community 18 - "toIso"
Cohesion: 0.27
Nodes (4): mapActivity(), mapActivity(), ActivityLog, toIso()

### Community 19 - "Panduan Deployment — EDU CLOUD STORAGE"
Cohesion: 0.22
Nodes (9): 1. Ringkasan arsitektur produksi, 2. Prasyarat, 3. Siapkan Supabase, 5. Deploy frontend ke Vercel, 6. Alternatif satu layanan (backend menyajikan frontend), 7. Verifikasi pasca-deploy, 8. Keterbatasan platform, 9. Troubleshooting (+1 more)

### Community 20 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, db:setup, dev, generate:demo, seed, smoke, start (+1 more)

### Community 21 - "5. Alur Proses"
Cohesion: 0.29
Nodes (7): 5.1 Login administrator, 5.2 Upload file, 5.3 Rename dan move file, 5.4 Delete dan Trash, 5.5 Pencarian, filter, sort, pagination, 5.6 Seed idempoten, 5. Alur Proses

### Community 22 - "edu-cloud-api"
Cohesion: 0.29
Nodes (6): buildCommand, entrypoint, root, rewrites, services, edu-cloud-api

### Community 23 - "ThemeContext.tsx"
Cohesion: 0.40
Nodes (5): readInitialTheme(), Theme, ThemeContext, ThemeContextValue, ThemeProvider()

### Community 24 - "frontend/vercel.json"
Cohesion: 0.33
Nodes (5): buildCommand, framework, outputDirectory, rewrites, $schema

### Community 26 - "4. Struktur Database"
Cohesion: 0.50
Nodes (4): 4.1 Tabel, 4.2 Keamanan database (RLS), 4.3 Struktur bucket dan folder bawaan, 4. Struktur Database

### Community 27 - "7. Hasil Pengujian"
Cohesion: 0.50
Nodes (4): 7.1 Smoke test API (mode lokal), 7.2 Uji antarmuka di browser, 7.3 Belum diuji, 7. Hasil Pengujian

### Community 28 - "4. Deploy backend ke Render"
Cohesion: 0.50
Nodes (4): 4. Deploy backend ke Render, Deploy backend ke Railway (alternatif), Opsi A — Blueprint (disarankan), Opsi B — Manual di Render

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `seedDefaults()` connect `routes.ts` to `assets.ts`, `5. Alur Proses`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **Should `DashboardPage.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.056688741721854306 - nodes in this community are weakly interconnected._
- **Why does `5.6 Seed idempoten` connect `5. Alur Proses` to `routes.ts`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `routes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.055341055341055344 - nodes in this community are weakly interconnected._
- **Why does `5. Alur Proses` connect `5. Alur Proses` to `Dokumentasi UAS — EDU CLOUD STORAGE`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `sqlite.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12312312312312312 - nodes in this community are weakly interconnected._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07765151515151515 - nodes in this community are weakly interconnected._