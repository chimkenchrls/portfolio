const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('every relative src/href in index.html exists', () => {
  const html = read('index.html');
  const refs = [...html.matchAll(/\s(?:src|href)="(\.\/[^"#?]+)(?:\?[^"]*)?"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 5, 'expected several local references');
  for (const ref of refs) assert.ok(fs.existsSync(path.join(ROOT, ref)), `${ref} missing`);
});

test('every url() in style.css exists', () => {
  const css = read('style.css');
  const refs = [...css.matchAll(/url\("(\.\/[^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(refs.length >= 10, 'expected icon and font urls');
  for (const ref of refs) assert.ok(fs.existsSync(path.join(ROOT, ref)), `${ref} missing`);
});

test('no absolute-root paths that would break GitHub Pages subdirectory hosting', () => {
  assert.doesNotMatch(read('index.html'), /\s(?:src|href)="\/(?!\/)/);
  assert.doesNotMatch(read('style.css'), /url\("\/(?!\/)/);
});

test('index.html has one section per nav target', () => {
  const html = read('index.html');
  for (const id of ['home', 'about', 'stack', 'projects', 'certifications', 'contact']) {
    assert.match(html, new RegExp(`<section[^>]*id="${id}"`), `section #${id} missing`);
  }
  // Home opens the cover without a section hash, so its intro can play again.
  assert.match(html, /<a[^>]*class="nav-link"[^>]*href="\.\/"[^>]*data-section="home"/, 'Home opens the cover');
});

test('hero photos are web-sized (the cutout is the LCP element)', () => {
  for (const name of ['hero-cutout.webp', 'hero-chrome.webp']) {
    const bytes = fs.statSync(path.join(ROOT, 'assets', name)).size;
    assert.ok(bytes < 200 * 1024, `${name} is ${Math.round(bytes / 1024)} KB`);
  }
});

test('the mascot atlases stay small (they load on every page)', () => {
  for (const name of ['mini-ck-directions.webp', 'mini-ck-reactions.webp']) {
    const bytes = fs.statSync(path.join(ROOT, 'assets', 'mascot', name)).size;
    assert.ok(bytes < 64 * 1024, `${name} is ${Math.round(bytes / 1024)} KB`);
  }
});

test('stats row is removed and the main column is centered', () => {
  assert.doesNotMatch(read('index.html'), /data-render="stats"/);
  assert.doesNotMatch(read('style.css'), /\.stats?\b/);
  assert.match(read('style.css'), /\.main\s*>\s*\*,\s*\.showcase\s*>\s*\*\s*\{\s*max-width:\s*880px;\s*margin-inline:\s*auto;\s*\}/);
});

test('sidebar labels are in title case, not forced lowercase', () => {
  const css = read('style.css');
  const navRule = css.slice(css.indexOf('.nav-link,\n.quick-jump-trigger {'), css.indexOf('.nav-link:hover'));
  assert.doesNotMatch(navRule, /text-transform:\s*lowercase/);
  const html = read('index.html');
  for (const text of ['Play chimken']) {
    assert.ok(html.includes(text), `missing "${text}"`);
  }
});

test('GitHub contributions panel sits inside the Stack section', () => {
  const html = read('index.html');
  const stack = html.slice(html.indexOf('id="stack"'), html.indexOf('id="certifications"'));
  assert.match(stack, /class="github-panel[ "]/);
});

test('quick jump is replaced by the chimken game', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /quick-jump/);
  assert.match(html, /<dialog[^>]*class="game"/);
  assert.match(html, /<canvas[^>]*class="game-canvas"/);
  assert.match(html, /class="game-trigger"[\s\S]*?Play chimken/);
  assert.doesNotMatch(html + read('style.css') + require('./browser-source.js'), /topbar-game/, 'the top bar button was removed');
  assert.doesNotMatch(html, /yard-chimken/, 'on phones the drawer button opens the game');
  assert.match(html, /class="game-close"/, 'touch users need a close button');
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'icons', 'chimken.svg')));
  assert.doesNotMatch(read('style.css'), /quick-jump/);
});

test('"Outside the IDE" is the last section before the footer and is not in the nav', () => {
  const html = read('index.html');
  const outside = html.indexOf('id="outside"');
  assert.ok(outside > html.indexOf('id="certifications"'), 'after certifications');
  assert.ok(outside < html.indexOf('<footer'), 'before the footer');
  assert.match(html, /Outside\s+the\s+IDE/);
  assert.doesNotMatch(html, /href="#outside"/);
  assert.match(html, /data-render="outside"/);
  assert.doesNotMatch(html, /deck-caption/, 'no per-photo caption');
});

test('photo deck is its own stacking context (cards never cover the drawer or top bar)', () => {
  const css = read('style.css');
  const deckRule = css.slice(css.indexOf('\n.deck {'), css.indexOf('}', css.indexOf('\n.deck {')));
  assert.match(deckRule, /isolation:\s*isolate/);
});

test('"Get in touch" terminal is the last section, with a no-JS contact fallback', () => {
  const html = read('index.html');
  const contact = html.indexOf('id="contact"');
  assert.ok(contact > html.indexOf('id="outside"') && contact < html.indexOf('<footer'));
  assert.match(html, /Get\s+in\s+touch/);
  const section = html.slice(contact, html.indexOf('<footer'));
  assert.match(section, /class="terminal-screen"[^>]*role="log"/);
  const bar = section.slice(section.indexOf('class="terminal-bar"'), section.indexOf('class="terminal-screen"'));
  assert.match(bar, /class="terminal-dots"/, 'classic title bar with window dots');
  assert.match(bar, /class="terminal-title">chimkenchrls: ~</);
  assert.match(bar, /class="terminal-clock"/, 'the clock lives in the title bar');
  assert.doesNotMatch(section, /terminal-status|terminal-window|terminal-state/, 'tmux status bar removed');
  assert.doesNotMatch(read('index.html') + require('./browser-source.js'), /ck@portfolio/);
  assert.doesNotMatch(section, /❯/, 'classic $ prompt');
  assert.match(section, /class="terminal-ps1"[^>]*>\$</);
  assert.match(section, /mailto:valdez\.kennethcharles@gmail\.com/, 'email is readable without JavaScript');
  assert.match(section, /https:\/\/github\.com\/chimkenchrls/);
  for (const chip of ['help', 'email', 'whoami', 'projects']) {
    assert.match(section, new RegExp(`data-command="${chip}"`), `chip ${chip}`);
  }
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'icons', 'contact.svg')));
});

test("the footer has no visible shortcut badges; keys live in hover tooltips", () => {
  const html = read('index.html');
  const sidebar = html.slice(html.indexOf('<footer class="footer"'), html.indexOf('</footer>'));
  assert.doesNotMatch(sidebar, /<kbd/, 'no kbd badges in the menu');
  for (const [id, label, key] of [['home', 'Home', 1]]) {
    assert.match(html, new RegExp(`data-section="${id}"\\s+title="${label} \\(${key}\\)"`), `${label} tooltip`);
  }
  assert.match(sidebar, /title="Play chimken \(Alt \+ K\)"/);
  assert.match(sidebar, /title="Toggle theme \(T\)"/);
  assert.doesNotMatch(read('style.css'), /\.kbd\b/, 'unused badge styles removed');
});

test('"Get in touch" has a short description above the terminal', () => {
  const html = read('index.html');
  const section = html.slice(html.indexOf('id="contact"'), html.indexOf('<footer'));
  const intro = section.indexOf('class="contact-intro"');
  assert.ok(intro > -1, 'description exists');
  assert.ok(intro < section.indexOf('class="terminal"'), 'it comes before the terminal');
  assert.match(section, /This is a working terminal\./);
  assert.doesNotMatch(section.slice(intro, section.indexOf('class="terminal"')), /OJT/, 'the description is about the terminal only');
});

test('mobile tap highlight is disabled site-wide, with a pressed state instead', () => {
  const css = read('style.css');
  const htmlRule = css.slice(css.indexOf('\nhtml {'), css.indexOf('}', css.indexOf('\nhtml {')));
  assert.match(htmlRule, /-webkit-tap-highlight-color:\s*transparent/);
  assert.match(css, /@media \(hover: none\)[\s\S]*?:active/);
});

test('photo deck markup: cards live inside the deck; counter and hint sit below it', () => {
  const html = read('index.html');
  const section = html.slice(html.indexOf('id="outside"'), html.indexOf('id="contact"'));
  assert.match(section, /class="deck"[^>]*>\s*<ul class="deck-cards" data-render="outside"><\/ul>\s*<\/div>/, 'the photo list must be inside .deck');
  const column = section.slice(section.indexOf('class="deck-column"'));
  assert.ok(section.includes('class="deck-column"'), 'deck column exists');
  const deckAt = column.indexOf('class="deck"');
  assert.ok(column.indexOf('class="deck-count"') > deckAt, 'counter comes after the deck');
  assert.ok(column.indexOf('class="deck-hint"') > column.indexOf('class="deck-count"'), 'hint comes after the counter');
  const text = section.slice(section.indexOf('class="outside-text"'), section.indexOf('class="deck-column"'));
  assert.doesNotMatch(text, /deck-count|deck-hint/, 'only the description stays beside the deck');
});

test('About: no highlight chips, and the bio uses the full column width', () => {
  const html = read('index.html');
  const css = read('style.css');
  const about = html.slice(html.indexOf('id="about"'), html.indexOf('id="stack"'));
  assert.doesNotMatch(about, /class="chips"|data-render="highlights"/);
  assert.doesNotMatch(css, /\.chips?\b|\.chip-icon|icon-book|icon-cloud|icon-briefcase/, 'chip styles and icons removed');
  assert.doesNotMatch(require('./browser-source.js'), /highlights|chip-icon/, 'chip rendering removed');
  for (const icon of ['book', 'cloud', 'briefcase']) {
    assert.ok(!fs.existsSync(path.join(ROOT, 'assets', 'icons', `${icon}.svg`)), `${icon}.svg should be deleted`);
  }
  const bioRule = css.slice(css.indexOf('.about-bio {'), css.indexOf('}', css.indexOf('.about-bio {')));
  assert.doesNotMatch(bioRule, /max-width/, 'bio is no longer capped at 64ch');
});

test('a screenshot viewer dialog exists for enlarging project shots', () => {
  const html = read('index.html');
  assert.match(html, /<dialog[^>]*class="shot-viewer"/);
  assert.match(html, /class="shot-viewer-close"/);
});

test('desktop screenshots are shown whole in their frame, never cropped', () => {
  const css = read('style.css');
  const rule = css.slice(css.indexOf('.device-desktop img {'), css.indexOf('}', css.indexOf('.device-desktop img {')));
  assert.match(rule, /object-fit:\s*contain/);
  assert.match(rule, /aspect-ratio:\s*16 \/ 10/, 'the frame keeps a fixed shape so nothing jumps while images load');
});

test('the GitHub panel reserves its space instead of popping in', () => {
  const js = require('./browser-source.js');
  assert.match(js, /skeletonDays\(/, 'a placeholder grid is drawn before the data arrives');
  assert.doesNotMatch(js, /catch \{\s*panel\.hidden = true;/, 'a failed load must not collapse the panel');
});

test('Projects comes before Stack, in the page and in the nav', () => {
  const html = read('index.html');
  const order = ['home', 'about', 'projects', 'stack', 'certifications', 'resume', 'links', 'guestbook', 'personal', 'outside', 'now', 'background', 'resources', 'contact'];
  const found = [...html.matchAll(/<section[^>]*\sid="([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(found, order);
  const notch = html.slice(html.indexOf('<nav class="top-nav"'), html.indexOf('</nav>', html.indexOf('<nav class="top-nav"')));
  const links = [...notch.matchAll(/<a href="\.\/([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(links, ['?view=projects', '?view=stack', '?view=resources', '?view=more'], 'Notch: Projects, Stack | Resources, More');
  assert.match(notch, /<a class="brand notch-ck" href="\.\/" data-notch="home"/, 'CK is Home');
});

test("the footer: no status line or visitor counter; a chimken score row instead", () => {
  const html = read('index.html');
  const sidebar = html.slice(html.indexOf('<footer class="footer"'), html.indexOf('</footer>'));
  assert.doesNotMatch(sidebar, /Open to OJT/, 'status line removed from the sidebar');
  assert.doesNotMatch(html + read('style.css') + require('./browser-source.js'), /visitors|abacus|status-dot|status-pulse/);
  assert.match(sidebar, /<button class="score-row" type="button"[^>]*hidden/, 'hidden until the script fills it');
  assert.match(require('./browser-source.js'), /\$\$\('\.game-trigger, \.score-row'\)/, 'the score row opens the game');
  assert.match(html, /class="terminal" data-status="Open to OJT \/ Internship"/, 'the terminal still knows the status');
});

const webpInfo = (name) => {
  const file = path.join(ROOT, 'assets', name);
  assert.ok(fs.existsSync(file), `assets/${name} exists`);
  const buf = fs.readFileSync(file);
  assert.ok(buf.length < 120 * 1024, `${name} is ${Math.round(buf.length / 1024)} KB`);
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 16), 'WEBPVP8X', 'extended WebP, which carries alpha');
  assert.ok(buf[20] & 0x10, 'alpha flag set');
  return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
};

test('the poster cutout is a small alpha WebP, used on every screen', () => {
  assert.deepEqual(webpInfo('hero-cutout.webp'), { width: 676, height: 780 });
  assert.ok(!fs.existsSync(path.join(ROOT, 'assets/hero-mobile.webp')), 'the old phone cutout is gone');
});

test('the burn noise is a small image', () => {
  assert.ok(fs.statSync(path.join(ROOT, 'assets/burn-noise.png')).size < 30000);
});

test('the chrome portrait is the same size and shape as the cutout', () => {
  assert.deepEqual(webpInfo('hero-chrome.webp'), { width: 676, height: 780 });
});

test('every web font is self-hosted, each range only when a character needs it', () => {
  const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map(([, body]) => body);
  for (const family of ['Geist', 'Geist Mono', 'Instrument Serif']) {
    const own = faces.filter(body => body.includes(`font-family: "${family}";`));
    assert.ok(own.length >= 2, family);
    for (const body of own) {
      assert.match(body, /unicode-range: U\+/, family);
      assert.ok(fs.existsSync(path.join(ROOT, body.match(/url\("\.\/([^"]+)"\)/)[1])), family);
    }
  }
  for (const page of ['index.html', '404.html']) {
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, page), 'utf8'), /fonts\.(?:googleapis|gstatic)\.com/, page);
  }
});
