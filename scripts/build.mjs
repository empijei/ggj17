import { build, context } from 'esbuild';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';

export async function writeDistStatic() {
  await mkdir('dist', { recursive: true });
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <meta name="theme-color" content="#2c2459" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
    <link rel="manifest" href="./manifest.webmanifest" />
    <title>WAVESCAPE</title>
    <link rel="stylesheet" href="./styles.css" />
  </head>
  <body>
    <wavescape-app></wavescape-app>
    <script type="module" src="./bundle.js"></script>
  </body>
</html>
`;
  await writeFile('dist/index.html', html, 'utf8');
  await copyFile('styles.css', 'dist/styles.css');
  await copyFile('manifest.webmanifest', 'dist/manifest.webmanifest');
  await copyFile('favicon.svg', 'dist/favicon.svg');
}

export function getEsbuildOptions(isDev = false) {
  return {
    entryPoints: ['src/main.ts'],
    bundle: true,
    format: 'esm',
    target: 'es2022',
    sourcemap: true,
    minify: !isDev,
    outfile: 'dist/bundle.js',
    tsconfig: './tsconfig.json',
  };
}

export async function runProdBuild() {
  await writeDistStatic();
  await build(getEsbuildOptions(false));
  console.log('Built dist/ successfully.');
}

export async function startWatchBuild() {
  await writeDistStatic();
  const ctx = await context(getEsbuildOptions(true));
  await ctx.watch();
  return ctx;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await runProdBuild();
}
