import { buildContext, initContext } from './context.js';
import { seedDefaults } from './demo/seed.js';

async function main(): Promise<void> {
  const ctx = buildContext();
  await initContext(ctx);
  console.log(`[seed] Mode backend: ${ctx.mode}`);
  const result = await seedDefaults(ctx, { log: (message) => console.log(message) });
  console.log(
    `[seed] Selesai. Bucket baru: ${result.bucketsCreated}, folder baru: ${result.foldersCreated}, file baru: ${result.filesCreated}, file sudah ada: ${result.filesSkipped}.`,
  );
  await ctx.repo.close?.();
}

main().catch((error) => {
  console.error('[seed] Gagal:', error instanceof Error ? error.message : error);
  process.exit(1);
});
