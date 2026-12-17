import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type Router } from 'express';
import { config, isOriginAllowed } from './config.js';
import { buildContext, initContext, type AppContext } from './context.js';
import { seedDefaults } from './demo/seed.js';
import { errorHandler, registerRoutes } from './routes.js';

interface ReadyState {
  ctx: AppContext;
  router: Router;
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Origin tidak diizinkan oleh kebijakan CORS.'));
      }
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  }),
);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '1mb' }));

let readyPromise: Promise<ReadyState> | null = null;

/**
 * Inisialisasi database, storage, dan seed demo dilakukan sekali per instance.
 * Di Vercel (serverless), proses tidak boleh memanggil app.listen() secara
 * langsung; Express app diekspor sebagai default export dan Vercel yang
 * menjalankannya sebagai Function.
 */
function getReady(): Promise<ReadyState> {
  if (!readyPromise) {
    readyPromise = (async () => {
      const ctx = buildContext();
      await initContext(ctx);
      const seedResult = await seedDefaults(ctx);
      console.log(
        `[startup] Data awal siap: ${seedResult.bucketsCreated} bucket baru, ${seedResult.foldersCreated} folder baru, ${seedResult.filesCreated} file demo baru.`,
      );
      console.log(
        `[startup] Mode: ${ctx.mode} (${
          ctx.mode === 'supabase'
            ? 'Supabase PostgreSQL + Storage + Auth'
            : config.vercelBlob.enabled
              ? 'SQLite + Vercel Blob'
              : 'SQLite lokal + folder lokal'
        })`,
      );
      return { ctx, router: registerRoutes(ctx) };
    })();
    readyPromise.catch((error) => {
      console.error('[startup] Gagal memulai server:', error instanceof Error ? error.message : error);
      readyPromise = null;
    });
  }
  return readyPromise;
}

app.use('/api', (req, res, next) => {
  getReady()
    .then(({ router }) => router(req, res, next))
    .catch(next);
});

if (config.serveClient) {
  const indexFile = path.join(config.clientDist, 'index.html');
  if (fs.existsSync(indexFile)) {
    app.use(express.static(config.clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(indexFile);
    });
    console.log(`[startup] Frontend disajikan dari ${config.clientDist}`);
  } else {
    console.warn(`[startup] SERVE_CLIENT=true tetapi ${indexFile} tidak ditemukan. Jalankan build frontend terlebih dahulu.`);
  }
}

app.use(errorHandler);

export default app;

async function startLocalServer(): Promise<void> {
  const { ctx } = await getReady();
  const port = config.port;
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`[startup] EDU CLOUD STORAGE API berjalan di http://localhost:${port}`);
    console.log(`[startup] CORS origin: ${config.clientOrigins.join(', ')}`);
  });

  const shutdown = async (): Promise<void> => {
    console.log('\n[shutdown] Menutup server ...');
    server.close(async () => {
      await ctx.repo.close?.();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (!config.isVercel) {
  startLocalServer().catch((error) => {
    console.error('[startup] Gagal memulai server:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
