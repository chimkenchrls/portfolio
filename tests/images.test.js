const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { imageSet, projectShots, caseScreens } = require('../src/core.ts');
const { IMAGE_SIZES } = require('../src/image-sizes.mts');
const data = require('../assets/data.js');

const ROOT = path.join(__dirname, '..');

// Pixel size from a WebP header: lossy (VP8), lossless (VP8L) or extended (VP8X).
const webpSize = (file) => {
  const buf = fs.readFileSync(path.join(ROOT, file));
  assert.equal(buf.toString('ascii', 0, 4) + buf.toString('ascii', 8, 12), 'RIFFWEBP', `${file} is a WebP`);
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
};

test('imageSet lists the smaller copies with the original, and nothing for an unknown image', () => {
  assert.deepEqual(imageSet('./assets/outside/outside-4.webp'), {
    width: 659, height: 602,
    srcset: './assets/outside/outside-4-320w.webp 320w, ./assets/outside/outside-4.webp 659w',
  });
  assert.deepEqual(imageSet('./assets/certifications/sti-codefest-original-thumb.webp'), { width: 400, height: 533, srcset: null });
  assert.equal(imageSet('./assets/projects/missing.webp'), null);
});

test('src/image-sizes.mts matches the images and copies on disk', () => {
  for (const [src, [width, height, ...widths]] of Object.entries(IMAGE_SIZES)) {
    assert.deepEqual(webpSize(src), [width, height], src);
    for (const w of widths) {
      const copy = src.replace(/\.webp$/, `-${w}w.webp`);
      assert.equal(webpSize(copy)[0], w, copy);
      assert.ok(fs.statSync(path.join(ROOT, copy)).size < fs.statSync(path.join(ROOT, src)).size, `${copy} is smaller`);
    }
  }
});

test('every image data.js shows in an <img> has its size (rerun scripts/responsive-images.mjs)', () => {
  const shown = [
    ...data.projects.flatMap((project) => [project.media?.cover, ...projectShots(project).map((shot) => shot.src),
      ...caseScreens(project.caseStudy).map((screen) => screen.src)]),
    ...data.outside.filter((item) => !item.video).map((item) => item.photo),
    ...data.certifications.flatMap((cert) => [cert.photo, cert.thumb]),
  ].filter(Boolean);
  for (const src of shown) assert.ok(IMAGE_SIZES[src], `${src} is missing from src/image-sizes.mts`);
});

test('the snapshots in index.html carry the srcset the script would set, so they load once', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const snapshots = html.slice(html.indexOf('class="snapshots"'), html.indexOf('</button>', html.indexOf('class="snapshots"')));
  const images = [...snapshots.matchAll(/<img [^>]+>/g)].map(([tag]) => tag);
  assert.deepEqual(images.map((tag) => tag.match(/ src="([^"]+)"/)[1]),
    data.showcase.outsidePhotos.map((i) => data.outside[i].photo));
  for (const tag of images) {
    const set = imageSet(tag.match(/ src="([^"]+)"/)[1]);
    assert.ok(tag.includes(` srcset="${set.srcset}"`), tag);
    assert.ok(tag.includes(` width="${set.width}" height="${set.height}"`), tag);
    assert.ok(tag.includes(' sizes="(max-width: 840px) 180px, 280px"'), tag);
  }
  assert.match(fs.readFileSync(path.join(ROOT, 'src/home.ts'), 'utf8'), /setImage\(image, src, '\(max-width: 840px\) 180px, 280px'\)/);
});
