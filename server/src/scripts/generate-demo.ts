import { DEMO_ASSETS_DIR, ensureDemoAssets } from '../demo/assets.js';

ensureDemoAssets(true)
  .then(() => console.log(`[demo] ${DEMO_ASSETS_DIR} siap.`))
  .catch((error) => {
    console.error('[demo] Gagal membuat aset:', error);
    process.exit(1);
  });
