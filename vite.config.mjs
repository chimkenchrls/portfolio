import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { cpSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  publicDir: false,
  build: { outDir: '_site', target: 'es2022' },
  plugins: [{
    name: 'portfolio-static-files',
    apply: 'build',
    // data.js is also loaded by Node and the Worker. Keep this script independent
    // of the browser bundle and invalidate its URL when the content changes.
    transformIndexHtml(html) {
      const version = createHash('sha256').update(readFileSync('assets/data.js')).digest('hex').slice(0, 12);
      return html.replace('"./assets/data.js"', `"./assets/data.js?v=${version}"`);
    },
    writeBundle({ dir }) {
      // Galleries, the résumé and icon masks refer to stable paths from data.js.
      const originals = resolve('assets/mascot/characters');
      cpSync('assets', resolve(dir, 'assets'), {
        recursive: true,
        filter: source => resolve(source) !== originals && !source.endsWith('.md'),
      });
      cpSync('404.html', resolve(dir, '404.html'));
    },
  }],
});
