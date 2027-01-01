const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SECTIONS, PAGE_KEYS, padCount, safeUrl,
  isTypingTarget, resolveShortcut, validateData, contactDraft,
} = require('../src/core.ts');

const close = (actual, expected, eps = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < eps, `${actual} !≈ ${expected}`);

test('groupDigits writes whole numbers with comma thousands, like en-US', () => {
  const { groupDigits } = require('../src/core.ts');
  for (const n of [0, 7, 999, 1000, 3236, 12345, 999999, 1234567, -1234, 42.9]) {
    assert.equal(groupDigits(n), Math.floor(n).toLocaleString('en-US'), String(n));
  }
});

test('in-place routes stay in this document and preserve relative deployment paths', () => {
  const { portfolioRoute } = require('../src/core.ts');
  const data = require('../assets/data.js');
  const base = 'https://example.com/portfolio/?view=more';
  assert.deepEqual(portfolioRoute('./?view=stack', base, data), { view: 'stack', slug: null, hash: '', url: 'https://example.com/portfolio/?view=stack' });
  assert.equal(portfolioRoute('./#contact', base, data).view, 'home');
  assert.equal(portfolioRoute('./?view=case&p=ambiancy', base, data).slug, 'ambiancy');
  assert.equal(portfolioRoute('./?view=case&p=unknown', base, data).view, 'projects');
  assert.equal(portfolioRoute('./?view=resources&p=x', base, data).slug, null);
  for (const href of ['https://elsewhere.example/', './assets/resume.pdf', '../', './?view=unknown', 'mailto:a@example.com', 'javascript:alert(1)']) assert.equal(portfolioRoute(href, base, data), null, href);
  assert.equal(portfolioRoute('./index.html?view=links', base, data).view, 'links');
  assert.equal(portfolioRoute('./?view=resume', base, data).view, 'resume');
});

test('case pages stay within the deployment directory and accept legacy query links', () => {
  const { portfolioRoute, projectLink, projectSlug } = require('../src/core.ts');
  const data = require('../assets/data.js');
  for (const base of ['https://example.com/', 'https://example.com/portfolio/']) {
    for (const project of data.projects) {
      const slug = projectSlug(project.title).slice('project-'.length);
      const page = `${base}project-${slug}.html`;
      const direct = portfolioRoute(page, page, data);
      assert.deepEqual(direct, { view: 'case', slug, hash: '', url: page });
      assert.deepEqual(portfolioRoute(projectLink(project), base, data), direct);
      assert.equal(portfolioRoute(`./?view=case&p=${slug}`, page, data).slug, slug);
      assert.equal(portfolioRoute('#how-it-ships', page, data).slug, slug);
      assert.equal(portfolioRoute('./?view=projects', page, data).view, 'projects');
      assert.equal(portfolioRoute('./', page, data).url, base);
      assert.equal(portfolioRoute('./project-unknown.html', page, data), null);
      assert.equal(portfolioRoute('./other/project-kepler.html', page, data), null);
      assert.equal(portfolioRoute('https://elsewhere.example/project-kepler.html', page, data), null);
    }
  }
});

test('SECTIONS lists the six nav targets in order', () => {
  assert.deepEqual(SECTIONS.map((s) => s.id), ['home', 'about', 'projects', 'stack', 'certifications', 'contact']);
});

test('PAGE_KEYS follow the notch: every page the notch links to, in order', () => {
  const fs = require('node:fs');
  const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  const notch = html.slice(html.indexOf('<nav class="top-nav"'), html.indexOf('</nav>', html.indexOf('<nav class="top-nav"')));
  const hrefs = [...notch.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(new Set(PAGE_KEYS.map((p) => p.href)), new Set(hrefs));
  assert.deepEqual(PAGE_KEYS.map((p) => p.key), ['1', '2', '3', '4', '5']);
});

test('padCount zero-pads valid counts', () => {
  assert.equal(padCount(42), '0042');
  assert.equal(padCount('7'), '0007');
  assert.equal(padCount(123456), '123456');
  assert.equal(padCount(3.9), '0003');
});

test('padCount rejects junk from the counter API', () => {
  for (const bad of [null, undefined, '', '   ', 'abc', NaN, Infinity, {}, []]) {
    assert.equal(padCount(bad), null, `expected null for ${String(bad)}`);
  }
  assert.equal(padCount(-5), '0000');
});

test('safeUrl allows only http(s) and mailto', () => {
  assert.equal(safeUrl('https://github.com/chimkenchrls'), 'https://github.com/chimkenchrls');
  assert.equal(safeUrl('  https://x.dev  '), 'https://x.dev');
  assert.equal(safeUrl('mailto:a@b.c'), 'mailto:a@b.c');
  for (const bad of [null, undefined, '', 'null', 'javascript:alert(1)', 'www.site.com', 'https://', 'https://has space.com']) {
    assert.equal(safeUrl(bad), null, `expected null for ${String(bad)}`);
  }
});

test('isTypingTarget detects form fields and contenteditable', () => {
  assert.equal(isTypingTarget({ tagName: 'INPUT' }), true);
  assert.equal(isTypingTarget({ tagName: 'TEXTAREA' }), true);
  assert.equal(isTypingTarget({ tagName: 'SELECT' }), true);
  assert.equal(isTypingTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isTypingTarget({ tagName: 'BUTTON' }), false);
  assert.equal(isTypingTarget(null), false);
});

test('resolveShortcut maps plain keys', () => {
  const k = (key, extra = {}) => ({ key, code: '', altKey: false, ctrlKey: false, metaKey: false, ...extra });
  assert.deepEqual(resolveShortcut(k('1')), { type: 'page', href: './' });
  assert.deepEqual(resolveShortcut(k('2')), { type: 'page', href: './?view=projects' });
  assert.deepEqual(resolveShortcut(k('5')), { type: 'page', href: './?view=more' });
  assert.deepEqual(resolveShortcut(k('?', { shiftKey: true })), { type: 'help' });
  assert.deepEqual(resolveShortcut(k('t')), { type: 'theme' });
  assert.deepEqual(resolveShortcut(k('T')), { type: 'theme' });
  assert.equal(resolveShortcut(k('/')), null);
  assert.deepEqual(resolveShortcut(k('Escape')), { type: 'close' });
  assert.equal(resolveShortcut(k('6')), null);
  assert.equal(resolveShortcut(k('x')), null);
});

test('resolveShortcut handles Alt+K on every layout, including macOS', () => {
  assert.deepEqual(resolveShortcut({ key: 'k', code: 'KeyK', altKey: true }), { type: 'game' });
  assert.deepEqual(resolveShortcut({ key: '˚', code: 'KeyK', altKey: true }), { type: 'game' });
  assert.deepEqual(resolveShortcut({ key: 'k', code: 'KeyK', altKey: true }, true), { type: 'game' });
});

test('resolveShortcut ignores keys while typing or with modifiers', () => {
  assert.equal(resolveShortcut({ key: 't' }, true), null);
  assert.equal(resolveShortcut({ key: '1' }, true), null);
  assert.equal(resolveShortcut({ key: '/' }, true), null);
  assert.equal(resolveShortcut({ key: '?' }, true), null);
  assert.equal(resolveShortcut({ key: '1', ctrlKey: true }), null);
  assert.equal(resolveShortcut({ key: '1', metaKey: true }), null);
  assert.equal(resolveShortcut({ key: 't', altKey: true }), null);
  assert.equal(resolveShortcut({ key: 'k', code: 'KeyK', altKey: true, ctrlKey: true }), null);
  assert.deepEqual(resolveShortcut({ key: 'Escape' }, true), { type: 'close' });
});

test('validateData flags the mistakes a later edit is likely to make', () => {
  const good = require('../assets/data.js');
  const bad = JSON.parse(JSON.stringify(good));
  bad.profile.linkedin = 'null';
  bad.projects[0].links.source = 'javascript:alert(1)';
  bad.projects[1].status = 'wip';
  bad.projects[2].description = '';
  bad.stack[0].items[0].name = '';
  bad.certifications = [{ title: 'AZ-900', issuer: '', status: 'completed', date: '2027', logo: null, photo: null, link: null }];
  const errors = validateData(bad);
  for (const fragment of ['profile.linkedin', 'projects[0].links.source', 'projects[1].status', 'projects[2].description', 'stack[0].items[0].name', 'certifications[0]']) {
    assert.ok(errors.some((e) => e.startsWith(fragment)), `no error for ${fragment}: ${errors.join(' | ')}`);
  }
  assert.deepEqual(validateData(null), ['data: missing']);
});

test('joinParts drops missing pieces instead of printing undefined', () => {
  const { joinParts } = require('../src/core.ts');
  assert.equal(joinParts(['AWS', '2027']), 'AWS · 2027');
  assert.equal(joinParts([undefined, '2027']), '2027');
  assert.equal(joinParts([null, '', '  ']), '');
});

const day = (date, count, level) => ({ date, count, level });

test('parseContributions accepts the API payload and totals the year', () => {
  const { parseContributions } = require('../src/core.ts');
  const parsed = parseContributions({
    total: { lastYear: 5 },
    contributions: [day('2026-09-27', 0, 0), day('2026-09-28', 5, 4)],
  });
  assert.equal(parsed.total, 5);
  assert.equal(parsed.days.length, 2);
  const summed = parseContributions({ contributions: [day('2026-09-27', 2, 1), day('2026-09-28', 3, 2)] });
  assert.equal(summed.total, 5);
});

test('parseContributions rejects junk', () => {
  const { parseContributions } = require('../src/core.ts');
  for (const bad of [null, {}, { contributions: [] }, { contributions: 'x' },
    { contributions: [day('nope', 1, 1)] }, { contributions: [day('2026-09-28', 1, 7)] },
    { contributions: [{ date: '2026-09-28' }] }]) {
    assert.equal(parseContributions(bad), null, JSON.stringify(bad));
  }
});

test('buildContributionWeeks aligns days to Sunday-first weeks', () => {
  const { buildContributionWeeks } = require('../src/core.ts');
  // 2026-09-30 is a Wednesday (index 3)
  const weeks = buildContributionWeeks([
    day('2026-09-30', 1, 1), day('2026-10-01', 0, 0), day('2026-10-02', 0, 0),
    day('2026-10-03', 0, 0), day('2026-10-04', 9, 4),
  ]);
  assert.equal(weeks.length, 2);
  assert.deepEqual(weeks[0].map((d) => d && d.date), [null, null, null, '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03']);
  assert.equal(weeks[1][0].date, '2026-10-04');
  assert.equal(weeks[1].length, 1);
});

test('dotRadius grows with activity level like the React calendar', () => {
  const { dotRadius } = require('../src/core.ts');
  assert.equal(dotRadius(0, 10), 1.5);
  assert.equal(dotRadius(4, 10), 5);
  assert.ok(dotRadius(2, 10) > dotRadius(1, 10));
  assert.equal(dotRadius(9, 10), 5);
});

test('monthLabels marks the first week of each month, skipping a cramped first label', () => {
  const { monthLabels, buildContributionWeeks } = require('../src/core.ts');
  const days = [];
  const start = Date.UTC(2025, 8, 28); // Sun 2025-09-28
  for (let i = 0; i < 77; i += 1) { // through Sat 2025-12-13
    days.push({ date: new Date(start + i * 86400000).toISOString().slice(0, 10), count: 0, level: 0 });
  }
  const labels = monthLabels(buildContributionWeeks(days));
  // Sep only has week 0 before Oct starts in week 1 -> the Sep label is too cramped and dropped.
  assert.deepEqual(labels, [
    { col: 1, label: 'Oct' },
    { col: 5, label: 'Nov' },
    { col: 10, label: 'Dec' },
  ]);
});

test('monthLabels keeps a first label that has room', () => {
  const { monthLabels, buildContributionWeeks } = require('../src/core.ts');
  const days = [];
  const start = Date.UTC(2026, 0, 4); // Sun 2026-01-04
  for (let i = 0; i < 40; i += 1) {
    days.push({ date: new Date(start + i * 86400000).toISOString().slice(0, 10), count: 0, level: 0 });
  }
  assert.deepEqual(monthLabels(buildContributionWeeks(days)).map((l) => l.label), ['Jan', 'Feb']);
});

test('projectShots returns the safe screenshots of a project, desktop first', () => {
  const { projectShots } = require('../src/core.ts');
  assert.deepEqual(projectShots({ title: 'X', media: { mobile: './assets/projects/x-mobile.jpg', desktop: './assets/projects/x-desktop.jpg' } }), [
    { kind: 'desktop', src: './assets/projects/x-desktop.jpg', label: 'X on desktop' },
    { kind: 'mobile', src: './assets/projects/x-mobile.jpg', label: 'X on mobile' },
  ]);
  assert.deepEqual(projectShots({ title: 'X', media: { mobile: './assets/projects/x-mobile.jpg' } }).map((s) => s.kind), ['mobile']);
  assert.deepEqual(projectShots({ title: 'X', media: { desktop: 'javascript:alert(1)', mobile: 'https://evil.example/a.jpg' } }), []);
  assert.deepEqual(projectShots({ title: 'X' }), []);
  assert.deepEqual(projectShots({ title: 'X', media: null }), []);
});

test('skeletonDays is a full, empty 53-week grid ending this week (placeholder for the GitHub graph)', () => {
  const { skeletonDays, buildContributionWeeks } = require('../src/core.ts');
  const days = skeletonDays(Date.UTC(2026, 9, 7)); // a Wednesday
  assert.equal(days.length, 53 * 7);
  assert.ok(days.every((d) => d.level === 0 && d.count === 0 && /^\d{4}-\d{2}-\d{2}$/.test(d.date)));
  assert.equal(new Date(`${days[0].date}T00:00:00Z`).getUTCDay(), 0, 'starts on a Sunday');
  assert.equal(days[days.length - 1].date, '2026-10-10', 'ends on the Saturday of the current week');
  const weeks = buildContributionWeeks(days);
  assert.equal(weeks.length, 53);
  assert.ok(weeks.every((w) => w.length === 7 && w.every(Boolean)));
});

test('night sky: a sparse, repeatable field of pixel stars sized to the window', () => {
  const { skyStars } = require('../src/core.ts');
  const stars = skyStars(1440, 900);
  assert.equal(stars.length, 144, 'about one star per 9,000 square pixels');
  assert.deepEqual(skyStars(1440, 900), stars, 'the same sky on every visit');
  assert.equal(skyStars(8000, 8000).length, 240, 'capped on huge screens');
  assert.deepEqual(skyStars(0, 900), []);
  assert.deepEqual(skyStars(NaN, 900), []);
  for (const star of stars) {
    assert.ok(star.x >= 0 && star.x < 1440 && star.y >= 0 && star.y < 900);
    assert.ok([1, 2, 3].includes(star.size), 'whole pixels only');
  }
  const small = stars.filter((s) => s.size === 1).length;
  assert.ok(small > stars.length / 2, 'most stars are small and far');
  assert.ok(stars.some((s) => s.twinkle) && stars.some((s) => !s.twinkle));
});

test('night sky: stars drift slowly, shift with scroll by depth, and wrap at the edges', () => {
  const { skyPosition, skyAlpha } = require('../src/core.ts');
  const near = { x: 100, y: 100, size: 3, depth: 1, twinkle: false, phase: 0 };
  const far = { ...near, size: 1, depth: 0.3 };
  assert.deepEqual(skyPosition(near, 1000, 800, 0, 0), { x: 100, y: 100 });
  assert.deepEqual(skyPosition(near, 1000, 800, 10, 0), { x: 60, y: 100 }, '4px a second for the nearest stars');
  assert.equal(skyPosition(far, 1000, 800, 10, 0).x, 88, 'far stars move less');
  assert.equal(skyPosition(near, 1000, 800, 0, 1000).y, 40);
  assert.equal(skyPosition(far, 1000, 800, 0, 1000).y, 82);
  assert.deepEqual(skyPosition(near, 1000, 800, 30, 5000), { x: 980, y: 600 }, 'wraps instead of leaving the screen');
  assert.deepEqual(skyPosition(near, 0, 0, 5, 5), { x: 0, y: 0 });
  assert.ok(skyAlpha(near, 0) > skyAlpha(far, 0), 'near stars are brighter');
  assert.equal(skyAlpha(near, 0), skyAlpha(near, 99), 'steady stars do not flicker');
  const twinkler = { ...near, twinkle: true };
  const levels = [0, 1, 2, 3].map((t) => skyAlpha(twinkler, t));
  assert.ok(Math.max(...levels) - Math.min(...levels) > 0.1);
  assert.ok(levels.every((a) => a > 0.2 && a <= 0.8), 'a twinkle dims a star but never hides it');
});

test('the dotted grid is gone and the sky canvas is decorative', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  assert.doesNotMatch(css, /--dot\b/);
  assert.match(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), /<canvas class="sky" aria-hidden="true" hidden><\/canvas>/);
  assert.match(css, /\.sky \{[^}]*pointer-events:\s*none/);
});

test('contact form: problems are found per field, before anything is sent', () => {
  const { contactProblems } = require('../src/core.ts');
  const good = { name: 'Ada', email: 'ada@example.com', message: 'We have an opening for you.' };
  assert.deepEqual(contactProblems(good), {});
  assert.deepEqual(Object.keys(contactProblems({})).sort(), ['email', 'message', 'name']);
  assert.deepEqual(Object.keys(contactProblems()), ['name', 'email', 'message']);
  assert.match(contactProblems({ ...good, name: '   ' }).name, /name/);
  for (const email of ['ada', 'ada@', 'ada@example', 'a b@example.com', '@example.com']) assert.ok(contactProblems({ ...good, email }).email, email);
  assert.match(contactProblems({ ...good, email: '' }).email, /so I can reply/, 'says why it is needed');
  assert.match(contactProblems({ ...good, message: 'hi' }).message, /little more/);
  assert.deepEqual(contactProblems({ ...good, email: '  ada@example.com ' }), {}, 'stray spaces are fine');
  assert.deepEqual(Object.keys(contactProblems({ name: 5, email: null, message: [] })).sort(), ['email', 'message', 'name']);
});

test('contact form: labelled fields, a hidden trap for bots, and hidden until the script turns it on', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const contact = html.slice(html.indexOf('id="contact"'));
  assert.ok(contact.indexOf('class="terminal"') < contact.indexOf('class="contact-form"'), 'terminal first, form below');
  assert.match(contact, /<form class="contact-form" novalidate hidden>/);
  for (const id of ['contact-name', 'contact-email', 'contact-message']) {
    assert.match(contact, new RegExp(`<label for="${id}">`), `${id} has a visible label`);
    assert.match(contact, new RegExp(`id="${id}"[^>]*required[^>]*aria-describedby="${id}-error"`));
  }
  assert.match(contact, /<p class="contact-trap" aria-hidden="true">[\s\S]*?name="website"[^>]*tabindex="-1"/);
  const data = require('../assets/data.js');
  assert.ok(data.contact && 'endpoint' in data.contact);
  const js = fs.readFileSync(path.join(root, 'src/contact.ts'), 'utf8');
  const module = js;
  assert.match(module, /mailtoLink\(owner,/, 'a failed send offers the visitor\'s own mail app, message included');
  assert.doesNotMatch(module, /innerHTML/);
});

test('email typos: common slips in the big providers get a suggestion, real domains do not', () => {
  const { emailSuggestion } = require('../src/core.ts');
  assert.equal(emailSuggestion('ada@gmial.com'), 'ada@gmail.com');
  assert.equal(emailSuggestion('Ada.L@GMAIL.CON'), 'Ada.L@gmail.com', 'the name is kept as typed');
  assert.equal(emailSuggestion('  ada@yahooo.com '), 'ada@yahoo.com');
  assert.equal(emailSuggestion('ada@hotmial.com'), 'ada@hotmail.com');
  assert.equal(emailSuggestion('ada@outlok.com'), 'ada@outlook.com');
  for (const fine of ['ada@gmail.com', 'ada@company.co', 'ada@sti.edu.ph', 'ada@yahoo.com.ph', 'ada', '@gmial.com', '', null, 5]) assert.equal(emailSuggestion(fine), null, String(fine));
});

test('pages: Projects and More about me are views of the same file, without the cover', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  assert.match(html, /view=\(projects\|more\|stack\|case\|resources\|links\|resume\)\(&\|\$\)\/\.exec\(window\.location\.search\);\s*if \(view\) \{\s*root\.classList\.remove\("is-home"\);\s*root\.classList\.add\("view-" \+ view\[1\]\);\s*return;/);
  assert.match(css, /html\.view-more \.main \.section:not\(#personal\):not\(#now\):not\(#background\):not\(#outside\):not\(#contact\),/, 'More about me includes Now alongside photos, bio, background and terminal');
  assert.match(css, /html\.is-home #outside,\s*html\.is-home #contact :is\(\.contact-intro, \.terminal, \.terminal-chips\) \{\s*display: none;/, 'Home leaves those two out, but only when the head script ran');
  assert.doesNotMatch(html, /class="project-more"/, 'all projects are shown without an expansion button');
  assert.match(html, /href="\.\/#projects" data-home>Back to home</);
  const data = require('../assets/data.js');
  assert.ok(data.projects.every((p) => !('featured' in p)), 'every project is listed at home; nothing is marked featured');
});

test('home project links use case studies and fall back to the full card', () => {
  const { projectSlug } = require('../src/core.ts');
  assert.equal(projectSlug('Pakisuyo Express'), 'project-pakisuyo-express');
  assert.equal(projectSlug('AmIgo'), 'project-amigo');
  assert.equal(projectSlug('  C++ & Rust!  '), 'project-c-rust');
  assert.equal(projectSlug(null), 'project-');
  const data = require('../assets/data.js');
  assert.equal(new Set(data.projects.map((p) => projectSlug(p.title))).size, data.projects.length, 'every project gets its own anchor');
  const fs = require('node:fs');
  const path = require('node:path');
  const js = fs.readFileSync(path.join(__dirname, '..', 'src/render.ts'), 'utf8');
  const { projectLink } = require('../src/core.ts');
  assert.equal(projectLink({ title: 'Pakisuyo Express' }), './?view=projects#project-pakisuyo-express');
  assert.equal(projectLink({ title: 'Kepler', caseStudy: {} }), './project-kepler.html');
  assert.match(js, /li\.id = projectSlug\(project\.title\);/, 'the full card carries the matching anchor');
});

test('stack page: each tool lists the projects whose tags name it, and nothing looser', () => {
  const { stackUses } = require('../src/core.ts');
  const data = require('../assets/data.js');
  const uses = (tool) => stackUses(tool, data.projects);
  assert.deepEqual(uses('Docker + Compose'), ['Ambiancy', 'Thready']);
  assert.deepEqual(uses('Node.js 20 (Alpine)'), ['Thready'], 'a tag may be the start of the tool\'s full name');
  assert.deepEqual(uses('GitHub Actions'), ['Kepler', 'Pakisuyo Express', 'OwlSet', 'Thready', 'kencharles.me']);
  const cloud = data.stack.find((group) => group.category === 'DevOps & Cloud');
  for (const tool of ['Terraform', 'Google Cloud Run']) {
    assert.ok(cloud.items.some((item) => item.name === tool), `${tool} belongs in DevOps & Cloud`);
    assert.deepEqual(uses(tool), ['Kepler']);
  }
  assert.deepEqual(uses('TypeScript'), ['Kepler', 'Ambiancy', 'OwlSet', 'Thready', 'AmIgo', 'kencharles.me']);
  assert.deepEqual(uses('React 18.3'), ['Ambiancy'], 'React Native is a different thing');
  assert.deepEqual(uses('Vite'), ['Ambiancy', 'Pakisuyo Express', 'kencharles.me']);
  assert.deepEqual(uses('Vitest'), ['Ambiancy']);
  assert.deepEqual(uses('Azure'), ['Thready']);
  for (const unused of ['Git', 'GitHub', 'Java', 'Python']) assert.deepEqual(uses(unused), [], `${unused}: no project tag names it`);
  assert.deepEqual(stackUses('Vite', null), []);
  assert.deepEqual(stackUses('', data.projects), []);
});

test('case studies: every project has a role and a study, with nothing private in them', () => {
  const { validateData, projectSlug } = require('../src/core.ts');
  const data = require('../assets/data.js');
  assert.deepEqual(validateData(data), []);
  const roles = Object.fromEntries(data.projects.map((p) => [p.title, p.role]));
  assert.equal(roles.Ambiancy, 'Independent developer');
  assert.equal(roles['Pakisuyo Express'], 'Independent developer');
  assert.equal(roles.AmIgo, 'Independent developer');
  assert.match(roles.OwlSet, /Hackathon submission.*Frontend and DevOps lead/);
  assert.match(roles.Thready, /Thesis.*Frontend and DevOps lead/);
  for (const project of data.projects) {
    const study = project.caseStudy;
    for (const part of ['problem', 'built', 'ships', 'learned']) assert.ok(typeof study[part] === 'string' && study[part].length > 80, `${project.title}: ${part}`);
    assert.ok(study.pipeline.oneWay && study.pipeline.flow.length >= 4, `${project.title}: a pipeline to draw`);
    const text = JSON.stringify(study);
    assert.doesNotMatch(text, /\b\d{1,3}(?:\.\d{1,3}){3}\b|[a-z0-9-]+\.(?:dev|ts\.net)\b/i, `${project.title}: no addresses or hostnames`);
    assert.doesNotMatch(text, /—/, 'plain punctuation');
  }
  for (const title of ['Thready', 'AmIgo']) assert.equal(data.projects.find((p) => p.title === title).links.source, null, `${title}: the repository stays private`);
  const bad = structuredClone(data); bad.projects[0].caseStudy.ships = 5;
  assert.ok(validateData(bad).some((e) => e.startsWith('projects[0].caseStudy')));
  assert.equal(projectSlug('Pakisuyo Express').replace('project-', ''), 'pakisuyo-express', 'the address is ?view=case&p=pakisuyo-express');
});


test('resume page: the PDF\'s sections, with the phone number kept off the public page', () => {
  const data = require('../assets/data.js');
  const page = data.resumePage;
  assert.deepEqual(page.sections.map((s) => s.title), ['Education', 'Technical Skills', 'Projects', 'Certifications & Awards']);
  assert.doesNotMatch(JSON.stringify(page), /\+63|\b09\d{2}|\d{3}\s?\d{3}\s?\d{3,4}\b/, 'no phone number');
  for (const section of page.sections) for (const item of section.items) for (const bullet of item.bullets) {
    assert.ok(typeof bullet === 'string' || (typeof bullet.label === 'string' && typeof bullet.text === 'string'), section.title);
  }
  const fs = require('node:fs');
  const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /view=\(projects\|more\|stack\|case\|resources\|links\|resume\)/);
  assert.doesNotMatch(html, /class="nav-link"[^>]*data-view="resume"/, 'no sidebar link: reached from the hero button');
});

test('resume page keeps the PDF coursework, skills, project details and awards', () => {
  const { resumePage } = require('../assets/data.js');
  const [education, skills, projects, awards] = resumePage.sections;
  assert.match(education.items[0].bullets[1].text, /Artificial Intelligence, and Database Management Systems$/);
  assert.deepEqual(skills.items[0].bullets.find(b => b.label === 'Frontend & Mobile'), {
    label: 'Frontend & Mobile', text: 'TypeScript, Next.js, React, React Native, Tailwind CSS, Vite',
  });
  const [kepler, thready, pakisuyo] = projects.items;
  assert.match(kepler.heading, /^Kepler:/);
  assert.match(thready.sub, /\(Thesis\) \| about\.thready\.dev$/);
  assert.match(thready.bullets[0], /production orders, multi-employee task assignments, and quality checks/);
  assert.match(pakisuyo.bullets[1], /production releases limited to the latest tested commit/);
  assert.deepEqual(awards.items[0].bullets, [
    'Champion, Local CodeFest Competition (Tagisan ng Talino) — STI College Lucena, 2026',
    'Hackathon Entry: OwlSet, Frontend and DevOps Lead — AppBuildersPH, 2026',
    'Linux Essentials — Cisco Networking Academy, In Progress',
    'Java Fundamentals — Oracle Academy, 2024',
    'AI Career Readiness Training — ASEAN Foundation, 2026',
  ]);
});

test('decodeText: settles left to right, keeps spaces, ends on the real text', () => {
  const { decodeText } = require('../src/core.ts');
  const zero = () => 0; // always the first glyph, 'A'
  assert.equal(decodeText(' About', 0, zero), ' AAAAA', 'nothing settled yet; the leading space stays');
  assert.equal(decodeText(' About', 0.5, zero), ' AbAAA', 'the first half has settled');
  assert.equal(decodeText(' About', 1), ' About');
  assert.equal(decodeText(' About', 7), ' About', 'past the end is still the real text');
  assert.equal(decodeText('A B', NaN, zero), 'A A', 'bad progress counts as the start');
  assert.equal(decodeText('', 0.5), '');
});

test('nextProject walks the case studies in order and wraps round', () => {
  const { nextProject } = require('../src/core.ts');
  const [a, b, c] = [{ caseStudy: {} }, { caseStudy: null }, { caseStudy: {} }];
  assert.equal(nextProject([a, b, c], a), c, 'skips a project without a case study');
  assert.equal(nextProject([a, b, c], c), a, 'the last wraps to the first');
  assert.equal(nextProject([a, b], a), null, 'no other case study, no link');
});

test('notchCurrent lights one notch link per view', () => {
  const { notchCurrent } = require('../src/core.ts');
  assert.equal(notchCurrent('home'), 'home');
  assert.equal(notchCurrent('projects'), 'projects');
  assert.equal(notchCurrent('case'), 'projects');
  assert.equal(notchCurrent('stack'), 'stack');
  assert.equal(notchCurrent('more'), 'more');
  assert.equal(notchCurrent('resources'), 'resources');
  for (const v of ['resume', 'links', '', undefined]) assert.equal(notchCurrent(v), null);
});

test('posterTimeline dissolves the chrome once, with a blink before the 1.4s finish', () => {
  const { posterTimeline } = require('../src/core.ts');
  assert.deepEqual(posterTimeline(0), { silver: 1, gaze: 'down', done: false });
  assert.equal(posterTimeline(450).silver, 1);
  assert.equal(posterTimeline(825).silver, .5);
  assert.equal(posterTimeline(1050).gaze, 'blink');
  assert.deepEqual(posterTimeline(1200), { silver: 0, gaze: 'front', done: false });
  assert.equal(posterTimeline(1399).done, false);
  assert.deepEqual(posterTimeline(1400), { silver: 0, gaze: 'front', done: true });
});

test('the old cover glide and typing intro are retired', () => {
  const api = require('../src/core.ts');
  assert.equal(api.coverProgress, undefined);
  assert.equal(api.introTimeline, undefined);
});

test('stickTop pins a section once its bottom reaches the bottom of the screen', () => {
  const { stickTop } = require('../src/core.ts');
  assert.equal(stickTop(900, 600), 0, 'shorter than the screen: pinned at the top');
  assert.equal(stickTop(900, 900), 0);
  assert.equal(stickTop(900, 1500), -600, 'taller: it scrolls until its bottom shows, then stays');
  assert.equal(stickTop(NaN, 1500), 0);
  assert.equal(stickTop(900, -5), 0);
});

test('coverZoom shrinks About as Projects slides over it', () => {
  const { coverZoom } = require('../src/core.ts');
  assert.equal(coverZoom(900, 900), 1, 'Projects not on screen yet: full size');
  assert.equal(coverZoom(1200, 900), 1);
  assert.equal(coverZoom(0, 900), 0.86, 'Projects at the top: zoomed out');
  assert.equal(coverZoom(-300, 900), 0.86);
  assert.equal(coverZoom(450, 900), 0.93, 'halfway');
  assert.equal(coverZoom(NaN, 900), 1);
});

test('coverShade darkens About to 0.9 as Projects covers it', () => {
  const { coverShade, coverZoom } = require('../src/core.ts');
  assert.equal(coverShade(900, 800), 0); assert.equal(coverShade(400, 800), 0.45); assert.equal(coverShade(-50, 800), 0.9);
  assert.equal(coverShade(NaN, 800), 0); assert.equal(coverZoom(1, 0), 1);
});
test('aboutFacts derives the two facts from data', () => {
  const { aboutFacts } = require('../src/core.ts');
  const data = { education: [{ short: 'BSCS', year: 4, school: 'STI College Lucena', current: true }], projects: [{}, {}, {}, {}, {}] };
  assert.deepEqual(aboutFacts(data), [
    { value: 'BSCS', caption: '4th year · STI College Lucena' },
    { value: '5+', caption: 'Projects' },
  ]);
  assert.deepEqual(aboutFacts({ ...data, projects: [{}] })[1], { value: '1+', caption: 'Project' });
  assert.deepEqual(aboutFacts({ education: [{ short: null, year: null, school: 'X' }], projects: [] }), []);
  assert.equal(aboutFacts({ education: [{ short: 'BSCS', year: null, school: 'STI' }], projects: [] })[0].caption, 'STI');
  for (const [n, s] of [[1, '1st'], [2, '2nd'], [3, '3rd'], [11, '11th'], [22, '22nd']]) assert.equal(aboutFacts({ education: [{ short: 'B', year: n, school: 'S' }], projects: [] })[0].caption, `${s} year · S`);
  assert.deepEqual(aboutFacts({}), []);
});
test('featuredProjects keeps the chosen order and skips unknown slugs', () => {
  const { featuredProjects } = require('../src/core.ts');
  const projects = [{ title: 'Ambiancy' }, { title: 'Pakisuyo Express' }, { title: 'OwlSet' }, { title: 'Thready' }];
  assert.deepEqual(featuredProjects(projects, ['ambiancy', 'thready', 'pakisuyo-express', 'nope']).map((p) => p.title), ['Ambiancy', 'Thready', 'Pakisuyo Express']);
  assert.deepEqual(featuredProjects(projects, null), []);
  assert.deepEqual(featuredProjects(null, ['ambiancy']), []);
});
test('litWords lights the sentence as it scrolls from 85% to 35% of the screen', () => {
  const { litWords } = require('../src/core.ts');
  assert.equal(litWords(900, 200, 1000, 20), 0);
  assert.equal(litWords(400, 200, 1000, 20), 15);
  assert.equal(litWords(-1000, 200, 1000, 20), 20);
  assert.equal(litWords(400, 200, 1000, 0), 0);
  assert.equal(litWords(NaN, 200, 1000, 20), 0);
});
test('dealOffset stacks the cards on the middle one, then deals them out', () => {
  const { dealOffset } = require('../src/core.ts');
  assert.deepEqual(dealOffset(1, 3, 0), { x: 0, rotate: 0 });
  assert.deepEqual(dealOffset(0, 3, 0), { x: 100, rotate: -6 });
  assert.deepEqual(dealOffset(2, 3, 0), { x: -100, rotate: 6 });
  for (let i = 0; i < 3; i++) assert.deepEqual(dealOffset(i, 3, 1), { x: 0, rotate: 0 });
  assert.deepEqual(dealOffset(0, 3, 2), { x: 0, rotate: 0 });
  assert.deepEqual(dealOffset(0, 3, 0.5), { x: 50, rotate: -3 });
});
test('footerFits only when the footer is no taller than the window', () => {
  const { footerFits } = require('../src/core.ts');
  assert.equal(footerFits(500, 800), true); assert.equal(footerFits(800, 800), true);
  assert.equal(footerFits(801, 800), false); assert.equal(footerFits(NaN, 800), false); assert.equal(footerFits(0, 800), false);
});

test('panelLabel numbers the Home panels after the hero, number only', () => {
  const { panelLabel } = require('../src/core.ts');
  assert.equal(panelLabel('about'), '01');
  assert.equal(panelLabel('contact'), '05');
  assert.equal(panelLabel('home'), null);
  assert.equal(panelLabel('nope'), null);
});

test('curtainTitle names the page the curtain carries', () => {
  const { curtainTitle } = require('../src/core.ts');
  const data = { projects: [{ title: 'Thready', caseStudy: {} }] };
  assert.equal(curtainTitle({ view: 'projects' }, data), 'Projects');
  assert.equal(curtainTitle({ view: 'stack' }, data), 'Stack');
  assert.equal(curtainTitle({ view: 'more' }, data), 'About');
  assert.equal(curtainTitle({ view: 'resume' }, data), 'Résumé');
  assert.equal(curtainTitle({ view: 'case', slug: 'thready' }, data), 'Thready', 'a case study carries its project');
  assert.equal(curtainTitle({ view: 'case', slug: 'gone' }, data), 'Projects');
  assert.equal(curtainTitle({ view: 'home' }, data), null, 'Home lifts straight into the intro');
  assert.equal(curtainTitle(null, data), null);
});

test('contactDraft restores only a well-formed draft with something in it', () => {
  const draft = { name: 'Ana', lastName: '', email: 'ana@example.com', message: 'Hello there' };
  assert.deepEqual(contactDraft(JSON.stringify(draft)), draft);
  assert.deepEqual(contactDraft('{"message":"hi","name":3}'), { name: '', lastName: '', email: '', message: 'hi' });
  assert.equal(contactDraft(JSON.stringify({ name: ' ', email: '', message: '' })), null);
  for (const raw of [null, '', 'not json', '"text"', '[]', '42']) assert.equal(contactDraft(raw), null, String(raw));
  assert.equal(contactDraft(JSON.stringify({ message: 'x'.repeat(9000) })).message.length, 4000);
});

test('gallery opens on the heading and every keyboard stop centers the matching project', () => {
  const { galleryFrame, galleryStop } = require('../src/core.ts');
  assert.equal(galleryFrame(galleryStop(-1, 5), 5).index, -1);
  assert.equal(galleryFrame(1, 0).reveal, 0);
  for (const count of [1, 3, 5]) {
    for (let index = 0; index < count; index++) {
      const frame = galleryFrame(galleryStop(index, count), count);
      assert.equal(frame.reveal, 1);
      assert.equal(frame.index, index);
      assert.ok(Math.abs(frame.position - index) < 1e-6);
    }
  }
});

test('the gallery reverses continuously without losing a project at either edge', () => {
  const { galleryFrame } = require('../src/core.ts');
  const indices = Array.from({ length: 101 }, (_, i) => galleryFrame(i / 100, 5).index);
  assert.deepEqual([...new Set(indices)], [-1, 0, 1, 2, 3, 4]);
  assert.deepEqual([...indices].reverse(), Array.from({ length: 101 }, (_, i) => galleryFrame((100 - i) / 100, 5).index));
});
