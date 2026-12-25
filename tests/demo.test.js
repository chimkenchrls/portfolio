const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { safeDemo, validateData } = require('../src/core.ts');

test('demo configuration accepts local media with a transcript and rejects external or executable URLs', () => {
  const demo = { src: './assets/projects/demo.mp4', poster: './assets/projects/demo.jpg', captions: './assets/projects/demo.vtt', title: 'A demo', summary: 'What the clip shows.' };
  assert.ok(safeDemo(demo));
  for (const src of ['javascript:alert(1)', 'https://example.com/demo.mp4', './assets/projects/../secret.mp4']) assert.equal(safeDemo({ ...demo, src }), false);
  assert.equal(safeDemo({ ...demo, captions: null }), false);
  const data = structuredClone(require('../assets/data.js'));
  assert.deepEqual(validateData(data), []);
  for (const project of data.projects.filter((item) => item.demo)) {
    for (const key of ['src', 'poster', 'captions']) assert.ok(fs.statSync(path.join(__dirname, '..', project.demo[key])).size > 0, `${project.title}: ${key} is published`);
    assert.match(fs.readFileSync(path.join(__dirname, '..', project.demo.captions), 'utf8'), /^WEBVTT\n/);
  }
  data.now = { title: 'Now', updated: 'not a date', items: [] };
  data.projects[0].demo = { ...demo, src: 'https://bad.example/video.mp4' };
  assert.ok(validateData(data).some((problem) => problem.startsWith('now:')));
  assert.ok(validateData(data).some((problem) => problem.includes('.demo:')));
});
