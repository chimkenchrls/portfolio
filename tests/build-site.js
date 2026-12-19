const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Run against a fresh build without modifying the developer's preview.
module.exports = async function buildSite(t) {
  const root = path.join(__dirname, '..');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { build } = await import('vite');
  await build({ root, logLevel: 'error', build: { outDir: dir, emptyOutDir: true } });
  return dir;
};
