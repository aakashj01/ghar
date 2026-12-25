import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Writes sw.js with the exact list of built files, so the whole app is stored for offline use. */
function offlineWorker(): Plugin {
  return {
    name: 'offline-worker', apply: 'build', enforce: 'post',
    closeBundle() {
      const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
        .map((f) => `${f.parentPath}/${f.name}`.replace(/\\/g, '/').replace(/^dist\//, '')).filter((f) => f !== 'sw.js').sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(`dist/${f}`));
      const source = readFileSync('scripts/sw.js', 'utf8').replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', hash.digest('hex').slice(0, 12));
      writeFileSync('dist/sw.js', source);
    },
  };
}
export default defineConfig({ base: './', build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: false }, plugins: [offlineWorker()], test: { include: ['tests/**/*.test.ts'] } } as any);
