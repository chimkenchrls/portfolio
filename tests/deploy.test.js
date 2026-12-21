const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const buildSite = require('./build-site.js');

const ROOT = path.join(__dirname, '..');

test('Vite emits a static, subdirectory-safe portfolio with versioned assets', async (t) => {
  const dir = await buildSite(t);
  const { projects, profile } = require('../assets/data.js');
  const { projectLink } = require('../src/core.ts');
  const cases = projects.filter(project => project.caseStudy);
  assert.equal(cases.length, 6);
  const pages = cases.map(project => projectLink(project).slice(2));
  assert.deepEqual(fs.readdirSync(dir).sort(), ['404.html', 'assets', 'index.html', ...pages].sort());
  assert.ok(!fs.existsSync(path.join(dir, 'assets/mascot/characters')), 'exclude the raw sprite sheets');
  assert.ok(!fs.existsSync(path.join(dir, 'assets/mascot/README.md')), 'exclude source notes');
  assert.ok(fs.existsSync(path.join(dir, 'assets/mascot/mini-ck-directions.webp')));
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /src\/main\.ts|(?:href|src)="\//);
  for (const ext of ['js', 'css']) {
    const files = fs.readdirSync(path.join(dir, 'assets')).filter(name => name.startsWith('index-') && name.endsWith('.' + ext));
    assert.equal(files.length, 1);
    assert.ok(html.includes(`"./assets/${files[0]}"`));
  }
  const data = fs.readFileSync(path.join(ROOT, 'assets/data.js'));
  const version = createHash('sha256').update(data).digest('hex').slice(0, 12);
  assert.ok(html.includes(`"./assets/data.js?v=${version}"`));
  assert.deepEqual(fs.readFileSync(path.join(dir, 'assets/data.js')), data);
  const site = 'https://www.kencharles.me/';
  const images = new Set();
  for (const project of cases) {
    const link = projectLink(project);
    const page = fs.readFileSync(path.join(dir, link), 'utf8');
    const url = new URL(link, site).href;
    const title = `${project.title} • ${profile.siteName}`;
    const image = project.media?.cover || project.media?.desktop || project.chat.botAvatar;
    const tags = [...page.matchAll(/<meta\s+(?:property|name)="([^"]+)"\s+content="([^"]*)"/g)];
    const meta = (key) => tags.filter(match => match[1] === key).map(match => match[2]);
    assert.ok(html.includes(`href="${link}"`), `discoverable from index: ${link}`);
    assert.deepEqual([...page.matchAll(/<title>(.*?)<\/title>/g)].map(m => m[1]), [title]);
    assert.deepEqual([...page.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [url]);
    assert.deepEqual(meta('og:title'), [title]);
    assert.deepEqual(meta('description'), [project.summary]);
    assert.deepEqual(meta('og:description'), [project.summary]);
    assert.deepEqual(meta('og:url'), [url]);
    assert.deepEqual(meta('og:image'), [new URL(image, site).href]);
    assert.deepEqual(meta('og:image:type'), [image.endsWith('.png') ? 'image/png' : 'image/webp']);
    assert.ok(meta('og:image:alt')[0].includes(project.title));
    assert.match(image, /^\.\/assets\/projects\/[\w-]+\.(webp|png)$/);
    const bytes = fs.readFileSync(path.join(dir, image));
    const size = image.endsWith('.png') ? [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
      : [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff]; // lossy VP8
    assert.deepEqual([...meta('og:image:width'), ...meta('og:image:height')], size.map(String));
    images.add(image);
    assert.ok(page.includes(`<h1 class="case-name">${project.title}</h1>`));
    assert.doesNotMatch(page, /src\/main\.ts|(?:href|src)="\//);
    for (const [file] of html.matchAll(/"\.\/assets\/(?:index-[^"]+|data\.js\?v=\w+)"/g)) assert.ok(page.includes(file));
  }
  assert.equal(images.size, cases.length);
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
