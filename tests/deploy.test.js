const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const buildSite = require('./build-site.js');

const ROOT = path.join(__dirname, '..');

test('Vite emits a static, subdirectory-safe portfolio with versioned assets', async (t) => {
  const dir = await buildSite(t);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['404.html', 'assets', 'index.html']);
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
