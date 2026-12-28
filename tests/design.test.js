// The "polish pass": monochrome base, a touch of blue, real headings, card surfaces, stronger hero.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = read('style.css');
const html = read('index.html');

const block = (selector) => {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start > -1, `missing rule: ${selector}`);
  return css.slice(start, css.indexOf('}', start));
};
const token = (rule, name) => {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(rule);
  assert.ok(m, `missing ${name}`);
  return m[1].trim();
};
const rgb = (value) => {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
  const fn = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(value);
  assert.ok(fn, `not a colour: ${value}`);
  return fn.slice(1).map(Number);
};
const luminance = (value) => {
  const [r, g, b] = rgb(value).map((c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

const light = block(':root');
const dark = block(':root[data-theme="dark"]');

test('the palette stays monochrome: no accent colour, only the green status dot', () => {
  assert.doesNotMatch(css, /--blue|#2563eb|#60a5fa/i, 'no blue anywhere');
  const hues = new Set();
  for (const [, hex] of css.matchAll(/#([0-9a-f]{6})\b/gi)) {
    const [r, g, b] = [0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16));
    if (Math.max(r, g, b) - Math.min(r, g, b) > 24) hues.add(`#${hex.toLowerCase()}`);
  }
  assert.deepEqual([...hues].sort(), ['#2f9e5b', '#5fd08a'], 'the status greens are the only non-grey colours');
});

test('depth comes from surfaces: cards read as raised in both themes, and text stays readable on them', () => {
  for (const [name, theme] of [['light', light], ['dark', dark]]) {
    const surface = token(theme, '--surface');
    assert.notEqual(surface, token(theme, '--bg'), `${name}: the card surface differs from the page`);
    assert.ok(contrast(token(theme, '--fg'), surface) >= 12, `${name}: text on cards`);
    assert.ok(contrast(token(theme, '--fg-muted'), surface) >= 4.5, `${name}: muted text on cards is ${contrast(token(theme, '--fg-muted'), surface).toFixed(2)}:1`);
  }
});

test('More-page section headings use the panel head, like every other page', () => {
  const start = html.indexOf('id="outside"');
  const head = html.slice(start, start + 700);
  assert.match(head, /<div class="panel-head">/, 'outside: panel head');
  assert.match(head, /<p class="panel-label divider-label" aria-hidden="true">06<\/p>\s*<h2 class="panel-title" id="outside-heading">Outside the IDE<\/h2>/, 'outside: number and title');
  assert.doesNotMatch(html + css, /section-head|section-title|section-tag|section-rule/, 'the large pixel headings were dropped');
  assert.match(block('.divider-label'), /font-family:\s*var\(--font-mono\)/);
});

test('full projects use cards, while the tools, activity and credentials are flat rows', () => {
  for (const name of ['--surface', '--shadow', '--radius-lg']) token(light, name);
  token(dark, '--surface'); token(dark, '--shadow');
  const js = require('./browser-source.js');
  assert.doesNotMatch(css, /\.card\b/, 'no generic card utility: each card styles itself');
  assert.doesNotMatch(html, /class="[^"]*\bcard\b/, 'no card classes in the markup');
  const project = block('.project');
  assert.match(project, /background:\s*var\(--surface\)/);
  assert.match(project, /box-shadow:\s*var\(--shadow\)/);
  assert.match(project, /border-radius:\s*var\(--radius-lg\)/);
  for (const name of ['.stack-group', '.timeline-block', '.github-panel', '.proof > *']) {
    assert.doesNotMatch(block(name), /box-shadow|background:\s*var\(--surface\)/, `${name} is flat`);
  }
  assert.match(js, /el\('li', 'project'\)/);
});

test('the poster has one static button; the Résumé one comes from data.js', () => {
  const actions = between(html, 'class="poster-actions"', '</div>');
  assert.match(actions, /class="pill hot"[^>]*href="mailto:/);
  assert.doesNotMatch(actions, /Résumé/, 'only "Email me" is static; a Résumé button is added from data.js');
});

test('new motion is switched off for reduced-motion users', () => {
  const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  assert.doesNotMatch(css, /\.card:hover/, 'nothing lifts on hover any more');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^@]*\.btn:active[^}]*\{\s*scale: none;/, 'press feedback is off too');
});

test('the cursor is one rounded arrowhead per theme: white on dark, black on light', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const icons = path.join(__dirname, '..', 'assets', 'icons');
  const fills = (file) => [...fs.readFileSync(path.join(icons, file), 'utf8').matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]);
  for (const name of ['on-light', 'on-dark']) {
    const svg = fs.readFileSync(path.join(icons, `cursor-${name}.svg`), 'utf8');
    assert.match(svg, /width="26" height="28"/, `${name}: explicit size, so every browser accepts it as a cursor`);
    assert.match(svg, /stroke-linejoin="round"/);
  }
  assert.equal(fills('cursor-on-dark.svg')[1], '#ececee', 'white arrow on the dark theme');
  assert.equal(fills('cursor-on-light.svg')[1], '#111113', 'black arrow on the light theme');
  assert.deepEqual(fs.readdirSync(icons).filter((f) => f.startsWith('cursor-')).sort(), ['cursor-on-dark.svg', 'cursor-on-light.svg'], 'no second colour for links');
  assert.match(token(light, '--cursor'), /cursor-on-light\.svg"\) 4 3, auto/);
  assert.match(token(dark, '--cursor-link'), /cursor-on-dark\.svg"\) 4 3, pointer/, 'the same arrow over links; only the fallback differs');
  assert.match(css, /html \{\s*cursor: var\(--cursor\);/);
  assert.doesNotMatch(css, /cursor:\s*(?:pointer|default);/, 'every clickable thing uses the themed cursor');
  assert.match(css, /cursor: crosshair;/, 'the photo keeps its crosshair');
  const js = require('./browser-source.js');
  const burst = read('src/interactions.ts');
  assert.match(burst, /event\.pointerType !== 'mouse'/, 'no burst on touch');
  assert.match(burst, /prefersReducedMotion\(\)/);
  assert.match(burst, /const RAYS = \[165, 205, 245, 285, 325\];/);
});

// Poster redesign: the frame, the notch and CK's panel replace the sidebar.
const between = (text, start, end) => {
  const a = text.indexOf(start);
  assert.ok(a > -1, `missing ${start}`);
  return text.slice(a, text.indexOf(end, a));
};

test('the sidebar, top bar, drawer and floating CK are gone', () => {
  for (const gone of ['class="sidebar"', 'class="topbar"', 'class="backdrop"', 'assistant-launcher', 'collapse-toggle', 'menu-toggle']) {
    assert.ok(!html.includes(gone), `index.html still has ${gone}`);
  }
  for (const gone of [/^\.sidebar \{/m, /^\.topbar \{/m, /body\.is-rail/, /\.assistant-launcher/]) assert.doesNotMatch(css, gone);
});

test('the notch holds four page links and CK, who is Home', () => {
  const notch = between(html, '<nav class="top-nav"', '</nav>');
  const order = [...notch.matchAll(/data-notch="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['projects', 'stack', 'home', 'resources', 'more']);
  assert.match(notch, /<a class="brand notch-ck" href="\.\/" data-notch="home"/);
});

test("the footer holds what CK's menu held", () => {
  const footer = between(html, '<footer class="footer"', '</footer>');
  for (const part of ['data-chat', 'game-trigger', 'score-row', 'poke-button', 'poke-value', 'theme-toggle', 'data-profile-link="github"', 'data-profile-link="linkedin"', 'data-copy=']) {
    assert.ok(footer.includes(part), `footer lacks ${part}`);
  }
  for (const view of ['resume', 'resources', 'links']) assert.ok(footer.includes(`href="./?view=${view}"`), `footer lacks ${view}`);
  assert.doesNotMatch(html, /\b(ck-panel|ck-hint|sidebar-chat)\b/);
});

// Poster redesign: the opening screen.
const PLACEHOLDERS = ['Curious about how systems connect', "Things I've built and shipped", 'What I reach for', 'Building pipelines that ship on every push', "Hi, I'm Ken", 'Proof', 'PROOF'];

test('the poster has one h1 with the full name and real copy only', () => {
  const home = between(html, '<section id="home"', '</section>');
  const h1s = [...home.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)];
  assert.equal(h1s.length, 1);
  assert.equal(h1s[0][1].replace(/<[^>]+>/g, '').trim(), 'Kenneth Charles Valdez');
  assert.match(home, /class="role"[^>]*>\s*Aspiring DevOps Engineer\s*</);
  assert.ok(!html.includes('Building. Learning. Shipping.'), 'the old tagline is gone');
  for (const text of PLACEHOLDERS) assert.ok(!html.includes(text), `placeholder "${text}" shipped`);
});

test('the italic serif name wraps by name on phones', () => {
  const rule = block('.word');
  assert.match(rule, /Instrument Serif/);
  assert.match(rule, /italic/);
  assert.match(rule, /display: flex/);
  assert.match(css, /\.word \{[^}]*flex-direction: column/);
  assert.match(require('./browser-source.js'), /'name-part'/);
});

test('the accessible portrait button layers chrome over the full-colour cutout', () => {
  const portrait = between(html, 'class="portrait"', '</button>');
  assert.match(portrait, /aria-pressed="false"/);
  assert.match(portrait, /src="\.\/assets\/hero-cutout\.webp"/);
  assert.match(portrait, /class="chrome" src="\.\/assets\/hero-chrome\.webp"/);
  assert.doesNotMatch(block('.portrait'), /grayscale/);
  assert.match(block('.chrome'), /mask-image: radial-gradient/);
  assert.match(css, /\.portrait\[aria-pressed=true\]::before,[^{]+\{\s*opacity: 1;/);
  // The idle glint moves only transforms and opacity, so it never repaints the portrait.
  assert.match(portrait, /<span class="glint" aria-hidden="true"><\/span>/);
  assert.doesNotMatch(between(css, '@keyframes polish {', '\n}'), /mask-position/);
  assert.match(css, /\.portrait\.is-switching::before \{ filter: url\(#silver-burn\)/);
  assert.match(html, /<filter id="silver-burn"[\s\S]*?<feImage preserveAspectRatio="none" \/>/);
});

test('only Home preloads the two high-priority portraits and the silver filter image', () => {
  const preloads = between(html, '<template id="portrait-preloads">', '</template>');
  const portrait = between(html, 'class="portrait"', '</button>');
  for (const file of ['hero-cutout.webp', 'hero-chrome.webp']) {
    const image = portrait.split('\n').find(line => line.includes(file));
    const preload = preloads.split('\n').find(line => line.includes(file));
    assert.match(image, /loading="lazy"/);
    assert.match(preload, /rel="preload" as="image"/);
    assert.match(preload, /fetchpriority="high"/);
    assert.equal(image.includes('crossorigin'), preload.includes('crossorigin'));
  }
  assert.match(preloads, /href="\.\/assets\/burn-noise\.png" id="burn-noise"/);
});

test('the pixel photo is gone', () => {
  const js = require('./browser-source.js');
  for (const gone of ['pixel-tile', 'hero-photo', 'photo-glitch']) {
    assert.ok(!html.includes(gone) && !css.includes(gone), `${gone} still present`);
  }
  assert.doesNotMatch(js, /const pixelPhoto =|glitchSlices|computeTiles/);
});

test('Home brings in the portrait and text independently, with a skippable, motion-safe intro', () => {
  const intro = between(css, '@media (prefers-reduced-motion: no-preference) {\n  .portrait', '@supports (animation-timeline');
  assert.doesNotMatch(css, /@keyframes aperture|\.intro-play #home\s*\{[^}]*clip-path/);
  assert.match(intro, /\.intro-play #home \.portrait \{[^}]*portrait-in/);
  assert.match(intro, /\.intro-play #home \.name-part > span \{[^}]*poster-rise/);
  assert.equal((between(html, 'id="hero-name"', '</h1>').match(/class="name-part"/g) || []).length, 3);
  assert.match(css, /animation-timeline: auto, scroll\(root\)/);
  assert.match(intro, /animation: polish/);
  const controller = read('src/layout.ts').split('const posterIntro =')[1];
  assert.match(controller, /classList\.remove\('intro-play'\)/);
  for (const event of ['keydown', 'pointerdown']) assert.ok(controller.includes("addEventListener('" + event + "', stop)"));
});

test('the head marks Home and starts the intro only on a plain, motion-friendly load', () => {
  const head = html.slice(0, html.indexOf('</head>'));
  assert.doesNotMatch(head, /at-cover|has-cover|data-cover/);
  assert.match(head, /<html lang="en" class="is-home">/);
  assert.match(head, /if \(!window\.location\.hash && !calm\) root\.classList\.add\("intro-play"\);/);
  assert.match(head, /getAttribute\("data-intro"\) !== "ready"\)\s*root\.classList\.remove\("intro-play"\)/, 'a failsafe if the application never loads');
  assert.match(head, /history\.scrollRestoration = "manual";/, 'a reload still starts at the poster');
});

// Home in one tone: no ink and paper panels.
test('Home sections use the page tokens, not ink and paper tones', () => {
  assert.doesNotMatch(html, /panel-(paper|ink)/);
  assert.doesNotMatch(css, /--ink|--paper-|--paper:|panel-(paper|ink)/);
});

test('the frame is fixed to the window: a rounded hole the page scrolls under', () => {
  assert.match(block('.frame'), /border-top: var\(--frame-inset\) solid var\(--frame\)/, 'the inset exposed by elastic scrolling matches the frame');
  assert.match(css, /html \{[^}]*overscroll-behavior-y: none/);
  assert.match(css, /\.frame::after \{[^}]*position:\s*fixed/);
  assert.match(css, /\.frame::after \{[^}]*pointer-events:\s*none/);
  assert.match(css, /\.frame::after \{[^}]*box-shadow:\s*0 0 0 100vmax var\(--frame\)/);
});

test('About already contains the bio and the ordered photo deck before scripts run', () => {
  const { profile, showcase, outside } = require('../assets/data.js');
  const bio = between(html, '<div class="bio">', '<div class="skills">');
  assert.ok(bio.includes(`<p>${profile.bio}</p>`));
  const photos = [...bio.matchAll(/<img src="([^"]+)"/g)].map(match => match[1]);
  assert.equal(photos.length, 3);
  assert.deepEqual(photos, showcase.outsidePhotos.map(index => outside[index].photo));
});

test('Home uses unnumbered headings, with GitHub activity between tools and certifications', () => {
  const home = between(html, '<div class="showcase">', '<section class="section" id="resume"');
  assert.doesNotMatch(home, /panel-label/);
  assert.match(home, /Selected projects<\/h2>[\s\S]+data-render="stack"[\s\S]+class="github-panel"[\s\S]+id="certifications"/);
  const contact = between(html, 'id="contact"', '<form class="contact-form"');
  assert.match(contact, /id="contact-heading">Get in touch</);
  assert.doesNotMatch(contact, /panel-label/);
});

test('the frame colour exists in both themes', () => {
  for (const rule of [light, dark]) token(rule, '--frame');
});

test('only the project gallery pins, with a static grid for reduced motion', () => {
  assert.match(block('.pinned'), /position: sticky/);
  assert.doesNotMatch(block('#about'), /position: sticky/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^@]+#projects, \.pinned \{ height: auto;[^@]+\.orbit \{[^}]*display: grid/);
  const nav = between(html, '<nav class="top-nav"', '</nav>');
  assert.deepEqual([...nav.matchAll(/href="\.\/\?view=(\w+)"/g)].map(match => match[1]), ['projects', 'stack', 'resources', 'more']);
  assert.match(nav, /class="brand notch-ck"[^>]+href="\.\/"/);
});

test('the same five navigation targets and theme toggle are available across views', () => {
  assert.equal(html.match(/<nav class="top-nav"/g).length, 1);
  assert.doesNotMatch(html, /<nav class="notch"/);
  assert.match(css, /grid-template-columns: 84px 84px auto 84px 84px/);
  assert.match(css, /\.top-nav a:is\(\[aria-current\]/);
  assert.match(html, /<nav class="top-nav"[\s\S]+?<\/nav>\s*<button type="button" class="theme-toggle"/);
});

test('inner pages share the responsive title and the homepage paper treatment', () => {
  assert.match(css, /header\[data-render\] \.personal-title \{[^}]+font-size: clamp\([^}]+letter-spacing:/);
  assert.match(css, /html\.view-projects \.project \{[^}]+background: var\(--panel-background\)/);
});

test('404 keeps to itself and wears the frame', () => {
  const page = read('404.html');
  assert.doesNotMatch(page, /script\.js|data\.js/);
  assert.match(page, /class="frame"/);
  assert.match(page, /<nav class="notch"[^>]*>\s*<a class="notch-ck" href="https:\/\/www\.kencharles\.me\/" aria-label="Home">/);
  assert.match(page, /text-transform: uppercase/);
});

test('light is the first theme: the head script starts light, and the no-JS page is light', () => {
  const head = html.slice(0, html.indexOf('</head>'));
  assert.match(head, /var theme = "light";/, 'the head script starts light');
  assert.doesNotMatch(head, /prefers-color-scheme/, 'the system theme is not consulted');
  assert.doesNotMatch(head, /<html[^>]*data-theme/, 'no theme is fixed in the markup');
  assert.ok(!css.includes(':root:not([data-theme])'), 'no dark fallback: without JavaScript the light tokens apply');
});
