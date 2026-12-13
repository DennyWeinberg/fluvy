import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

/** The checkout, where the modules a built chunk is named after live. */
const ROOT = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig({
  // FLUVY_NO_HMR=1: a second server for test runs: files stay watched (fresh modules on the next load) but a running page is never reloaded under a test
  server: {
    host: '127.0.0.1',
    fs: { allow: ['../..'] },
    ...(process.env['FLUVY_NO_HMR'] ? { hmr: false } : {}),
  },
  // the built playground (`build`, then `preview`) for the long passes: a page loads a few hundred files, not the dev
  // server's every module. Its page holds every sheet (`scenes.ts`): one chunk that size is what it is. A tool reads
  // it as it reads the dev server's: the CSS as written (a token's `#ffffff` is never made `#fff`), and a chunk named
  // after the module it stands for, its path kept (`packages/cards/src/panel/customise/index-….js`), so a request is
  // known by its module's path in either
  build: {
    target: 'es2022',
    outDir: 'dist',
    cssMinify: false,
    chunkSizeWarningLimit: 4096,
    rolldownOptions: {
      output: {
        chunkFileNames: ({ facadeModuleId }) =>
          facadeModuleId?.startsWith(ROOT) && /^[\w./-]+$/.test(facadeModuleId)
            ? `assets/${relative(ROOT, facadeModuleId).replace(/\.\w+$/, '')}-[hash].js`
            : 'assets/[name]-[hash].js',
      },
    },
  },
  preview: { port: 5183, strictPort: true },
});
