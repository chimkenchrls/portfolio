/**
 * Kenneth Charles Valdez — Portfolio
 * Vanilla ES2020 in a single IIFE; adds nothing to the global scope.
 * Content comes from PORTFOLIO_DATA (./assets/data.js).
 * Section 1 is pure (no DOM) and unit-tested: node --test tests/*.test.js
 */
(() => {
  'use strict';

  /* ==========================================================================
     1. Constants & pure helpers
     ========================================================================== */

  const SECTIONS = [
    { id: 'home', label: 'Home' },
    { id: 'about', label: 'About' },
    { id: 'projects', label: 'Projects' },
    { id: 'stack', label: 'Stack' },
    { id: 'certifications', label: 'Certifications' },
    { id: 'contact', label: 'Contact' },
  ];

  // Number keys open the pages in the notch's order.
  const PAGE_KEYS = [
    { key: '1', label: 'Home', href: './' },
    { key: '2', label: 'Projects', href: './?view=projects' },
    { key: '3', label: 'Stack', href: './?view=stack' },
    { key: '4', label: 'Resources', href: './?view=resources' },
    { key: '5', label: 'More about me', href: './?view=more' },
  ];

  const PROJECT_STATUSES = ['done', 'in-progress', 'coming-soon'];
  const CERTIFICATION_STATUSES = ['in-progress', 'completed'];

  // Publication dates stay the same in every visitor's time zone.
  const postDate = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
    return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
  };
  const CERTIFICATE_PHOTO_PATH = /^\.\/assets\/certifications\/[\w.-]+\.(jpe?g|png|webp)$/;
  const CERTIFICATE_LOGO_PATH = /^\.\/assets\/certifications\/[\w.-]+\.(svg|jpe?g|png|webp)$/;

  // A project's screenshots as [{ kind, src, label }], desktop first. Only local
  // files in ./assets/projects/ are accepted.
  const SHOT_PATH = /^\.\/assets\/projects\/[\w.-]+\.(jpe?g|png|webp)$/;
  const ICON_NAME = /^[a-z][a-z0-9-]*$/;
  const BRAND_COLOR = /^#[\da-f]{6}$/i;
  const RESOURCE_ICON = /^[a-z0-9]+$/;
  const projectShots = (project) => ['desktop', 'mobile']
    .map((kind) => ({ kind, src: project && project.media ? project.media[kind] : null, label: `${project.title} on ${kind}` }))
    .filter((shot) => typeof shot.src === 'string' && SHOT_PATH.test(shot.src));

  // A case study's gallery: each screen is { kind: 'desktop' | 'mobile', src, caption }; bad entries are skipped.
  const caseScreens = (study) => (study && Array.isArray(study.screens) ? study.screens : [])
    .filter((screen) => screen && ['desktop', 'mobile'].includes(screen.kind)
      && typeof screen.src === 'string' && SHOT_PATH.test(screen.src)
      && typeof screen.caption === 'string' && screen.caption.trim() !== '');

  /* Chat replay (pure). A project's `chat` holds real conversations as scenes of
     { from: 'user' | 'bot' | 'system', text }. Text may use **bold** and `code`;
     everything else is shown literally. */
  const chatTokens = (text) => String(text == null ? '' : text).split('\n').map((line) => {
    const tokens = [];
    let rest = line;
    const pattern = /\*\*([^*]+)\*\*|`([^`]+)`/;
    while (rest) {
      const match = pattern.exec(rest);
      if (!match) { tokens.push({ text: rest }); break; }
      if (match.index > 0) tokens.push({ text: rest.slice(0, match.index) });
      tokens.push(match[1] !== undefined ? { text: match[1], style: 'bold' } : { text: match[2], style: 'code' });
      rest = rest.slice(match.index + match[0].length);
    }
    return tokens;
  });

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  // How long before a message appears, and how long the bot "types" first (ms).
  const chatTiming = (message) => {
    const length = String((message && message.text) || '').length;
    if (message && message.from === 'bot') return { delay: 400, typing: clamp(600 + length * 2, 600, 2400) };
    return { delay: message && message.from === 'system' ? 600 : 900, typing: 0 };
  };

  // Flattens scenes into ordered steps; the last step of a scene holds long
  // enough to read what the bot said before the next scene starts.
  const chatScript = (scenes) => (Array.isArray(scenes) ? scenes : []).flatMap((scene, sceneIndex) => {
    const messages = (scene && scene.messages) || [];
    const botChars = messages.filter((m) => m.from === 'bot').reduce((n, m) => n + String(m.text || '').length, 0);
    return messages.map((message, index) => {
      const last = index === messages.length - 1;
      return { scene: sceneIndex, index, message, ...chatTiming(message), last, hold: last ? clamp(2500 + botChars * 25, 3000, 20000) : 0 };
    });
  });

  const safeLocalVideo = (src) => typeof src === 'string' && /^\.\/assets\/outside\/[\w.-]+\.mp4$/.test(src);

  const padCount = (value, width = 4) => {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    if (typeof value === 'string' && value.trim() === '') return null;
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n)) return null;
    return String(Math.max(0, n)).padStart(width, '0');
  };

  const safeUrl = (url) => {
    if (typeof url !== 'string') return null;
    const trimmed = url.trim();
    return /^(https?:\/\/|mailto:)\S+$/i.test(trimmed) ? trimmed : null;
  };

  // A resume is a PDF inside ./assets/ or an https link; anything else is ignored.
  const safeResume = (value) => {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (/^\.\/assets\/[\w.-]+\.pdf$/i.test(trimmed)) return trimmed;
    return /^https:\/\/\S+$/i.test(trimmed) ? trimmed : null;
  };

  const LINK_KEYS = ['discord', 'tiktok', 'facebook', 'linkedin', 'github', 'email', 'resume'];
  const safeHttps = (value) => {
    if (typeof value !== 'string') return null;
    try {
      const url = new URL(value.trim());
      return url.protocol === 'https:' && url.hostname ? url.href : null;
    } catch { return null; }
  };
  // Resolve a Links row from the same profile used by the rest of the site.
  const profileLink = (profile = {}, key) => {
    if (!profile || !LINK_KEYS.includes(key)) return { href: null, copy: null, detail: null };
    const text = (value) => typeof value === 'string' && value.trim() ? value.trim() : null;
    const email = text(profile.email);
    const discord = text(profile.discord);
    const href = key === 'email' ? (email ? safeUrl(`mailto:${email}`) : null)
      : key === 'resume' ? safeResume(profile.resume)
        : safeHttps(key === 'discord' ? profile.discordUrl : profile[key]);
    const copy = key === 'discord' && !href ? discord : null;
    const detail = key === 'discord' ? discord : key === 'email' ? email
      : key === 'github' && text(profile.githubUsername) ? `@${profile.githubUsername}`
        : key === 'resume' && href ? 'PDF' : null;
    return { href, copy, detail };
  };

  // How far down the page the reader is, 0–1 (0 when the page does not scroll).
  const scrollProgress = (scrollY, pageHeight, viewportHeight) => {
    const range = pageHeight - viewportHeight;
    if (!(range > 0)) return 0;
    return Math.min(1, Math.max(0, scrollY / range));
  };


  // A section label part-way through decoding (progress 0–1): characters settle left to
  // right and the rest flicker through random glyphs; spaces stay so words keep their shape.
  const DECODE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#_*+';
  const decodeText = (text, progress, random = Math.random) => {
    const chars = Array.from(String(text));
    const settled = Math.floor(Math.min(1, Math.max(0, Number(progress) || 0)) * chars.length);
    return chars.map((c, i) => (i < settled || /\s/.test(c) ? c : DECODE_GLYPHS[Math.floor(random() * DECODE_GLYPHS.length)])).join('');
  };

  const isTypingTarget = (el) => {
    if (!el) return false;
    if (el.isContentEditable) return true;
    const tag = String(el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select';
  };

  /* "Get in touch" terminal (pure). runCommand turns typed input into output
     lines plus an optional action; the DOM module only prints and performs.
     A line is { text, label?, href?, jump?, copy?, kind? } — always plain text. */
  // chimken's 12x12 frames — drawn by the game, the sidebar button and `neofetch`.
  // K = outline, W = body, S = shaded belly, A = comb, beak and legs.
  const CHIMKEN_BODY = [
    '........A...', '.......KAK..', '.KK...KWWWK.', 'KWWK..KWKWAA', 'KWWWKKWWWWA.',
    'KWWWWWWWWWK.', 'KSWWWWWWWWK.', 'KSSWWWWWWK..', '.KSSSWWWK...', '..KKKKKK....',
  ];
  const CHIMKEN_SPRITE = [...CHIMKEN_BODY, '...A..A.....', '..AA.AA.....'];
  const CHIMKEN_WALK_B = [...CHIMKEN_BODY, '....AA......', '...AA.AA....'];
  const CHIMKEN_AIR = [...CHIMKEN_BODY, '..AA.AA.....', '............'];
  // Which colour token each sprite letter is painted with.
  const CHIMKEN_INK = { K: '--chimken-line', W: '--chimken-body', S: '--chimken-shade', A: '--chimken-accent' };

  // Two pixel rows become one text row of half blocks, so the art stays square.
  const spriteToBlocks = (rows) => {
    const out = [];
    for (let r = 0; r < rows.length; r += 2) {
      const top = rows[r];
      const bottom = rows[r + 1] || '';
      let line = '';
      for (let c = 0; c < top.length; c += 1) {
        const up = top[c] !== '.';
        const down = c < bottom.length && bottom[c] !== '.';
        line += up && down ? '█' : up ? '▀' : down ? '▄' : ' ';
      }
      out.push(line);
    }
    return out;
  };

  const TERMINAL_COMMANDS = [
    'help', 'contact', 'email', 'github', 'linkedin', 'discord', 'whoami',
    'projects', 'stack', 'education', 'message', 'sudo', 'chimken', 'theme', 'clear',
    'ls', 'cd', 'cat', 'pwd', 'date', 'echo', 'history', 'neofetch',
  ];

  const TERMINAL_DIRS = [...SECTIONS.map((section) => section.id).slice(0, -1), 'outside', 'contact'];
  const TERMINAL_FILES = ['about.txt', 'contact.txt'];

  const TERMINAL_HELP = [
    ['contact', 'every way to reach me'],
    ['email', 'copy my email address'],
    ['github', 'my GitHub profile'],
    ['linkedin', 'my LinkedIn profile'],
    ['discord', 'copy my Discord username'],
    ['whoami', 'who I am, in four lines'],
    ['projects', 'what I have built'],
    ['stack', 'the tools I use'],
    ['education', 'where I study'],
    ['message <text>', 'email me that text'],
    ['sudo hire-me', 'you know you want to'],
    ['chimken', 'play the game'],
    ['theme', 'toggle light / dark'],
    ['clear', 'clear the screen'],
    ['neofetch', 'me, as a system summary'],
    ['ls', 'list the sections and files'],
    ['cd <section>', 'go to a section'],
    ['cat <file>', 'read about.txt or contact.txt'],
    ['pwd', 'where you are'],
    ['date', 'the current date'],
    ['echo <text>', 'say it back'],
    ['history', 'commands you ran'],
    ['help', 'this list'],
  ];

  const TERMINAL_PROMPT = { user: 'chimkenchrls', path: '~', symbol: '$' };

  // Philippine time has no DST, so UTC+8 is exact.
  const manilaClock = (ms) => {
    const local = new Date(ms + 8 * 60 * 60 * 1000);
    return `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`;
  };

  const mailtoLink = (email, subject, body) => {
    const params = [];
    if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
    if (body) params.push(`body=${encodeURIComponent(body)}`);
    return `mailto:${email}${params.length ? `?${params.join('&')}` : ''}`;
  };

  const runCommand = (input, context) => {
    const raw = String(input || '').trim();
    if (!raw) return { lines: [] };
    const [first, ...rest] = raw.split(/\s+/);
    const command = first.toLowerCase();
    const argText = raw.slice(first.length).trim();
    const data = (context && context.data) || {};
    const identity = (context && context.identity) || {};
    const profile = data.profile || {};
    const email = typeof profile.email === 'string' && safeUrl(`mailto:${profile.email.trim()}`) ? profile.email.trim() : null;
    const github = safeUrl(profile.github);
    const linkedin = safeUrl(profile.linkedin);
    const discord = typeof profile.discord === 'string' && profile.discord.trim() ? profile.discord.trim() : null;
    const pretty = (url) => url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
    const muted = (text) => ({ text, kind: 'muted' });
    const jumpLine = (id, text) => ({ text, jump: id });

    switch (command) {
      case 'help':
        return { lines: TERMINAL_HELP.map(([name, about]) => ({ label: name, text: about })) };

      case 'contact': {
        const lines = [];
        if (email) lines.push({ label: 'email', text: email, href: mailtoLink(email) });
        if (github) lines.push({ label: 'github', text: pretty(github), href: github });
        if (discord) lines.push({ label: 'discord', text: discord, copy: discord });
        lines.push(linkedin
          ? { label: 'linkedin', text: pretty(linkedin), href: linkedin }
          : { label: 'linkedin', text: 'coming soon', kind: 'muted' });
        if (identity.status) lines.push({ label: 'status', text: identity.status });
        return { lines };
      }

      case 'email':
        if (!email) return { lines: [muted('no email configured')] };
        return {
          lines: [{ text: email, href: mailtoLink(email) }, muted('copied — or click the address to open your mail app')],
          action: { type: 'copy', text: email },
        };

      case 'github':
        return { lines: [github ? { text: pretty(github), href: github } : muted('github: coming soon')] };

      case 'linkedin':
        return { lines: [linkedin ? { text: pretty(linkedin), href: linkedin } : muted('linkedin: coming soon')] };

      case 'discord':
        if (!discord) return { lines: [muted('discord: coming soon')] };
        return { lines: [{ text: discord, copy: discord }, muted('copied to clipboard')], action: { type: 'copy', text: discord } };

      case 'whoami': {
        const current = (data.education || []).find((entry) => entry && entry.current);
        const lines = [identity.name, identity.title, identity.location]
          .filter((text) => typeof text === 'string' && text.trim())
          .map((text) => ({ text }));
        if (current) lines.push({ text: joinParts([current.degree, current.school], ' @ ') });
        if (identity.status) lines.push(muted(identity.status));
        return { lines: lines.length ? lines : [muted('nothing to say yet')] };
      }

      case 'projects': {
        const lines = (data.projects || []).map((project) => ({ label: joinParts([project.title]), text: joinParts([project.meta]) }));
        lines.push(jumpLine('projects', '→ open the projects section'));
        return { lines };
      }

      case 'stack': {
        const lines = (data.stack || []).map((group) => ({
          label: joinParts([group.category]),
          text: (group.items || []).map((item) => item && item.name).filter(Boolean).join(', '),
        }));
        lines.push(jumpLine('stack', '→ open the stack section'));
        return { lines };
      }

      case 'education': {
        const lines = (data.education || []).map((entry) => ({
          label: joinParts([entry.dates]),
          text: joinParts([entry.degree, entry.school], ' @ '),
        }));
        lines.push(jumpLine('about', '→ open the about section'));
        return { lines };
      }

      case 'message': {
        if (!argText) return { lines: [muted('usage: message <text>   e.g. message hi, are you free for a call?')] };
        if (!email) return { lines: [muted('no email configured')] };
        const href = mailtoLink(email, 'Hello from your portfolio', argText);
        return { lines: [{ text: 'opening your mail app…', href }], action: { type: 'open', href } };
      }

      case 'sudo': {
        if (rest.join(' ').toLowerCase() !== 'hire-me') {
          return { lines: [{ text: 'ck is not in the sudoers file. try `sudo hire-me`', kind: 'error' }] };
        }
        const lines = [muted('[sudo] password for recruiter: ********'), { text: 'access granted.' }];
        if (!email) return { lines };
        const href = mailtoLink(email, 'OJT / Internship opportunity');
        lines.push({ text: 'opening an email to ck…', href });
        return { lines, action: { type: 'open', href } };
      }

      case 'ls':
        return { lines: [{ text: TERMINAL_DIRS.map((dir) => `${dir}/`).join('  ') }, { text: TERMINAL_FILES.join('  ') }] };

      case 'cd': {
        const target = String(rest[0] || '~').toLowerCase().replace(/^\.\//, '').replace(/\/$/, '');
        const id = target === '~' || target === '' ? 'home' : target;
        if (!TERMINAL_DIRS.includes(id)) {
          return { lines: [{ text: `cd: no such section: ${rest[0]} — try ls`, kind: 'error' }] };
        }
        return { lines: [muted(`~/${id}`)], action: { type: 'jump', id } };
      }

      case 'cat': {
        if (!rest[0]) return { lines: [muted('usage: cat <file>   e.g. cat about.txt')] };
        const file = rest[0].toLowerCase().replace(/\.txt$/, '');
        if (file === 'contact') return runCommand('contact', context);
        if (file === 'about') {
          const bio = (identity.bio || []).filter((text) => typeof text === 'string' && text.trim());
          return { lines: bio.length ? bio.map((text) => ({ text })) : [muted('about.txt is empty')] };
        }
        return { lines: [{ text: `cat: ${rest[0]}: no such file — try ls`, kind: 'error' }] };
      }

      case 'pwd':
        return { lines: [{ text: `/home/${TERMINAL_PROMPT.user}/portfolio` }] };

      case 'date': {
        const now = context && context.now !== undefined ? context.now : Date.now();
        return { lines: [{ text: new Date(now).toUTCString() }] };
      }

      case 'echo':
        return { lines: [{ text: argText }] };

      case 'history': {
        const past = (context && context.history) || [];
        return { lines: past.length ? past.map((entry, i) => ({ text: `${i + 1}  ${entry}` })) : [muted('no commands yet')] };
      }

      case 'neofetch': {
        const current = (data.education || []).find((entry) => entry && entry.current);
        const groups = data.stack || [];
        const tools = groups.reduce((count, group) => count + ((group && group.items) || []).length, 0);
        const game = data.game;
        const facts = [
          ['role', identity.title],
          ['school', current && current.school],
          ['location', identity.location],
          ['stack', tools ? `${tools} tools in ${groups.length} groups` : null],
          ['projects', (data.projects || []).length ? String(data.projects.length) : null],
          ['chimken', game && Number.isInteger(game.highScore) ? `high score ${game.highScore}` : null],
          ['contact', email],
        ].filter(([, value]) => typeof value === 'string' && value.trim());
        const info = [TERMINAL_PROMPT.user, '------------', ...facts.map(([key, value]) => `${key.padEnd(9)} ${value}`)];
        const art = spriteToBlocks(CHIMKEN_SPRITE);
        const rows = Math.max(art.length, info.length);
        return {
          lines: Array.from({ length: rows }, (_, i) => ({
            label: (art[i] || '').padEnd(12),
            text: info[i] || '',
            kind: 'art',
          })),
        };
      }

      case 'chimken':
        return { lines: [muted('launching chimken…')], action: { type: 'game' } };

      case 'theme':
        return { lines: [muted('theme toggled')], action: { type: 'theme' } };

      case 'clear':
        return { lines: [], clear: true };

      default:
        return { lines: [{ text: `command not found: ${first} — try help`, kind: 'error' }] };
    }
  };

  // Tab completion: finishes a unique prefix, or returns the shared prefix + options.
  const completeCommand = (partial) => {
    const typed = String(partial || '').toLowerCase();
    if (!typed) return { value: '', options: [] };
    const options = TERMINAL_COMMANDS.filter((name) => name.startsWith(typed)).sort();
    if (!options.length) return { value: typed, options };
    let prefix = options[0];
    options.forEach((name) => { while (!name.startsWith(prefix)) prefix = prefix.slice(0, -1); });
    return { value: prefix, options };
  };

  // History cursor: 0 = oldest … history.length = the empty new line.
  const historyStep = (history, index, direction) => Math.min(history.length, Math.max(0, index + direction));

  /* Outside-the-IDE photo deck (pure). Cards are a stacked pile: the current
     card is on top and straight, the next two peek out tilted below it. */
  const cardDepth = (i, index, count) => (i - index + count) % count;
  const deckStep = (index, count, direction) => (index + direction + count) % count;
  const cardTilt = (i) => ((i * 7 + 3) % 11) - 5;
  const cardStyle = (depth, i) => (depth === 0
    ? { rotate: 0, y: 0, scale: 1, z: 100, visible: true }
    : { rotate: cardTilt(i), y: depth * 10, scale: 1 - depth * 0.04, z: 100 - depth, visible: depth <= 2 });
  // Three neighbors on either side. Percentages scale with the card width.
  const fanCardStyle = (i, index, count) => {
    const depth = cardDepth(i, index, count);
    const offset = depth > Math.floor(count / 2) ? depth - count : depth;
    const distance = Math.abs(offset);
    return { x: offset * 17, y: distance ? -distance * 2.5 : 0, rotate: offset * 7, scale: 1 - distance * 0.06, z: 100 - distance, visible: distance <= 3 };
  };

  // A pointer gesture: small movement = tap, long horizontal = swipe, else ignore (scroll).
  const gestureAction = (dx, dy) => {
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return 'tap';
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'next' : 'prev';
    return null;
  };

  /* chimken vs ck: the site owner's fixed high score (data.js `game`) is the
     score to beat. Beating it unlocks a crown, fireworks, and a brag to copy. */
  const gameOverSummary = (state, rival, crownUnlocked) => {
    const lines = ['GAME OVER', `score ${padCount(state.score, 5)} · best ${padCount(state.hi, 5)}`];
    const beat = Boolean(rival) && state.score > rival.highScore;
    if (rival) {
      lines.push(beat
        ? `you beat ${rival.owner}'s high score: ${rival.highScore}${crownUnlocked ? ' · crown unlocked' : ''}`
        : `you didn't beat ${rival.owner}'s high score: ${rival.highScore}`);
    }
    lines.push('space / tap to retry');
    return { beat, lines };
  };

  // Sidebar score row: your best against the owner's, as label + value text.
  const scoreRow = (hi, rival) => {
    if (!rival) return null;
    const best = Number.isFinite(hi) && hi > 0 ? Math.floor(hi) : 0;
    const number = (n) => Math.floor(n).toLocaleString('en-US');
    const theirs = { label: rival.owner, value: number(rival.highScore), mine: false };
    if (!best) return { lines: [theirs], beat: false, hint: `Play chimken. ${rival.owner}'s score to beat is ${number(rival.highScore)}.` };
    const beat = best > rival.highScore;
    return {
      lines: [{ label: 'you', value: number(best), mine: true }, theirs],
      beat,
      hint: `Play chimken. Your best is ${number(best)}; ${rival.owner}'s is ${number(rival.highScore)}${beat ? ', and you beat it' : ''}.`,
    };
  };

  const passedRival = (previousScore, score, rival) => Boolean(rival)
    && previousScore <= rival.highScore && score > rival.highScore;

  const bragText = (score, rival, url) => `I scored ${score} on chimken and beat ${rival.owner}'s ${rival.highScore} 🐔 ${url}`;

  const SPARK_GRAVITY = 400;
  const spawnSparks = (x, y, count, random = Math.random) => Array.from({ length: count }, () => {
    const angle = random() * Math.PI * 2;
    const speed = 80 + random() * 160;
    return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60, life: 0.8 + random() * 0.6 };
  });

  const stepSparks = (sparks, dt) => sparks
    .map((spark) => ({
      ...spark,
      x: spark.x + spark.vx * dt,
      y: spark.y + spark.vy * dt,
      vy: spark.vy + SPARK_GRAVITY * dt,
      life: spark.life - dt,
    }))
    .filter((spark) => spark.life > 0);

  /* chimken view + sky (pure). The playfield keeps its pixel size: wide
     screens show the full 600px world, phones show a narrower, taller slice
     with the ground pinned to the bottom and extra room for sky. */
  const chimkenView = (cssWidth, cssHeight) => {
    const scale = Math.max(1, cssWidth / CHIMKEN.width);
    const width = cssWidth / scale;
    const height = cssHeight / scale;
    return { scale, width, height, groundY: height - (CHIMKEN.height - CHIMKEN.groundY) };
  };

  const buildSky = (width, groundY, random = Math.random) => {
    const skyBottom = groundY - 36;
    const count = Math.max(8, Math.round((width * skyBottom) / 1800));
    const stars = Array.from({ length: count }, () => ({
      x: Math.floor(random() * width),
      y: 6 + Math.floor(random() * (skyBottom - 6)),
      size: random() < 0.2 ? 4 : 2,
      phase: random() * Math.PI * 2,
    }));
    const bodyY = 6 + Math.floor((skyBottom - 6) * 0.15);
    const clouds = Array.from({ length: Math.max(2, Math.round(width / 200)) }, () => ({
      x: Math.floor(random() * width),
      y: 10 + Math.floor(random() * Math.max(1, skyBottom - 30)),
    }));
    return {
      width, groundY, stars, clouds,
      moon: { x: Math.round(width * 0.72), y: bodyY },
      sun: { x: Math.round(width * 0.72), y: bodyY },
    };
  };

  // Parallax: a layer moves `factor` as fast as the ground, wrapping at `wrap`.
  const skyOffset = (distance, factor, wrap) => (((distance * factor) % wrap) + wrap) % wrap;

  const starAlpha = (phase, t, reduced) => (reduced
    ? 0.55
    : 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.6 + phase)));

  const resolveShortcut = (event, typing = false) => {
    const key = String(event.key || '');
    if (key === 'Escape') return { type: 'close' };
    if (event.altKey && !event.ctrlKey && !event.metaKey
      && (event.code === 'KeyK' || key.toLowerCase() === 'k')) {
      return { type: 'game' };
    }
    if (typing || event.altKey || event.ctrlKey || event.metaKey) return null;
    if (key === 't' || key === 'T') return { type: 'theme' };
    if (key === '?') return { type: 'help' };
    const page = PAGE_KEYS.find((p) => p.key === key);
    return page ? { type: 'page', href: page.href } : null;
  };

  // A saved contact-form draft, or null when there is none or it is not ours.
  const contactDraft = (raw) => {
    let parsed;
    try { parsed = JSON.parse(raw); } catch { return null; }
    if (!parsed || typeof parsed !== 'object') return null;
    const draft = {};
    ['name', 'lastName', 'email', 'message'].forEach((key) => {
      draft[key] = typeof parsed[key] === 'string' ? parsed[key].slice(0, 4000) : '';
    });
    return Object.values(draft).some((value) => value.trim()) ? draft : null;
  };

  // Joins optional text parts, skipping missing ones so a bad data.js edit
  // never prints "undefined".
  const joinParts = (parts, separator = ' · ') => parts
    .filter((part) => typeof part === 'string' && part.trim() !== '')
    .join(separator);

  // GitHub contributions payload → { days, total }, or null if unusable.
  const parseContributions = (payload) => {
    const days = payload && payload.contributions;
    if (!Array.isArray(days) || !days.length) return null;
    const valid = days.every((d) => d
      && /^\d{4}-\d{2}-\d{2}$/.test(d.date)
      && Number.isInteger(d.level) && d.level >= 0 && d.level <= 4
      && Number.isFinite(d.count));
    if (!valid) return null;
    const reported = payload.total && payload.total.lastYear;
    const total = Number.isFinite(reported) ? reported : days.reduce((sum, d) => sum + d.count, 0);
    return { days, total };
  };

  // Groups consecutive days into Sunday-first weeks; the first week is padded
  // with nulls so each day lands in its weekday row.
  const buildContributionWeeks = (days) => {
    const weeks = [];
    let week = new Array(new Date(`${days[0].date}T00:00:00Z`).getUTCDay()).fill(null);
    days.forEach((d) => {
      week.push(d);
      if (week.length === 7) { weeks.push(week); week = []; }
    });
    if (week.length) weeks.push(week);
    return weeks;
  };

  // An empty 53-week grid ending this week: the GitHub panel draws it right
  // away so the page doesn't jump when the real data arrives.
  const skeletonDays = (nowMs) => {
    const DAY = 24 * 60 * 60 * 1000;
    const today = new Date(nowMs);
    const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) + (6 - today.getUTCDay()) * DAY;
    return Array.from({ length: 53 * 7 }, (_, i) => ({
      date: new Date(end - (53 * 7 - 1 - i) * DAY).toISOString().slice(0, 10),
      count: 0,
      level: 0,
    }));
  };

  // Month label per column, GitHub-style: a week is labeled by the month of
  // its first day. A cramped first label (< 3 weeks wide) is dropped.
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabels = (weeks) => {
    const labels = [];
    let previous = -1;
    weeks.forEach((week, col) => {
      const first = week.find(Boolean);
      if (!first) return;
      const month = Number(first.date.slice(5, 7)) - 1;
      if (month !== previous) labels.push({ col, label: MONTHS[month] });
      previous = month;
    });
    if (labels.length > 1 && labels[1].col - labels[0].col < 3) labels.shift();
    return labels;
  };

  /* Pixel Kenneth: eight look directions with a quiet centre and stable sector edges. */
  const MASCOT_CLOCKWISE = [5, 8, 7, 6, 3, 0, 1, 2];
  const mascotDirection = (dx, dy, previous = 4) => {
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 44) return 4;
    const angle = Math.atan2(dy, dx);
    const sector = Math.PI / 4;
    const old = MASCOT_CLOCKWISE.indexOf(previous);
    const distance = old < 0 ? Infinity : Math.abs(Math.atan2(Math.sin(angle - old * sector), Math.cos(angle - old * sector)));
    if (distance < sector / 2 + 0.12) return previous;
    return MASCOT_CLOCKWISE[(Math.round(angle / sector) + 8) % 8];
  };

  const assistantEndpoint = (value, base) => {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const url = new URL(value, base);
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
      if (url.username || url.password || url.hash || url.search) return null;
      return url.protocol === 'https:' || (local && url.protocol === 'http:') ? url.href : null;
    } catch { return null; }
  };
  const assistantHistory = (history, question) => {
    const messages = history.slice(-10).map(({ role, text }) => ({ role, text }));
    const newest = { role: 'user', text: question };
    const requestBytes = () => new TextEncoder().encode(JSON.stringify({ messages: [...messages, newest] })).byteLength;
    while (messages.length && messages[0].role !== 'user') messages.shift();
    while (messages.length && (messages.reduce((n, m) => n + m.text.length, question.length) > 18000 || requestBytes() > 32000)) messages.splice(0, 2);
    return [...messages, newest];
  };

  // Cells of the reactions atlas (3×3, left to right, top to bottom).
  const MASCOT_REACTION = { blink: 0, smile: 1, surprised: 3, wink: 4, grin: 5, sleepy: 6, doubt: 7, delighted: 8 };
  // What CK's face does for a moment in the conversation; null once the moment has
  // passed and he goes back to idling. `still` (reduced motion) holds one frame.
  const assistantPose = (mood, elapsed, still = false) => {
    const time = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
    const react = (name) => ({ direction: 4, reaction: MASCOT_REACTION[name] });
    switch (mood) {
      case 'hello': return !still && time < 1600 ? react('delighted') : null;
      case 'asked':
        if (!still && time < 500) return react('surprised');
        // Thinking: eyes wander along the floor.
        return { direction: still ? 7 : [6, 7, 8, 7][Math.floor((time - 500) / 700) % 4], reaction: null };
      case 'talking': return react(!still && Math.floor(time / 200) % 2 ? 'surprised' : 'smile');
      case 'done': return still || time < 2600 ? react('grin') : null;
      case 'error': return react('doubt');
      case 'wink': return !still && time < 1200 ? react('wink') : null;
      default: return null;
    }
  };
  // Which notch link is lit for a page (case studies belong to Projects).
  const notchCurrent = (view) => ({ home: 'home', projects: 'projects', case: 'projects', stack: 'stack', resources: 'resources', more: 'more' })[view] || null;
  // The poster intro's windows in ms: lights on, photo steps in, name sweeps, the rest settles, notch drops.
  const posterTimeline = () => ({ light: [0, 600], photo: [400, 1100], burn: [700, 1800], name: [900, 1600], rest: [1400, 2000], notch: [1600, 2000], end: 2000 });
  // Where a stacked Home section sticks: at the top if it fits the screen, otherwise
  // as soon as its bottom reaches the bottom of the screen, so all of it is seen first.
  // The number shown above a Home panel's title ("01" for About); null for Home itself or an unknown id.
  const panelLabel = (id) => {
    const index = SECTIONS.findIndex((section) => section.id === id);
    return index > 0 ? String(index).padStart(2, '0') : null;
  };
  const stickTop = (viewportHeight, height) => {
    const gap = Number(viewportHeight) - Number(height);
    return Number.isFinite(gap) && gap < 0 ? gap : 0;
  };
  // How much of the screen Projects has covered: 0 until it enters, 1 once it reaches the top.
  const covered = (projectsTop, viewportHeight) => {
    const share = 1 - Number(projectsTop) / Number(viewportHeight);
    return Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0;
  };
  // How small About gets while Projects slides over it: full size, then 86%.
  const coverZoom = (projectsTop, viewportHeight) => Math.round((1 - 0.14 * covered(projectsTop, viewportHeight)) * 1000) / 1000;
  // How dark the shade over About gets meanwhile: clear, then 0.9.
  const coverShade = (projectsTop, viewportHeight) => Math.round(0.9 * covered(projectsTop, viewportHeight) * 1000) / 1000;
  const ordinal = (n) => {
    const tens = n % 100;
    const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th';
    return `${n}${suffix}`;
  };
  // About's two facts, from data only: the degree (with year and school) and the project count.
  const aboutFacts = (data = {}) => {
    const facts = [];
    const schools = Array.isArray(data.education) ? data.education.filter(Boolean) : [];
    const school = schools.find((e) => e.current) || schools[0];
    if (school && typeof school.short === 'string' && school.short.trim()) {
      const year = Number.isInteger(school.year) && school.year > 0 ? `${ordinal(school.year)} year` : null;
      facts.push({ value: school.short.trim().toUpperCase(), caption: [year, school.school].filter(Boolean).join(' · ') });
    }
    const count = Array.isArray(data.projects) ? data.projects.length : 0;
    if (count) facts.push({ value: `${count}+`, caption: count === 1 ? 'Project' : 'Projects' });
    return facts;
  };
  // The projects named in data.featured, in that order; unknown names are skipped.
  const featuredProjects = (projects, slugs) => {
    if (!Array.isArray(projects) || !Array.isArray(slugs)) return [];
    return slugs.map((slug) => projects.find((p) => p && projectSlug(p.title) === `project-${slug}`)).filter(Boolean);
  };
  // How many words of About's sentence are lit: none while its top is below 85% of the
  // screen, all once it has scrolled up through half the screen plus half its height.
  const litWords = (top, height, viewportHeight, count) => {
    const progress = (0.85 * viewportHeight - top) / (0.5 * viewportHeight + 0.5 * height);
    if (!Number.isFinite(progress) || !(count > 0)) return 0;
    return Math.round(Math.min(1, Math.max(0, progress)) * count);
  };
  // Where a certification card sits while they deal out: stacked on the middle card
  // (x in % of a card's width) and tilted at 0, in its own place at 1.
  const dealOffset = (i, count, progress) => {
    const left = 1 - Math.min(1, Math.max(0, Number(progress) || 0));
    const mid = (count - 1) / 2;
    const tidy = (n) => Math.round(n * 1000) / 1000 || 0;
    return { x: tidy(left * (mid - i) * 100), rotate: tidy(left * (i - mid) * 6) };
  };
  // The page lifts off the footer only when the whole footer fits on the screen.
  const footerFits = (footerHeight, viewportHeight) => footerHeight > 0 && footerHeight <= viewportHeight;

  // A small seeded generator, so the night sky is the same on every visit.
  const skyRandom = (seed) => {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  // Stars for a width × height sky: mostly small and far, a few large and near.
  // Sparse on purpose, so text is never fighting them.
  const skyStars = (width, height, seed = 7) => {
    const w = Math.max(0, Number(width) || 0);
    const h = Math.max(0, Number(height) || 0);
    const random = skyRandom(seed);
    return Array.from({ length: Math.min(240, Math.round((w * h) / 9000)) }, () => {
      const layer = random();
      const near = layer > 0.9;
      const mid = layer > 0.6;
      return { x: random() * w, y: random() * h, size: near ? 3 : mid ? 2 : 1, depth: near ? 1 : mid ? 0.6 : 0.3, twinkle: random() < 0.2, phase: random() * Math.PI * 2 };
    });
  };
  // Where a star is drawn: it drifts left very slowly and slides up a little as the
  // page scrolls (near stars more than far ones), wrapping at the edges.
  const skyPosition = (star, width, height, seconds, scrollY) => {
    const wrap = (value, max) => (max > 0 ? ((value % max) + max) % max : 0);
    return { x: Math.floor(wrap(star.x - seconds * 4 * star.depth, width)), y: Math.floor(wrap(star.y - scrollY * 0.06 * star.depth, height)) };
  };
  // Near stars are brighter; one in five twinkles.
  const skyAlpha = (star, seconds) => {
    const base = 0.25 + star.depth * 0.55;
    return star.twinkle ? base * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(seconds * 1.6 + star.phase))) : base;
  };
  // What is wrong with a contact message, per field (an empty object when it is fine).
  // The Worker checks again; this is only so mistakes show up before sending.
  const contactProblems = ({ name, email, message } = {}) => {
    const text = (value) => (typeof value === 'string' ? value.trim() : '');
    const problems = {};
    if (!text(name)) problems.name = 'Please enter your name.';
    if (!text(email)) problems.email = 'Please enter your email, so I can reply.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(email))) problems.email = 'That email address doesn’t look right.';
    if (!text(message)) problems.message = 'Please write a message.';
    else if (text(message).length < 10) problems.message = 'Please write a little more.';
    return problems;
  };
  const guestbookProblems = ({ name, message } = {}) => {
    const problems = {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 60) problems.name = 'Please use a name of 1–60 characters.';
    if (typeof message !== 'string' || !message.trim() || message.trim().length > 500) problems.message = 'Please write a note of 1–500 characters.';
    return problems;
  };
  const guestbookPage = (value) => {
    if (!value || !Array.isArray(value.entries) || value.entries.length > 20 || !Number.isSafeInteger(value.total) || value.total < value.entries.length) return null;
    const entries = value.entries;
    const ids = new Set();
    for (const entry of entries) {
      if (!entry || !Number.isSafeInteger(entry.id) || entry.id < 1 || ids.has(entry.id)
        || Object.keys(guestbookProblems(entry)).length || typeof entry.createdAt !== 'string' || !Number.isFinite(Date.parse(entry.createdAt))) return null;
      ids.add(entry.id);
    }
    if (value.nextCursor !== null && (!entries.length || value.nextCursor !== String(entries.at(-1).id))) return null;
    return { entries: entries.map(({ id, name, message, createdAt }) => ({ id, name, message, createdAt })), total: value.total, nextCursor: value.nextCursor };
  };
  const safeDemo = (demo) => Boolean(demo && typeof demo === 'object'
    && /^\.\/assets\/projects\/[\w.-]+\.(mp4|webm)$/.test(String(demo.src))
    && /^\.\/assets\/projects\/[\w.-]+\.(jpg|png|webp)$/.test(String(demo.poster))
    && /^\.\/assets\/projects\/[\w.-]+\.vtt$/.test(String(demo.captions))
    && typeof demo.title === 'string' && demo.title.trim()
    && typeof demo.summary === 'string' && demo.summary.trim());
  // Common slips in the big mail providers' domains, and what was meant.
  const EMAIL_TYPOS = {
    'gmail.com': ['gmial.com', 'gmai.com', 'gmal.com', 'gnail.com', 'gamil.com', 'gmaill.com', 'gmail.co', 'gmail.con', 'gmail.cm', 'gmail.cmo', 'gmail.comm'],
    'yahoo.com': ['yahooo.com', 'yaho.com', 'yhoo.com', 'yahoo.co', 'yahoo.con', 'yahoo.cm'],
    'outlook.com': ['outlok.com', 'outloo.com', 'outlook.co', 'outlook.con', 'outllook.com'],
    'hotmail.com': ['hotmial.com', 'hotmai.com', 'hotmal.com', 'hotmail.co', 'hotmail.con'],
    'icloud.com': ['iclould.com', 'icoud.com', 'icloud.co', 'icloud.con'],
  };
  // The address they probably meant, or null when the domain is not a known slip.
  const emailSuggestion = (email) => {
    const value = typeof email === 'string' ? email.trim() : '';
    const at = value.lastIndexOf('@');
    if (at < 1) return null;
    const domain = value.slice(at + 1).toLowerCase();
    const meant = Object.keys(EMAIL_TYPOS).find((good) => EMAIL_TYPOS[good].includes(domain));
    return meant ? `${value.slice(0, at)}@${meant}` : null;
  };
  // Which projects use a tool: those with a tag whose words begin the tool's name
  // ("Node.js" matches "Node.js 20 (Alpine)", "React" does not match "React Native").
  const stackUses = (tool, projects) => {
    const words = (text) => String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];
    const name = words(tool);
    return (Array.isArray(projects) ? projects : []).filter((project) => (project.tags || []).some((tag) => {
      const tagWords = words(tag);
      return tagWords.length > 0 && tagWords.length <= name.length && tagWords.every((word, i) => word === name[i]);
    })).map((project) => project.title);
  };
  // A project's anchor on the all-projects page, e.g. "project-pakisuyo-express".
  const projectSlug = (title) => `project-${String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  // The project after this one with a case study, wrapping round; null when there is no other.
  const nextProject = (projects, current) => {
    const studied = projects.filter((project) => project.caseStudy);
    if (studied.length < 2) return null;
    return studied[(studied.indexOf(current) + 1) % studied.length];
  };
  // Only this document's public views are eligible for in-place navigation.
  const portfolioRoute = (href, base, data = {}) => {
    let url, current;
    try { url = new URL(href, base); current = new URL(base); } catch { return null; }
    const directory = current.pathname.replace(/index\.html$/, '');
    if (url.origin !== current.origin || url.username || url.password
      || ![current.pathname, directory, `${directory}index.html`].includes(url.pathname)) return null;
    let view = url.searchParams.get('view') || 'home';
    if (!['home', 'more', 'projects', 'stack', 'case', 'resources', 'links', 'guestbook', 'resume'].includes(view)) return null;
    let slug = url.searchParams.get('p');
    if (view === 'case' && !(data.projects || []).some((project) => project.caseStudy && projectSlug(project.title) === `project-${slug}`)) view = 'projects';
    if (view !== 'case') slug = null;
    return { view, slug, hash: url.hash, url: url.href };
  };
  // The name the page curtain carries for a route: a case study carries its project's
  // title; Home has none, because the curtain lifts straight into its intro.
  const PAGE_NAMES = { projects: 'Projects', stack: 'Stack', resources: 'Resources', more: 'More', links: 'Links', guestbook: 'Guestbook', resume: 'Résumé' };
  const curtainTitle = (route, data = {}) => {
    if (!route) return null;
    if (route.view === 'case') {
      const project = (data.projects || []).find((item) => projectSlug(item.title) === `project-${route.slug}`);
      return project ? project.title : PAGE_NAMES.projects;
    }
    return PAGE_NAMES[route.view] || null;
  };
  // Each poke gets a different face; the order loops.
  const POKE_FACES = ['surprised', 'wink', 'delighted', 'doubt', 'grin'];
  const pokeReaction = (count) => MASCOT_REACTION[POKE_FACES[(Math.max(1, Math.floor(count) || 1) - 1) % POKE_FACES.length]];
  // The pixel emote that hops above his head for each face (7×7, X = ink), plus the
  // swirl for when he has been poked dizzy.
  const POKE_EMOTES = {
    surprised: ['..XX...', '..XX...', '..XX...', '..XX...', '..XX...', '.......', '..XX...'],
    wink: ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '.XXXXX.', 'XX...XX', 'X.....X'],
    delighted: ['..XXXXX', '..X...X', '..X...X', '..X...X', '.XX..XX', 'XXX.XXX', '.X...X.'],
    doubt: ['.XXXX..', 'XX..XX.', '....XX.', '...XX..', '..XX...', '.......', '..XX...'],
    grin: ['...X...', '...X...', '..XXX..', 'XXXXXXX', '..XXX..', '...X...', '...X...'],
    dizzy: ['.XXXXX.', 'X.....X', 'X.XXX.X', 'X.X.X.X', 'X.X...X', 'X.XXXX.', '.X.....'],
  };
  const pokeEmote = (count) => POKE_FACES[(Math.max(1, Math.floor(count) || 1) - 1) % POKE_FACES.length];
  // Five pokes inside two seconds make him dizzy.
  const pokeDizzy = (stamps, now) => stamps.filter((at) => now - at >= 0 && now - at <= 2000).length >= 5;
  // The saved poke count, however storage hands it back.
  const pokeCount = (stored) => {
    const n = Math.floor(Number(stored));
    return Number.isFinite(n) && n > 0 ? Math.min(n, 9999999) : 0;
  };
  // The shared total as the server reports it; null when it is missing or nonsense.
  const pokeTotal = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : null);
  // How many characters of a reply are written out after `elapsed` ms. Long replies
  // speed up so none takes more than 4.5 s.
  const assistantTyped = (length, elapsed) => {
    const total = Math.max(0, Math.floor(length) || 0);
    if (!total) return 0;
    if (!Number.isFinite(elapsed)) return total;
    const duration = Math.min(4500, Math.max(350, total * 18));
    return Math.min(total, Math.floor((Math.max(0, elapsed) / duration) * total));
  };

  const mascotIdle = (elapsed) => {
    const clock = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
    return { direction: 4, reaction: clock % 6000 >= 5800 ? 0 : null };
  };

  // Dot radius for an activity level (0–4), scaled like react-github-calendar.
  const dotRadius = (level, cellSize) => {
    const clamped = Math.min(Math.max(level, 0), 4);
    return (cellSize * (0.3 + (clamped / 4) * 0.7)) / 2;
  };

  /* chimken — a tiny endless runner (pure logic; drawing lives in the DOM section).
     Units: px and seconds. `y` is chimken's height above the ground. */
  const CHIMKEN = {
    width: 600,
    height: 150,
    groundY: 128,
    chimkenX: 36,
    chimkenSize: 24,
    gravity: 2400,
    holdGravity: 0.55,
    jumpVelocity: 700,
    startSpeed: 300,
    maxSpeed: 720,
    acceleration: 7,
    restartDelay: 0.5,
    // `y` is the obstacle's height above the ground (flying ones only).
    obstacles: {
      small: { w: 14, h: 12 },
      large: { w: 18, h: 16 },
      pair: { w: 32, h: 12 },
      swarm: { w: 50, h: 12 },
      hawkLow: { w: 24, h: 14, y: 8 },   // at chimken height: jump over it
      hawkHigh: { w: 24, h: 14, y: 80 }, // at the top of the jump arc: stay grounded
    },
    // New kinds join in as the score climbs.
    unlocks: [
      { at: 0, kinds: ['small'] },
      { at: 150, kinds: ['large', 'pair'] },
      { at: 300, kinds: ['hawkLow'] },
      { at: 500, kinds: ['hawkHigh', 'swarm'] },
    ],
    corn: { w: 10, h: 10, y: 92, points: 25, chance: 0.35 }, // near the top of a tap jump
    milestoneEvery: 100,
  };

  const createChimkenState = (hi = 0) => ({
    status: 'ready',
    speed: CHIMKEN.startSpeed,
    distance: 0,
    score: 0,
    hi,
    overFor: 0,
    nextSpawnIn: CHIMKEN.width * 0.8,
    chimken: { y: 0, vy: 0, onGround: true },
    obstacles: [],
    bonus: 0,
    pickups: [],
  });

  // Distance until the next bug: always long enough to land and jump again.
  const spawnGap = (speed, random = Math.random) => speed * (0.8 + random() * 0.9);

  const obstaclePool = (score) => CHIMKEN.unlocks
    .filter((tier) => score >= tier.at)
    .flatMap((tier) => tier.kinds);

  const spawnObstacle = (random, score) => {
    const pool = obstaclePool(score);
    const kind = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
    return { x: CHIMKEN.width, kind, ...CHIMKEN.obstacles[kind] };
  };

  // Box overlap with a little forgiveness; `thing.y` is its height above the ground.
  const hitsObstacle = (chimken, thing) => {
    const left = CHIMKEN.chimkenX + 4;
    const right = left + CHIMKEN.chimkenSize - 8;
    const bottom = chimken.y;
    const top = chimken.y + CHIMKEN.chimkenSize - 4;
    const base = thing.y || 0;
    return left < thing.x + thing.w && right > thing.x && bottom < base + thing.h - 2 && top > base + 2;
  };

  const milestone = (previousScore, score) => Math.floor(score / CHIMKEN.milestoneEvery)
    > Math.floor(previousScore / CHIMKEN.milestoneEvery);

  const stepChimken = (state, dt, input, random = Math.random) => {
    if (state.status === 'ready') {
      if (!input.jump) return state;
      return stepChimken({ ...state, status: 'running' }, dt, input, random);
    }
    if (state.status === 'over') {
      const overFor = state.overFor + dt;
      if (input.jump && overFor >= CHIMKEN.restartDelay) {
        return stepChimken({ ...createChimkenState(state.hi), status: 'running' }, dt, input, random);
      }
      return { ...state, overFor };
    }

    const speed = Math.min(CHIMKEN.maxSpeed, state.speed + CHIMKEN.acceleration * dt);
    let { y, vy, onGround } = state.chimken;
    if (input.jump && onGround) { vy = CHIMKEN.jumpVelocity; onGround = false; }
    if (!onGround) {
      const gravity = input.holding && vy > 0 ? CHIMKEN.gravity * CHIMKEN.holdGravity : CHIMKEN.gravity;
      vy -= gravity * dt;
      y += vy * dt;
      if (y <= 0) { y = 0; vy = 0; onGround = true; }
    }
    const chimken = { y, vy, onGround };

    const moved = speed * dt;
    const obstacles = state.obstacles
      .map((bug) => ({ ...bug, x: bug.x - moved }))
      .filter((bug) => bug.x + bug.w > 0);
    let pickups = (state.pickups || [])
      .map((corn) => ({ ...corn, x: corn.x - moved }))
      .filter((corn) => corn.x + corn.w > 0);
    let nextSpawnIn = state.nextSpawnIn - moved;
    if (nextSpawnIn <= 0) {
      obstacles.push(spawnObstacle(random, state.score));
      nextSpawnIn = spawnGap(speed, random);
      if (random() < CHIMKEN.corn.chance) {
        // Halfway to the next obstacle, high enough that it takes a jump.
        const { w, h, y } = CHIMKEN.corn;
        pickups.push({ x: CHIMKEN.width + nextSpawnIn / 2, y, w, h });
      }
    }

    let bonus = state.bonus || 0;
    const grabbed = pickups.filter((corn) => hitsObstacle(chimken, corn));
    if (grabbed.length) {
      bonus += grabbed.length * CHIMKEN.corn.points;
      pickups = pickups.filter((corn) => !grabbed.includes(corn));
    }

    const distance = state.distance + moved;
    const score = Math.floor(distance / 10) + bonus;
    const next = { ...state, speed, distance, score, chimken, obstacles, nextSpawnIn, bonus, pickups };
    if (obstacles.some((bug) => hitsObstacle(chimken, bug))) {
      return { ...next, status: 'over', overFor: 0, hi: Math.max(state.hi, score) };
    }
    return next;
  };

  const validateData = (data) => {
    if (!data || typeof data !== 'object') return ['data: missing'];
    const errors = [];
    const isText = (v) => typeof v === 'string' && v.trim() !== '';
    const isOptionalText = (v) => v === null || isText(v);
    const isOptionalUrl = (v) => v === null || safeUrl(v) !== null;
    const checkList = (name, list, check) => {
      if (!Array.isArray(list)) { errors.push(`${name}: must be an array`); return; }
      list.forEach((item, i) => check(item || {}, `${name}[${i}]`));
    };

    const profile = data.profile;
    if (!profile) {
      errors.push('profile: missing');
    } else {
      if (!isText(profile.email)) errors.push('profile.email: required text');
      ['github', 'linkedin'].forEach((k) => {
        if (!isOptionalUrl(profile[k])) errors.push(`profile.${k}: must be an https URL or null`);
      });
      if (!isOptionalText(profile.discord)) errors.push('profile.discord: text or null');
      if (profile.resume != null && !safeResume(profile.resume)) errors.push('profile.resume: a ./assets/*.pdf path, an https URL, or null');
      if (!isOptionalText(profile.githubUsername)) errors.push('profile.githubUsername: text or null');
      if (profile.siteName !== undefined && !isOptionalText(profile.siteName)) errors.push('profile.siteName: text or null');
      ['discordUrl', 'tiktok', 'facebook'].forEach((key) => {
        if (profile[key] !== undefined && profile[key] !== null && !safeHttps(profile[key])) errors.push(`profile.${key}: https URL or null`);
      });
    }

    checkList('experience', data.experience, (e, p) => {
      if (!isText(e.title) || !isText(e.org) || !isText(e.dates)) errors.push(`${p}: title, org, dates required`);
      if (!Array.isArray(e.bullets)) errors.push(`${p}.bullets: must be an array`);
    });
    checkList('education', data.education, (e, p) => {
      if (!isText(e.school) || !isText(e.degree) || !isText(e.dates)) errors.push(`${p}: school, degree, dates required`);
      if (e.bullets != null && !Array.isArray(e.bullets)) errors.push(`${p}.bullets: must be an array or null`);
      if (e.coursework != null && !(Array.isArray(e.coursework) && e.coursework.every(isText))) errors.push(`${p}.coursework: an array of course names or null`);
      if (!isOptionalText(e.short)) errors.push(`${p}.short: text or null`);
      if (e.year != null && !(Number.isInteger(e.year) && e.year > 0)) errors.push(`${p}.year: a positive whole number or null`);
    });
    if (data.featured != null && !(Array.isArray(data.featured) && data.featured.every(isText))) errors.push('featured: an array of project names (slugs) or null');
    checkList('stack', data.stack, (g, p) => {
      if (!isText(g.category)) errors.push(`${p}.category: required text`);
      checkList(`${p}.items`, g.items, (item, ip) => {
        if (!isText(item.name)) errors.push(`${ip}.name: required text`);
        if (!isOptionalText(item.icon)) errors.push(`${ip}.icon: slug or null`);
        if (item.color != null && !BRAND_COLOR.test(String(item.color))) errors.push(`${ip}.color: six-digit hex color or null`);
      });
    });
    checkList('projects', data.projects, (pr, p) => {
      if (!isText(pr.title)) errors.push(`${p}.title: required text`);
      if (!isText(pr.meta)) errors.push(`${p}.meta: required text`);
      if (pr.demo != null && !safeDemo(pr.demo)) errors.push(`${p}.demo: local video, poster, captions, title and summary required`);
      if (!isOptionalText(pr.role)) errors.push(`${p}.role: text or null`);
      if (pr.caseStudy != null) {
        const study = pr.caseStudy;
        if (typeof study !== 'object' || !['problem', 'built', 'ships', 'learned'].every((key) => isOptionalText(study[key]))) {
          errors.push(`${p}.caseStudy: an object of text parts (problem, built, ships, learned), each text or null`);
        } else if (study.pipeline != null && !(Array.isArray(study.pipeline.flow) && study.pipeline.flow.every((node) => node && isText(node.name)))) {
          errors.push(`${p}.caseStudy.pipeline: needs flow of { name, note? }`);
        } else if (study.screens != null && !(Array.isArray(study.screens) && study.screens.length && caseScreens(study).length === study.screens.length)) {
          errors.push(`${p}.caseStudy.screens: a list of { kind: desktop or mobile, src in ./assets/projects/, caption }`);
        } else if (study.screensNote != null && !isText(study.screensNote)) {
          errors.push(`${p}.caseStudy.screensNote: text or null`);
        }
      }
      if (!PROJECT_STATUSES.includes(pr.status)) errors.push(`${p}.status: one of ${PROJECT_STATUSES.join(', ')}`);
      if (!isOptionalText(pr.description)) errors.push(`${p}.description: text or null`);
      if (!isOptionalText(pr.summary)) errors.push(`${p}.summary: text or null`);
      if (!isOptionalText(pr.kind)) errors.push(`${p}.kind: text or null`);
      if (!Array.isArray(pr.tags)) errors.push(`${p}.tags: must be an array`);
      const links = pr.links || {};
      ['source', 'live'].forEach((k) => {
        if (links[k] !== undefined && !isOptionalUrl(links[k])) errors.push(`${p}.links.${k}: https URL or null`);
      });
      if (pr.chat !== undefined && pr.chat !== null) {
        const scenes = pr.chat.scenes;
        if (!isOptionalText(pr.chat.previewScene)) errors.push(`${p}.chat.previewScene: text or null`);
        const sceneOk = (scene) => scene && Array.isArray(scene.messages) && scene.messages.length > 0
          && scene.messages.every((m) => m && ['user', 'bot', 'system'].includes(m.from) && isText(m.text));
        if (!isText(pr.chat.bot) || !Array.isArray(scenes) || !scenes.length || !scenes.every(sceneOk)) {
          errors.push(`${p}.chat: needs bot and scenes of { from: user|bot|system, text }`);
        }
        if (pr.chat.botAvatar !== undefined && !SHOT_PATH.test(String(pr.chat.botAvatar))) {
          errors.push(`${p}.chat.botAvatar: a file in ./assets/projects/`);
        }
        if (pr.chat.userIcon !== undefined && !ICON_NAME.test(String(pr.chat.userIcon))) {
          errors.push(`${p}.chat.userIcon: the name of an icon in ./assets/icons/`);
        }
      }
      if (pr.diagram !== undefined && pr.diagram !== null) {
        const nodeOk = (node) => node && isText(node.name) && (node.note === undefined || isText(node.note));
        const { flow, store } = pr.diagram;
        if (!Array.isArray(flow) || !flow.length || !flow.every(nodeOk) || (store !== undefined && !nodeOk(store))) {
          errors.push(`${p}.diagram: needs flow of { name, note? } and an optional store`);
        }
      }
      if (pr.media !== undefined && pr.media !== null) {
        const kinds = Object.keys(pr.media);
        if (!kinds.some((kind) => kind !== 'cover') || kinds.some((kind) => !['desktop', 'mobile', 'cover'].includes(kind))) {
          errors.push(`${p}.media: use desktop and/or mobile (cover is optional)`);
        }
        kinds.forEach((kind) => {
          if (!SHOT_PATH.test(String(pr.media[kind]))) errors.push(`${p}.media.${kind}: a file in ./assets/projects/`);
        });
      }
    });
    checkList('certifications', data.certifications, (c, p) => {
      if (!isText(c.title) || !isText(c.issuer)) errors.push(`${p}: title and issuer required`);
      if (!CERTIFICATION_STATUSES.includes(c.status)) errors.push(`${p}.status: in-progress or completed`);
      if (!isOptionalText(c.date) || (c.status === 'completed' && !isText(c.date))) errors.push(`${p}.date: completed entries need a date; otherwise text or null`);
      [['photo', CERTIFICATE_PHOTO_PATH], ['logo', CERTIFICATE_LOGO_PATH]].forEach(([key, pattern]) => {
        if (c[key] != null && !pattern.test(String(c[key]))) errors.push(`${p}.${key}: a file in ./assets/certifications/ or null`);
      });
      if (c.photoCrop != null) {
        const { aspectRatio, positionY } = c.photoCrop;
        if (!Number.isFinite(aspectRatio) || aspectRatio <= 0 || aspectRatio > 3 || !Number.isFinite(positionY) || positionY < 0 || positionY > 100) {
          errors.push(`${p}.photoCrop: positive aspectRatio up to 3 and positionY from 0 to 100`);
        }
      }
      if (c.link !== undefined && !isOptionalUrl(c.link)) errors.push(`${p}.link: https URL or null`);
    });
    if (!isText(data.certificationsPending)) errors.push('certificationsPending: required text');
    if (data.more !== undefined) {
      if (!data.more || !isText(data.more.title) || !isText(data.more.intro)) errors.push('more: title and intro text required');
    }
    if (data.projectsPage !== undefined) {
      if (!data.projectsPage || !isText(data.projectsPage.title) || !isText(data.projectsPage.intro)) errors.push('projectsPage: title and intro text required');
    }
    if (data.stackPage !== undefined) {
      if (!data.stackPage || !isText(data.stackPage.title) || !isText(data.stackPage.intro)) errors.push('stackPage: title and intro text required');
    }
    if (data.resourcesPage !== undefined) {
      if (!data.resourcesPage || !isText(data.resourcesPage.title) || !isText(data.resourcesPage.intro)) errors.push('resourcesPage: title and intro text required');
    }
    if (data.now != null) {
      if (!data.now || !isText(data.now.title) || !postDate(data.now.updated)) errors.push('now: title and update date required');
      checkList('now.items', data.now && data.now.items, (item, p) => {
        if (!isText(item.label) || !isText(item.text)) errors.push(`${p}: label and text required`);
      });
    }
    if (data.guestbook !== undefined) {
      const config = data.guestbook || {};
      for (const key of ['title', 'intro', 'nameLabel', 'messageLabel', 'submitLabel', 'sending', 'notice', 'empty', 'success', 'unavailable', 'failed', 'loading', 'notesLabel', 'retryLabel', 'moreLabel']) {
        if (!isText(config[key])) errors.push(`guestbook.${key}: text required`);
      }
      if (config.endpoint !== null && !assistantEndpoint(config.endpoint, 'https://example.com/')) errors.push('guestbook.endpoint: a public endpoint or null');
    }
    if (data.linksPage !== undefined) {
      const page = data.linksPage || {};
      if (!isText(page.title) || !isText(page.intro)) errors.push('linksPage: title and intro text required');
      const keys = new Set();
      checkList('linksPage.groups', page.groups, (group, p) => {
        if (!isText(group.title)) errors.push(`${p}.title: required text`);
        checkList(`${p}.items`, group.items, (item, name) => {
          if (!LINK_KEYS.includes(item.key) || keys.has(item.key)) errors.push(`${name}.key: a unique profile link key required`);
          keys.add(item.key);
          if (!isText(item.label)) errors.push(`${name}.label: required text`);
        });
      });
    }
    if (data.resources !== undefined) {
      checkList('resources', data.resources, (group, p) => {
        if (!isText(group.category)) errors.push(`${p}.category: required text`);
        checkList(`${p}.items`, group.items, (item, name) => {
          if (!isText(item.name) || !isText(item.note)) errors.push(`${name}: name and note text required`);
          if (item.href !== null && !safeUrl(item.href)) errors.push(`${name}.href: an https URL or null`);
          if (item.icon !== null && !RESOURCE_ICON.test(String(item.icon))) errors.push(`${name}.icon: an icon name or null`);
          if (item.color !== null && !BRAND_COLOR.test(String(item.color))) errors.push(`${name}.color: #rrggbb or null`);
        });
      });
    }
    if (data.outsideIntro !== undefined && !isText(data.outsideIntro)) errors.push('outsideIntro: text');
    if (data.outsideHint !== undefined && (!data.outsideHint || !isText(data.outsideHint.action) || !isText(data.outsideHint.controls))) errors.push('outsideHint: action and controls text required');
    if (data.outside !== undefined) {
      checkList('outside', data.outside, (item, p) => {
        if (!/^\.\/assets\/outside\/[\w.-]+\.(svg|jpe?g|png|webp)$/.test(String(item.photo))) {
          errors.push(`${p}.photo: a file in ./assets/outside/`);
        }
        if (item.video !== undefined && !/^\.\/assets\/outside\/[\w.-]+\.mp4$/.test(String(item.video))) {
          errors.push(`${p}.video: an .mp4 in ./assets/outside/ (with a same-named .webm)`);
        }
      });
    }
    if (data.game !== undefined && data.game !== null) {
      const { owner, highScore } = data.game;
      if (!isText(owner) || !Number.isInteger(highScore) || highScore < 0) {
        errors.push('game: owner text and a non-negative integer highScore required');
      }
    }
    return errors;
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      SECTIONS, PAGE_KEYS, contactDraft, caseScreens, padCount, safeUrl, safeResume, nextProject, scrollProgress, decodeText, joinParts, postDate, profileLink,
      parseContributions, buildContributionWeeks, dotRadius, monthLabels, skeletonDays,
      isTypingTarget, resolveShortcut, validateData, projectShots,
      chatTokens, chatTiming, chatScript,
      CHIMKEN, createChimkenState, stepChimken, spawnGap,
      obstaclePool, spawnObstacle, hitsObstacle, milestone,
      chimkenView, buildSky, skyOffset, starAlpha,
      gameOverSummary, passedRival, bragText, scoreRow, spawnSparks, stepSparks,
      cardDepth, deckStep, cardTilt, cardStyle, fanCardStyle, gestureAction,
      TERMINAL_COMMANDS, runCommand, completeCommand, historyStep, mailtoLink,
      spriteToBlocks, CHIMKEN_SPRITE, TERMINAL_PROMPT, manilaClock,
      CHIMKEN_WALK_B, CHIMKEN_AIR, CHIMKEN_INK,
      mascotDirection, mascotIdle, assistantEndpoint, assistantHistory,
      MASCOT_REACTION, assistantPose, assistantTyped, pokeReaction, pokeCount, pokeTotal, POKE_EMOTES, pokeEmote, pokeDizzy, contactProblems, emailSuggestion, projectSlug, stackUses,
      skyStars, skyPosition, skyAlpha, notchCurrent, curtainTitle, posterTimeline, panelLabel, stickTop, coverZoom, coverShade, aboutFacts, featuredProjects, litWords, dealOffset, footerFits, guestbookProblems, guestbookPage, safeDemo, portfolioRoute,
    };
  }
  if (typeof document === 'undefined') return;

  /* ==========================================================================
     2. DOM environment
     ========================================================================== */

  const root = document.documentElement;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => motionQuery.matches;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  const storage = {
    get(area, key) {
      try { return window[area].getItem(key); } catch { return null; }
    },
    set(area, key, value) {
      try { window[area].setItem(key, value); } catch { /* storage blocked — keep going */ }
    },
  };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  };

  const stackIconEl = (slug, color) => {
    const span = el('span', 'icon icon-sm stack-brand');
    span.setAttribute('aria-hidden', 'true');
    span.style.setProperty('--icon', `url("./assets/icons/stack/${slug}.svg")`);
    if (typeof color === 'string' && BRAND_COLOR.test(color)) span.style.setProperty('--brand-color', color);
    return span;
  };

  const externalLink = (href, text, className = 'text-link') => {
    const a = el('a', className, text);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  };

  const announce = (message) => {
    const region = $('.sr-status');
    if (!region) return;
    region.textContent = '';
    window.setTimeout(() => { region.textContent = message; }, 50);
  };

  /* ==========================================================================
     2b. Chat replay — plays a project's real conversation into its chat window
     ========================================================================== */

  const chatReplay = (() => {
    const pending = [];
    const LINE_MS = 320; // the real bot streams its replies; long ones arrive line by line

    const messageEl = (message, chat) => {
      if (message.from === 'system') return el('p', 'chat-system', message.text);
      const isBot = message.from === 'bot';
      const name = isBot ? chat.bot : (message.name || chat.user || 'user');
      const row = el('div', `chat-msg ${isBot ? 'is-bot' : 'is-user'}`);
      // Picture for the bot, an icon for the user, else the name's first letter.
      const avatar = el('span', 'chat-avatar');
      avatar.setAttribute('aria-hidden', 'true');
      if (isBot && SHOT_PATH.test(String(chat.botAvatar))) {
        const img = el('img');
        img.src = chat.botAvatar;
        img.alt = '';
        img.draggable = false;
        avatar.classList.add('has-picture');
        avatar.append(img);
      } else if (!isBot && ICON_NAME.test(String(chat.userIcon))) {
        avatar.append(el('span', `icon icon-${chat.userIcon}`));
      } else {
        avatar.textContent = name.slice(0, 1).toUpperCase();
      }
      const bubble = el('div', 'chat-bubble');
      const label = el('p', 'chat-name', name);
      if (isBot) label.append(el('span', 'chat-app', 'APP'));
      const text = el('div', 'chat-text');
      chatTokens(message.text).forEach((tokens) => {
        const line = el('p', tokens.length ? 'chat-line' : 'chat-line chat-gap');
        tokens.forEach((token) => {
          if (token.style === 'bold') line.append(el('strong', null, token.text));
          else if (token.style === 'code') line.append(el('code', null, token.text));
          else line.append(document.createTextNode(token.text));
        });
        text.append(line);
      });
      bubble.append(label, text);
      row.append(avatar, bubble);
      return row;
    };

    const start = (box, chat) => {
      const log = $('.chat-log', box);
      const toggle = $('.chat-toggle', box);
      const sceneLabel = $('.chat-scene', box);
      const steps = chatScript(chat.scenes);
      if (!steps.length) return;

      // Reduced motion: the whole transcript, no animation.
      if (prefersReducedMotion()) {
        chat.scenes.forEach((scene, i) => {
          if (i) log.append(el('p', 'chat-divider', scene.label || ''));
          scene.messages.forEach((message) => log.append(messageEl(message, chat)));
        });
        sceneLabel.textContent = 'transcript';
        toggle.hidden = true;
        return;
      }

      const typing = el('p', 'chat-typing', `${chat.bot} is typing`);
      typing.append(el('span', 'chat-dots', '…'));
      let position = 0;
      let timer = 0;
      let paused = false;
      let visible = false;
      let active = false;
      let unfinished = null; // the message currently streaming in, if any

      const wait = (fn, ms) => { timer = window.setTimeout(fn, ms); };
      const toBottom = () => { log.scrollTop = log.scrollHeight; };

      const reveal = (row, done) => {
        const lines = $$('.chat-line', row);
        if (lines.length < 2) { done(); return; }
        lines.slice(1).forEach((line) => { line.hidden = true; });
        let shown = 1;
        const more = () => {
          if (shown >= lines.length) { done(); return; }
          lines[shown].hidden = false;
          shown += 1;
          toBottom();
          wait(more, LINE_MS);
        };
        wait(more, LINE_MS);
      };

      const play = () => {
        if (paused || !visible) { active = false; return; }
        active = true;
        const step = steps[position];
        if (step.index === 0) { // start of a scene: clear the previous one
          log.replaceChildren();
          sceneLabel.textContent = chat.scenes[step.scene].label || '';
        }
        const show = () => {
          typing.remove();
          const row = messageEl(step.message, chat);
          log.append(row);
          unfinished = row;
          toBottom();
          const after = () => {
            unfinished = null;
            position = (position + 1) % steps.length;
            wait(play, step.hold);
          };
          if (step.message.from === 'bot') reveal(row, after); else after();
        };
        wait(() => {
          if (!step.typing) { show(); return; }
          log.append(typing);
          toBottom();
          wait(show, step.typing);
        }, step.delay);
      };

      // Stopping keeps everything already shown. Only a half-streamed message is
      // removed, and that step starts over when the replay resumes.
      const halt = () => {
        window.clearTimeout(timer);
        typing.remove();
        if (unfinished) { unfinished.remove(); unfinished = null; }
        active = false;
      };
      const resume = () => { if (!active && !paused && visible) play(); };

      toggle.addEventListener('click', () => {
        paused = !paused;
        toggle.textContent = paused ? 'play' : 'pause';
        toggle.setAttribute('aria-pressed', String(paused));
        if (paused) halt(); else resume();
      });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) halt(); else resume();
      });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          if (visible) resume(); else halt();
        }, { threshold: 0.3 }).observe(box);
      } else {
        visible = true;
        play();
      }
    };

    return {
      message: messageEl,
      register: (box, chat) => pending.push([box, chat]),
      init: () => { pending.splice(0).forEach(([box, chat]) => start(box, chat)); },
    };
  })();

  /* ==========================================================================
     3. Render — builds list sections from PORTFOLIO_DATA
     ========================================================================== */

  const render = (() => {
    const homeTitle = document.title;
    const variants = new Map();
    let siteName = null;
    const setTitle = (title) => { document.title = [title, siteName].filter(Boolean).join(' • '); };
    const pendingEl = (tag, text) => el(tag, 'pending', text);

    const social = ({ profile = {} }) => {
      // The sidebar's icon links point at the same profiles.
      $$('[data-profile-link]').forEach((link) => {
        const url = safeUrl(profile[link.dataset.profileLink]);
        if (url) link.href = url;
        else link.hidden = true;
      });
      const parts = [];
      const github = safeUrl(profile.github);
      if (github) parts.push(externalLink(github, 'github', ''));

      const linkedin = safeUrl(profile.linkedin);
      if (linkedin) {
        parts.push(externalLink(linkedin, 'linkedin', ''));
      } else {
        const pending = el('span', 'social-pending', 'linkedin');
        pending.title = 'coming soon';
        pending.append(el('span', 'visually-hidden', ' (coming soon)'));
        parts.push(pending);
      }

      if (profile.discord) {
        const button = el('button', 'social-copy');
        button.type = 'button';
        button.dataset.copy = profile.discord;
        button.setAttribute('aria-label', `Copy Discord username ${profile.discord}`);
        const label = el('span', null, 'discord');
        label.setAttribute('data-copy-label', '');
        button.append(label);
        parts.push(button);
      }

      return parts.flatMap((node, i) => {
        if (i === 0) return [node];
        const sep = el('span', 'social-sep', '/');
        sep.setAttribute('aria-hidden', 'true');
        return [sep, node];
      });
    };

    const rowHead = (title, meta, current) => {
      const head = el('div', 'row-head');
      const titleEl = el('p', 'row-title');
      if (current) {
        const dot = el('span', 'live-dot');
        dot.title = 'current';
        titleEl.append(dot);
      }
      titleEl.append(document.createTextNode(joinParts([title])));
      head.append(titleEl, el('span', 'row-meta', meta));
      return head;
    };

    const rowBullets = (li, item) => {
      const bullets = (item.bullets || []).filter(Boolean);
      if (!bullets.length) return;
      const ul = el('ul', 'row-bullets');
      bullets.forEach((text) => ul.append(el('li', null, text)));
      li.append(ul);
    };

    const experience = ({ experience: items = [] }) => items.map((item) => {
      const li = el('li');
      li.append(rowHead(item.title, item.dates, item.current), el('p', 'row-sub', item.org));
      rowBullets(li, item);
      return li;
    });

    const education = ({ education: items = [] }) => items.map((item) => {
      const li = el('li');
      li.append(rowHead(item.school, item.dates, item.current), el('p', 'row-sub', item.degree));
      rowBullets(li, item);
      const courses = (item.coursework || []).filter(Boolean);
      if (courses.length) {
        const list = el('ul', 'tags coursework');
        list.setAttribute('aria-label', 'Relevant coursework');
        courses.forEach((course) => list.append(el('li', 'tag', course)));
        li.append(el('p', 'coursework-label', 'Relevant coursework'), list);
      }
      return li;
    });

    // The Stack page: every tool on its own line with the projects that use it,
    // each linking to that project's card. Home keeps the short version below.
    const stackSheet = ({ stack: groups = [], projects: all = [] }) => {
      const tools = groups.reduce((sum, group) => sum + (group.items || []).length, 0);
      const intro = el('p', 'stack-summary', `${tools} tools across ${groups.length} areas. The ones I have shipped with link to the projects that use them.`);
      return [intro, ...groups.map((group) => {
        const items = group.items || [];
        const box = el('section', 'stack-sheet');
        const title = el('h3', 'stack-sheet-title', group.category);
        title.append(el('span', 'stack-sheet-count', String(items.length).padStart(2, '0')));
        const list = el('ul', 'stack-sheet-list');
        items.forEach((item) => {
          const li = el('li', 'stack-sheet-item');
          if (item.icon) li.append(stackIconEl(item.icon, item.color));
          li.append(el('span', 'stack-sheet-name', item.name));
          const used = el('span', 'stack-sheet-used');
          stackUses(item.name, all).forEach((name) => {
            const link = el('a', 'text-link', name);
            link.href = `./?view=projects#${projectSlug(name)}`;
            used.append(link);
          });
          if (used.childElementCount) li.append(used);
          list.append(li);
        });
        box.append(title, list);
        return box;
      })];
    };
    const stack = (data) => (root.classList.contains('view-stack') ? stackSheet(data) : stackHome(data));
    const stackHome = ({ stack: groups = [] }) => groups.map((group) => {
      const box = el('div', 'stack-group');
      const list = el('ul', 'stack-items');
      (group.items || []).forEach((item) => {
        const li = el('li', 'stack-item');
        if (item.icon) li.append(stackIconEl(item.icon, item.color));
        li.append(el('span', null, item.name));
        list.append(li);
      });
      box.append(el('h3', 'stack-group-title', group.category), list);
      return box;
    });

    // Screenshots as a device pair: a browser frame with a phone overlapping its
    // corner. Each frame is a button that opens the shot larger (see shotViewer).
    const deviceFrames = (shots) => {
      const media = el('div', `project-media${shots.length === 1 ? ` only-${shots[0].kind}` : ''}`);
      shots.forEach((shot) => {
        const frame = el('button', `device device-${shot.kind}`);
        frame.type = 'button';
        frame.dataset.shot = shot.src;
        frame.dataset.shotLabel = shot.label;
        frame.setAttribute('aria-label', `Enlarge screenshot: ${shot.label}`);
        if (shot.kind === 'desktop') {
          const bar = el('span', 'device-bar');
          bar.setAttribute('aria-hidden', 'true');
          bar.append(el('span'), el('span'), el('span'));
          frame.append(bar);
        }
        const img = el('img');
        img.src = shot.src;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.draggable = false;
        frame.append(img);
        media.append(frame);
      });
      return media;
    };

    // A small architecture diagram: a row of boxes joined by arrows, with an
    // optional data store hanging under the middle box.
    const diagramEl = (diagram) => {
      const nodeEl = (node, extra = '') => {
        const box = el('div', `diagram-node${extra}`);
        box.append(el('strong', null, node.name));
        if (node.note) box.append(el('span', null, node.note));
        return box;
      };
      const wrap = el('div', diagram.oneWay ? 'diagram is-pipeline' : 'diagram');
      wrap.setAttribute('role', 'img');
      const names = diagram.flow.map((node) => node.name).join(' to ');
      wrap.setAttribute('aria-label', `${diagram.oneWay ? 'Pipeline' : 'Architecture'}: ${names}${diagram.store ? `; data stored in ${diagram.store.name}` : ''}`);
      const flow = el('div', 'diagram-flow');
      diagram.flow.forEach((node, i) => {
        if (i) flow.append(el('span', 'diagram-arrow', diagram.oneWay ? '↓' : '⇄'));
        flow.append(nodeEl(node));
      });
      wrap.append(flow);
      if (diagram.store && diagram.store.name) {
        const store = el('div', 'diagram-store');
        store.append(el('span', 'diagram-arrow', '⇅'), nodeEl(diagram.store, ' is-store'));
        wrap.append(store);
      }
      [...wrap.children].forEach((child) => child.setAttribute('aria-hidden', 'true'));
      return wrap;
    };

    // The chat window shell; chatReplay (below) plays the conversation into it.
    const chatWindow = (chat) => {
      const media = el('div', 'project-media is-chat');
      const box = el('div', 'chat');
      const bar = el('div', 'chat-bar');
      const toggle = el('button', 'chat-toggle', 'pause');
      toggle.type = 'button';
      bar.append(el('span', 'chat-title', chat.bot), el('span', 'chat-scene'), toggle);
      const log = el('div', 'chat-log');
      log.setAttribute('role', 'log');
      log.setAttribute('aria-live', 'off');
      log.setAttribute('aria-label', `Replay of a real conversation with ${chat.bot}`);
      log.tabIndex = 0;
      box.append(bar, log);
      media.append(box);
      chatReplay.register(box, chat);
      return media;
    };

    // Home: every project as a slim row, linking to its detail page.
    // Where a project leads: its case study when it has one, else its full card.
    const projectLink = (project) => (project.caseStudy
      ? `./?view=case&p=${projectSlug(project.title).replace('project-', '')}`
      : `./?view=projects#${projectSlug(project.title)}`);
    // The case study: up to four parts, each a heading and its paragraphs.
    const caseStudyEl = (study) => {
      const box = el('div', 'case');
      [['problem', 'The problem'], ['built', 'What I built'], ['ships', 'How it ships'], ['learned', 'What went wrong, and what changed']].forEach(([key, heading]) => {
        if (typeof study[key] !== 'string' || !study[key].trim()) return;
        const part = el('section', 'case-part');
        part.append(el('h4', 'case-title', heading));
        study[key].split(/\n\s*\n/).forEach((text) => part.append(el('p', null, text.trim())));
        if (key === 'ships' && study.pipeline && Array.isArray(study.pipeline.flow) && study.pipeline.flow.length) part.append(diagramEl(study.pipeline));
        box.append(part);
        if (key === 'built') { const screens = screensEl(caseScreens(study), study.screensNote); if (screens) box.append(screens); }
      });
      return box;
    };
    // The case study's screens: desktop shots two to a row, phone shots in a row of their own, each
    // a captioned frame that opens larger in the shot viewer.
    const screensEl = (screens, note) => {
      if (!screens.length) return null;
      const part = el('section', 'case-part case-screens');
      part.append(el('h4', 'case-title', 'Screens'));
      ['desktop', 'mobile'].forEach((kind) => {
        const these = screens.filter((screen) => screen.kind === kind);
        if (!these.length) return;
        const grid = el('div', `screens-grid screens-${kind}`);
        these.forEach((screen) => {
          const figure = el('figure', 'screen');
          const frame = deviceFrames([{ kind, src: screen.src, label: screen.caption }]).firstChild;
          figure.append(frame, el('figcaption', null, screen.caption));
          grid.append(figure);
        });
        part.append(grid);
      });
      if (typeof note === 'string' && note.trim()) part.append(el('p', 'screens-note', note));
      return part;
    };
    const projectFeature = (project) => {
      const shots = projectShots(project);
      const avatar = project.chat && SHOT_PATH.test(String(project.chat.botAvatar)) ? project.chat.botAvatar : null;
      // media.cover: a picture for Home's card alone; the Projects page and case study keep the screenshots.
      const cover = project.media && SHOT_PATH.test(String(project.media.cover)) ? project.media.cover : null;
      const picture = cover || (shots.length ? (shots.find((shot) => shot.kind === 'desktop') || shots[0]).src : avatar);
      const thumb = el('span', `project-thumb${shots.length ? '' : ' is-avatar'}`);
      thumb.setAttribute('aria-hidden', 'true');
      if (picture) {
        const img = document.createElement('img');
        img.src = picture;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        thumb.append(img);
      } else {
        thumb.textContent = String(project.title || '').slice(0, 1);
      }
      const line = el('span', 'project-line');
      line.append(el('h3', 'project-title', project.title), el('span', project.status === 'done' ? 'project-meta' : 'badge', project.meta));
      const main = el('span', 'project-main');
      main.append(line, el('span', 'project-summary', project.summary || project.description || 'Details coming soon.'));
      const link = el('a', 'project-feature');
      link.href = projectLink(project);
      link.append(thumb, main);
      const tag = project.kind || (project.tags || []).find(Boolean);
      if (tag) link.append(el('span', 'project-kind', tag));
      const li = el('li', 'project-feature-item');
      li.append(link);
      return li;
    };
    // Home: the featured cards (data.js featured). The Projects page: every full card. A case study page
    // (?view=case&p=<slug>): that one project's card with its case study under it.
    const projects = ({ projects: items = [], stack = [], featured = null }) => {
      if (root.classList.contains('view-case')) {
        const wanted = `project-${new URLSearchParams(window.location.search).get('p')}`;
        const one = items.find((project) => project.caseStudy && projectSlug(project.title) === wanted);
        if (one) return [caseArticle(one, stack, nextProject(items, one))];
        // An unknown ?p= is the Projects page.
        root.classList.replace('view-case', 'view-projects');
      }
      if (root.classList.contains('view-projects')) return items.map(projectCard);
      return featuredProjects(items, featured).map(projectFeature);
    };
    // A project's screenshots or replayed chat, whichever it has.
    const projectMedia = (project) => {
      const shots = projectShots(project);
      if (shots.length) return deviceFrames(shots);
      return chatScript(project.chat && project.chat.scenes).length ? chatWindow(project.chat) : null;
    };
    // The project's tags sorted under the Stack areas they belong to; the rest under "Also".
    const builtWith = (project, stack) => {
      const rows = new Map();
      (project.tags || []).filter(Boolean).forEach((tag) => {
        const area = stack.find((group) => (group.items || []).some((item) => stackUses(item.name, [{ title: tag, tags: [tag] }]).length));
        const label = area ? area.category : 'Also';
        rows.set(label, [...(rows.get(label) || []), tag]);
      });
      const part = el('section', 'case-part');
      part.append(el('h4', 'case-title', 'Built with'));
      const list = el('dl', 'case-built');
      [...rows].sort(([a], [b]) => (a === 'Also') - (b === 'Also')).forEach(([label, tags]) => {
        const row = el('div', 'case-built-row');
        row.append(el('dt', null, label), el('dd', null, tags.join(', ')));
        list.append(row);
      });
      part.append(list);
      return rows.size ? part : null;
    };
    // A case study page: a plain article on the page, no card.
    const caseArticle = (project, stack, next) => {
      setTitle(project.title);
      const li = el('li', 'case-page');
      const back = el('a', 'case-back', '← All projects');
      back.href = './?view=projects';
      li.append(back, el('h3', 'case-name', project.title));
      if (project.description) li.append(el('p', 'case-lede', project.description));

      const strip = el('div', 'case-meta');
      const who = el('p', 'case-who');
      if (project.role) who.append(el('strong', null, project.role));
      who.append(el('span', project.status === 'done' ? 'project-meta' : 'badge', project.meta));
      strip.append(who);
      const links = project.links || {};
      const source = safeUrl(links.source);
      const live = safeUrl(links.live);
      if (source || live) {
        const row = el('p', 'project-links');
        if (live) row.append(externalLink(live, 'live ↗'));
        if (source) row.append(externalLink(source, 'source ↗'));
        strip.append(row);
      }
      li.append(strip);

      if (safeDemo(project.demo)) {
        const demo = project.demo;
        const section = el('section', 'project-demo');
        section.id = 'demo';
        const heading = el('h2', 'history-title', demo.title);
        heading.id = 'demo-heading';
        section.setAttribute('aria-labelledby', heading.id);
        const video = el('video', 'demo-video');
        video.controls = false;
        video.playsInline = true;
        video.preload = 'metadata';
        video.poster = demo.poster;
        video.width = 1280;
        video.height = 800;
        video.setAttribute('aria-describedby', 'demo-summary');
        const source = el('source');
        source.src = demo.src;
        source.type = demo.src.endsWith('.webm') ? 'video/webm' : 'video/mp4';
        const captions = el('track');
        captions.kind = 'captions';
        captions.srclang = 'en';
        captions.label = 'English';
        captions.src = demo.captions;
        video.append(source, captions);
        const player = el('div', 'demo-player');
        const play = el('button', 'demo-play', demo.playLabel || demo.title);
        play.type = 'button';
        play.setAttribute('aria-label', `${demo.playLabel || demo.title}: ${demo.title}`);
        play.addEventListener('click', async () => {
          video.controls = true;
          play.hidden = true;
          video.focus();
          try { await video.play(); }
          catch (_) { video.controls = false; play.hidden = false; play.focus(); }
        });
        video.tabIndex = 0;
        player.append(video, play);
        const summary = el('p', 'demo-summary', demo.summary);
        summary.id = 'demo-summary';
        section.append(heading, player, summary);
        li.append(section);
      }

      const media = projectMedia(project);
      if (media) {
        const frame = el('div', 'case-media');
        frame.append(media);
        li.append(frame);
      }
      li.append(caseStudyEl(project.caseStudy));
      const built = builtWith(project, stack);
      if (built) li.lastChild.append(built);
      if (next) {
        const link = el('a', 'case-next');
        link.href = projectLink(next);
        link.append(el('span', 'case-next-label', 'Next project'), el('span', 'case-next-name', `${next.title} →`));
        li.append(link);
      }
      return li;
    };
    const projectCard = (project) => {
      const li = el('li', 'project');
      li.id = projectSlug(project.title);
      const head = el('div', 'project-head');
      const metaClass = project.status === 'done' ? 'project-meta' : 'badge';
      const title = el('h3', 'project-title', project.caseStudy ? null : project.title);
      if (project.caseStudy) {
        // The whole card opens the case study: this link is stretched over it in CSS.
        const open = el('a', 'project-open', project.title);
        open.href = projectLink(project);
        title.append(open);
      }
      head.append(title, el('span', metaClass, project.meta));
      li.append(head);
      if (project.role) li.append(el('p', 'project-role', project.role));

      const body = el('div', 'project-body');
      const info = el('div', 'project-info');
      info.append(project.description
        ? el('p', 'project-desc', project.description)
        : pendingEl('p', 'Details coming soon.'));

      const tags = (project.tags || []).filter(Boolean);
      if (tags.length) {
        const ul = el('ul', 'tags');
        ul.setAttribute('aria-label', 'Technologies');
        tags.forEach((tag) => ul.append(el('li', 'tag', tag)));
        info.append(ul);
      }

      const links = project.links || {};
      const source = safeUrl(links.source);
      const live = safeUrl(links.live);
      if (source || live) {
        const row = el('p', 'project-links');
        if (source) row.append(externalLink(source, 'source ↗'));
        if (live) row.append(externalLink(live, 'live ↗'));
        info.append(row);
      }
      body.append(info);

      if (project.diagram && Array.isArray(project.diagram.flow) && project.diagram.flow.length) {
        info.append(diagramEl(project.diagram));
      }

      const media = projectMedia(project);
      if (media) {
        li.classList.add('has-media');
        if (!projectShots(project).length) li.classList.add('has-chat');
        body.append(media);
      }
      li.append(body);
      return li;
    };

    const certifications = ({ certifications: items = [], certificationsPending }) => {
      if (!items.length) return [pendingEl('li', certificationsPending || 'Coming soon.')];
      return items.map((cert) => {
        const inProgress = cert.status === 'in-progress';
        const li = el('li', `certification${inProgress ? ' is-in-progress' : ''}`);
        const logo = el('span', 'certification-logo');
        logo.setAttribute('aria-hidden', 'true');
        if (typeof cert.logo === 'string' && CERTIFICATE_LOGO_PATH.test(cert.logo)) {
          const img = el('img');
          img.src = cert.logo;
          img.alt = '';
          img.loading = 'lazy';
          img.decoding = 'async';
          logo.append(img);
        } else {
          logo.append(el('span', 'icon icon-certifications'));
        }
        li.append(logo, el('h3', 'certification-title', cert.title), el('p', 'certification-issuer', cert.issuer));
        const status = inProgress ? 'In progress' : `Completed ${cert.date}`;
        li.append(el('p', 'certification-status', status));
        const footer = el('div', 'certification-footer');
        if (!inProgress && typeof cert.photo === 'string' && CERTIFICATE_PHOTO_PATH.test(cert.photo)) {
          const button = el('button', 'certification-action', 'View certificate');
          button.type = 'button';
          button.dataset.shot = cert.photo;
          button.dataset.shotLabel = `${cert.title} — ${cert.issuer}`;
          button.dataset.certificate = '';
          if (cert.photoCrop) {
            button.dataset.cropAspect = String(cert.photoCrop.aspectRatio);
            button.dataset.cropPosition = String(cert.photoCrop.positionY);
          }
          button.setAttribute('aria-label', `View certificate: ${cert.title}`);
          button.setAttribute('aria-haspopup', 'dialog');
          footer.append(button);
        } else if (!inProgress && safeUrl(cert.link)) {
          footer.append(externalLink(safeUrl(cert.link), 'Verify credential', 'certification-action'));
        }
        li.append(footer);
        return li;
      });
    };

    // A card with `video` is a Live Photo: a silent looping clip with the still as poster.
    const liveVideo = (item) => {
      const video = el('video');
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'none';
      video.poster = item.photo;
      video.disablePictureInPicture = true;
      ['muted', 'loop', 'playsinline'].forEach((attr) => video.setAttribute(attr, ''));
      video.setAttribute('aria-hidden', 'true');
      [[item.video, 'video/mp4'], [item.video.replace(/\.mp4$/, '.webm'), 'video/webm']].forEach(([src, type]) => {
        const source = el('source');
        source.src = src;
        source.type = type;
        video.append(source);
      });
      return video;
    };

    const outside = ({ outside: items = [] }) => items.map((item) => {
      const li = el('li', 'deck-card');
      if (safeLocalVideo(item.video)) { li.append(liveVideo(item)); return li; }
      const img = el('img');
      img.src = item.photo;
      img.alt = ''; // decorative: the section description speaks for the photos
      img.loading = 'lazy';
      img.decoding = 'async';
      img.draggable = false;
      li.append(img);
      return li;
    });

    const paragraphs = (text) => typeof text === 'string'
      ? text.split(/\n\s*\n/).filter((part) => part.trim()).map((part) => el('p', null, part.trim())) : [];
    const pageHeading = (content, introClass) => {
      if (!content) return [];
      const back = el('a', 'case-back', '← Home');
      back.href = './';
      const title = el('h1', 'personal-title', content.title);
      return introClass ? [back, title, el('p', introClass, content.intro)] : [back, title];
    };
    const moreHeading = ({ more }) => pageHeading(more);
    const projectsHeading = ({ projectsPage }) => pageHeading(projectsPage, 'projects-page-intro');
    const stackHeading = ({ stackPage }) => pageHeading(stackPage, 'stack-page-intro');
    // The short line beside a Home panel's title, only where data.js has one.
    const projectsIntro = ({ projectsPage }) => (projectsPage && projectsPage.intro ? [document.createTextNode(projectsPage.intro)] : []);
    const stackIntro = ({ stackPage }) => (stackPage && stackPage.intro ? [document.createTextNode(stackPage.intro)] : []);
    const resourcesHeading = ({ resourcesPage }) => pageHeading(resourcesPage, 'resources-page-intro');
    const guestbookHeading = ({ guestbook }) => {
      const nodes = pageHeading(guestbook, 'guestbook-intro');
      const title = nodes.find((node) => node.tagName === 'H1');
      if (title) title.id = 'guestbook-heading';
      return nodes;
    };
    const now = ({ now: content }) => {
      if (!content || !Array.isArray(content.items) || !content.items.length) return [];
      $('#now').hidden = false;
      const head = el('div', 'now-head');
      const heading = el('h2', 'history-title', content.title);
      heading.id = 'now-heading';
      head.append(heading);
      if (postDate(content.updated)) {
        const date = el('time', 'row-meta', postDate(content.updated));
        date.dateTime = content.updated;
        head.append(date);
      }
      const list = el('dl', 'now-list');
      content.items.forEach((item) => {
        const row = el('div', 'now-row');
        row.append(el('dt', null, item.label), el('dd', null, item.text));
        list.append(row);
      });
      return [head, list];
    };
    const guestbookShell = ({ guestbook: config }) => {
      if (!config) return [];
      const form = el('form', 'guestbook-form');
      form.noValidate = true;
      form.hidden = true;
      [['name', config.nameLabel], ['message', config.messageLabel]].forEach(([key, text]) => {
        const field = el('p', 'contact-field');
        const label = el('label', null, text);
        label.htmlFor = `guestbook-${key}`;
        const input = el(key === 'message' ? 'textarea' : 'input');
        input.id = `guestbook-${key}`;
        input.name = key;
        input.required = true;
        input.maxLength = key === 'name' ? 60 : 500;
        if (key === 'message') input.rows = 4;
        else { input.type = 'text'; input.autocomplete = 'name'; }
        input.setAttribute('aria-describedby', `${input.id}-error`);
        const error = el('span', 'contact-error');
        error.id = `${input.id}-error`;
        field.append(label, input, error);
        form.append(field);
      });
      const trap = el('p', 'contact-trap');
      trap.setAttribute('aria-hidden', 'true');
      const trapLabel = el('label', null, 'Leave this field empty');
      trapLabel.htmlFor = 'guestbook-website';
      const trapInput = el('input');
      trapInput.id = 'guestbook-website';
      trapInput.name = 'website';
      trapInput.tabIndex = -1;
      trapInput.autocomplete = 'off';
      trap.append(trapLabel, trapInput);
      const foot = el('div', 'guestbook-foot');
      const button = el('button', 'contact-send', config.submitLabel);
      button.type = 'submit';
      foot.append(el('p', 'contact-note', config.notice), button);
      const status = el('p', 'guestbook-submit-status');
      status.setAttribute('role', 'status');
      form.append(trap, foot, status);
      const head = el('div', 'guestbook-list-head');
      head.append(el('h2', 'history-title', config.notesLabel), el('span', 'guestbook-total'));
      const list = el('ol', 'guestbook-list');
      const state = el('p', 'guestbook-state', config.loading);
      state.setAttribute('role', 'status');
      const retry = el('button', 'guestbook-retry text-link', config.retryLabel);
      retry.type = 'button';
      retry.hidden = true;
      const more = el('button', 'guestbook-more text-link', config.moreLabel);
      more.type = 'button';
      more.hidden = true;
      return [form, head, list, state, retry, more];
    };
    const resumeHeading = ({ resumePage }) => {
      const nodes = pageHeading(resumePage);
      const heading = nodes.find((node) => node.tagName === 'H1');
      if (heading) heading.id = 'resume-heading';
      return nodes;
    };
    // The resume as a sheet of paper, with the PDF to download or open beside it.
    const resume = ({ resumePage: page, profile = {} }) => {
      if (!page) return [];
      const sheet = el('article', 'resume-sheet');
      const top = el('header', 'resume-top');
      top.append(el('h2', 'resume-name', profile.name), el('p', 'resume-role', profile.title));
      const contact = el('p', 'resume-contact');
      const email = typeof profile.email === 'string' ? profile.email.trim() : '';
      const contactLinks = [
        safeUrl(`mailto:${email}`) && [`mailto:${email}`, email],
        ...[profile.linkedin, profile.github, page.website].map((url) => safeUrl(url) && [safeUrl(url), safeUrl(url).replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')]),
      ].filter(Boolean);
      contactLinks.forEach(([href, text]) => contact.append(href.startsWith('mailto:') ? Object.assign(el('a', null, text), { href }) : externalLink(href, text, '')));
      top.append(el('p', 'resume-place', profile.location), contact);
      sheet.append(top);
      const part = (title) => {
        const section = el('section', 'resume-part');
        section.append(el('h3', 'resume-part-title', title));
        sheet.append(section);
        return section;
      };
      if (page.summary) part('About me').append(el('p', null, page.summary));
      (page.sections || []).forEach((section) => {
        const box = part(section.title);
        (section.items || []).forEach((item) => {
          if (item.heading) {
            const head = el('div', 'resume-item-head');
            head.append(el('strong', null, item.heading));
            if (item.aside) head.append(el('span', null, item.aside));
            box.append(head);
          }
          if (item.sub) box.append(el('p', 'resume-sub', item.sub));
          const list = el('ul', 'resume-bullets');
          (item.bullets || []).forEach((bullet) => {
            const li = el('li');
            if (bullet && typeof bullet === 'object') li.append(el('strong', null, `${bullet.label}: `), bullet.text);
            else li.textContent = bullet;
            list.append(li);
          });
          if (list.children.length) box.append(list);
        });
      });

      const side = el('aside', 'resume-side');
      if (page.intro) side.append(el('p', 'resume-intro', page.intro));
      const pdf = safeResume(profile.resume);
      if (pdf) {
        const download = el('a', 'btn btn-primary', 'Download PDF');
        download.href = pdf;
        download.setAttribute('download', '');
        const open = externalLink(pdf, 'Open PDF', 'btn btn-secondary');
        side.append(download, open);
      }
      return [side, sheet];
    };
    const linksHeading = ({ linksPage }) => {
      const nodes = pageHeading(linksPage, 'links-page-intro');
      const heading = nodes.find((node) => node.tagName === 'H1');
      if (heading) heading.id = 'links-heading';
      return nodes;
    };
    const profileLinks = ({ linksPage, profile = {}, resumePage }) => (linksPage ? linksPage.groups : []).map((group, groupIndex) => {
      const section = el('section', 'links-group');
      const heading = el('h2', 'history-title', group.title);
      heading.id = `links-group-${groupIndex}`;
      section.setAttribute('aria-labelledby', heading.id);
      const list = el('ul', 'links-list');
      group.items.forEach((item) => {
        const link = profileLink(profile, item.key);
        const { copy, detail } = link;
        // The resume row opens the Resume page, which has the PDF on it.
        const href = item.key === 'resume' && link.href && resumePage ? './?view=resume' : link.href;
        const active = href || copy;
        const row = el(href ? 'a' : copy ? 'button' : 'div', `profile-link${active ? '' : ' is-unavailable'}`);
        if (href) {
          row.href = href;
          if (!href.startsWith('mailto:') && !href.startsWith('./?')) { row.target = '_blank'; row.rel = 'noopener noreferrer'; }
        } else if (copy) {
          row.type = 'button';
          row.dataset.copy = copy;
          row.setAttribute('aria-label', `Copy ${item.label} username ${copy}`);
        }
        const icon = el('span', 'link-icon');
        icon.setAttribute('aria-hidden', 'true');
        icon.append(el('span', `icon icon-${item.key}`));
        const words = el('span', 'link-copy');
        words.append(el('span', 'link-label', item.label));
        if (detail) {
          const info = el('span', 'link-detail', detail);
          if (copy) info.setAttribute('data-copy-label', '');
          words.append(info);
        }
        row.append(icon, words);
        if (active) {
          const action = el('span', `icon icon-${copy ? 'copy' : 'external'}`);
          action.setAttribute('aria-hidden', 'true');
          row.append(action);
        } else row.append(el('span', 'link-status', 'Coming soon'));
        const li = el('li');
        li.append(row);
        list.append(li);
      });
      section.append(heading, list);
      return section;
    });
    const personal = ({ more, profile = {} }) => {
      if (!more) return [];
      const identity = el('div', 'personal-identity');
      const name = el('h2', 'personal-name', profile.name);
      name.id = 'personal-heading';
      identity.append(name, el('p', 'personal-role', profile.title));
      return [identity, ...paragraphs(more.intro)];
    };
    // Laid out like the Links page: a titled group of rows, each an icon tile, the
    // name with its note under it, and an arrow when it links somewhere.
    const resources = ({ resources: groups = [] }) => groups.map((group, groupIndex) => {
      const section = el('section', 'links-group');
      const heading = el('h2', 'history-title', group.category);
      heading.id = `resources-group-${groupIndex}`;
      section.setAttribute('aria-labelledby', heading.id);
      const list = el('ul', 'links-list');
      group.items.forEach((item) => {
        const kind = `profile-link${item.icon ? '' : ' no-icon'}`;
        const row = item.href ? externalLink(item.href, '', kind) : el('div', kind);
        if (item.icon) {
          const icon = el('span', 'link-icon');
          icon.setAttribute('aria-hidden', 'true');
          icon.append(stackIconEl(item.icon, item.color));
          row.append(icon);
        }
        const words = el('span', 'link-copy');
        words.append(el('span', 'link-label', item.name), el('span', 'link-detail', item.note));
        row.append(words);
        if (item.href) {
          const action = el('span', 'icon icon-external');
          action.setAttribute('aria-hidden', 'true');
          row.append(action);
        }
        const li = el('li');
        li.append(row);
        list.append(li);
      });
      section.append(heading, list);
      return section;
    });
    // About's sentence (data.js profile.bio): one aria-label, a span per word so it can light up.
    const statement = ({ profile = {} }) => {
      const text = typeof profile.bio === 'string' ? profile.bio.trim() : '';
      const box = $('#about .statement');
      if (box) box.setAttribute('aria-label', text);
      return text.split(/\s+/).filter(Boolean).flatMap((word, i) => {
        const span = el('span', 'word', word);
        span.setAttribute('aria-hidden', 'true');
        return i ? [document.createTextNode(' '), span] : [span];
      });
    };
    const facts = (data) => aboutFacts(data).map(({ value, caption }) => {
      const li = el('li', 'fact');
      li.append(el('span', 'fact-value', value), el('span', 'fact-caption', caption));
      return li;
    });
    const renderers = { statement, aboutFacts: facts, projectsIntro, stackIntro, social, experience, education, stack, stackHeading, projects, projectsHeading, certifications, outside, moreHeading, personal, resources, resourcesHeading, linksHeading, profileLinks, resumeHeading, resume, now, guestbookHeading, guestbook: guestbookShell };

    const showLoadError = (container) => {
      if (container.dataset.render === 'social') return; // static github link stays
      const tag = container.tagName === 'UL' || container.tagName === 'OL' ? 'li' : 'p';
      container.replaceChildren(pendingEl(tag, 'Content failed to load.'));
    };

    // The static markup carries the email as a no-JS fallback; data.js wins.
    const applyEmail = ({ profile = {} }) => {
      const email = typeof profile.email === 'string' ? profile.email.trim() : '';
      if (!safeUrl(`mailto:${email}`)) return;
      $$('a[data-email]').forEach((link) => { link.href = `mailto:${email}`; });
      $$('button[data-email]').forEach((button) => {
        button.dataset.copy = email;
        button.setAttribute('aria-label', `Copy email address ${email}`);
        const label = $('[data-copy-label]', button);
        if (label) label.textContent = email;
      });
    };

    // A "Resume" button joins "Email me" once data.js points at a PDF; it opens the
    // Resume page with the page curtain, like every other page change.
    const applyResume = (data) => {
      const { profile = {} } = data;
      const href = safeResume(profile.resume);
      if (!href) return;
      const button = (text) => {
        const link = el('a', 'btn btn-secondary', text);
        // The Resume page when there is one; otherwise straight to the PDF.
        if (data.resumePage) {
          link.href = './?view=resume';
        } else {
          link.href = href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
        return link;
      };
      const actions = $('.poster-actions');
      if (actions) actions.append(button('Résumé'));
      // About's row: Chat with CK · View résumé · Explore all projects.
      const about = $('#about .about-actions');
      if (about) about.insertBefore(button('View résumé'), about.lastElementChild);
    };


    const modeFor = (name) => {
      const slug = new URLSearchParams(window.location.search).get('p');
      if (name === 'projects') return root.classList.contains('view-case') ? `case:${slug}` : root.classList.contains('view-projects') ? 'all' : 'home';
      if (name === 'stack') return root.classList.contains('view-stack') ? 'sheet' : 'home';
      return /\bview-/.test(root.className) ? 'hidden' : 'home';
    };
    const headings = (data) => {
      const head = (id, index, label) => {
        const heading = $(`#${id}-heading`);
        if (!heading) return;
        const tag = $('.divider-index', heading);
        if (tag) {
          tag.textContent = index;
          heading.lastChild.textContent = ` ${label} `;
          return;
        }
        // A Home panel head: the title, and its number above it (no words repeating the title).
        heading.textContent = label;
        const small = $('.panel-label', heading.parentElement);
        if (small) small.textContent = index.replace(' //', '');
      };
      head('projects', '02 //', 'Projects');
      head('stack', '03 //', 'Stack');
      head('contact', '05 //', 'Get in touch');
      if (root.classList.contains('view-more')) { head('outside', '01 //', 'Outside the IDE'); head('contact', '03 //', 'Terminal'); }
      if (/\bview-(projects|case)\b/.test(root.className)) head('projects', '01 //', 'All projects');
      if (root.classList.contains('view-stack')) head('stack', '01 //', 'Stack');
      const page = Object.entries({ more: data.more, projects: data.projectsPage, stack: data.stackPage, resources: data.resourcesPage, links: data.linksPage, guestbook: data.guestbook, resume: data.resumePage })
        .find(([view]) => root.classList.contains(`view-${view}`));
      const slug = new URLSearchParams(window.location.search).get('p');
      if (root.classList.contains('view-case')) setTitle(data.projects.find((project) => projectSlug(project.title) === `project-${slug}`).title);
      else if (page && page[1]) setTitle(page[1].title);
      else document.title = homeTitle;
    };
    const changeView = (data) => {
      variants.forEach((entry, container) => {
        const mode = modeFor(container.dataset.render);
        if (entry.mode === mode) return;
        entry.cache.set(entry.mode, [...container.childNodes]);
        if (!entry.cache.has(mode)) entry.cache.set(mode, renderers[container.dataset.render](data));
        container.replaceChildren(...entry.cache.get(mode));
        entry.mode = mode;
      });
      headings(data);
    };
    const init = (data) => {
      const containers = $$('[data-render]');
      const errors = validateData(data);
      if (errors.length) console.warn('[portfolio] data.js problems:', errors);
      if (!data) { containers.forEach(showLoadError); return; }
      siteName = data.profile && (data.profile.siteName || data.profile.name);
      applyEmail(data);
      applyResume(data);
      containers.forEach((container) => {
        const build = renderers[container.dataset.render];
        if (!build) return;
        try {
          container.replaceChildren(...build(data));
          if (container.dataset.render === 'projects' && root.classList.contains('view-projects') && window.location.hash) {
            // The cards did not exist yet when the browser looked for this anchor.
            const card = document.getElementById(window.location.hash.slice(1));
            if (card) card.scrollIntoView({ block: 'start' });
          }
        } catch (error) {
          console.error(`[portfolio] failed to render ${container.dataset.render}`, error);
          showLoadError(container);
        }
      });
      $$('[data-render="projects"], [data-render="stack"]').forEach((container) => {
        variants.set(container, { mode: modeFor(container.dataset.render), cache: new Map() });
      });
      headings(data);
    };

    return { init, changeView };
  })();

  /* ==========================================================================
     4. Theme — light/dark with a circular View Transition ripple
     ========================================================================== */

  const theme = (() => {
    // The footer's, the poster's bottom row (desktop) and the phone menu's.
    const buttons = $$('.theme-toggle');
    const current = () => (root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

    const syncButton = () => {
      const t = current();
      buttons.forEach((node) => {
        const label = $('.theme-label', node);
        if (label) label.textContent = t === 'dark' ? 'Light mode' : 'Dark mode';
        const icon = $('.theme-icon', node);
        icon.classList.toggle('icon-sun', t === 'light');
        icon.classList.toggle('icon-moon', t === 'dark');
        node.setAttribute('aria-label', `Switch to ${t === 'dark' ? 'light' : 'dark'} mode`);
      });
    };

    const apply = (t) => {
      root.setAttribute('data-theme', t);
      storage.set('localStorage', 'theme', t);
      syncButton();
    };

    const toggle = (origin = buttons.find((node) => node.getClientRects().length)) => {
      const next = current() === 'dark' ? 'light' : 'dark';
      if (typeof document.startViewTransition !== 'function' || prefersReducedMotion()) {
        apply(next);
        return;
      }
      const rect = origin ? origin.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      root.style.setProperty('--ripple-x', `${x}px`);
      root.style.setProperty('--ripple-y', `${y}px`);
      root.style.setProperty('--ripple-radius', `${radius}px`);
      document.startViewTransition(() => apply(next));
    };

    const init = () => {
      syncButton();
      buttons.forEach((node) => node.addEventListener('click', () => toggle(node)));
    };

    return { init, toggle };
  })();

  /* ==========================================================================
     5. Phone menu — CK opens it where there is no hover
     ========================================================================== */

  const phoneMenu = (() => {
    const menu = $('.phone-menu');
    const ck = $('.notch-ck');
    // Without hover (phones, touch screens) CK opens this menu; with hover he is the Home link.
    const touchQuery = window.matchMedia('(hover: none)');
    const focusables = () => $$('a[href], button:not([disabled])', menu).filter((node) => node.getClientRects().length);

    const label = () => {
      if (!ck) return;
      if (touchQuery.matches) {
        ck.setAttribute('role', 'button');
        ck.setAttribute('aria-haspopup', 'dialog');
        ck.setAttribute('aria-controls', 'phone-menu');
        ck.setAttribute('aria-expanded', String(Boolean(menu && menu.open)));
        ck.setAttribute('aria-label', 'Open menu');
      } else {
        ['role', 'aria-haspopup', 'aria-controls', 'aria-expanded'].forEach((name) => ck.removeAttribute(name));
        ck.setAttribute('aria-label', 'Home');
      }
    };
    const open = () => {
      if (!menu || menu.open) return;
      menu.classList.remove('is-closing');
      menu.showModal();
      label();
      const first = focusables()[0];
      if (first) first.focus({ preventScroll: true });
    };
    // Choosing something closes it at once; Escape and × play the fade out first.
    const close = ({ restoreFocus = true } = {}) => {
      if (!menu || !menu.open) return;
      const done = () => {
        menu.classList.remove('is-closing');
        if (menu.open) menu.close();
        label();
        if (restoreFocus && ck) ck.focus({ preventScroll: true });
      };
      if (!restoreFocus || prefersReducedMotion()) { done(); return; }
      menu.classList.add('is-closing');
      window.setTimeout(done, 200);
    };

    const init = () => {
      if (!ck) return;
      label();
      touchQuery.addEventListener('change', () => { close({ restoreFocus: false }); label(); });
      if (!menu || typeof menu.showModal !== 'function') return;
      ck.addEventListener('click', (event) => {
        if (!touchQuery.matches) return;
        event.preventDefault();
        open();
      });
      $('.phone-menu-close', menu).addEventListener('click', () => close());
      menu.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
      menu.addEventListener('click', (event) => {
        if (event.target.closest('a[href], [data-chat]')) close({ restoreFocus: false });
      });
      menu.addEventListener('keydown', (event) => {
        // Page shortcuts stay off while the menu is open; Tab goes round inside it.
        event.stopPropagation();
        if (event.key !== 'Tab') return;
        const items = focusables();
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      });
    };

    return { init, open, close };
  })();

  /* ==========================================================================
     6. Nav — active section tracking and programmatic jumps
     ========================================================================== */

  const nav = (() => {
    const links = $$('[data-notch]');

    const setActive = (id) => {
      links.forEach((link) => {
        // Every Home section keeps Home lit; the other links open their own pages.
        const on = link.dataset.section === id || link.dataset.section === SECTIONS[0].id;
        link.classList.toggle('is-active', on);
        if (on) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };

    const jumpTo = (id) => {
      const target = document.getElementById(id);
      if (!target) return;
      // A section this page does not show (the Projects and More about me pages show only their own): go home for it.
      if (target.offsetParent === null && /\bview-/.test(root.className)) { navigation.go(`./#${id}`); return; }
      target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(history.state, '', `#${id}`);
      setActive(id);
    };

    // The last section is short and may never cross the band; pin it at page bottom.
    const atBottom = () => window.innerHeight + window.scrollY >= root.scrollHeight - 4;
    const lastId = SECTIONS[SECTIONS.length - 1].id;

    const sync = () => {
      links.forEach((link) => link.classList.remove('is-active'));
      if (/\bview-/.test(root.className)) {
        const view = (/\bview-([a-z]+)/.exec(root.className) || [])[1];
        const lit = notchCurrent(view);
        links.forEach((link) => {
          if (link.dataset.notch === lit) link.setAttribute('aria-current', 'page');
          else link.removeAttribute('aria-current');
        });
      } else setActive(SECTIONS[0].id);
    };
    // The link lit right now, so a page change can slide the highlight from it.
    const lit = () => links.find((link) => link.closest('.notch') && link.matches('[aria-current], .is-active'));
    const slideFrom = (old) => {
      const now = lit();
      if (!old || !now || old === now || prefersReducedMotion()) return;
      now.style.setProperty('--nav-from', `${old.getBoundingClientRect().left - now.getBoundingClientRect().left}px`);
      now.classList.remove('nav-slide');
      void now.offsetWidth; // restart the animation if it is still running
      now.classList.add('nav-slide');
      now.addEventListener('animationend', () => now.classList.remove('nav-slide'), { once: true });
    };
    const init = () => {
      sync();
      if (!('IntersectionObserver' in window)) return;
      const observer = new IntersectionObserver((entries) => {
        if (/\bview-/.test(root.className)) return;
        if (atBottom()) { setActive(lastId); return; }
        entries.forEach((entry) => { if (entry.isIntersecting) setActive(entry.target.id); });
      }, { rootMargin: '-35% 0px -60% 0px' });
      SECTIONS.forEach(({ id }) => {
        const section = document.getElementById(id);
        if (section) observer.observe(section);
      });

      let ticking = false;
      window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(() => {
          ticking = false;
          if (/\bview-/.test(root.className)) return;
          if (atBottom()) setActive(lastId);
        });
      }, { passive: true });
    };

    return { init, jumpTo, sync, lit, slideFrom };
  })();

  /* ==========================================================================
     7. chimken — Alt+K mini game drawn over the pure engine in section 1
     ========================================================================== */

  const game = (() => {
    const dialog = $('.game');
    const canvas = $('.game-canvas');
    const scoreEl = $('.game-score');
    const closeButton = $('.game-close');
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    const HI_KEY = 'chimken-hi';
    const PIXEL = 2;
    const SPRITES = {
      runA: CHIMKEN_SPRITE,
      runB: CHIMKEN_WALK_B,
      air: CHIMKEN_AIR,
      bugSmall: ['X.....X', '.X...X.', '..XXX..', '.XXXXX.', 'XXXXXXX', '.X.X.X.'],
      moon: [
        '..XXXX...', '.XXX.....', 'XXX......', 'XX.......', 'XX.......',
        'XX.......', 'XXX......', '.XXX.....', '..XXXX...',
      ],
      sun: [
        '....X....', '.X.....X.', '...XXX...', '..X...X..', 'X.X...X.X',
        '..X...X..', '...XXX...', '.X.....X.', '....X....',
      ],
      crown: ['X.X.X', 'XXXXX'],
      cloud: ['....XXXX......', '..XX....XX....', '.X........XXX.', 'X.............X', 'XXXXXXXXXXXXXXX'],
      bugLarge: [
        'X.......X', '.X.....X.', '..XXXXX..', '.XX.X.XX.',
        'XXXXXXXXX', 'XXX.X.XXX', '.XXXXXXX.', 'X.X.X.X.X',
      ],
      // The hawk flies left, toward chimken: head on the left, two wing frames.
      hawkUp: [
        '......XX....', '.....XXXX...', '....XXXX....', '.XXXXXXXXXXX',
        'XX.XXXXXXX..', '..XXXXXX....', '............',
      ],
      hawkDown: [
        '............', '.XXXXXXXXXXX', 'XX.XXXXXXX..', '..XXXXXXX...',
        '....XXXX....', '.....XXXX...', '......XX....',
      ],
      corn: ['..X..', '.XXX.', 'XXXXX', '.XXX.', '..X..'],
    };
    let state = createChimkenState();
    let input = { jump: false, holding: false };
    let raf = 0;
    let last = 0;
    let shownScore = '';
    let returnFocus = null;
    let view = chimkenView(CHIMKEN.width, CHIMKEN.height);
    const bragButton = $('.game-brag');
    const CROWN_KEY = 'chimken-crown';
    let rival = null;
    let crowned = false;
    let newlyCrowned = false;
    let crownedThisRun = false;
    let sparks = [];
    let flashUntil = 0;
    let cornPopUntil = 0;
    let milestoneTimer = 0;
    let sky = null;
    let clock = 0;

    const pad = (n) => String(n).padStart(5, '0');
    const token = (name) => getComputedStyle(root).getPropertyValue(name).trim();

    // Same seed every time so the sky layout is stable between opens.
    const seededRandom = (seed) => () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const fitCanvas = () => {
      const ratio = window.devicePixelRatio || 1;
      const cssWidth = canvas.clientWidth || CHIMKEN.width;
      const cssHeight = canvas.clientHeight || CHIMKEN.height;
      const w = Math.max(1, Math.round(cssWidth * ratio));
      const h = Math.max(1, Math.round(cssHeight * ratio));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      view = chimkenView(cssWidth, cssHeight);
      if (!sky || sky.width !== view.width || sky.groundY !== view.groundY) {
        sky = buildSky(view.width, view.groundY, seededRandom(7));
      }
      const unit = (w / cssWidth) * view.scale;
      ctx.setTransform(unit, 0, 0, unit, 0, 0);
    };

    // 'X' pixels use the current fill; with `ink`, each letter gets its own colour.
    const drawSprite = (rows, x, bottom, ink) => {
      const top = bottom - rows.length * PIXEL;
      const fill = ctx.fillStyle;
      rows.forEach((row, r) => {
        for (let c = 0; c < row.length; c += 1) {
          if (row[c] === '.') continue;
          if (ink) ctx.fillStyle = ink[row[c]] || fill;
          ctx.fillRect(Math.round(x) + c * PIXEL, Math.round(top) + r * PIXEL, PIXEL, PIXEL);
        }
      });
      ctx.fillStyle = fill;
    };

    // Faint plate behind a message block so stars don't twinkle through the text.
    const drawPlate = (top, bottom, width) => {
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = token('--bg');
      ctx.fillRect(Math.round((view.width - width) / 2), Math.round(top), Math.round(width), Math.round(bottom - top));
      ctx.globalAlpha = 1;
    };

    const drawText = (text, y, font, fill) => {
      ctx.font = font;
      ctx.fillStyle = fill;
      ctx.textAlign = 'center';
      ctx.fillText(text, view.width / 2, y);
    };

    // Wraps a drifting x back to the right edge once it leaves on the left.
    const drift = (x, factor, travel, margin) => {
      const span = view.width + margin * 2;
      return ((((x + margin - travel * factor) % span) + span) % span) - margin;
    };

    const drawSky = (fg, muted) => {
      const dark = root.getAttribute('data-theme') === 'dark';
      const reduced = prefersReducedMotion();
      const travel = reduced ? 0 : state.distance;
      const bottomOf = (body, rows) => body.y + rows.length * PIXEL;
      if (dark) {
        ctx.fillStyle = fg;
        const shift = skyOffset(travel, 0.08, view.width);
        sky.stars.forEach((star) => {
          ctx.globalAlpha = starAlpha(star.phase, clock, reduced);
          const x = (star.x - shift + view.width) % view.width;
          ctx.fillRect(Math.round(x), star.y, star.size, star.size);
        });
        ctx.globalAlpha = 0.85;
        drawSprite(SPRITES.moon, drift(sky.moon.x, 0.02, travel, 30), bottomOf(sky.moon, SPRITES.moon));
      } else {
        ctx.fillStyle = muted;
        ctx.globalAlpha = 0.5;
        drawSprite(SPRITES.sun, drift(sky.sun.x, 0.02, travel, 30), bottomOf(sky.sun, SPRITES.sun));
        ctx.globalAlpha = 0.35;
        sky.clouds.forEach((cloud) => {
          drawSprite(SPRITES.cloud, drift(cloud.x, 0.25, travel, 40), bottomOf(cloud, SPRITES.cloud));
        });
      }
      ctx.globalAlpha = 1;
    };

    const draw = () => {
      fitCanvas();
      const fg = token('--fg');
      const muted = token('--fg-muted');
      const ground = view.groundY;
      ctx.clearRect(0, 0, view.width, view.height);

      drawSky(fg, muted);

      ctx.fillStyle = muted;
      ctx.fillRect(0, ground, view.width, 1);
      const offset = state.distance % 12;
      for (let x = -offset; x < view.width; x += 12) ctx.fillRect(x, ground + 5, 2, 1);

      ctx.fillStyle = fg;
      const flap = !prefersReducedMotion() && Math.floor(clock * 6) % 2 === 1;
      state.obstacles.forEach((bug) => {
        const base = ground - (bug.y || 0);
        if (bug.kind === 'pair' || bug.kind === 'swarm') {
          const count = bug.kind === 'pair' ? 2 : 3;
          for (let n = 0; n < count; n += 1) drawSprite(SPRITES.bugSmall, bug.x + n * 18, base);
        } else if (bug.kind === 'hawkLow' || bug.kind === 'hawkHigh') {
          drawSprite(flap ? SPRITES.hawkDown : SPRITES.hawkUp, bug.x, base);
        } else {
          drawSprite(bug.kind === 'large' ? SPRITES.bugLarge : SPRITES.bugSmall, bug.x, base);
        }
      });
      (state.pickups || []).forEach((corn) => drawSprite(SPRITES.corn, corn.x, ground - corn.y));

      const { chimken } = state;
      let sprite = SPRITES.runA;
      if (!chimken.onGround) sprite = SPRITES.air;
      else if (state.status === 'running' && Math.floor(state.distance / 30) % 2) sprite = SPRITES.runB;
      const ink = {};
      Object.entries(CHIMKEN_INK).forEach(([letter, name]) => { ink[letter] = token(name); });
      drawSprite(sprite, CHIMKEN.chimkenX, ground - chimken.y, ink);
      if (crowned) {
        const headTop = ground - chimken.y - sprite.length * PIXEL;
        drawSprite(SPRITES.crown, CHIMKEN.chimkenX + 6 * PIXEL, headTop - 1);
      }

      if (clock < cornPopUntil) {
        ctx.globalAlpha = Math.min(1, (cornPopUntil - clock) * 2.5);
        ctx.font = '12px "Geist Mono", ui-monospace, monospace';
        ctx.fillStyle = fg;
        ctx.textAlign = 'left';
        ctx.fillText(`+${CHIMKEN.corn.points}`, CHIMKEN.chimkenX + 28, ground - chimken.y - 20);
        ctx.globalAlpha = 1;
      }

      sparks.forEach((spark) => {
        ctx.globalAlpha = Math.min(1, spark.life);
        ctx.fillRect(Math.round(spark.x), Math.round(spark.y), 2, 2);
      });
      ctx.globalAlpha = 1;

      // Messages sit in the middle of the playfield (tall on phones).
      const mid = Math.min(view.height / 2, ground - 60);
      const mono = '12px "Geist Mono", ui-monospace, monospace';
      const pixel = '18px "Geist Pixel", "Geist Mono", monospace';
      if (state.status === 'ready') {
        drawText('press space or tap to start', mid, mono, muted);
        if (rival) drawText(`beat ${rival.owner}'s high score: ${rival.highScore}`, mid + 20, mono, muted);
      }
      if (state.status === 'running' && clock < flashUntil && rival) {
        drawText(`passed ${rival.owner}!`, mid - 20, '14px "Geist Pixel", "Geist Mono", monospace', fg);
      }
      if (state.status === 'over') {
        const { beat, lines } = gameOverSummary(state, rival, crownedThisRun);
        const [title, stats, ...rest] = lines;
        const hint = rest.pop();
        ctx.font = mono;
        const widest = Math.max(...lines.map((text) => ctx.measureText(text).width));
        drawPlate(mid - 54, mid + 46, Math.min(view.width, widest + 32));
        drawText(title, mid - 32, pixel, fg);
        drawText(stats, mid - 8, mono, muted);
        if (rest.length) drawText(rest[0], mid + 12, mono, beat ? fg : muted);
        drawText(hint, mid + 36, mono, muted);
      }

      const score = `${pad(state.score)}  HI ${pad(state.hi)}`;
      if (score !== shownScore) { scoreEl.textContent = score; shownScore = score; }
    };

    const frame = (now) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      clock = now / 1000;
      const wasOver = state.status === 'over';
      const previousScore = state.score;
      const previousBonus = state.bonus || 0;
      state = stepChimken(state, dt, input);
      input.jump = false;
      if ((state.bonus || 0) > previousBonus) cornPopUntil = clock + 0.7;
      if (state.status === 'running' && milestone(previousScore, state.score)) {
        scoreEl.classList.add('is-milestone');
        window.clearTimeout(milestoneTimer);
        milestoneTimer = window.setTimeout(() => scoreEl.classList.remove('is-milestone'), 900);
      }
      if (wasOver && state.status === 'running') { bragButton.hidden = true; crownedThisRun = false; }
      if (passedRival(previousScore, state.score, rival)) {
        sparks = sparks.concat(spawnSparks(view.width / 2, view.height * 0.3, 28));
        flashUntil = clock + 1.6;
        if (!crowned) {
          crowned = true;
          newlyCrowned = true;
          storage.set('localStorage', CROWN_KEY, '1');
        }
      }
      sparks = stepSparks(sparks, dt);
      if (!wasOver && state.status === 'over') {
        storage.set('localStorage', HI_KEY, String(state.hi));
        paintScoreRow();
        crownedThisRun = newlyCrowned;
        newlyCrowned = false;
        const summary = gameOverSummary(state, rival, crownedThisRun);
        announce(summary.lines.slice(0, -1).join('. '));
        if (summary.beat) {
          bragButton.dataset.copy = bragText(state.score, rival, `${window.location.origin}${window.location.pathname}`);
          bragButton.hidden = false;
        }
      }
      draw();
      raf = window.requestAnimationFrame(frame);
    };

    const stop = () => {
      window.cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      input = { jump: false, holding: false };
    };

    const isOpen = () => Boolean(dialog && dialog.open);

    // Footer: "you 799  ck 3,236", each score beside its own label, kept in step with the saved best.
    const paintScoreRow = () => {
      const row = $('.score-row');
      const score = scoreRow(Number(storage.get('localStorage', HI_KEY)), rival);
      if (!row || !score) return;
      row.replaceChildren(...score.lines.map((line) => {
        const pair = el('span', 'score-pair');
        const value = el('span', 'score-value', line.value);
        if (line.mine && score.beat) value.classList.add('is-winning');
        pair.append(el('span', 'meta-label score-label', line.label), value);
        return pair;
      }));
      row.setAttribute('aria-label', score.hint);
      row.hidden = false;
    };

    const open = () => {
      if (!dialog || !ctx || typeof dialog.showModal !== 'function' || isOpen()) return;
      returnFocus = document.activeElement;
      phoneMenu.close({ restoreFocus: false });
      const saved = Math.floor(Number(storage.get('localStorage', HI_KEY)));
      state = createChimkenState(Number.isFinite(saved) && saved > 0 ? saved : 0);
      shownScore = '';
      crowned = storage.get('localStorage', CROWN_KEY) === '1';
      newlyCrowned = false;
      crownedThisRun = false;
      sparks = [];
      flashUntil = 0;
      bragButton.hidden = true;
      dialog.showModal();
      canvas.focus();
      stop();
      raf = window.requestAnimationFrame(frame);
    };

    const close = () => { if (isOpen()) dialog.close(); };

    const press = () => { input.jump = true; input.holding = true; };
    const release = () => { input.holding = false; };
    const isJumpKey = (event) => event.key === ' ' || event.key === 'ArrowUp' || event.code === 'Space';

    const init = (data) => {
      const game = data && data.game;
      if (game && typeof game.owner === 'string' && Number.isInteger(game.highScore) && game.highScore >= 0) {
        rival = { owner: game.owner, highScore: game.highScore };
      }
      const triggers = $$('.game-trigger, .score-row');
      if (!dialog || !ctx || typeof dialog.showModal !== 'function') {
        triggers.forEach((button) => { button.hidden = true; });
        return;
      }
      triggers.forEach((button) => button.addEventListener('click', open));
      paintScoreRow();
      closeButton.addEventListener('click', close);
      dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); });
      dialog.addEventListener('keydown', (event) => {
        if (!isJumpKey(event) || event.target === closeButton) return;
        event.preventDefault();
        if (!event.repeat) press();
      });
      dialog.addEventListener('keyup', (event) => { if (isJumpKey(event)) release(); });
      canvas.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        canvas.focus();
        press();
      });
      ['pointerup', 'pointercancel'].forEach((type) => dialog.addEventListener(type, release));
      dialog.addEventListener('close', () => {
        stop();
        if (returnFocus && returnFocus.isConnected && returnFocus.getClientRects().length) {
          returnFocus.focus({ preventScroll: true });
        }
        returnFocus = null;
      });
    };

    return { init, open, close };
  })();

  /* ==========================================================================
     8. Keyboard shortcuts
     ========================================================================== */

  const keyboard = (() => {
    // The "?" list, built from PAGE_KEYS so it cannot drift from what the keys do.
    const helpDialog = () => {
      const dialog = $('.keys-dialog');
      if (!dialog) return null;
      const list = $('.keys-list', dialog);
      if (!list.childElementCount) {
        const rows = [
          ...PAGE_KEYS.map((page) => [[page.key], page.label]),
          [['T'], 'Switch light / dark'], [['Alt', 'K'], 'Play chimken'], [['?'], 'Show this list'], [['Esc'], 'Close'],
        ];
        rows.forEach(([keys, label]) => {
          const dt = el('dt');
          keys.forEach((key, i) => { if (i) dt.append(' + '); dt.append(el('kbd', null, key)); });
          list.append(dt, el('dd', null, label));
        });
        $('.contact-dialog-close', dialog).addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
      }
      return dialog;
    };
    const openHelp = () => {
      const dialog = helpDialog();
      if (!dialog) return;
      if (dialog.open) dialog.close();
      else if (!$('dialog[open]')) dialog.showModal();
    };

    const init = () => {
      $$('[data-keys]').forEach((button) => button.addEventListener('click', openHelp));
      document.addEventListener('keydown', (event) => {
        if (event.defaultPrevented || event.repeat) return;
        const action = resolveShortcut(event, isTypingTarget(event.target));
        if (!action) return;
        switch (action.type) {
          case 'close':
            game.close();
            phoneMenu.close();
            break;
          case 'game':
            event.preventDefault();
            game.open();
            break;
          case 'theme':
            theme.toggle();
            break;
          case 'help':
            event.preventDefault();
            openHelp();
            break;
          case 'page': {
            event.preventDefault();
            game.close();
            const help = $('.keys-dialog');
            if (help && help.open) help.close();
            const home = action.href === './';
            if (!navigation.go(action.href, { curtain: true, replay: home })) window.location.href = action.href;
            break;
          }
          default:
            break;
        }
      });
    };
    return { init };
  })();

  /* ==========================================================================
     9. Clipboard — copy email / discord with a manual-copy fallback
     ========================================================================== */

  const clipboard = (() => {
    const toast = $('.toast');
    const toastText = $('.toast-text');
    const toastInput = $('.toast-input');
    let toastTimer = 0;
    let returnFocus = null;

    const isVisible = (node) => Boolean(node) && node.getClientRects().length > 0;

    const hideToast = () => {
      toast.hidden = true;
      if (document.activeElement === toastInput && returnFocus && isVisible(returnFocus)) {
        returnFocus.focus({ preventScroll: true });
      }
      returnFocus = null;
    };

    // Visible feedback that works in rail mode, where button labels are hidden.
    // With copyText, shows a pre-selected read-only field (text inside a
    // <button> can't be selected in Firefox).
    const showToast = (message, copyText, ms, button) => {
      toastText.textContent = message;
      toastInput.hidden = !copyText;
      toast.hidden = false;
      if (copyText) {
        returnFocus = button;
        toastInput.value = copyText;
        toastInput.focus();
        toastInput.select();
      }
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(hideToast, ms);
    };

    const flashLabel = (button, message) => {
      const label = $('[data-copy-label]', button);
      if (!isVisible(label)) return false;
      if (label.dataset.original === undefined) label.dataset.original = label.textContent;
      label.textContent = message;
      window.clearTimeout(Number(button.dataset.timer));
      button.dataset.timer = String(window.setTimeout(() => {
        label.textContent = label.dataset.original;
      }, 1500));
      return true;
    };

    const copy = async (button) => {
      const text = button.dataset.copy;
      try {
        if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard API unavailable');
        await navigator.clipboard.writeText(text);
        if (!flashLabel(button, 'copied!')) showToast(`copied ${text}`, null, 1500, button);
        announce(`Copied ${text} to clipboard`);
      } catch {
        showToast('press ctrl+c to copy', text, 6000, button);
        announce(`Press Control plus C to copy ${text}`);
      }
    };

    const init = () => {
      if (!toast || !toastText || !toastInput) return;
      document.addEventListener('click', (event) => {
        const button = event.target.closest('[data-copy]');
        if (button) copy(button);
      });
      toastInput.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') hideToast();
      });
    };

    return { init };
  })();

  /* ==========================================================================
     10. Scroll reveal — fade + slide up once, staggered in lists
     ========================================================================== */

  const reveal = (() => {
    const SINGLE = ['.github-panel', '.contact-intro', '.terminal', '.terminal-chips', '.divider', '.timeline-block'];
    // (Certifications have their own entrance: they deal out, in panelStack.)
    const STAGGERED = ['.stack-group', '.project', '.project-feature-item', '.outside-text', '.deck'];
    const STAGGER_MS = 60;
    const STAGGER_CAP = 8;

    const init = () => {
      if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('reveal-visible');
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -10% 0px' });

      const track = (node, delay = 0) => {
        node.classList.add('reveal');
        if (delay) node.style.setProperty('--stagger', `${delay}ms`);
        observer.observe(node);
      };

      $$(SINGLE.join(',')).forEach((node) => track(node));
      STAGGERED.forEach((selector) => {
        $$(selector).forEach((node, i) => track(node, Math.min(i, STAGGER_CAP) * STAGGER_MS));
      });
    };

    return { init };
  })();

  /* ==========================================================================
     10b. Label decode — section labels flicker into place once per page visit
     ========================================================================== */

  const labelDecode = (() => {
    let observer = null;
    const running = new Map(); // label → finish
    const play = (label) => {
      // A second start must not take the half-decoded text for the real one.
      if (running.has(label)) running.get(label)();
      const node = [...label.childNodes].reverse().find((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
      if (!node) return;
      const text = node.textContent;
      // Screen readers get the real heading while it flickers.
      label.setAttribute('aria-label', text.trim());
      const start = performance.now();
      let timer = 0;
      const finish = () => {
        clearInterval(timer);
        running.delete(label);
        node.textContent = text;
        label.removeAttribute('aria-label');
      };
      const step = () => {
        const progress = (performance.now() - start) / 480;
        if (progress >= 1) finish();
        else node.textContent = decodeText(text, progress);
      };
      running.set(label, finish);
      timer = window.setInterval(step, 40);
      step();
    };
    const init = () => {
      running.forEach((finish) => finish());
      if (observer) observer.disconnect();
      if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          play(entry.target);
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -10% 0px' });
      $$('#main .divider-label, #main .fact-value').forEach((label) => observer.observe(label));
    };
    return { init };
  })();

  /* ==========================================================================
     11. Poster chrome — a blob trailing the cursor shows him in chrome; a tap or
         click on the photo burns the whole photo over to chrome and back
     ========================================================================== */

  const posterChrome = (() => {
    let api = { intro: () => {}, reveal: () => {} };
    const DOTS = 9; // circles in the trail, each joined to the next by a tapered bridge
    const RIM = 7; // width of the lit edge, in photo pixels
    const GLOW = 10; // blur of the edge's glow, in canvas pixels
    const BURN_MS = 1100;
    const SLOPE = 40; // sharpness of the burn's cut through the noise
    const HIDDEN = 1; // noise threshold that shows none of the chrome
    const SHOWN = -0.04; // and all of it, edge included
    const W = 676; // the photo's own size; the lens draws in these units
    const H = 780;
    const init = () => {
      const poster = $('.poster');
      const photo = poster && $('svg.poster-photo', poster);
      if (!photo) return;
      const full = $('.chrome-full', photo);
      const edge = $('.chrome-burn-edge', photo);
      const cuts = $$('.chrome-cut', photo);
      const cutEdge = $('.chrome-cut-edge', photo);
      const picture = (node) => Object.assign(new Image(), { src: node.getAttribute('href') });
      const chromeImage = picture(full);
      const colourImage = picture($('.chrome-base', photo));
      let lensImage = chromeImage; // the lens always shows the other him
      const mouse = window.matchMedia('(hover: hover) and (pointer: fine)');

      // The lens is drawn on a canvas laid over the photo, not with SVG filters, which the
      // browser would re-run over the whole photo on every frame. Only the patch around
      // the blob is redrawn. Two scratch canvases build the blob and its lit edge.
      const canvas = el('canvas', 'chrome-lens');
      canvas.setAttribute('aria-hidden', 'true');
      photo.after(canvas);
      const [view, blob, ring] = [canvas, document.createElement('canvas'), document.createElement('canvas')].map((node) => node.getContext('2d'));
      let place = null; // device pixels per photo pixel, and where the photo starts in the canvas
      const measure = () => {
        const box = photo.getBoundingClientRect();
        const stage = canvas.offsetParent.getBoundingClientRect();
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const scale = Math.min(box.width / W, box.height / H);
        const width = W * scale;
        const height = H * scale;
        const left = box.left - stage.left + (box.width - width) / 2;
        const top = box.top - stage.top + box.height - height; // the photo sits on the bottom edge
        Object.assign(canvas.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
        [view, blob, ring].forEach(({ canvas: node }) => {
          node.width = Math.round(width * ratio);
          node.height = Math.round(height * ratio);
        });
        place = scale * ratio;
      };
      window.addEventListener('resize', () => { place = null; }, { passive: true });

      // The trail: the head chases the cursor, each circle chases the one before it.
      const trail = Array.from({ length: DOTS }, () => ({ x: W / 2, y: H * 0.4, r: 0 }));
      let target = { x: W / 2, y: H * 0.4 };
      let size = 0;
      let want = 0;
      let frame = 0;
      let last = 0;
      let dirty = null; // the patch drawn last frame, in device pixels
      // Fills the trail grown by `grow`: each circle, plus the hull joining it to the one before.
      const shape = (ctx, grow) => {
        trail.forEach((b, i) => {
          const rb = b.r + grow;
          if (rb <= 0) return;
          ctx.beginPath();
          ctx.arc(b.x, b.y, rb, 0, Math.PI * 2);
          ctx.fill();
          const a = trail[i - 1];
          if (!a) return;
          const ra = a.r + grow;
          const d = Math.hypot(b.x - a.x, b.y - a.y);
          if (d <= Math.abs(ra - rb)) return; // one circle holds the other
          const base = Math.atan2(b.y - a.y, b.x - a.x);
          const spread = Math.acos((ra - rb) / d);
          ctx.beginPath();
          [[a, ra, spread], [b, rb, spread], [b, rb, -spread], [a, ra, -spread]].forEach(([c, r, turn]) => {
            ctx.lineTo(c.x + r * Math.cos(base + turn), c.y + r * Math.sin(base + turn));
          });
          ctx.fill();
        });
      };
      const draw = () => {
        const reach = RIM + GLOW / place + 2;
        const xs = trail.map((p) => [p.x - p.r - reach, p.x + p.r + reach]).flat();
        const ys = trail.map((p) => [p.y - p.r - reach, p.y + p.r + reach]).flat();
        const patch = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => v * place);
        const clear = dirty ? [Math.min(dirty[0], patch[0]), Math.min(dirty[1], patch[1]), Math.max(dirty[2], patch[2]), Math.max(dirty[3], patch[3])] : patch;
        dirty = patch;
        const box = [clear[0] - 1, clear[1] - 1, clear[2] - clear[0] + 2, clear[3] - clear[1] + 2];
        [view, blob, ring].forEach((ctx) => {
          ctx.restore(); // drops last frame's clip
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalCompositeOperation = 'source-over';
          ctx.clearRect(...box);
          ctx.beginPath();
          ctx.rect(...box); // everything below touches only this patch
          ctx.clip();
          ctx.setTransform(place, 0, 0, place, 0, 0);
          ctx.fillStyle = '#fff';
        });
        if (trail[0].r <= 0) return;
        // The blob, filled with the other him.
        shape(blob, 0);
        blob.globalCompositeOperation = 'source-in';
        blob.drawImage(lensImage, 0, 0, W, H);
        // The lit edge: the grown blob minus the blob, kept only where he is.
        shape(ring, RIM);
        ring.globalCompositeOperation = 'destination-out';
        shape(ring, 0);
        ring.globalCompositeOperation = 'destination-in';
        ring.drawImage(colourImage, 0, 0, W, H);
        view.setTransform(1, 0, 0, 1, 0, 0);
        view.shadowColor = '#fff';
        view.shadowBlur = GLOW;
        view.drawImage(ring.canvas, 0, 0);
        view.shadowBlur = 0;
        view.drawImage(blob.canvas, 0, 0);
      };
      const tick = (now) => {
        if (!place) {
          measure();
          dirty = null;
        }
        const dt = Math.min(48, now - (last || now)) / 16.7;
        last = now;
        size += (want - size) * Math.min(1, 0.12 * dt);
        const closed = !want && size < 0.01;
        trail.forEach((point, i) => {
          const lead = i ? trail[i - 1] : target;
          const pull = Math.min(1, (i ? 0.42 : 0.3) * dt);
          point.x += (lead.x - point.x) * pull;
          point.y += (lead.y - point.y) * pull;
          point.r = closed ? 0 : (78 - i * 6.5) * (1 + 0.08 * Math.sin(now / 260 + i * 0.9)) * size;
        });
        draw();
        // Once the blob has caught up with a resting cursor, stop drawing until it moves again.
        const still = Math.abs(want - size) < 0.005 && trail.every((point, i) => {
          const lead = i ? trail[i - 1] : target;
          return Math.abs(lead.x - point.x) + Math.abs(lead.y - point.y) < 0.3;
        });
        frame = closed || still ? 0 : requestAnimationFrame(tick);
        if (!frame) last = 0;
      };
      const wake = () => {
        if (!frame) frame = requestAnimationFrame(tick);
      };
      // Closing also wakes the loop, which rests once the blob has caught up with a still pointer.
      const close = () => {
        want = 0;
        wake();
      };
      poster.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse' || !mouse.matches || prefersReducedMotion() || root.classList.contains('intro-play')) return;
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(photo.getScreenCTM().inverse());
        target = { x: point.x, y: point.y };
        want = event.target.closest('a, button') ? 0 : 1;
        wake();
      });
      // On touch screens the lens follows a finger swiping across him while the page scrolls
      // as usual. It shows only once the finger moves, so a tap (which burns) never flashes it.
      const fingerAt = (event) => {
        const touch = event.touches[0];
        return touch && new DOMPoint(touch.clientX, touch.clientY).matrixTransform(photo.getScreenCTM().inverse());
      };
      poster.addEventListener('touchstart', (event) => {
        const point = fingerAt(event);
        // A closed lens opens where the finger is, rather than swooping in from where it last was.
        if (point && size < 0.01) trail.forEach((dot) => Object.assign(dot, { x: point.x, y: point.y }));
      }, { passive: true });
      poster.addEventListener('touchmove', (event) => {
        const point = fingerAt(event);
        if (!point || prefersReducedMotion() || root.classList.contains('intro-play')) return;
        target = { x: point.x, y: point.y };
        want = event.target.closest('a, button') ? 0 : 1;
        wake();
      }, { passive: true });
      ['touchend', 'touchcancel'].forEach((type) => poster.addEventListener(type, close, { passive: true }));

      // With a mouse, he is in colour while the cursor is on the hero and burns to chrome
      // once it has been away for a moment (a quick flick past the edge does nothing).
      let away = 0;
      const steady = (event) => event.pointerType === 'mouse' && mouse.matches && !prefersReducedMotion() && !root.classList.contains('intro-play');
      poster.addEventListener('pointerleave', (event) => {
        close();
        if (!steady(event)) return;
        clearTimeout(away);
        away = window.setTimeout(() => burn(true), 300);
      });
      poster.addEventListener('pointerenter', (event) => {
        clearTimeout(away);
        if (steady(event) && poster.classList.contains('is-chrome')) burn(false);
      });

      // The burn: the chrome copy is revealed through cloudy noise as its threshold walks across.
      let level = HIDDEN; // where the burn's threshold sits now
      const cut = (t) => {
        level = t;
        cuts.forEach((node) => node.setAttribute('intercept', String(-SLOPE * t)));
        cutEdge.setAttribute('intercept', String(-SLOPE * (t - 0.035)));
      };
      let busy = false;
      let burning = 0; // bumped to cancel a running burn
      const settle = (chrome) => {
        burning += 1;
        poster.classList.toggle('is-chrome', chrome);
        cut(chrome ? SHOWN : HIDDEN);
        full.setAttribute('visibility', chrome ? 'visible' : 'hidden');
        edge.setAttribute('visibility', 'hidden');
        lensImage = chrome ? colourImage : chromeImage;
        busy = false;
      };
      const burn = (chrome, duration = null, delay = 0) => {
        if (prefersReducedMotion()) return settle(chrome);
        const id = ++burning;
        busy = true;
        poster.classList.toggle('is-chrome', chrome);
        full.setAttribute('visibility', 'visible');
        edge.setAttribute('visibility', 'visible');
        // From wherever the burn is now, so a reversal mid-burn turns back instead of jumping.
        const from = level;
        const to = chrome ? SHOWN : HIDDEN;
        const span = Math.max(1, duration ?? BURN_MS * Math.abs(to - from) / (HIDDEN - SHOWN)); // a part-way burn takes its share of the time
        const start = performance.now() + delay;
        const step = (now) => {
          if (id !== burning) return;
          const p = Math.min(1, Math.max(0, (now - start) / span));
          const eased = 1 - (1 - p) ** 2; // starts at once, settles gently
          cut(from + (to - from) * eased);
          if (p < 1) requestAnimationFrame(step);
          else settle(chrome);
        };
        requestAnimationFrame(step);
      };
      // The intro: he rises in as chrome and burns to his own colours over [from, to] ms.
      api = {
        intro: ([from, to]) => {
          settle(true);
          burn(false, to - from, from);
        },
        reveal: () => settle(false),
      };
      poster.addEventListener('click', (event) => {
        // A tap during the intro only skips it (see posterIntro); links and buttons keep their own job.
        if (busy || root.classList.contains('intro-play') || posterIntro.justSkipped()) return;
        if (!event.target.closest('.poster-photo')) return;
        burn(!poster.classList.contains('is-chrome'));
      });
    };
    return { init, intro: (window) => api.intro(window), reveal: () => api.reveal() };
  })();

  /* ==========================================================================
     13. GitHub contributions — dot calendar under the stack, hidden on failure
     ========================================================================== */

  const githubGraph = (() => {
    const API = 'https://github-contributions-api.jogruber.de/v4';
    const CELL = 14;
    const DOT = 10;
    const TIMEOUT_MS = 5000;
    const SVG_NS = 'http://www.w3.org/2000/svg';

    const svgEl = (tag, attrs) => {
      const node = document.createElementNS(SVG_NS, tag);
      Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
      return node;
    };

    // With `placeholder`, draws the empty grid shown while loading: same size
    // as the real graph, no labels or tooltips.
    const draw = (graph, days, placeholder = false) => {
      const weeks = buildContributionWeeks(days);
      const width = weeks.length * CELL;
      const height = 7 * CELL;
      // Scales to the panel width: the whole year always fits, never scrolls.
      const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img' });
      svg.setAttribute('aria-label', placeholder ? 'Loading GitHub contributions' : 'GitHub contribution activity over the last year');
      weeks.forEach((week, col) => {
        week.forEach((d, row) => {
          if (!d) return;
          const dot = svgEl('circle', {
            cx: col * CELL + CELL / 2,
            cy: row * CELL + CELL / 2,
            r: dotRadius(d.level, DOT),
            fill: 'currentColor',
          });
          if (d.level === 0) dot.setAttribute('class', 'github-dot-empty');
          if (!placeholder) {
            const title = svgEl('title', {});
            title.textContent = `${d.count} contribution${d.count === 1 ? '' : 's'} on ${d.date}`;
            dot.append(title);
          }
          svg.append(dot);
        });
      });
      const months = el('div', 'github-months');
      months.setAttribute('aria-hidden', 'true');
      (placeholder ? [] : monthLabels(weeks)).forEach(({ col, label }) => {
        const tag = el('span', 'github-month', label);
        tag.style.left = `${(col / weeks.length) * 100}%`;
        months.append(tag);
      });
      graph.replaceChildren(months, svg);
    };

    const load = async (panel, username) => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const response = await fetch(`${API}/${encodeURIComponent(username)}?y=last`, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const parsed = parseContributions(await response.json());
        if (!parsed) throw new Error('Unusable contributions payload');
        draw($('.github-graph', panel), parsed.days);
        $('.github-total', panel).textContent =
          `${parsed.total.toLocaleString('en-US')} contribution${parsed.total === 1 ? '' : 's'} in the last year`;
      } catch {
        // Keep the panel and its empty grid: collapsing it would shift the page.
        $('.github-total', panel).textContent = 'contributions unavailable right now';
      } finally {
        window.clearTimeout(timer);
      }
    };

    const init = (data) => {
      const panel = $('.github-panel');
      const profile = (data && data.profile) || {};
      const username = typeof profile.githubUsername === 'string' ? profile.githubUsername.trim() : '';
      if (!panel || !username || typeof fetch !== 'function' || typeof AbortController !== 'function') return;

      const link = $('.github-user', panel);
      link.href = `https://github.com/${encodeURIComponent(username)}`;
      link.textContent = `@${username} ↗`;

      // Show the panel at its final size immediately, with an empty grid.
      draw($('.github-graph', panel), skeletonDays(Date.now()), true);
      $('.github-total', panel).textContent = 'loading contributions…';
      panel.hidden = false;

      const section = document.getElementById('stack');
      if (!('IntersectionObserver' in window) || !section) { load(panel, username); return; }
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        load(panel, username);
      }, { rootMargin: '400px 0px' });
      observer.observe(section);
    };

    return { init };
  })();

  /* ==========================================================================
     14. Outside the IDE — tap / swipe / arrow-key photo deck
     ========================================================================== */

  const photoDeck = (() => {
    const HOLD_MS = 300;
    const LEAVE_MS = 320;

    const init = (data) => {
      const section = document.getElementById('outside');
      const deck = $('.deck');
      const cards = $$('.deck-card');
      if (!section || !deck) return;
      if (!cards.length) { section.hidden = true; return; }

      const intro = $('.outside-intro', section);
      if (data && typeof data.outsideIntro === 'string' && data.outsideIntro.trim()) intro.textContent = data.outsideIntro;
      else intro.hidden = true;

      const counter = $('.deck-count', section);
      const fan = true; // The deck is shown only on More about me.
      deck.classList.toggle('is-fan', fan);
      const dots = [];
      if (fan) {
        counter.classList.add('visually-hidden');
        const choices = el('div', 'deck-dots');
        choices.setAttribute('role', 'group');
        choices.setAttribute('aria-label', 'Choose a photo');
        cards.forEach((card, i) => {
          const button = el('button', 'deck-dot');
          button.type = 'button';
          button.setAttribute('aria-label', `Show photo ${i + 1} of ${cards.length}`);
          button.append(el('span'));
          button.addEventListener('click', () => select(i));
          dots.push(button);
          choices.append(button);
        });
        deck.after(choices);
        if (data.outsideHint) {
          const hint = $('.deck-hint', section);
          hint.replaceChildren(el('span', 'deck-hint-action', data.outsideHint.action), el('br'), el('span', 'deck-hint-controls', data.outsideHint.controls));
        }
      }
      let index = 0;
      let busy = false;
      let inView = false;

      // Live Photo cards loop only while on top, on screen, and motion is allowed.
      const syncVideos = () => {
        cards.forEach((card, i) => {
          const video = $('video', card);
          if (!video) return;
          const play = inView && i === index && !prefersReducedMotion();
          if (play) {
            if (video.preload !== 'auto') video.preload = 'auto';
            const attempt = video.play();
            if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {}); // autoplay blocked: poster stays
          } else if (!video.paused) {
            video.pause();
          }
        });
      };
      let holdTimer = 0;
      let start = null;

      const layout = () => {
        cards.forEach((card, i) => {
          const depth = cardDepth(i, index, cards.length);
          const style = fan ? fanCardStyle(i, index, cards.length) : cardStyle(depth, i);
          card.style.transform = fan
            ? `translate(calc(${style.x}% * var(--fan-spread, 1)), ${style.y}%) rotate(${style.rotate}deg) scale(${style.scale})`
            : `translateY(${style.y}px) rotate(${style.rotate}deg) scale(${style.scale})`;
          card.style.zIndex = String(style.z);
          card.style.opacity = style.visible ? '1' : '0';
          card.setAttribute('aria-hidden', depth === 0 ? 'false' : 'true');
        });
        counter.textContent = `${index + 1} / ${cards.length}`;
        dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === index)));
        syncVideos();
      };

      // The fan's cards move by CSS transitions, which turn around mid-move, so a choice
      // is taken at once: quick clicks, keys and dots all count.
      const select = (next) => {
        if (next === index) return;
        index = next;
        layout();
      };
      const go = (direction) => {
        if (busy || cards.length < 2) return;
        if (fan) { select(deckStep(index, cards.length, direction)); return; }
        const top = cards[index];
        const finish = () => {
          top.classList.remove('is-leaving', 'is-leaving-back');
          index = deckStep(index, cards.length, direction);
          layout();
          busy = false;
        };
        if (prefersReducedMotion()) { finish(); return; }
        busy = true;
        top.classList.add(direction > 0 ? 'is-leaving' : 'is-leaving-back');
        window.setTimeout(finish, LEAVE_MS);
      };

      const endHold = () => {
        window.clearTimeout(holdTimer);
        deck.classList.remove('is-color');
      };
      // While a finger or mouse drags sideways, the fan follows it (a third of the way).
      const pile = $('.deck-cards', deck);
      const drag = (dx) => {
        pile.classList.toggle('is-dragging', dx !== 0);
        pile.style.translate = dx ? `${Math.round(dx * 0.35)}px 0` : '';
      };

      deck.addEventListener('pointerdown', (event) => {
        start = { x: event.clientX, y: event.clientY, card: event.target.closest('.deck-card') };
        // Keeps the gesture when the pointer strays off the deck mid-drag.
        try { deck.setPointerCapture(event.pointerId); } catch { /* not capturable */ }
        holdTimer = window.setTimeout(() => deck.classList.add('is-color'), HOLD_MS);
      });
      deck.addEventListener('pointermove', (event) => {
        if (!start) return;
        const dx = event.clientX - start.x;
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(event.clientY - start.y)) return;
        window.clearTimeout(holdTimer); // a drag is not a hold
        drag(dx);
      });
      deck.addEventListener('pointerup', (event) => {
        const wasHold = deck.classList.contains('is-color');
        endHold();
        drag(0);
        if (!start || wasHold) { start = null; return; }
        const action = gestureAction(event.clientX - start.x, event.clientY - start.y);
        const card = start.card;
        start = null;
        // A tap on a photo behind the front one brings that photo forward.
        const picked = card ? cards.indexOf(card) : -1;
        if (action === 'tap' && picked >= 0 && picked !== index) select(picked);
        else if (action === 'tap' || action === 'next') go(1);
        else if (action === 'prev') go(-1);
      });
      deck.addEventListener('pointercancel', () => { endHold(); drag(0); start = null; });
      deck.addEventListener('contextmenu', (event) => event.preventDefault());
      deck.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          go(1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          go(-1);
        } else if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault();
          select(event.key === 'Home' ? 0 : cards.length - 1);
        }
      });
      // A sideways trackpad swipe flips the deck; scrolling up and down is left to the page.
      let sideways = 0;
      let wheelRest = 0;
      deck.addEventListener('wheel', (event) => {
        if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
        event.preventDefault();
        sideways += event.deltaX;
        const now = performance.now();
        if (Math.abs(sideways) < 40 || now < wheelRest) return;
        go(sideways > 0 ? 1 : -1);
        sideways = 0;
        wheelRest = now + 280; // one flip per swipe, not one per wheel event
      }, { passive: false });

      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
          inView = entry.isIntersecting;
          syncVideos();
        }, { threshold: 0.25 }).observe(deck);
      }
      layout();
    };

    return { init };
  })();

  /* ==========================================================================
     15. Get in touch — terminal UI over the pure runCommand interpreter
     ========================================================================== */

  const terminal = (() => {
    const init = (data) => {
      const box = $('.terminal');
      if (!box) return;
      const screen = $('.terminal-screen', box);
      const form = $('.terminal-form', box);
      const input = $('.terminal-input', box);
      const textOf = (selector) => {
        const node = $(selector);
        return node ? node.textContent.replace(/\s+/g, ' ').trim() : '';
      };
      const history = [];
      const context = {
        data: data || {},
        history, // live reference, so `history` always sees the latest
        identity: {
          name: textOf('#hero-name'),
          title: textOf('.poster-title'),
          location: textOf('.poster-location').replace(/ · GMT\+8$/, ''),
          status: box.dataset.status || null,
          bio: [textOf('#about .statement')].filter(Boolean),
        },
      };
      let cursor = 0;
      input.setAttribute('autocorrect', 'off');

      // Every line is built with textContent — typed input is never parsed as HTML.
      const promptEl = () => el('span', 'terminal-ps1', TERMINAL_PROMPT.symbol);

      const lineEl = (line) => {
        const row = el('p', `terminal-line${line.kind ? ` is-${line.kind}` : ''}`);
        if (line.kind === 'cmd') row.append(promptEl());
        if (line.label) row.append(el('span', 'terminal-label', line.label));
        let body;
        if (line.href) {
          body = el('a', 'terminal-link', line.text);
          body.href = line.href;
          if (!line.href.startsWith('mailto:')) { body.target = '_blank'; body.rel = 'noopener noreferrer'; }
        } else if (line.jump) {
          body = el('a', 'terminal-link', line.text);
          body.href = `#${line.jump}`;
        } else if (line.copy) {
          body = el('button', 'terminal-link');
          body.type = 'button';
          body.dataset.copy = line.copy;
          body.title = 'Copy';
          const label = el('span', null, line.text);
          label.setAttribute('data-copy-label', '');
          body.append(label);
        } else {
          body = el('span', 'terminal-text', line.text);
        }
        row.append(body);
        return row;
      };

      // `art` lines (neofetch) render as one solid picture beside its facts, so
      // wrapping text can never pull the pixel rows apart.
      const artEl = (group) => {
        const block = el('div', 'terminal-art');
        const picture = el('pre', 'terminal-art-pic', group.map((line) => line.label).join('\n').replace(/\s+$/, ''));
        picture.setAttribute('aria-hidden', 'true');
        const info = el('div', 'terminal-art-info');
        group.filter((line) => line.text).forEach((line) => info.append(el('p', 'terminal-line', line.text)));
        block.append(picture, info);
        return block;
      };

      const print = (lines) => {
        for (let i = 0; i < lines.length; i += 1) {
          if (lines[i].kind === 'art') {
            const group = [];
            while (i < lines.length && lines[i].kind === 'art') { group.push(lines[i]); i += 1; }
            i -= 1;
            screen.append(artEl(group));
          } else {
            screen.append(lineEl(lines[i]));
          }
        }
        screen.scrollTop = screen.scrollHeight;
      };

      const perform = async (action) => {
        if (!action) return;
        if (action.type === 'copy') {
          try {
            if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard API unavailable');
            await navigator.clipboard.writeText(action.text);
          } catch {
            print([{ text: "couldn't copy automatically — select the text above", kind: 'error' }]);
          }
        } else if (action.type === 'open') {
          if (!navigation.go(action.href)) window.location.href = action.href;
        } else if (action.type === 'jump') {
          nav.jumpTo(action.id);
        } else if (action.type === 'game') {
          game.open();
        } else if (action.type === 'theme') {
          theme.toggle();
        }
      };

      // Intro: the first time the terminal scrolls into view, `contact` types itself.
      const HINT = { text: 'type a command or tap one below. try `help`.', kind: 'muted' };
      let introDone = false;
      let introTimer = 0;
      let run = () => {};

      const finishIntro = () => {
        if (introDone) return;
        introDone = true;
        window.clearTimeout(introTimer);
        screen.removeAttribute('aria-busy');
        screen.replaceChildren();
        run('contact', { record: false });
        print([HINT]);
        screen.scrollTop = 0;
      };

      const playIntro = () => {
        const typed = el('span', 'terminal-text', '');
        const row = el('p', 'terminal-line is-cmd');
        row.append(promptEl(), typed);
        screen.replaceChildren(row);
        const word = 'contact';
        let shown = 0;
        const tick = () => {
          if (introDone) return;
          if (shown < word.length) {
            shown += 1;
            typed.textContent = word.slice(0, shown);
            introTimer = window.setTimeout(tick, 70);
          } else {
            introTimer = window.setTimeout(finishIntro, 250);
          }
        };
        introTimer = window.setTimeout(tick, 300);
      };

      run = (value, { record = true } = {}) => {
        if (!introDone) finishIntro(); // a command during the intro skips ahead
        const text = String(value).trim();
        print([{ text, kind: 'cmd' }]);
        if (!text) return;
        if (record) {
          if (history[history.length - 1] !== text) history.push(text);
          cursor = history.length;
        }
        const result = runCommand(text, context);
        if (result.clear) screen.replaceChildren();
        print(result.lines);
        perform(result.action);
      };

      form.addEventListener('submit', (event) => {
        event.preventDefault();
        run(input.value);
        input.value = '';
      });

      input.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          cursor = historyStep(history, cursor, event.key === 'ArrowUp' ? -1 : 1);
          input.value = history[cursor] || '';
        } else if (event.key === 'Tab' && input.value.trim() && !event.shiftKey) {
          event.preventDefault(); // an empty prompt keeps normal Tab navigation
          const { value, options } = completeCommand(input.value.trim());
          input.value = value;
          if (options.length > 1) print([{ text: options.join('   '), kind: 'muted' }]);
        }
      });

      $$('.terminal-chip').forEach((chip) => {
        chip.addEventListener('click', () => run(chip.dataset.command));
      });

      // Clicking the screen focuses the prompt — mouse only, so phones don't pop the keyboard.
      const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
      screen.addEventListener('click', (event) => {
        if (!finePointer.matches || event.target.closest('a, button')) return;
        if (String(window.getSelection()) !== '') return;
        input.focus({ preventScroll: true });
      });

      const clock = $('.terminal-clock', box);
      if (clock) {
        const tick = () => { clock.textContent = `${manilaClock(Date.now())} PHT`; };
        tick();
        window.setInterval(tick, 20000);
      }

      const prompt = el('p', 'terminal-line is-cmd');
      prompt.append(promptEl());
      screen.replaceChildren(prompt);
      if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
        finishIntro();
      } else {
        screen.setAttribute('aria-busy', 'true'); // don't announce each typed letter
        const observer = new IntersectionObserver((entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer.disconnect();
          if (!introDone) playIntro();
        }, { threshold: 0.35 });
        observer.observe(box);
      }
    };

    return { init };
  })();

  /* ==========================================================================
     16. Image viewer — enlarges project shots and certificate photos
     ========================================================================== */

  const shotViewer = (() => {
    const init = () => {
      const dialog = $('.shot-viewer');
      const stage = $('.shot-viewer-stage');
      if (!dialog || !stage || typeof dialog.showModal !== 'function') return;
      let returnFocus = null;

      document.addEventListener('click', (event) => {
        const frame = event.target.closest('[data-shot]');
        if (!frame) return;
        const img = el('img');
        img.src = frame.dataset.shot;
        img.alt = frame.dataset.shotLabel || '';
        const certificate = frame.hasAttribute('data-certificate');
        dialog.setAttribute('aria-label', `${certificate ? 'Certificate' : 'Screenshot'}: ${img.alt}`);
        stage.classList.toggle('is-certificate', certificate);
        const aspect = Number(frame.dataset.cropAspect);
        const position = Number(frame.dataset.cropPosition);
        const cropped = certificate && Number.isFinite(aspect) && aspect > 0 && aspect <= 3
          && Number.isFinite(position) && position >= 0 && position <= 100;
        stage.classList.toggle('is-cropped', cropped);
        if (cropped) {
          stage.style.setProperty('--photo-aspect', String(aspect));
          stage.style.setProperty('--photo-position', `${position}%`);
        }
        if (certificate) {
          img.addEventListener('error', () => {
            if (img.isConnected) stage.replaceChildren(el('p', 'image-preview-error', 'Certificate image could not load. Close this preview and try again.'));
          }, { once: true });
        }
        stage.replaceChildren(img);
        stage.classList.toggle('is-mobile', frame.classList.contains('device-mobile'));
        returnFocus = frame;
        dialog.showModal();
      });
      $('.shot-viewer-close', dialog).addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
      dialog.addEventListener('close', () => {
        stage.replaceChildren();
        if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
        returnFocus = null;
      });
    };
    return { init };
  })();

  /* ==========================================================================
     19. Portfolio assistant — floating character, private Gemini connection
     ========================================================================== */
  const portfolioAssistant = (() => {
    // A quick hello from the notch CK (the intro calls it once the notch lands).
    let greet = () => {};
    const init = (data) => {
      const config = data && data.assistant;
      // CK in the notch: he blinks, idles and looks around; a click on him goes home, or opens the phone menu (phoneMenu).
      const launcher = $('.notch-ck');
      const dialog = $('.assistant-dialog');
      if (!config || !launcher || !dialog || typeof dialog.showModal !== 'function') return;
      const form = $('.assistant-form', dialog);
      const input = $('#assistant-input', dialog);
      const sendButton = $('.assistant-send', dialog);
      const scene = $('.assistant-scene', dialog);
      const log = $('.assistant-log', dialog);
      const speech = $('.assistant-speech', dialog);
      const say = $('.assistant-say', dialog);
      const dots = $('.assistant-dots', dialog);
      const status = $('.assistant-status', dialog);
      const suggestions = $('.assistant-suggestions', dialog);
      const recovery = $('.assistant-recovery', dialog);
      const character = $('.assistant-character', dialog);
      const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
      const sprites = [$('.assistant-sprite', launcher), $('.assistant-sprite', character)];
      const poke = $('.poke');
      const pokeButton = $('.poke-button');
      const pokeValue = $('.poke-value');
      const pokeSprite = pokeButton && $('.assistant-sprite', pokeButton);
      // The phone menu's CK, on his stage: the same pokes, the same count.
      const menuPoke = $('.phone-menu-poke');
      const menuSprite = menuPoke && $('.assistant-sprite', menuPoke);
      let opener = launcher;
      let pokes = pokeCount(storage.get('localStorage', 'ck-pokes'));
      let pokeFace = null;
      let pokeUntil = 0;
      const reactions = new Image();
      reactions.src = './assets/mascot/mini-ck-reactions.webp';
      let history = [];
      let busy = false;
      let lastQuestion = null;
      let controller = null;
      let requestId = 0;
      let timer = 0;
      let pointerFrame = 0;
      let direction = 4;
      let pointerAt = -Infinity;
      let scrollAt = -Infinity;
      // Following the scroll and a swiping finger is for phones only.
      const phone = window.matchMedia('(max-width: 639.98px)');
      let scrollDirection = 7;
      let activeAt = 0;
      let mood = { name: 'idle', at: 0 };
      let spoken = config.greeting; // the full text of the speech bubble
      let spokenIsReply = true; // errors are said, but never kept in the transcript
      let typing = null;
      let greeted = false;

      $('#assistant-title', dialog).textContent = config.title;
      $('.assistant-speaker', dialog).textContent = config.name;
      $('.assistant-email', dialog).href = `mailto:${data.profile.email}`;
      say.textContent = spoken;
      document.body.classList.add('has-assistant');

      const still = () => prefersReducedMotion();
      const show = (sprite, pose) => {
        const cell = pose.reaction === null ? pose.direction : pose.reaction;
        sprite.classList.toggle('is-reacting', pose.reaction !== null);
        sprite.style.backgroundPosition = `${(cell % 3) * 50}% ${Math.floor(cell / 3) * 50}%`;
      };
      const paint = () => {
        const now = performance.now();
        let pose = dialog.open ? assistantPose(mood.name, now - mood.at, still()) : null;
        if (!pose) {
          if (still()) pose = { direction: 4, reaction: null };
          else if (phone.matches && now - scrollAt < 700 && scrollAt > pointerAt + 150) pose = { direction: scrollDirection, reaction: null };
          else if (now - pointerAt < 1800) pose = { direction, reaction: null };
          else if (dialog.open && now - activeAt > 40000) pose = { direction: 4, reaction: MASCOT_REACTION.sleepy };
          else pose = mascotIdle(now);
        }
        const poked = now < pokeUntil ? { direction: 4, reaction: pokeFace } : null;
        show(sprites[dialog.open ? 1 : 0], (!dialog.open && poked) || pose);
        // The sidebar CK idles like the launcher, rests while the chat is open,
        // and pulls a face for a moment after each poke.
        if (pokeSprite) show(pokeSprite, poked || (dialog.open ? { direction: 4, reaction: null } : pose));
        if (menuSprite) show(menuSprite, poked || pose);
      };
      greet = () => {
        if (still()) return;
        pokeFace = MASCOT_REACTION.delighted;
        pokeUntil = performance.now() + 900;
        paint();
      };
      const setMood = (name) => {
        mood = { name, at: performance.now() };
        activeAt = mood.at;
        paint();
      };
      const syncMotion = () => {
        clearInterval(timer);
        timer = 0;
        cancelAnimationFrame(pointerFrame);
        pointerFrame = 0;
        if (!still() && !document.hidden) timer = window.setInterval(paint, 200);
        paint();
      };

      // Earlier turns scroll up above the speech bubble as a quieter transcript.
      const archive = (role, text) => {
        const item = document.createElement('div');
        item.className = `assistant-message${role === 'user' ? ' is-user' : ''}`;
        const label = document.createElement('span');
        label.className = role === 'user' ? 'visually-hidden' : 'assistant-message-label';
        label.textContent = role === 'user' ? 'You: ' : config.name;
        const content = document.createElement('span');
        content.textContent = text;
        item.append(label, content);
        log.append(item);
      };
      const toBottom = () => { scene.scrollTop = scene.scrollHeight; };
      const finishTyping = () => {
        if (!typing) return;
        cancelAnimationFrame(typing.frame);
        typing = null;
        say.textContent = spoken;
        say.classList.remove('is-typing');
        setMood('done');
        toBottom();
      };
      // CK says `text` in the bubble; `type` writes it out unless motion is off.
      const speak = (text, type = false) => {
        finishTyping();
        spoken = text;
        dots.hidden = true;
        say.hidden = false;
        if (!type || still()) {
          say.textContent = text;
          toBottom();
          return false;
        }
        const chars = Array.from(text);
        typing = { at: performance.now(), frame: 0 };
        say.classList.add('is-typing');
        const step = () => {
          if (!typing) return;
          const count = assistantTyped(chars.length, performance.now() - typing.at);
          const pinned = scene.scrollHeight - scene.scrollTop - scene.clientHeight < 48;
          say.textContent = chars.slice(0, count).join('');
          if (pinned) toBottom();
          if (count >= chars.length) finishTyping();
          else typing.frame = requestAnimationFrame(step);
        };
        step();
        return true;
      };

      const updateInput = () => {
        sendButton.disabled = busy || !input.value.trim();
        input.style.height = 'auto';
        input.style.height = `${Math.min(112, input.scrollHeight)}px`;
      };
      const setBusy = (value) => {
        busy = value;
        form.setAttribute('aria-busy', String(value));
        $$('.assistant-suggestion', suggestions).forEach((button) => { button.disabled = value; });
        $('.assistant-retry', dialog).disabled = value;
        updateInput();
      };
      const showError = (text) => {
        spokenIsReply = false;
        speak(text);
        status.textContent = text;
        recovery.hidden = false;
        setMood('error');
        toBottom();
      };
      const submit = async (question, retry = false) => {
        const text = String(question).trim();
        if (busy || !text || text.length > 2000) return;
        finishTyping();
        lastQuestion = text;
        if (!retry) {
          if (spokenIsReply) archive('assistant', spoken);
          archive('user', text);
          input.value = '';
        }
        suggestions.hidden = true;
        recovery.hidden = true;
        say.hidden = true;
        dots.hidden = false;
        status.textContent = 'Thinking…';
        setBusy(true);
        setMood('asked');
        toBottom();
        const id = ++requestId;
        controller = new AbortController();
        const timeout = window.setTimeout(() => controller && controller.abort(), 30000);
        try {
          const endpoint = assistantEndpoint(config.endpoint, window.location.href);
          if (!endpoint) throw new Error('unavailable');
          const response = await fetch(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages: assistantHistory(history, text) }),
            credentials: 'omit', signal: controller.signal,
          });
          const body = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
          if (id !== requestId) return;
          if (!response.ok) {
            if (body && body.code === 'NOT_CONFIGURED') throw new Error('not-configured');
            if (response.status === 429) throw new Error('busy');
            throw new Error('unavailable');
          }
          if (!body || typeof body.reply !== 'string' || !body.reply.trim() || body.reply.length > 6000) throw new Error('unavailable');
          history = [...assistantHistory(history, text), { role: 'assistant', text: body.reply }];
          spokenIsReply = true;
          status.textContent = body.reply;
          setMood(speak(body.reply, true) ? 'talking' : 'done');
        } catch (error) {
          if (id !== requestId) return;
          showError(error.name === 'AbortError' ? 'That took me too long. Try again?'
            : error.message === 'not-configured' ? 'My chat isn’t connected yet. You can still look around, or email me.'
            : error.message === 'busy' ? 'I’m getting a lot of questions right now. Try again in a minute.'
            : 'I couldn’t get that answer through. Try again, or email me.');
        } finally {
          clearTimeout(timeout);
          if (id === requestId) { controller = null; setBusy(false); }
        }
      };
      config.suggestions.forEach((question) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'assistant-suggestion';
        button.textContent = question;
        button.addEventListener('click', () => submit(question));
        suggestions.append(button);
      });
      form.addEventListener('submit', (event) => { event.preventDefault(); submit(input.value); });
      input.addEventListener('input', updateInput);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
          event.preventDefault();
          form.requestSubmit();
        }
      });
      $('.assistant-retry', dialog).addEventListener('click', () => { if (lastQuestion) submit(lastQuestion, true); });
      // A tap on the bubble skips the typing and shows the whole answer.
      speech.addEventListener('click', finishTyping);
      const fitViewport = () => {
        if (!dialog.open || !window.visualViewport) return;
        dialog.style.setProperty('--assistant-height', `${window.visualViewport.height}px`);
        // Phones: the sheet sits on the bottom of what is visible, so above the keyboard.
        dialog.style.setProperty('--assistant-bottom', `${Math.max(0, window.innerHeight - window.visualViewport.offsetTop - window.visualViewport.height)}px`);
        dialog.classList.toggle('is-compact', window.visualViewport.height < 540);
      };
      const open = (from) => {
        opener = from;
        phoneMenu.close({ restoreFocus: false });
        document.body.classList.add('assistant-open');
        dialog.showModal();
        fitViewport();
        syncMotion();
        if (!greeted) {
          greeted = true;
          setMood(speak(config.greeting, true) ? 'talking' : 'hello');
        } else {
          setMood('hello');
        }
        toBottom();
        // Keep the phone keyboard closed until the visitor chooses to type.
        if (pointerQuery.matches) input.focus({ preventScroll: true });
      };
      // A poke squashes him down and he springs back; too many too fast and he sways.
      const squash = [{ scale: '1 1' }, { scale: '1.14 0.82', offset: 0.22 }, { scale: '0.95 1.08', offset: 0.55 }, { scale: '1 1' }];
      const sway = [0, -4, 4, -3, 3, -2, 2, 0].map((x) => ({ translate: `${x}px 0`, rotate: `${x * 1.5}deg` }));
      const spring = { duration: 380, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' };
      const DIZZY_MS = 1600;
      let recent = [];
      let dizzyUntil = 0;
      // A small pixel drawing: one <rect> per run of ink, in the current text colour.
      const pixelIcon = (rows) => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', `0 0 ${rows[0].length} ${rows.length}`);
        svg.setAttribute('shape-rendering', 'crispEdges');
        svg.setAttribute('fill', 'currentColor');
        rows.forEach((row, y) => {
          for (const run of row.matchAll(/X+/g)) {
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', String(run.index));
            rect.setAttribute('y', String(y));
            rect.setAttribute('width', String(run[0].length));
            rect.setAttribute('height', '1');
            svg.append(rect);
          }
        });
        return svg;
      };
      // The emote hops up from his head, holds, and fades.
      const showEmote = (host, name, hold) => {
        $$('.poke-emote', host).forEach((old) => old.remove());
        const emote = el('span', 'poke-emote');
        emote.setAttribute('aria-hidden', 'true');
        emote.dataset.emote = name;
        emote.append(pixelIcon(POKE_EMOTES[name]));
        host.append(emote);
        emote.animate([
          { opacity: 0, translate: '0 6px', scale: 0.6 },
          { opacity: 1, translate: '0 -3px', scale: 1, offset: 0.2 },
          { opacity: 1, translate: '0 -5px', scale: 1, offset: 0.75 },
          { opacity: 0, translate: '0 -11px', scale: 1 },
        ], { duration: hold, easing: 'ease-out' }).onfinish = () => emote.remove();
      };
      // With a server the number is everyone's pokes; without one it is this visitor's own.
      const pokeEndpoint = assistantEndpoint(data.pokes && data.pokes.endpoint, window.location.href);
      const pokeLabel = $('.poke-label');
      let total = null;
      let unsent = 0;
      let flushTimer = 0;
      const shownPokes = () => pokeEndpoint && total === null ? '—' : (total === null ? pokes : total).toLocaleString('en-US');
      const showPokes = () => {
        $$('.poke-value').forEach((value) => { value.textContent = shownPokes(); });
        if (pokeLabel) pokeLabel.textContent = pokeEndpoint ? 'Total pokes' : 'Your pokes';
      };
      const pokeRequest = (options) => fetch(pokeEndpoint, { credentials: 'omit', ...options })
        .then((response) => (response.ok ? response.json() : null))
        .then((body) => pokeTotal(body && body.total))
        .catch(() => null);
      // Taps are sent in small batches, so a burst of pokes is one request.
      const flushPokes = (keepalive = false) => {
        clearTimeout(flushTimer);
        flushTimer = 0;
        if (!pokeEndpoint || !unsent) return;
        const count = Math.min(unsent, 20);
        unsent -= count;
        pokeRequest({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ count }), keepalive }).then((latest) => {
          if (latest === null) return;
          total = latest + unsent;
          showPokes();
          if (unsent) flushTimer = window.setTimeout(flushPokes, 1200);
        });
      };
      if (pokeEndpoint) {
        pokeRequest({}).then((latest) => {
          if (latest === null) return;
          total = latest + unsent;
          showPokes();
        });
        window.addEventListener('pagehide', () => flushPokes(true));
      }
      // One more poke: count it, save it, and have every visible CK pull the next face,
      // with its emote. Returns false while he is too dizzy to notice.
      const pokeOnce = (sprite, host) => {
        const now = performance.now();
        if (now < dizzyUntil) return false;
        pokes = pokeCount(pokes + 1);
        storage.set('localStorage', 'ck-pokes', String(pokes));
        if (total !== null) total += 1;
        if (pokeEndpoint) {
          unsent += 1;
          if (!flushTimer) flushTimer = window.setTimeout(flushPokes, 1200);
        }
        showPokes();
        recent = [...recent.filter((at) => now - at <= 2000), now];
        if (pokeDizzy(recent, now)) { reel(sprite, host, now); return true; }
        pokeFace = pokeReaction(pokes);
        pokeUntil = now + 1100;
        paint();
        window.setTimeout(paint, 1120);
        if (still() || typeof sprite.animate !== 'function') return true;
        // WAAPI, so a quick second poke restarts the squash cleanly.
        sprite.style.transformOrigin = '50% 100%';
        sprite.animate(squash, spring);
        showEmote(host, pokeEmote(pokes), 900);
        return true;
      };
      // Dizzy (five quick pokes or a hard fling): the swirl, a sway, the sleepy face,
      // and 1.6 seconds in which pokes are ignored.
      const reel = (sprite, host, now) => {
        recent = [];
        dizzyUntil = now + DIZZY_MS;
        pokeFace = MASCOT_REACTION.sleepy;
        pokeUntil = dizzyUntil;
        paint();
        window.setTimeout(paint, DIZZY_MS + 20);
        if (still() || typeof sprite.animate !== 'function') return;
        sprite.style.transformOrigin = '50% 100%';
        sprite.animate(sway, { duration: DIZZY_MS - 300, easing: 'ease-in-out' });
        showEmote(host, 'dizzy', DIZZY_MS);
      };
      // Every other way into the chat: About, the peeking CK, the footer, the phone menu.
      $$('[data-chat]').forEach((button) => button.addEventListener('click', () => open(button)));
      if (poke && pokeSprite) {
        showPokes();
        poke.hidden = false;
        pokeButton.addEventListener('click', () => {
          if (!pokeOnce(pokeSprite, poke)) return;
          if (!still() && typeof pokeValue.animate === 'function') pokeValue.animate([{ opacity: 0.4, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        });
      }
      if (menuSprite) {
        showPokes();
        menuPoke.addEventListener('click', () => { pokeOnce(menuSprite, menuPoke); });
      }
      $('.assistant-close', dialog).addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
      });
      // Native dialog handles Escape and focus trapping; suppress page shortcuts.
      dialog.addEventListener('keydown', (event) => { activeAt = performance.now(); event.stopPropagation(); });
      dialog.addEventListener('close', () => {
        finishTyping();
        if (controller) {
          requestId += 1;
          controller.abort();
          controller = null;
          setBusy(false);
          showError('I stopped that reply when you closed the chat. Ask again when you’re ready.');
        }
        document.body.classList.remove('assistant-open');
        direction = 4;
        pointerAt = -Infinity;
        syncMotion();
        // The drawer closes when the chat opens, so its button may be out of reach.
        (opener.getClientRects().length ? opener : launcher).focus({ preventScroll: true });
      });
      character.addEventListener('click', () => { if (!busy && !typing) setMood('wink'); });
      // He looks at the cursor, and on touch screens at every tap and drag.
      const lookAt = (x, y, finger = false) => {
        if (still() || document.hidden) return;
        cancelAnimationFrame(pointerFrame);
        pointerFrame = requestAnimationFrame(() => {
          pointerFrame = 0;
          // The chat's CK while it is open, the footer's CK while he is on screen, else the notch CK.
          // (The footer can sit under the page, so "on screen" means nothing covers him.)
          const footerBox = pokeButton && pokeButton.getClientRects().length ? pokeButton.getBoundingClientRect() : null;
          const footerHit = footerBox && document.elementFromPoint(footerBox.left + footerBox.width / 2, footerBox.top + footerBox.height / 2);
          const footerShown = Boolean(footerHit && pokeButton.contains(footerHit));
          const watcher = dialog.open ? character : footerShown ? pokeButton : launcher;
          const box = watcher.getBoundingClientRect();
          const dx = x - box.left - box.width / 2;
          const dy = y - box.top - box.height * 0.4;
          direction = mascotDirection(dx, dy, direction);
          pointerAt = performance.now();
          activeAt = pointerAt;
          paint();
        });
      };
      // Browsers send a pointermove when the page scrolls under a still cursor; that is not a look.
      let lastPointer = '';
      const lookAtPointer = (event) => {
        const at = `${event.clientX},${event.clientY}`;
        if (event.type === 'pointermove' && at === lastPointer) return;
        lastPointer = at;
        lookAt(event.clientX, event.clientY, event.pointerType === 'touch');
      };
      window.addEventListener('pointermove', lookAtPointer, { passive: true });
      window.addEventListener('pointerdown', lookAtPointer, { passive: true });
      // A scrolling finger stops sending pointer events, but still sends touch moves,
      // so he keeps following it for the whole swipe.
      const lookAtTouch = (event) => {
        const touch = event.touches[0];
        if (touch && phone.matches) lookAt(touch.clientX, touch.clientY, true);
      };
      window.addEventListener('touchstart', lookAtTouch, { passive: true });
      window.addEventListener('touchmove', lookAtTouch, { passive: true });
      // On phones he looks the way the page scrolls, once the finger has been still for a moment.
      let lastY = window.scrollY;
      window.addEventListener('scroll', () => {
        const y = window.scrollY;
        const now = performance.now();
        if (y === lastY || still() || dialog.open || document.hidden) { lastY = y; return; }
        const way = y > lastY ? 7 : 1;
        const fresh = now - scrollAt > 700 || way !== scrollDirection;
        scrollDirection = way;
        lastY = y;
        scrollAt = now;
        if (fresh) paint();
      }, { passive: true });
      document.addEventListener('visibilitychange', syncMotion);
      motionQuery.addEventListener('change', () => { finishTyping(); syncMotion(); });
      window.visualViewport?.addEventListener('resize', fitViewport);
      window.visualViewport?.addEventListener('scroll', fitViewport);
      syncMotion();
    };
    return { init, greet: () => greet() };
  })();

  /* ==========================================================================
     19b. chimken art — the sidebar button shows the full sprite
     ========================================================================== */

  const chimkenArt = (() => {
    const SVG_NS = 'http://www.w3.org/2000/svg';

    // One <rect> per run of same-coloured pixels.
    const spriteSvg = (rows) => {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', `0 0 ${rows[0].length} ${rows.length}`);
      svg.setAttribute('shape-rendering', 'crispEdges');
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('aria-hidden', 'true');
      rows.forEach((row, y) => {
        for (const run of row.matchAll(/([^.])\1*/g)) {
          const rect = document.createElementNS(SVG_NS, 'rect');
          rect.setAttribute('x', String(run.index));
          rect.setAttribute('y', String(y));
          rect.setAttribute('width', String(run[0].length));
          rect.setAttribute('height', '1');
          if (CHIMKEN_INK[run[1]]) rect.style.fill = `var(${CHIMKEN_INK[run[1]]})`;
          svg.append(rect);
        }
      });
      return svg;
    };

    const init = () => {
      // The sidebar button shows the real chimken instead of the one-colour icon.
      $$('.game-trigger .icon-chimken').forEach((icon) => {
        const art = spriteSvg(CHIMKEN_SPRITE);
        art.classList.add('chimken-art');
        icon.replaceWith(art);
      });
    };

    return { init };
  })();

  /* ==========================================================================
     19c. Night sky — a slow pixel starfield behind the page (dark theme only)
     ========================================================================== */
  const nightSky = (() => {
    const init = () => {
      const canvas = $('.sky');
      const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
      if (!ctx) return;
      const started = performance.now();
      let stars = [];
      let width = 0;
      let height = 0;
      let ink = '#ececee';
      let frame = 0;
      let drawn = 0;
      let resizing = 0;
      let shot = null;
      let nextShot = started + 8000;
      const dark = () => root.getAttribute('data-theme') === 'dark';

      const resize = () => {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        stars = skyStars(width, height);
      };
      // A pixel shooting star: a 2px head and a fading trail, about once every half minute.
      const shoot = (now) => {
        if (!shot && now >= nextShot) {
          shot = { at: now, x: width * (0.35 + Math.random() * 0.6), y: height * Math.random() * 0.35 };
          nextShot = now + 22000 + Math.random() * 24000;
        }
        if (!shot) return;
        const age = (now - shot.at) / 1000;
        if (age > 0.9) { shot = null; return; }
        for (let i = 0; i < 12; i++) {
          const t = age - i * 0.012;
          if (t < 0) break;
          ctx.globalAlpha = (1 - age / 0.9) * (1 - i / 12) * 0.9;
          ctx.fillRect(Math.floor(shot.x - t * 520), Math.floor(shot.y + t * 230), 2, 2);
        }
      };
      const draw = (now) => {
        const moving = !prefersReducedMotion();
        const seconds = moving ? (now - started) / 1000 : 0;
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = ink;
        stars.forEach((star) => {
          const at = skyPosition(star, width, height, seconds, moving ? window.scrollY : 0);
          ctx.globalAlpha = skyAlpha(star, seconds);
          ctx.fillRect(at.x, at.y, star.size, star.size);
        });
        if (moving) shoot(now);
        ctx.globalAlpha = 1;
      };
      const loop = (now) => {
        frame = requestAnimationFrame(loop);
        if (now - drawn < 33) return; // ~30 frames a second is plenty for a slow drift
        drawn = now;
        draw(now);
      };
      const sync = () => {
        cancelAnimationFrame(frame);
        frame = 0;
        canvas.hidden = !dark();
        if (!dark()) return;
        ink = getComputedStyle(root).getPropertyValue('--fg').trim() || ink;
        draw(performance.now());
        if (!prefersReducedMotion() && !document.hidden) frame = requestAnimationFrame(loop);
      };

      resize();
      sync();
      window.addEventListener('resize', () => {
        cancelAnimationFrame(resizing);
        resizing = requestAnimationFrame(() => { resize(); sync(); });
      });
      document.addEventListener('visibilitychange', sync);
      motionQuery.addEventListener('change', sync);
      if (typeof MutationObserver === 'function') new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    };
    return { init };
  })();

  /* ==========================================================================
     19c. Panel stack — About stays put and zooms out while Projects covers it
     ========================================================================== */
  const panelStack = (() => {
    let queued = false;
    // All measuring first, then all writing, so a frame costs one style pass.
    const update = () => {
      queued = false;
      const about = $('#about');
      const projects = $('#projects');
      if (!about || !projects) return;
      const vh = window.innerHeight;
      const shade = $('.cover-shade', about);
      const home = root.classList.contains('is-home');
      const moving = home && !prefersReducedMotion();
      const imgs = $$('#projects .project-feature img');
      const grid = $('#certifications .certification-grid');
      const cards = $$('#certifications .certification');
      // Read.
      const top = moving ? projects.getBoundingClientRect().top : 0;
      const aboutHeight = home ? about.offsetHeight : 0;
      const lit = wordLight.measure();
      const drift = moving ? imgs.map((img) => {
        const r = img.parentElement.getBoundingClientRect();
        return Math.round(Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh)) * -12);
      }) : [];
      const dealing = moving && Boolean(grid) && cards.length > 1
        && getComputedStyle(grid).gridTemplateColumns.split(' ').length >= cards.length;
      const progress = dealing ? (0.95 * vh - grid.getBoundingClientRect().top) / (0.3 * vh) : 1;
      // The closing panel fades and zooms in as it rises into view: from the bottom of
      // the screen until its top reaches 40% of the screen.
      const closing = $('.closing');
      const arriving = Boolean(closing) && !prefersReducedMotion() && closing.getClientRects().length > 0;
      const arrived = arriving ? clamp((vh - closing.getBoundingClientRect().top) / (0.6 * vh), 0, 1) : 1;
      // Write.
      about.style.top = home ? `${stickTop(vh, aboutHeight)}px` : '';
      about.style.scale = moving ? String(coverZoom(top, vh)) : '';
      if (shade) shade.style.opacity = moving ? String(coverShade(top, vh)) : '';
      wordLight.apply(lit);
      // The screenshot in each featured card drifts a little slower than its card.
      imgs.forEach((img, i) => { img.style.translate = moving ? `0 ${drift[i]}px` : ''; });
      if (closing) {
        closing.style.scale = arriving && arrived < 1 ? String(Math.round((0.9 + 0.1 * arrived) * 1000) / 1000) : '';
        closing.style.opacity = arriving && arrived < 1 ? String(Math.round((0.2 + 0.8 * arrived) * 1000) / 1000) : '';
      }
      // The certifications arrive stacked on the middle card and deal out into their row.
      cards.forEach((card, i) => {
        const { x, rotate } = dealing ? dealOffset(i, cards.length, progress) : { x: 0, rotate: 0 };
        card.style.transform = x || rotate ? `translateX(${x}%) rotate(${rotate}deg)` : '';
        card.style.zIndex = dealing ? String(cards.length - Math.abs(i - (cards.length - 1) / 2)) : '';
      });
    };
    const schedule = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
    const init = () => {
      update();
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule);
      motionQuery.addEventListener('change', schedule);
      document.addEventListener('portfolio:navigate', schedule);
      if (typeof ResizeObserver === 'function' && $('#about')) new ResizeObserver(schedule).observe($('#about'));
    };
    return { init };
  })();

  // Pixel CK pops up over the covering panel's edge when it arrives; on touch he wiggles once.
  const peekCk = (() => {
    const init = () => {
      const peek = $('.peek-ck');
      const panel = $('.cover-panel');
      if (!peek || !panel) return;
      if (prefersReducedMotion() || !('IntersectionObserver' in window)) { peek.classList.add('is-up'); return; }
      let wiggled = false;
      new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          peek.classList.toggle('is-up', entry.isIntersecting);
          if (entry.isIntersecting && !wiggled && window.matchMedia('(hover: none)').matches) {
            wiggled = true;
            peek.classList.add('is-wiggle');
            peek.addEventListener('animationend', () => peek.classList.remove('is-wiggle'), { once: true });
          }
        });
      }, { rootMargin: '0px 0px -15% 0px' }).observe(panel);
    };
    return { init };
  })();

  // About's sentence lights up word by word as it scrolls up (all at once off Home or under reduced motion).
  const wordLight = (() => {
    let lit = -1;
    // How many words should be lit (a read), then light them (a write).
    const measure = () => {
      const box = $('#about .statement');
      if (!box) return null;
      const count = $$('.word', box).length;
      if (!root.classList.contains('is-home') || prefersReducedMotion()) return count;
      const r = box.getBoundingClientRect();
      return litWords(r.top, r.height, window.innerHeight, count);
    };
    const apply = (count) => {
      if (count === null || count === lit) return;
      lit = count;
      $$('#about .statement .word').forEach((word, i) => word.classList.toggle('is-lit', i < count));
    };
    return { measure, apply };
  })();

  /* ==========================================================================
     19e. Footer — the clock, back to the top, and the page lifting off it
     ========================================================================== */
  const siteFooter = (() => {
    const footer = $('.footer');
    const update = () => {
      if (!footer) return;
      // Measured as an ordinary footer, so the answer does not depend on the last one.
      const on = footerFits(footer.offsetHeight, window.innerHeight) && !prefersReducedMotion();
      root.style.setProperty('--footer-h', `${footer.offsetHeight}px`);
      root.classList.toggle('footer-reveal', on);
    };
    const init = () => {
      if (!footer) return;
      const clock = $('.footer-clock', footer);
      const tick = () => { if (clock) clock.textContent = manilaClock(Date.now()); };
      tick();
      window.setInterval(tick, 30000);
      const top = $('.footer-top', footer);
      if (top) top.addEventListener('click', (event) => {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        const main = $('#main');
        if (main) main.focus({ preventScroll: true });
      });
      // Tabbing into a footer still under the page brings it into view.
      footer.addEventListener('focusin', () => {
        if (root.classList.contains('footer-reveal')) window.scrollTo({ top: root.scrollHeight, behavior: 'auto' });
      });
      update();
      window.addEventListener('resize', update);
      motionQuery.addEventListener('change', update);
      document.addEventListener('portfolio:navigate', update);
      if (typeof ResizeObserver === 'function') new ResizeObserver(update).observe(footer);
    };
    return { init };
  })();

  /* ==========================================================================
     19d. Poster intro — lights on, he steps in, the name sweeps, the rest settles
     ========================================================================== */
  const posterIntro = (() => {
    let stop = () => {};
    let skippedAt = -Infinity;
    const play = () => {
      stop();
      const poster = $('.poster');
      if (!poster || prefersReducedMotion() || window.scrollY > 4 || typeof poster.animate !== 'function') {
        root.classList.remove('intro-play');
        return;
      }
      root.classList.add('intro-play');
      const time = posterTimeline();
      const ease = 'cubic-bezier(0.23, 1, 0.32, 1)';
      const running = [];
      const run = (nodes, frames, [from, to], extra = {}) => nodes.forEach((node, index) => {
        if (node) running.push(node.animate(frames, { duration: to - from, delay: from + (extra.step || 0) * index, easing: extra.easing || ease, fill: 'both' }));
      });
      let timer = 0;
      let done = false;
      // Jump to the finished poster (also how a click or key skips the intro).
      const finish = (event) => {
        if (done) return;
        done = true;
        if (event) skippedAt = performance.now();
        clearTimeout(timer);
        document.removeEventListener('click', finish, true);
        window.removeEventListener('keydown', finish, true);
        root.classList.remove('intro-play');
        running.forEach((animation) => animation.cancel());
        posterChrome.reveal();
      };
      stop = finish;
      // A click skips (not pointerdown: the snap would move what is under the pointer before the click lands).
      document.addEventListener('click', finish, true);
      window.addEventListener('keydown', finish, true);

      run([$('.poster-light', poster)], [{ opacity: 0 }, { opacity: 1 }], time.light, { easing: 'ease-out' });
      run($$('.poster-photo', poster), [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], time.photo);
      posterChrome.intro(time.burn);
      const sweep = [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }];
      if (window.matchMedia('(max-width: 639.98px)').matches) {
        // Phones stack the name on three lines: Kenneth, then Charles, then Valdez.
        // The clip reaches past each word so the italic letters' overhang is never cut.
        run($$('#hero-name .poster-word', poster), [{ clipPath: 'inset(-20% 100% -20% -20%)' }, { clipPath: 'inset(-20% -20% -20% -20%)' }], [time.name[0], time.name[0] + 520], { step: 170, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' });
      } else {
        run($$('.poster-name', poster), sweep, time.name, { easing: 'cubic-bezier(0.65, 0, 0.35, 1)' });
      }
      run([$('.poster-title', poster), $('.poster-side', poster), $('.poster-meta', poster)], [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], [time.rest[0], time.rest[0] + 420], { step: 70 });
      run([$('.notch')], [{ translate: '0 -100%' }, { translate: '0 0' }], time.notch);
      // CK says hello once the notch has landed.
      window.setTimeout(() => { if (!done) portfolioAssistant.greet(); }, time.notch[1] - 150);
      timer = window.setTimeout(() => finish(), time.end + 60);
    };
    const init = () => {
      // Tells the <head> failsafe that this script is in charge.
      root.setAttribute('data-intro', 'ready');
      if (root.classList.contains('intro-play')) play();
    };
    // True just after a click or tap skipped the intro, so that tap does nothing else.
    const justSkipped = () => performance.now() - skippedAt < 600;
    return { init, play, stop: () => stop(), justSkipped };
  })();

  /* ==========================================================================
     19d. Notch roll — a hovered notch link rolls its letters up, one after another
     ========================================================================== */
  const notchRoll = (() => {
    const init = () => {
      $$('.notch .nav-link').forEach((link) => {
        const word = link.textContent.trim();
        // Each letter carries its own copy one line below (a text shadow, see style.css);
        // the link keeps the plain word for screen readers.
        link.setAttribute('aria-label', word);
        const roll = el('span', 'roll');
        roll.setAttribute('aria-hidden', 'true');
        [...word].forEach((letter, index) => {
          const span = el('span', null, letter);
          span.style.setProperty('--i', String(index));
          roll.append(span);
        });
        link.replaceChildren(roll);
      });
    };
    return { init };
  })();

  /* ==========================================================================
     19e. Click burst — short rays fan out from the cursor's tip on a mouse click
     ========================================================================== */
  const clickBurst = (() => {
    // Degrees clockwise from "right": a fan over the upper-left of the arrow's tip.
    const RAYS = [165, 205, 245, 285, 325];
    const init = () => {
      const layer = el('div', 'click-layer');
      layer.setAttribute('aria-hidden', 'true');
      const topLayer = typeof layer.showPopover === 'function';
      if (topLayer) layer.setAttribute('popover', 'manual');
      document.body.append(layer);
      document.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'mouse' || event.button !== 0 || prefersReducedMotion() || typeof layer.animate !== 'function') return;
        // Re-show the layer so it sits above a dialog opened since the last click.
        if (topLayer) {
          try { layer.hidePopover(); } catch { /* not shown yet */ }
          try { layer.showPopover(); } catch { /* fall back to the page layer */ }
        }
        const burst = el('span', 'click-burst');
        burst.style.left = `${event.clientX}px`;
        burst.style.top = `${event.clientY}px`;
        RAYS.forEach((angle) => {
          const ray = document.createElement('span');
          burst.append(ray);
          ray.animate([
            { transform: `rotate(${angle}deg) translateX(8px) scaleX(1)`, opacity: 1 },
            { transform: `rotate(${angle}deg) translateX(17px) scaleX(0.3)`, opacity: 0 },
          ], { duration: 300, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' });
        });
        layer.append(burst);
        window.setTimeout(() => burst.remove(), 340);
      }, { passive: true });
    };
    return { init };
  })();

  /* ==========================================================================
     19f. Contact form — emails me through the Worker; falls back to the mail app
     ========================================================================== */
  const contactForm = (() => {
    const initDialog = (form, enabled) => {
      // Contact in the footer and Get in touch on the closing panel both open it.
      const triggers = $$('.sidebar-contact, [data-contact]');
      const dialog = $('.contact-dialog');
      if (!triggers.length || !dialog || typeof dialog.showModal !== 'function') return;
      const stage = $('.contact-dialog-body', dialog);
      const fallback = $('.contact-dialog-fallback', dialog);
      let placeholder = null;
      let returnFocus = null;
      let pressedOutside = false;
      const outside = (event) => {
        const rect = dialog.getBoundingClientRect();
        return event.clientX < rect.left || event.clientX > rect.right
          || event.clientY < rect.top || event.clientY > rect.bottom;
      };
      const openFrom = (trigger, event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (dialog.open) return;
        returnFocus = trigger;
        fallback.hidden = Boolean(form && enabled);
        if (form && enabled) {
          // Keep Home visually complete while the one live form is in the dialog.
          placeholder = form.cloneNode(true);
          placeholder.classList.add('contact-placeholder');
          placeholder.inert = true;
          placeholder.setAttribute('aria-hidden', 'true');
          const ids = new Map();
          $$('[id]', placeholder).forEach((node) => {
            const old = node.id;
            node.id = `contact-placeholder-${old}`;
            ids.set(old, node.id);
          });
          $$('[for], [aria-describedby], [aria-labelledby], [aria-controls]', placeholder).forEach((node) => {
            ['for', 'aria-describedby', 'aria-labelledby', 'aria-controls'].forEach((attribute) => {
              if (!node.hasAttribute(attribute)) return;
              node.setAttribute(attribute, node.getAttribute(attribute).split(/\s+/).map((id) => ids.get(id) || id).join(' '));
            });
          });
          const values = $$('input, textarea, select', form);
          $$('input, textarea, select', placeholder).forEach((field, index) => { field.value = values[index].value; });
          form.before(placeholder);
          stage.append(form);
        }
        document.body.classList.add('contact-open');
        // The close button receives focus; fields wait for the visitor's choice.
        dialog.showModal();
      };
      triggers.forEach((trigger) => trigger.addEventListener('click', (event) => openFrom(trigger, event)));
      $('.contact-dialog-close', dialog).addEventListener('click', () => dialog.close());
      dialog.addEventListener('keydown', (event) => {
        event.stopPropagation();
        if (event.key !== 'Tab') return;
        const focusable = $$('a[href], button, input, textarea, select, [tabindex]', dialog)
          .filter((node) => !node.disabled && node.tabIndex >= 0 && node.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      });
      dialog.addEventListener('pointerdown', (event) => { pressedOutside = outside(event); });
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog && pressedOutside && outside(event)) dialog.close();
      });
      dialog.addEventListener('close', () => {
        if (placeholder) { placeholder.replaceWith(form); placeholder = null; }
        document.body.classList.remove('contact-open');
        dialog.removeAttribute('data-anchored');
        if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
        returnFocus = null;
        pressedOutside = false;
      });
    };

    const init = (data) => {
      const form = $('.contact-form');
      const endpoint = assistantEndpoint(data && data.contact && data.contact.endpoint, window.location.href);
      initDialog(form, Boolean(endpoint));
      if (!form || !endpoint) return;
      const fields = { name: $('#contact-name', form), email: $('#contact-email', form), message: $('#contact-message', form) };
      const lastName = $('#contact-last-name', form);
      const trap = $('#contact-website', form);
      const button = $('.contact-send', form);
      const status = $('.contact-status', form);
      const owner = data.profile.email;
      form.hidden = false;
      let sending = false;

      // A half-written message survives closing the dialog, a page change or a reload, in this tab only.
      const DRAFT_KEY = 'contact-draft';
      const draftFields = { name: fields.name, lastName, email: fields.email, message: fields.message };
      const saved = contactDraft(storage.get('sessionStorage', DRAFT_KEY));
      if (saved) Object.entries(draftFields).forEach(([key, field]) => { if (field && !field.value) field.value = saved[key]; });
      form.addEventListener('input', () => storage.set('sessionStorage', DRAFT_KEY, JSON.stringify(
        Object.fromEntries(Object.entries(draftFields).map(([key, field]) => [key, field ? field.value : ''])),
      )));

      const values = () => ({
        name: [fields.name.value.trim(), lastName ? lastName.value.trim() : ''].filter(Boolean).join(' '),
        email: fields.email.value,
        message: fields.message.value,
      });
      const problemsFor = () => {
        const problems = contactProblems(values());
        if (!fields.name.value.trim()) problems.name = 'Please enter your first name.';
        return problems;
      };
      const mark = (problems) => {
        Object.entries(fields).forEach(([key, field]) => {
          const problem = problems[key] || '';
          $(`#contact-${key}-error`, form).textContent = problem;
          if (problem) field.setAttribute('aria-invalid', 'true');
          else field.removeAttribute('aria-invalid');
        });
      };
      // Once a field has been flagged, clear the flag as soon as it is put right.
      Object.entries(fields).forEach(([key, field]) => {
        field.addEventListener('input', () => {
          if (field.getAttribute('aria-invalid') !== 'true' || problemsFor()[key]) return;
          field.removeAttribute('aria-invalid');
          $(`#contact-${key}-error`, form).textContent = '';
        });
      });
      if (lastName) lastName.addEventListener('input', () => {
        if (fields.name.getAttribute('aria-invalid') === 'true' && !problemsFor().name) {
          fields.name.removeAttribute('aria-invalid');
          $('#contact-name-error', form).textContent = '';
        }
      });
      // "Did you mean …@gmail.com?" under the email field; one click applies it.
      const suggest = $('.contact-suggest', form);
      const offer = () => {
        const better = emailSuggestion(fields.email.value);
        suggest.hidden = !better;
        suggest.textContent = better ? `Did you mean ${better}?` : '';
        suggest.dataset.email = better || '';
      };
      fields.email.addEventListener('blur', offer);
      fields.email.addEventListener('input', () => { if (!suggest.hidden) offer(); });
      suggest.addEventListener('click', () => {
        fields.email.value = suggest.dataset.email;
        fields.email.dispatchEvent(new Event('input', { bubbles: true }));
        fields.email.focus();
      });
      const say = (text, link) => {
        status.textContent = text;
        if (!link) return;
        const anchor = el('a', null, link.label);
        anchor.href = link.href;
        status.append(' ', anchor);
      };

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (sending) return;
        const message = values();
        const problems = problemsFor();
        mark(problems);
        offer();
        const first = Object.keys(fields).find((key) => problems[key]);
        if (first) { say(''); fields[first].focus(); return; }
        sending = true;
        button.disabled = true;
        button.textContent = 'Sending…';
        say('');
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 20000);
        try {
          const response = await fetch(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', signal: controller.signal,
            body: JSON.stringify({ name: message.name.trim(), email: message.email.trim(), message: message.message.trim(), website: trap ? trap.value : '' }),
          });
          const body = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
          if (response.ok) {
            const replyTo = message.email.trim();
            form.reset();
            storage.set('sessionStorage', DRAFT_KEY, '');
            offer();
            say(`Sent. Thanks, I’ll reply to you at ${replyTo}.`);
          } else if (body && body.code === 'INVALID_EMAIL') {
            // The address cannot receive mail: say so at the field itself.
            mark({ email: body.error });
            fields.email.focus();
          } else if (response.status === 400 || response.status === 413) {
            // The Worker found something this page missed: show its wording.
            say((body && body.error) || 'Please check the form and try again.');
          } else {
            throw new Error('unavailable');
          }
        } catch {
          // Nothing they wrote is lost: the same message opens in their mail app.
          say('That didn’t go through.', { label: 'Send it from your mail app instead', href: mailtoLink(owner, `Portfolio message from ${message.name.trim()}`, message.message.trim()) });
        } finally {
          clearTimeout(timeout);
          sending = false;
          button.disabled = false;
          button.textContent = 'Send';
        }
      });
    };
    return { init };
  })();

  /* ==========================================================================
     19g. Guestbook — public notes, published only after the owner reviews them
     ========================================================================== */
  const guestbook = (() => {
    let started = false;
    const init = (data) => {
      if (started || !root.classList.contains('view-guestbook') || !data || !data.guestbook) return;
      const config = data.guestbook;
      const form = $('.guestbook-form');
      if (!form) return;
      started = true;
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
      const endpoint = assistantEndpoint(config.endpoint === null ? null : local ? './api/guestbook' : config.endpoint, window.location.href);
      const list = $('.guestbook-list');
      const state = $('.guestbook-state');
      const retry = $('.guestbook-retry');
      const more = $('.guestbook-more');
      const status = $('.guestbook-submit-status');
      const submit = $('.contact-send', form);
      const fields = { name: $('#guestbook-name'), message: $('#guestbook-message') };
      const seen = new Set();
      let cursor = null;
      let loaded = false;
      let fetching = false;
      let sending = false;
      let submission = null;
      const values = () => ({ name: fields.name.value.trim(), message: fields.message.value.trim() });
      const request = async (url, options = {}) => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 15000);
        try {
          const response = await fetch(url, { ...options, credentials: 'omit', signal: controller.signal });
          const body = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
          if (!response.ok) throw { status: response.status, body };
          return body;
        } finally { clearTimeout(timer); }
      };
      const entryEl = (entry) => {
        const item = el('li', 'guestbook-entry');
        const head = el('div', 'guestbook-entry-head');
        const date = el('time', 'row-meta', new Date(entry.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }));
        date.dateTime = entry.createdAt;
        head.append(el('h3', null, entry.name), date);
        item.append(head, el('p', 'guestbook-message', entry.message));
        return item;
      };
      const load = async (before = null) => {
        if (fetching || !endpoint) return;
        fetching = true;
        list.setAttribute('aria-busy', 'true');
        state.textContent = config.loading;
        retry.hidden = true;
        more.disabled = true;
        try {
          const url = new URL(endpoint);
          if (before) url.searchParams.set('before', before);
          const page = guestbookPage(await request(url.href));
          if (!page) throw new Error('invalid response');
          if (!before) { list.replaceChildren(); seen.clear(); }
          let firstNew = null;
          page.entries.forEach((entry) => {
            if (seen.has(entry.id)) return;
            seen.add(entry.id);
            const item = entryEl(entry);
            if (!firstNew) firstNew = item;
            list.append(item);
          });
          cursor = page.nextCursor;
          $('.guestbook-total').textContent = String(page.total);
          state.textContent = page.total ? '' : config.empty;
          more.hidden = !cursor;
          form.hidden = false;
          loaded = true;
          if (before && firstNew) { firstNew.tabIndex = -1; firstNew.focus({ preventScroll: true }); }
        } catch {
          state.textContent = config.unavailable;
          retry.hidden = false;
        } finally {
          fetching = false;
          more.disabled = false;
          list.removeAttribute('aria-busy');
        }
      };
      const mark = (problems) => Object.entries(fields).forEach(([key, field]) => {
        $(`#guestbook-${key}-error`).textContent = problems[key] || '';
        if (problems[key]) field.setAttribute('aria-invalid', 'true');
        else field.removeAttribute('aria-invalid');
      });
      Object.entries(fields).forEach(([key, field]) => field.addEventListener('input', () => {
        if (field.getAttribute('aria-invalid') === 'true' && !guestbookProblems(values())[key]) {
          field.removeAttribute('aria-invalid');
          $(`#guestbook-${key}-error`).textContent = '';
        }
      }));
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (sending || !loaded) return;
        const note = values();
        const problems = guestbookProblems(note);
        mark(problems);
        const first = Object.keys(fields).find((key) => problems[key]);
        if (first) { status.textContent = ''; fields[first].focus(); return; }
        const key = JSON.stringify(note);
        if (!submission || submission.key !== key) {
          const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, '0')).join('');
          submission = { key, id };
        }
        sending = true;
        submit.disabled = true;
        submit.textContent = config.sending;
        status.textContent = '';
        try {
          const result = await request(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...note, website: $('#guestbook-website').value, submissionId: submission.id }),
          });
          if (!result || result.ok !== true || result.pending !== true) throw new Error('invalid response');
          form.reset();
          submission = null;
          status.textContent = config.success;
        } catch (error) {
          const code = error.body && error.body.code;
          const field = code === 'INVALID_NAME' ? 'name' : code === 'INVALID_MESSAGE' ? 'message' : null;
          if (field && typeof error.body.error === 'string') { mark({ [field]: error.body.error }); fields[field].focus(); }
          status.textContent = config.failed;
        } finally {
          sending = false;
          submit.disabled = false;
          submit.textContent = config.submitLabel;
        }
      });
      retry.addEventListener('click', () => load(loaded ? cursor : null));
      more.addEventListener('click', () => load(cursor));
      if (endpoint) load();
      else state.textContent = config.unavailable;
    };
    return { init };
  })();

  /* ==========================================================================
     19h. Navigation — preserve the shell and cache each main-content variant
     ========================================================================== */
  const navigation = (() => {
    let visit = () => false;
    const init = (data) => {
      if (!data || !window.history || !history.pushState) return;
      const main = $('#main');
      const positions = new Map();
      let serial = 0;
      let current = 0;
      history.replaceState({ ...history.state, portfolioEntry: current }, '', window.location.href);
      positions.set(current, window.scrollY);
      window.addEventListener('scroll', () => positions.set(current, window.scrollY), { passive: true });

      const show = (route, { replay = false, scroll = null, enter = true } = {}) => {
        const wasLit = nav.lit();
        document.dispatchEvent(new Event('portfolio:navigate'));
        $$('dialog[open]').forEach((dialog) => dialog.close());
        $$('video', main).forEach((video) => video.pause());
        phoneMenu.close({ restoreFocus: false });
        [...root.classList].filter((name) => name.startsWith('view-')).forEach((name) => root.classList.remove(name));
        posterIntro.stop();
        root.classList.remove('intro-play');
        root.classList.toggle('is-home', route.view === 'home');
        if (route.view !== 'home') root.classList.add(`view-${route.view}`);
        render.changeView(data);
        chatReplay.init();
        guestbook.init(data);
        labelDecode.init();
        nav.sync();
        main.focus({ preventScroll: true });
        announce(document.title);
        let target = null;
        try { if (route.hash) target = document.getElementById(decodeURIComponent(route.hash.slice(1))); } catch { /* malformed fragment */ }
        if (scroll !== null) window.scrollTo({ top: scroll, behavior: 'instant' });
        else if (target && main.contains(target) && target.getClientRects().length) target.scrollIntoView({ block: 'start', behavior: 'instant' });
        else window.scrollTo({ top: 0, behavior: 'instant' });
        const intro = replay && route.view === 'home' && !route.hash;
        if (intro) posterIntro.play();
        // The highlight slides to the new link and the new page rises in, unless Home's intro replays.
        nav.slideFrom(wasLit);
        settle();
        if (enter && !root.classList.contains('intro-play')) arrive();
      };
      // The new page's blocks in view rise 14px out of a soft blur, one after another
      // (70ms apart, at most four). Reduced motion: a short fade, nothing moves.
      let entering = [];
      const settle = () => { entering.forEach((animation) => animation.cancel()); entering = []; };
      const open = (node) => (getComputedStyle(node).display === 'contents' ? [...node.children] : [node]);
      // A block taller than the screen (a whole page in one section) staggers its own parts instead.
      const split = (node) => (node.getBoundingClientRect().height > window.innerHeight && node.children.length > 1 ? [...node.children].flatMap(open) : [node]);
      const blocks = () => $$(':scope > *', main)
        .flatMap(open)
        .flatMap(split)
        .filter((node) => {
          if (!node.getClientRects().length) return false;
          const box = node.getBoundingClientRect();
          return box.bottom > 0 && box.top < window.innerHeight;
        })
        .slice(0, 4);
      const arrive = () => {
        if (typeof main.animate !== 'function') return;
        const still = prefersReducedMotion();
        const frames = still
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [{ opacity: 0, translate: '0 14px', filter: 'blur(6px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0px)' }];
        entering = blocks().map((block, index) => {
          const animation = block.animate(frames, {
            id: 'page-enter',
            duration: still ? 200 : 560,
            delay: still ? 0 : index * 70,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'backwards',
          });
          animation.finished.then(() => { entering = entering.filter((other) => other !== animation); }, () => {});
          return animation;
        });
      };
      // The curtain: a panel in the frame's colour pours out of the notch while the old page
      // sinks a little, the new page's name rolls in, then rolls out as the curtain lifts and
      // the new page rises in. The first page change plays it in full (about 1.5s), later
      // ones quicker (about 0.9s); going Home lifts straight into the intro, with no name.
      let poured = 0;
      let curtain = null;
      const pour = (route, commit) => {
        const home = route.view === 'home' && !route.hash;
        const k = poured++ ? 0.6 : 1;
        const glide = 'cubic-bezier(0.65, 0, 0.35, 1)';
        const out = 'cubic-bezier(0.22, 1, 0.36, 1)';
        const panel = el('div', 'page-curtain');
        panel.setAttribute('aria-hidden', 'true');
        const letters = [];
        const title = home ? null : curtainTitle(route, data);
        if (title) {
          const name = el('div', 'page-curtain-name');
          title.split(' ').forEach((word) => {
            const line = el('span', 'page-curtain-word');
            [...word].forEach((letter) => letters.push(line.appendChild(el('span', null, letter))));
            name.append(line);
          });
          panel.append(name);
        }
        $('.frame').append(panel);
        const running = [];
        const timers = [];
        const go = (node, frames, delay, duration, easing) => {
          const animation = node.animate(frames, { delay, duration, easing, fill: 'both' });
          running.push(animation);
          return animation;
        };
        const later = (fn, ms) => timers.push(window.setTimeout(fn, ms));
        const cover = (home ? 440 : 560) * k;
        go(panel, [{ translate: '0 -100%' }, { translate: '0 0' }], 0, cover, glide);
        // No fade: the footer waits behind the page, and a see-through page would show it.
        const sink = go(main, [{ translate: '0 0' }, { translate: '0 24px' }], 0, cover, glide);
        letters.forEach((letter, i) => go(letter, [{ translate: '0 110%' }, { translate: '0 0' }], (300 + i * 32) * k, 520 * k, out));
        let swapped = false;
        const swap = () => {
          swapped = true;
          sink.cancel();
          commit();
        };
        const done = () => {
          timers.forEach(clearTimeout);
          running.forEach((animation) => animation.cancel());
          panel.remove();
          if (curtain && curtain.panel === panel) curtain = null;
        };
        later(() => {
          swap();
          const lift = home ? 0 : 460 * k;
          letters.forEach((letter, i) => go(letter, [{ translate: '0 0' }, { translate: '0 -110%' }], (400 + i * 24) * k, 420 * k, glide));
          go(panel, [{ translate: '0 0' }, { translate: '0 -100%' }], lift, 600 * k, glide).finished.then(done, () => {});
          if (!home) later(arrive, lift);
        }, cover);
        // A click mid-curtain jumps to the end: the page it was heading to, with no curtain.
        curtain = { panel, finish: () => { if (!swapped) swap(); done(); } };
      };
      visit = (href, options = {}) => {
        const route = portfolioRoute(href, window.location.href, data);
        if (!route) return false;
        if (curtain) curtain.finish();
        const here = portfolioRoute(window.location.href, window.location.href, data);
        const commit = (extra = {}) => {
          positions.set(current, window.scrollY);
          if (route.url !== window.location.href) {
            current = ++serial;
            history.pushState({ portfolioEntry: current }, '', route.url);
          }
          show(route, { ...options, ...extra });
        };
        // Only a real page change gets the curtain; a jump within the same page does not.
        const changes = !here || here.view !== route.view || here.slug !== route.slug;
        if (options.curtain && changes && !prefersReducedMotion() && typeof main.animate === 'function') {
          phoneMenu.close({ restoreFocus: false });
          pour(route, () => commit({ enter: false }));
          return true;
        }
        commit();
        return true;
      };
      document.addEventListener('click', (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest('a[href]');
        if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
        if (!portfolioRoute(link.href, window.location.href, data)) return;
        event.preventDefault();
        visit(link.href, { replay: link.matches('[data-notch="home"]'), curtain: true });
      });
      // Back and forward stay instant, as people expect.
      window.addEventListener('popstate', (event) => {
        if (curtain) curtain.finish();
        const route = portfolioRoute(window.location.href, window.location.href, data);
        if (!route) return;
        current = Number.isInteger(event.state && event.state.portfolioEntry) ? event.state.portfolioEntry : ++serial;
        show(route, { scroll: positions.has(current) ? positions.get(current) : null });
      });
    };
    return { init, go: (href, options) => visit(href, options) };
  })();

  /* ==========================================================================
     20. Scroll aids — reading-progress line
     ========================================================================== */

  const scrollAids = (() => {
    const init = () => {
      const bar = $('.scroll-progress-bar');
      if (!bar) return;
      let queued = false;

      const paint = () => {
        queued = false;
        const page = document.documentElement;
        bar.style.transform = `scaleX(${scrollProgress(window.scrollY, page.scrollHeight, window.innerHeight)})`;
      };
      const schedule = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(paint);
      };

      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule);
      paint();
    };

    return { init };
  })();

  /* ==========================================================================
     99. Boot
     ========================================================================== */

  const init = () => {
    const data = typeof PORTFOLIO_DATA !== 'undefined' ? PORTFOLIO_DATA : null;
    render.init(data);
    theme.init();
    phoneMenu.init();
    nav.init();
    game.init(data);
    keyboard.init();
    clipboard.init();
    posterChrome.init();
    reveal.init();
    labelDecode.init();
    githubGraph.init(data);
    photoDeck.init(data);
    terminal.init(data);
    shotViewer.init();
    chatReplay.init();
    portfolioAssistant.init(data);
    chimkenArt.init();
    nightSky.init();
    posterIntro.init();
    panelStack.init();
    peekCk.init();
    notchRoll.init();
    clickBurst.init();
    contactForm.init(data);
    guestbook.init(data);
    scrollAids.init();
    navigation.init(data);
    siteFooter.init();
    const year = $('.footer-year');
    if (year) year.textContent = String(new Date().getFullYear());
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
