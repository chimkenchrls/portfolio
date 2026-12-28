import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import data from './assets/data.js';

const { casePreview, projectLink } = createRequire(import.meta.url)('./src/core.ts');

const cases = data.projects.filter(project => project.caseStudy);
const escapeHtml = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const caseLinks = cases.map(project =>
  `<li><a class="text-link" href="${projectLink(project)}">${escapeHtml(project.title)}</a></li>`
).join('');

// Keep the fingerprinted shell intact. Sibling HTML files share all its relative
// URLs, even when the host serves the entire portfolio under a path prefix.
function casePage(html, project) {
  const site = html.match(/<link rel="canonical" href="([^"]+)"/)[1];
  const preview = casePreview(project, site, data.profile.siteName);
  if (!preview) throw new Error(`Invalid case preview image for ${project.title}`);
  const { title, url, meta } = preview;
  return html
    .replace('class="is-home"', 'class="view-case"')
    .replace(/<title>.*?<\/title>/, () => `<title>${escapeHtml(title)}</title>`)
    .replace(`rel="canonical" href="${site}"`, `rel="canonical" href="${url}"`)
    .replace(/(<meta\s+(?:property|name)="([^"]+)"\s+content=)"([^"]*)"/g, (tag, prefix, key, home) =>
      Object.hasOwn(meta, key) ? `${prefix}"${escapeHtml(meta[key])}" data-default="${home}"` : tag)
    .replace('data-render="projects"></ol>', () => `data-render="projects">
      <li class="case-page">
        <a class="case-back" href="./">← ${escapeHtml(data.profile.siteName)}</a>
        <h1 class="case-name">${escapeHtml(project.title)}</h1>
        <p class="case-lede">${escapeHtml(project.description)}</p>
      </li></ol>`);
}

export default defineConfig({
  base: './',
  publicDir: false,
  // modulePreload off: the on-demand chunks import only the entry, so there is nothing to preload.
  build: { outDir: '_site', target: 'es2022', assetsDir: 'bundle', modulePreload: false },
  plugins: [{
    name: 'portfolio-case-pages',
    transformIndexHtml(html, { originalUrl }) {
      html = html.replace('<!-- case-links -->', () => `<ul>${caseLinks}</ul>`);
      // Vite's development server falls back to index.html for these requests.
      const path = originalUrl?.split('?')[0];
      const project = cases.find(item => projectLink(item) === `.${path}`);
      return project ? casePage(html, project) : html;
    },
    writeBundle({ dir }) {
      const html = readFileSync(resolve(dir, 'index.html'), 'utf8');
      for (const project of cases) {
        writeFileSync(resolve(dir, projectLink(project)), casePage(html, project));
      }
    },
  }, {
    name: 'portfolio-static-files',
    apply: 'build',
    // data.js is also loaded by Node and the Worker. Keep this script independent
    // of the browser bundle and invalidate its URL when the content changes.
    transformIndexHtml(html) {
      const version = createHash('sha256').update(readFileSync('assets/data.js')).digest('hex').slice(0, 12);
      return html.replace('"./assets/data.js"', `"./assets/data.js?v=${version}"`)
        // Keep Vite's injected stylesheet consistent with the site's void-style rule.
        .replace(/(<link rel="stylesheet" crossorigin href="[^"]+")>/g, '$1 />');
    },
    writeBundle({ dir }, bundle) {
      // Galleries, the résumé and icon masks refer to stable paths from data.js.
      // Skip a file Vite already fingerprinted into bundle/ unless its plain path
      // is still requested: by the scripts, the pages, data.js or 404.html.
      const outputs = Object.values(bundle);
      const plain = [readFileSync('404.html', 'utf8'), readFileSync('assets/data.js', 'utf8'),
        ...outputs.map(file => file.code ?? (file.fileName.endsWith('.html') ? String(file.source) : ''))].join('\n');
      const hashedOnly = new Set(outputs.flatMap(file => file.originalFileNames ?? [])
        .filter(name => !plain.includes(name)).map(name => resolve(name)));
      const originals = resolve('assets/mascot/characters');
      cpSync('assets', resolve(dir, 'assets'), {
        recursive: true,
        filter: source => resolve(source) !== originals && !source.endsWith('.md') && !hashedOnly.has(resolve(source)),
      });
      cpSync('404.html', resolve(dir, '404.html'));
    },
  }],
});
