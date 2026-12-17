import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z, ZodError } from 'zod';
import { config } from './config.js';
import type { AppContext } from './context.js';
import { AppError, badRequest, notFound, unauthorized } from './errors.js';
import { requireAuth } from './auth.js';
import { createBucket, deleteBucket, requireBucket } from './services/buckets.js';
import { createFolder, deleteFolder, renameFolder } from './services/folders.js';
import { deleteFile, getFileContent, moveFile, renameFile, uploadFile } from './services/files.js';
import { getDashboardStats } from './services/stats.js';
import { FILE_TYPES, type AuthUser, type FileQuery } from './types.js';

const emptyToUndefined = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? undefined : value);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileSizeBytes, files: 1, fields: 10 },
});

function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function currentUser(req: Request): AuthUser {
  if (!req.user) throw unauthorized();
  return req.user;
}

function parseParentId(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.trim() === '' || raw === 'root') return null;
  return raw;
}

const fileQuerySchema = z.object({
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  type: z.preprocess(emptyToUndefined, z.enum(FILE_TYPES).optional()),
  bucketId: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(64).optional()),
  folderId: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(64).optional()),
  sort: z.preprocess(emptyToUndefined, z.enum(['name', 'date', 'size']).optional()),
  order: z.preprocess(emptyToUndefined, z.enum(['asc', 'desc']).optional()),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(8)),
  recent: z.preprocess((value) => (value === '1' || value === 'true' || value === true ? true : undefined), z.boolean().optional()),
});

const loginSchema = z.object({
  email: z.string().trim().min(1, 'ID atau email wajib diisi.').max(200),
  password: z.string().min(1, 'Password wajib diisi.').max(200),
});

const bucketSchema = z.object({
  name: z.string().trim().min(1, 'Nama bucket wajib diisi.').max(80),
  description: z.string().trim().max(500).optional().default(''),
});

const folderCreateSchema = z.object({
  bucketId: z.string().trim().min(1),
  parentFolderId: z.string().trim().min(1).nullable().optional(),
  name: z.string().trim().min(1, 'Nama folder wajib diisi.').max(80),
});

const renameSchema = z.object({ name: z.string().trim().min(1, 'Nama baru wajib diisi.').max(180) });
const renameFileSchema = z.object({ fileName: z.string().trim().min(1, 'Nama file wajib diisi.').max(180) });
const moveFileSchema = z.object({
  bucketId: z.string().trim().min(1).optional(),
  folderId: z.string().trim().min(1).nullable().optional(),
});
const activityQuerySchema = z.object({
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(10)),
});

export function registerRoutes(ctx: AppContext): Router {
  const router = Router();

  // ── Publik ────────────────────────────────────────────────────
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'EDU CLOUD STORAGE',
      mode: ctx.mode,
      authMode: ctx.mode === 'supabase' ? 'supabase-auth' : 'local-admin',
      storage:
        ctx.mode === 'supabase'
          ? 'supabase-storage'
          : config.vercelBlob.enabled
            ? 'vercel-blob'
            : 'local-filesystem',
      database:
        ctx.mode === 'supabase'
          ? 'supabase-postgresql'
          : config.vercelBlob.enabled
            ? 'sqlite-vercel-blob'
            : 'sqlite-local',
      maxFileSizeMb: config.maxFileSizeMb,
      quotaBytes: config.storageQuotaBytes,
      allowedTypes: FILE_TYPES,
    });
  });

  router.post(
    '/auth/login',
    asyncHandler(async (req, res) => {
      const body = loginSchema.parse(req.body);
      const result = await ctx.auth.login(body.email, body.password);
      res.json(result);
    }),
  );

  // ── Wajib login administrator ─────────────────────────────────
  router.use(requireAuth(ctx.auth));

  router.get('/auth/me', (req, res) => {
    res.json({ user: currentUser(req) });
  });

  // ── Dashboard ─────────────────────────────────────────────────
  router.get(
    '/stats',
    asyncHandler(async (_req, res) => {
      res.json(await getDashboardStats(ctx));
    }),
  );

  router.get(
    '/activity',
    asyncHandler(async (req, res) => {
      const query = activityQuerySchema.parse(req.query);
      res.json({ items: await ctx.repo.listActivity(query.limit) });
    }),
  );

  router.get(
    '/trash',
    asyncHandler(async (req, res) => {
      const query = activityQuerySchema.parse({ limit: req.query.limit ?? 50 });
      res.json({ items: await ctx.repo.listTrash(query.limit) });
    }),
  );

  // ── Buckets ───────────────────────────────────────────────────
  router.get(
    '/buckets',
    asyncHandler(async (_req, res) => {
      res.json({ items: await ctx.repo.listBuckets() });
    }),
  );

  router.post(
    '/buckets',
    asyncHandler(async (req, res) => {
      const body = bucketSchema.parse(req.body);
      const bucket = await createBucket(ctx, currentUser(req), body);
      res.status(201).json(bucket);
    }),
  );

  router.get(
    '/buckets/:id',
    asyncHandler(async (req, res) => {
      const bucket = await ctx.repo.getBucket(req.params.id);
      if (!bucket) throw notFound('Bucket tidak ditemukan.');
      res.json(bucket);
    }),
  );

  router.get(
    '/buckets/:id/folders',
    asyncHandler(async (req, res) => {
      const bucket = await requireBucket(ctx, req.params.id);
      const parentId = parseParentId(req.query.parentId);
      if (parentId) {
        const parent = await ctx.repo.getFolder(parentId);
        if (!parent || parent.bucketId !== bucket.id) throw notFound('Folder induk tidak ditemukan.');
      }
      res.json({ items: await ctx.repo.listFolders(bucket.id, parentId) });
    }),
  );

  router.get(
    '/buckets/:id/folder-tree',
    asyncHandler(async (req, res) => {
      const bucket = await requireBucket(ctx, req.params.id);
      res.json({ items: await ctx.repo.listFolderTree(bucket.id) });
    }),
  );

  router.get(
    '/buckets/:id/contents',
    asyncHandler(async (req, res) => {
      const bucket = await ctx.repo.getBucket(req.params.id);
      if (!bucket) throw notFound('Bucket tidak ditemukan.');
      const folderId = typeof req.query.folderId === 'string' && req.query.folderId.trim() ? req.query.folderId.trim() : null;

      let folder = null;
      let breadcrumbs: { id: string; name: string }[] = [];
      if (folderId) {
        const chain = await ctx.repo.getFolderPath(folderId);
        const current = chain[chain.length - 1];
        if (!current || current.bucketId !== bucket.id) throw notFound('Folder tidak ditemukan di bucket ini.');
        folder = current;
        breadcrumbs = chain.map((item) => ({ id: item.id, name: item.name }));
      }

      const folders = await ctx.repo.listFolders(bucket.id, folderId);
      const filesQuery: FileQuery = folderId
        ? { bucketId: bucket.id, folderId, sort: 'name', order: 'asc', limit: 100 }
        : { bucketId: bucket.id, rootOnly: true, sort: 'name', order: 'asc', limit: 100 };
      const files = await ctx.repo.listFiles(filesQuery);

      res.json({
        bucket,
        folder,
        breadcrumbs,
        folders,
        files: files.items,
        totalFiles: files.total,
      });
    }),
  );

  router.delete(
    '/buckets/:id',
    asyncHandler(async (req, res) => {
      res.json(await deleteBucket(ctx, currentUser(req), req.params.id));
    }),
  );

  // ── Folders ───────────────────────────────────────────────────
  router.post(
    '/folders',
    asyncHandler(async (req, res) => {
      const body = folderCreateSchema.parse(req.body);
      const folder = await createFolder(ctx, currentUser(req), body);
      res.status(201).json(folder);
    }),
  );

  router.patch(
    '/folders/:id',
    asyncHandler(async (req, res) => {
      const body = renameSchema.parse(req.body);
      const folder = await renameFolder(ctx, currentUser(req), req.params.id, body.name);
      res.json(folder);
    }),
  );

  router.delete(
    '/folders/:id',
    asyncHandler(async (req, res) => {
      res.json(await deleteFolder(ctx, currentUser(req), req.params.id));
    }),
  );

  // ── Files ─────────────────────────────────────────────────────
  router.get(
    '/files',
    asyncHandler(async (req, res) => {
      const query = fileQuerySchema.parse(req.query) as FileQuery;
      res.json(await ctx.repo.listFiles(query));
    }),
  );

  router.post('/files/upload', (req, res, next) => {
    upload.single('file')(req, res, (error: unknown) => {
      if (error) {
        next(error);
        return;
      }
      (async () => {
        if (!req.file) throw badRequest('Pilih minimal satu file untuk diunggah.');
        const bucketId = typeof req.body?.bucketId === 'string' ? req.body.bucketId.trim() : '';
        if (!bucketId) throw badRequest('Bucket tujuan wajib dipilih.');
        const rawFolderId = typeof req.body?.folderId === 'string' ? req.body.folderId.trim() : '';
        const folderId = rawFolderId && rawFolderId !== 'root' ? rawFolderId : null;
        const file = await uploadFile(ctx, currentUser(req), {
          bucketId,
          folderId,
          originalName: req.file.originalname,
          buffer: req.file.buffer,
        });
        res.status(201).json({ file });
      })().catch(next);
    });
  });

  router.get(
    '/files/:id/content',
    asyncHandler(async (req, res) => {
      const { file, buffer } = await getFileContent(ctx, req.params.id);
      const forceDownload = req.query.download === '1' || req.query.download === 'true';
      const inlineAllowed = file.fileType === 'pdf' || file.fileType === 'jpg';
      const disposition = !forceDownload && inlineAllowed ? 'inline' : 'attachment';
      const asciiFallback = file.fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
      res.setHeader('Content-Type', file.fileType === 'pdf' ? 'application/pdf' : file.fileType === 'jpg' ? 'image/jpeg' : file.fileType === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Content-Disposition', `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buffer);
    }),
  );

  router.patch(
    '/files/:id',
    asyncHandler(async (req, res) => {
      const body = renameFileSchema.parse(req.body);
      const file = await renameFile(ctx, currentUser(req), req.params.id, body.fileName);
      res.json(file);
    }),
  );

  router.patch(
    '/files/:id/move',
    asyncHandler(async (req, res) => {
      const body = moveFileSchema.parse(req.body);
      const file = await moveFile(ctx, currentUser(req), req.params.id, body);
      res.json(file);
    }),
  );

  router.delete(
    '/files/:id',
    asyncHandler(async (req, res) => {
      res.json(await deleteFile(ctx, currentUser(req), req.params.id));
    }),
  );

  // Endpoint yang tidak dikenal
  router.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.', code: 'NOT_FOUND' });
  });

  return router;
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: `Ukuran file melebihi batas ${config.maxFileSizeMb} MB.`, code: 'FILE_TOO_LARGE' });
      return;
    }
    res.status(400).json({ error: `Upload tidak valid: ${error.message}`, code: 'UPLOAD_ERROR' });
    return;
  }
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    const path = issue?.path?.join('.');
    res.status(400).json({ error: path ? `${path}: ${issue?.message}` : issue?.message ?? 'Data tidak valid.', code: 'VALIDATION_ERROR' });
    return;
  }
  if (error instanceof AppError) {
    res.status(error.status).json({ error: error.message, code: error.code });
    return;
  }
  if ((error as { type?: string } | null)?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Format JSON tidak valid.', code: 'BAD_JSON' });
    return;
  }
  console.error('[server:error]', error);
  res.status(500).json({ error: 'Terjadi kesalahan pada server.', code: 'INTERNAL_ERROR' });
}

export function statusForError(error: unknown): number {
  if (error instanceof AppError) return error.status;
  if (error instanceof ZodError) return 400;
  return 500;
}

