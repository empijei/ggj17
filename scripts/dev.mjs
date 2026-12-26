import { startDevServer } from '@web/dev-server';
import { watch } from 'node:fs';
import { copyFile } from 'node:fs/promises';
import { startWatchBuild } from './build.mjs';

const esbuildCtx = await startWatchBuild();

// Keep dist/styles.css synced on edits during dev
const styleWatcher = watch('styles.css', () => {
  copyFile('styles.css', 'dist/styles.css').catch(() => {});
});

const server = await startDevServer({
  config: {
    rootDir: 'dist',
    port: 8000,
    watch: true,
    appIndex: 'dist/index.html',
  },
  readCliArgs: false,
  readFileConfig: false,
});

const shutdown = async () => {
  styleWatcher.close();
  await esbuildCtx.dispose();
  await server.stop();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
