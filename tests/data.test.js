const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('data.js exports PORTFOLIO_DATA with every section', () => {
  const data = require('../assets/data.js');
  for (const key of ['profile', 'experience', 'education', 'stack', 'projects', 'certifications', 'certificationsPending']) {
    assert.ok(key in data, `missing ${key}`);
  }
});

test('content matches the approved spec', () => {
  const data = require('../assets/data.js');
  assert.equal(data.profile.email, 'valdez.kennethcharles@gmail.com');
  assert.equal(data.profile.linkedin, 'https://www.linkedin.com/in/kennethcharlesvaldez');
  // Projects are free to be added, reordered, and reworded: check their shape, not their text.
  assert.ok(data.projects.length >= 1);
  const titles = data.projects.map((p) => p.title);
  assert.equal(new Set(titles).size, titles.length, 'project titles are unique');
  for (const project of data.projects) {
    assert.ok(['done', 'in-progress', 'coming-soon'].includes(project.status), `${project.title}: status`);
    assert.ok(project.description === null || project.description.trim().length > 20, `${project.title}: description`);
  }
  assert.deepEqual(data.stack.map((g) => g.category), [
    'DevOps & Cloud', 'Security & Identity', 'Backend', 'Frontend', 'AI & Machine Learning', 'Developer Tools',
  ]);
  assert.equal(data.certifications.length, 4);
  assert.ok(!('stats' in data), 'stats row was removed');
});

test('every stack icon slug has a file on disk', () => {
  const data = require('../assets/data.js');
  for (const group of data.stack) {
    for (const item of group.items) {
      if (item.icon === null) continue;
      const file = path.join(ROOT, 'assets', 'icons', 'stack', `${item.icon}.svg`);
      assert.ok(fs.existsSync(file), `${item.name}: ${file} missing`);
    }
  }
});

test('highlight chips were removed from the data', () => {
  const data = require('../assets/data.js');
  assert.ok(!('highlights' in data));
});

test('the real data passes validateData', () => {
  const data = require('../assets/data.js');
  const { validateData } = require('../src/core.ts');
  assert.deepEqual(validateData(data), []);
});

test("data.js sets ck's chimken high score", () => {
  const data = require('../assets/data.js');
  assert.deepEqual(data.game, { owner: 'ck', highScore: 3236 });
});

test('validateData rejects a bad game entry', () => {
  const { validateData } = require('../src/core.ts');
  const data = JSON.parse(JSON.stringify(require('../assets/data.js')));
  data.game = { owner: '', highScore: -3 };
  const errors = validateData(data);
  assert.ok(errors.some((e) => e.startsWith('game')), errors.join(' | '));
});

test('outside-the-IDE photos have files on disk, no per-photo captions, one section description', () => {
  const data = require('../assets/data.js');
  assert.ok(Array.isArray(data.outside) && data.outside.length >= 3);
  for (const item of data.outside) {
    assert.match(item.photo, /^\.\/assets\/outside\/[\w.-]+\.(svg|jpe?g|png|webp)$/);
    assert.ok(fs.existsSync(path.join(ROOT, item.photo)), `${item.photo} missing`);
    assert.ok(!('caption' in item), 'captions were dropped');
  }
  assert.equal(data.outsideIntro, 'Life away from the terminal. The places, things, and little moments that recharge me between builds.');
});

test('validateData rejects bad outside entries', () => {
  const { validateData } = require('../src/core.ts');
  const data = JSON.parse(JSON.stringify(require('../assets/data.js')));
  data.outside = [{ photo: 'https://evil.example/x.jpg' }];
  const errors = validateData(data);
  assert.ok(errors.some((e) => e.startsWith('outside[0]')), errors.join(' | '));
});

test('outside photos are real, web-sized, and carry no EXIF/GPS metadata', () => {
  const data = require('../assets/data.js');
  assert.equal(data.outside.length, 9);
  for (const { photo } of data.outside) {
    assert.doesNotMatch(photo, /placeholder/, 'placeholders replaced');
    assert.match(photo, /\.webp$/);
    const bytes = fs.readFileSync(path.join(ROOT, photo));
    assert.ok(bytes.length < 200 * 1024, `${photo} is ${Math.round(bytes.length / 1024)} KB`);
    assert.equal(bytes.indexOf(Buffer.from('Exif\0\0')), -1, `${photo} still has EXIF metadata`);
  }
});

test('no raw originals or archives are left inside the site', () => {
  const left = fs.readdirSync(path.join(ROOT, 'assets', 'outside'))
    .filter((f) => /\.(heic|mov|zip|png|jpeg)$/i.test(f) || /placeholder/.test(f) || fs.statSync(path.join(ROOT, 'assets', 'outside', f)).isDirectory());
  assert.deepEqual(left, []);
});

test('the Live Photo card has a small, silent, metadata-free looping video', () => {
  const data = require('../assets/data.js');
  const live = data.outside.find((item) => item.video);
  assert.equal(live.photo, './assets/outside/outside-1.webp');
  assert.equal(live.video, './assets/outside/outside-1.mp4');
  const bytes = fs.readFileSync(path.join(ROOT, live.video));
  assert.ok(bytes.length < 1024 * 1024, `video is ${Math.round(bytes.length / 1024)} KB`);
  for (const marker of ['com.apple.quicktime', 'iPhone']) {
    assert.equal(bytes.indexOf(Buffer.from(marker)), -1, `video still contains "${marker}" metadata`);
  }
  assert.ok(fs.existsSync(path.join(ROOT, live.video.replace(/\.mp4$/, '.webm'))), 'webm fallback missing');
  assert.equal(data.outside.filter((item) => 'video' in item).length, 1);
});

test('validateData only accepts local mp4/webm videos', () => {
  const { validateData } = require('../src/core.ts');
  const data = JSON.parse(JSON.stringify(require('../assets/data.js')));
  data.outside[0].video = './assets/outside/clip.mov';
  assert.ok(validateData(data).some((e) => e.startsWith('outside[0].video')));
});

test('project cards summarize deployment and highlight a subset of the full stack', () => {
  const data = require('../assets/data.js');
  for (const project of data.projects.filter(p => p.caseStudy)) {
    assert.ok(project.summary && project.summary.length < project.description.length, project.title);
    assert.ok(project.deployment && project.deployment.length < project.caseStudy.ships.length, project.title);
    assert.ok(project.cardTags.length > 0 && project.cardTags.length < project.tags.length, project.title);
  }
});

test('validateData flags invalid card copy and duplicate, unknown or excessive tags', () => {
  const { validateData } = require('../src/core.ts');
  const data = structuredClone(require('../assets/data.js'));
  const project = data.projects[0];
  project.deployment = ' ';
  data.projectsPage.caseLabel = null;
  const errors = validateData(data);
  assert.ok(errors.some(e => e.startsWith('projects[0].deployment')));
  assert.ok(errors.some(e => e.startsWith('projectsPage')));
  for (const tags of [['unknown'], [project.tags[0], project.tags[0]], project.tags.slice(0, 4)]) {
    project.cardTags = tags;
    assert.ok(validateData(data).some(e => e.startsWith('projects[0].cardTags')), tags.join(', '));
  }
});

test('project screenshots: listed files exist, are web-sized, and carry no metadata', () => {
  const data = require('../assets/data.js');
  const withMedia = data.projects.filter((p) => p.media);
  assert.ok(withMedia.length >= 2, 'at least two projects show screenshots');
  for (const project of withMedia) {
    const shots = Object.entries(project.media);
    assert.ok(shots.length >= 1 && shots.every(([kind]) => ['desktop', 'mobile', 'cover'].includes(kind)), `${project.title}: desktop, mobile, or a Home cover`);
    for (const [kind, file] of shots) {
      assert.match(file, /^\.\/assets\/projects\/[\w.-]+\.webp$/, `${project.title} ${kind}`);
      const bytes = fs.readFileSync(path.join(ROOT, file));
      assert.ok(bytes.length < 250 * 1024, `${file} is ${Math.round(bytes.length / 1024)} KB`);
      assert.equal(bytes.indexOf(Buffer.from('Exif\0\0')), -1, `${file} has EXIF metadata`);
    }
  }
});

test('validateData rejects screenshots outside assets/projects or of unknown kinds', () => {
  const { validateData } = require('../src/core.ts');
  const data = JSON.parse(JSON.stringify(require('../assets/data.js')));
  data.projects[0].media = { desktop: 'https://evil.example/x.jpg' };
  assert.ok(validateData(data).some((e) => e.startsWith('projects[0].media.desktop')));
  data.projects[0].media = { tablet: './assets/projects/x.jpg' };
  assert.ok(validateData(data).some((e) => e.startsWith('projects[0].media')));
  data.projects[0].media = { desktop: './assets/projects/x.jpg', cover: './assets/projects/x-cover.jpg' };
  assert.ok(!validateData(data).some((e) => e.startsWith('projects[0].media')), 'cover rides along with the screenshots');
  data.projects[0].media = { cover: './assets/projects/x-cover.jpg' };
  assert.ok(validateData(data).some((e) => e.startsWith('projects[0].media')), 'a cover alone is not screenshots');
  data.projects[0].media = { desktop: './assets/projects/x.jpg', cover: 'https://evil.example/x.jpg' };
  assert.ok(validateData(data).some((e) => e.startsWith('projects[0].media.cover')));
  data.projects[0].media = null;
  assert.ok(!validateData(data).some((e) => e.startsWith('projects[0].media')), 'null means no screenshots');
});

test('three projects show desktop + mobile screenshots (Ambiancy, Pakisuyo Express, Thready)', () => {
  const data = require('../assets/data.js');
  const both = data.projects.filter((p) => p.media && p.media.desktop && p.media.mobile);
  assert.ok(both.length >= 3, `only ${both.length} projects have both screenshots`);
});

test("a project's description uses the same feature names as its chat replay", () => {
  const data = require('../assets/data.js');
  for (const project of data.projects.filter((p) => p.chat)) {
    const said = project.chat.scenes.flatMap((s) => s.messages).map((m) => m.text).join(' ');
    if (/study mode/i.test(said)) {
      assert.match(project.description, /study mode/i, `${project.title}: the bot calls it "study mode"`);
      assert.doesNotMatch(project.description, /tutor mode/i, `${project.title}: description still says "tutor mode"`);
    }
  }
});

test('More separates availability from experience and links the Thready thesis', () => {
  const data = structuredClone(require('../assets/data.js'));
  const { validateData, projectLink } = require('../src/core.ts');
  assert.match(data.profile.availability, /internship/i);
  assert.doesNotMatch(JSON.stringify(data.experience), /actively seeking|seeking internship/i);
  assert.ok(data.experience.some(item => item.title === 'Thesis Project' && item.bullets.some(text => text.includes('Thready'))));
  const study = data.more.caseStudy;
  assert.match(study.label, /Thready case study/i);
  assert.equal(projectLink(data.projects.find(project => project.title === study.project)), './project-thready.html');

  data.profile.availability = null;
  assert.deepEqual(validateData(data), []);
  study.project = 'Missing project';
  assert.ok(validateData(data).some(error => error.startsWith('more.caseStudy')));
});

test('the degree is listed once, under Education, with its achievement', () => {
  const data = require('../assets/data.js');
  const { validateData } = require('../src/core.ts');
  const degree = data.education.find((e) => e.current);
  assert.ok(degree.bullets.length >= 1, 'the current school carries the achievement');
  assert.ok(!data.experience.some((e) => e.org === degree.school && /^BS /.test(e.title)), 'not repeated under Experience');
  assert.match(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src/render.ts'), 'utf8'), /education[\s\S]{0,260}rowBullets\(li, item\)/, 'education rows render bullets');
  const bad = JSON.parse(JSON.stringify(data));
  bad.education[0].bullets = 'nope';
  assert.ok(validateData(bad).some((e) => e.startsWith('education[0].bullets')));
});

test('education lists the degree only, with optional relevant coursework', () => {
  const { validateData } = require('../src/core.ts');
  const data = require('../assets/data.js');
  assert.deepEqual(data.education.map((e) => e.school), ['STI College Lucena']);
  const copy = structuredClone(data);
  copy.education[0].coursework = ['Operating Systems', 'Computer Networks'];
  assert.deepEqual(validateData(copy), []);
  copy.education[0].coursework = null;
  assert.deepEqual(validateData(copy), [], 'null leaves the list out');
  for (const bad of ['Networks', [''], [3]]) {
    copy.education[0].coursework = bad;
    assert.ok(validateData(copy).some((e) => e.startsWith('education[0].coursework')));
  }
  const js = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src/render.ts'), 'utf8');
  assert.match(js, /el\('p', 'coursework-label', 'Relevant coursework'\)/);
});

test('About facts and the featured projects come from data', () => {
  const data = require('../assets/data.js');
  const { featuredProjects, validateData } = require('../src/core.ts');
  assert.equal(data.education[0].short, 'BSCS');
  assert.equal(data.education[0].year, 4);
  assert.deepEqual(featuredProjects(data.projects, data.featured).map((p) => p.title), ['Kepler', 'Thready', 'Ambiancy']);
  const bad = JSON.parse(JSON.stringify(data));
  bad.featured = 'ambiancy';
  assert.ok(validateData(bad).some((e) => e.startsWith('featured')));
  bad.featured = null; bad.education[0].year = 0;
  assert.ok(validateData(bad).some((e) => e.startsWith('education[0].year')));
});

test('case study screens: listed files exist, are web-sized, and bad entries are caught', () => {
  const { validateData, caseScreens } = require('../src/core.ts');
  const data = JSON.parse(JSON.stringify(require('../assets/data.js')));
  const thready = data.projects.find((p) => p.title === 'Thready');
  assert.ok(caseScreens(thready.caseStudy).length >= 6, 'Thready shows its app');
  for (const screen of thready.caseStudy.screens) {
    assert.match(screen.src, /^\.\/assets\/projects\/[\w.-]+\.webp$/);
    const bytes = fs.readFileSync(path.join(ROOT, screen.src));
    assert.ok(bytes.length < 250 * 1024, `${screen.src} is ${Math.round(bytes.length / 1024)} KB`);
    assert.equal(bytes.indexOf(Buffer.from('Exif\0\0')), -1, `${screen.src} has EXIF metadata`);
  }
  assert.deepEqual(caseScreens({ screens: [
    { kind: 'desktop', src: './assets/projects/a.webp', caption: 'A' },
    { kind: 'tablet', src: './assets/projects/b.webp', caption: 'B' },
    { kind: 'mobile', src: 'https://evil.example/c.webp', caption: 'C' },
    { kind: 'mobile', src: './assets/projects/d.webp', caption: ' ' },
    null,
  ] }).map((s) => s.caption), ['A']);
  assert.deepEqual(caseScreens(null), []);
  thready.caseStudy.screens.push({ kind: 'desktop', src: '../secret.webp', caption: 'x' });
  assert.ok(validateData(data).some((e) => e.includes('caseStudy.screens')));
  thready.caseStudy.screens = [];
  assert.ok(validateData(data).some((e) => e.includes('caseStudy.screens')), 'an empty list is a mistake; leave it out instead');
  delete thready.caseStudy.screens;
  thready.caseStudy.screensNote = 5;
  assert.ok(validateData(data).some((e) => e.includes('caseStudy.screensNote')));
});
