const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const buildSite = require('./build-site.js');

const ROOT = path.join(__dirname, '..');
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const inlineHashes = (html, tag) => [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))]
  .map(([, body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`);
const headersFor = (source) => Object.fromEntries(
  vercel.headers.find(rule => rule.source === source).headers.map(({ key, value }) => [key, value]));
const csp = () => Object.fromEntries(headersFor('/(.*)')['Content-Security-Policy']
  .split(';').map(part => part.trim().split(/\s+/)).map(([name, ...values]) => [name, values]));

test('Vite emits a static, subdirectory-safe portfolio with versioned assets', async (t) => {
  const dir = await buildSite(t);
  const { projects, profile } = require('../assets/data.js');
  const { projectLink } = require('../src/core.ts');
  const cases = projects.filter(project => project.caseStudy);
  assert.equal(cases.length, 7);
  const pages = cases.map(project => projectLink(project).slice(2));
  assert.deepEqual(fs.readdirSync(dir).sort(), ['404.html', 'assets', 'bundle', 'index.html', ...pages].sort());
  assert.ok(!fs.existsSync(path.join(dir, 'assets/mascot/characters')), 'exclude the raw sprite sheets');
  assert.ok(!fs.existsSync(path.join(dir, 'assets/mascot/README.md')), 'exclude source notes');
  assert.ok(fs.existsSync(path.join(dir, 'assets/mascot/mini-ck-directions.webp')));
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /src\/main\.ts|(?:href|src)="\//);
  // Hashed output lives only in bundle/ (cached immutably); ./assets/ URLs are the plain copies.
  // Each srcset candidate too: a path follows the opening quote or a space.
  for (const [, file] of html.matchAll(/["\s]\.\/(assets\/[^"?\s,]+)/g)) assert.ok(fs.existsSync(path.join(ROOT, file)), file);
  assert.deepEqual(inlineHashes(html, 'script'), inlineHashes(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), 'script'));
  for (const ext of ['js', 'css']) {
    const files = fs.readdirSync(path.join(dir, 'bundle')).filter(name => name.startsWith('index-') && name.endsWith('.' + ext));
    assert.equal(files.length, 1);
    assert.ok(html.includes(`"./bundle/${files[0]}"`));
  }
  const data = fs.readFileSync(path.join(ROOT, 'assets/data.js'));
  const version = createHash('sha256').update(data).digest('hex').slice(0, 12);
  assert.ok(html.includes(`"./assets/data.js?v=${version}"`));
  assert.deepEqual(fs.readFileSync(path.join(dir, 'assets/data.js')), data);
  // The copy skips files Vite fingerprinted into bundle/, but never one still requested by its plain path.
  const scripts = fs.readdirSync(path.join(dir, 'bundle')).filter(name => name.endsWith('.js'))
    .map(name => fs.readFileSync(path.join(dir, 'bundle', name), 'utf8'));
  const runtime = [String(data), html, ...scripts].join('\n');
  const plain = [...runtime.matchAll(/\.\/(assets\/[\w./-]+\.\w+)(?=["'`?])/g),
    ...fs.readFileSync(path.join(ROOT, '404.html'), 'utf8').matchAll(/https:\/\/[^/"]+\/(assets\/[^"?]+)/g)].map(m => m[1]);
  assert.ok(plain.length > 40 && plain.includes('assets/mascot/mini-ck-directions.webp'));
  for (const file of plain) assert.ok(fs.existsSync(path.join(dir, file)), `plain copy shipped: ${file}`);
  assert.ok(!fs.existsSync(path.join(dir, 'assets/hero-cutout.webp')), 'fingerprinted images ship once, in bundle/');
  const site = 'https://www.kencharles.me/';
  const images = new Set();
  for (const project of cases) {
    const link = projectLink(project);
    const page = fs.readFileSync(path.join(dir, link), 'utf8');
    const url = new URL(link, site).href;
    const title = `${project.title} • ${profile.siteName}`;
    const image = project.media?.cover || project.media?.desktop || project.chat?.botAvatar;
    const tags = [...page.matchAll(/<meta\s+(?:property|name)="([^"]+)"\s+content="([^"]*)"/g)];
    const meta = (key) => tags.filter(match => match[1] === key).map(match => match[2]);
    assert.ok(html.includes(`href="${link}"`), `discoverable from index: ${link}`);
    assert.deepEqual([...page.matchAll(/<title>(.*?)<\/title>/g)].map(m => m[1]), [title]);
    assert.deepEqual([...page.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [url]);
    assert.deepEqual(meta('og:title'), [title]);
    assert.deepEqual(meta('description'), [project.summary]);
    assert.deepEqual(meta('og:description'), [project.summary]);
    assert.deepEqual(meta('og:url'), [url]);
    assert.ok(page.includes(`<h1 class="case-name">${project.title}</h1>`));
    assert.doesNotMatch(page, /src\/main\.ts|(?:href|src)="\//);
    for (const [file] of html.matchAll(/"\.\/(?:bundle\/[^"]+|assets\/data\.js\?v=\w+)"/g)) assert.ok(page.includes(file));
    // A project with no picture of its own keeps the site's preview image.
    if (!image) { assert.deepEqual(meta('og:image'), [new URL('./assets/og.jpg', site).href]); continue; }
    assert.deepEqual(meta('og:image'), [new URL(image, site).href]);
    assert.deepEqual(meta('og:image:type'), [image.endsWith('.png') ? 'image/png' : 'image/webp']);
    assert.ok(meta('og:image:alt')[0].includes(project.title));
    assert.match(image, /^\.\/assets\/projects\/[\w-]+\.(webp|png)$/);
    const bytes = fs.readFileSync(path.join(dir, image));
    const size = image.endsWith('.png') ? [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
      : [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff]; // lossy VP8
    assert.deepEqual([...meta('og:image:width'), ...meta('og:image:height')], size.map(String));
    images.add(image);
  }
  assert.equal(images.size, cases.filter(project => project.media || project.chat).length);
  assert.deepEqual(fs.readFileSync(path.join(dir, '404.html')), fs.readFileSync(path.join(ROOT, '404.html')));
});

test('both hosts publish the same checked Vite build', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const yml = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'deploy.yml'), 'utf8');
  assert.equal(vercel.buildCommand, 'npm run build');
  assert.equal(vercel.outputDirectory, '_site');
  assert.match(yml, /npm ci[\s\S]+npm run build[\s\S]+npm test[\s\S]+upload-pages-artifact@[\s\S]+path: _site/);
});

test('the 404 page works from any path', () => {
  const html = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
  const main = html.match(/<main>([\s\S]*?)<\/main>/)[1];
  assert.match(main, /<a href="https:\/\/www\.kencharles\.me\/">← Home<\/a>/);
  assert.match(main, /<a href="https:\/\/www\.kencharles\.me\/\?view=projects">Projects →<\/a>/);
  assert.doesNotMatch(html.replace(/<!--[\s\S]*?-->/g, ''), /(?:href|src)="(?!https:)|url\("(?!https:)/, 'relative URLs break on nested paths');
});

test('Vercel sends security headers on every route', () => {
  const headers = headersFor('/(.*)');
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headers['X-Frame-Options'], 'DENY');
  assert.equal(headers['Referrer-Policy'], 'strict-origin-when-cross-origin');
  for (const feature of ['camera', 'microphone', 'geolocation', 'payment', 'usb']) {
    assert.match(headers['Permissions-Policy'], new RegExp(`(?:^|, )${feature}=\\(\\)(?:,|$)`), feature);
  }
  const policy = csp();
  assert.deepEqual(policy['frame-ancestors'], ["'none'"]);
  assert.deepEqual(policy['object-src'], ["'none'"]);
  assert.deepEqual(policy['default-src'], ["'self'"]);
  for (const directive of ['script-src', 'style-src']) {
    assert.ok(!policy[directive].some(value => /unsafe-(?:inline|eval|hashes)/.test(value)), directive);
  }
  assert.ok(!Object.values(policy).flat().some(value => /fonts\.(?:googleapis|gstatic)\.com/.test(value)), 'fonts are self-hosted');
});

// shortcut: drops named params and anchors the source as a JS regex, enough for the
// patterns vercel.json uses; switch to path-to-regexp if a rule needs more syntax.
const matches = (rule, url) => {
  const { pathname, searchParams } = new URL(url, 'https://www.kencharles.me');
  return new RegExp(`^${rule.source.replace(/:\w+(?=\()/g, '')}$`).test(pathname)
    && (rule.has ?? []).every(({ type, key }) => type === 'query' && searchParams.has(key));
};
const cacheFor = (url) => vercel.headers.filter(rule => matches(rule, url))
  .flatMap(rule => rule.headers.filter(({ key }) => key.toLowerCase() === 'cache-control').map(({ value }) => value));

test('Vercel caches hashed and versioned files for good, plain assets for a day, HTML not at all', () => {
  const vite = fs.readFileSync(path.join(ROOT, 'vite.config.mjs'), 'utf8');
  assert.match(vite, /assetsDir: 'bundle'/);
  assert.ok(!fs.existsSync(path.join(ROOT, 'bundle')), 'bundle/ is build output only; plain files belong in assets/');
  const year = 'public, max-age=31536000';
  const expected = {
    '/': [], '/index.html': [], '/404.html': [], '/project-thready.html': [], '/?view=stack': [],
    '/bundle/index-abc123.js': [`${year}, immutable`],
    '/assets/data.js?v=0123456789ab': [`${year}, immutable`],
    '/assets/data.js': [], // an unversioned request keeps revalidating
    '/assets/fonts/Geist-Latin.woff2': [year],
    '/assets/icons/stack/docker.svg': ['public, max-age=86400'],
    '/assets/projects/thready-desktop-800w.webp': ['public, max-age=86400'],
    '/assets/og.jpg': ['public, max-age=86400'],
    '/assets/favicon-32.png': ['public, max-age=86400'],
    '/assets/resume.pdf': [], // the résumé must never be a day out of date
  };
  for (const [url, values] of Object.entries(expected)) assert.deepEqual(cacheFor(url), values, url);
  // Overlapping Cache-Control rules have no documented winner, so none may overlap.
  const files = fs.readdirSync(path.join(ROOT, 'assets'), { recursive: true }).map(file => `/assets/${file}`);
  for (const url of [...files, '/assets/data.js?v=1']) {
    assert.ok(cacheFor(url).length <= 1, url);
    assert.ok(matches(vercel.headers[0], url), `security headers on ${url}`);
  }
});

test('the CSP allows exactly the inline scripts and styles the pages carry', () => {
  const policy = csp();
  const pages = ['index.html', '404.html'].map(name => fs.readFileSync(path.join(ROOT, name), 'utf8'));
  for (const [tag, directive] of [['script', 'script-src'], ['style', 'style-src']]) {
    const hashes = pages.flatMap(html => inlineHashes(html, tag));
    assert.deepEqual(policy[directive].filter(value => value.startsWith("'sha256-")).sort(), hashes.sort(), `${directive}: update vercel.json after editing an inline <${tag}>`);
  }
  for (const html of pages) {
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)[^>]+>|<style\s[^>]*>|\son[a-z]+=|\sstyle=/i, 'inline handlers, styles and attributed inline blocks are not hashed');
  }
});
