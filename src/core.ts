import type { TerminalLine, TerminalAction, Portfolio, Project, Study, Chat, ChatMessage, DiagramNode, ContactFields, GuestPage, Contribution, Turn, TerminalContext, Hitbox, Rival } from './types.ts';
type ContributionResponse = { contributions: Contribution[]; total: { lastYear: number } };
type TaggedProject = Pick<Project, 'title' | 'tags'>;
type Star = ReturnType<typeof skyStars>[number];
type GameState = ReturnType<typeof createChimkenState>;
type Random = () => number;
type GameInput = { jump: boolean; holding?: boolean };
export type Route = NonNullable<ReturnType<typeof portfolioRoute>>;

// Pure helpers shared by the site and the Node test suite.
export const SECTIONS = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'projects', label: 'Projects' },
  { id: 'stack', label: 'Stack' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'contact', label: 'Contact' },
];

// Number keys open the pages in the notch's order.
export const PAGE_KEYS = [
  { key: '1', label: 'Home', href: './' },
  { key: '2', label: 'Projects', href: './?view=projects' },
  { key: '3', label: 'Stack', href: './?view=stack' },
  { key: '4', label: 'Resources', href: './?view=resources' },
  { key: '5', label: 'More about me', href: './?view=more' },
];

const PROJECT_STATUSES = ['done', 'in-progress', 'coming-soon'];
const CERTIFICATION_STATUSES = ['in-progress', 'completed'];

// Publication dates stay the same in every visitor's time zone.
export const postDate = (value: unknown) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
};
export const CERTIFICATE_PHOTO_PATH = /^\.\/assets\/certifications\/[\w.-]+\.(jpe?g|png|webp)$/;
const CERTIFICATE_LOGO_PATH = /^\.\/assets\/certifications\/[\w.-]+\.(svg|jpe?g|png|webp)$/;

// A project's screenshots as [{ kind, src, label }], desktop first. Only local
// files in ./assets/projects/ are accepted.
export const SHOT_PATH = /^\.\/assets\/projects\/[\w.-]+\.(jpe?g|png|webp)$/;
export const ICON_NAME = /^[a-z][a-z0-9-]*$/;
export const BRAND_COLOR = /^#[\da-f]{6}$/i;
const RESOURCE_ICON = /^[a-z0-9]+$/;
export const projectShots = (project: Project) => (['desktop', 'mobile'] as const)
  .map((kind) => ({ kind, src: project && project.media ? project.media[kind] : null, label: `${project.title} on ${kind}` }))
  .filter((shot): shot is typeof shot & { src: string } => typeof shot.src === 'string' && SHOT_PATH.test(shot.src));

// A case study's gallery: each screen is { kind: 'desktop' | 'mobile', src, caption }; bad entries are skipped.
export const caseScreens = (study: Study) => (study && Array.isArray(study.screens) ? study.screens : [])
  .filter((screen) => screen && ['desktop', 'mobile'].includes(screen.kind)
    && typeof screen.src === 'string' && SHOT_PATH.test(screen.src)
    && typeof screen.caption === 'string' && screen.caption.trim() !== '');

/* Chat replay (pure). A project's `chat` holds real conversations as scenes of
   { from: 'user' | 'bot' | 'system', text }. Text may use **bold** and `code`;
   everything else is shown literally. */
export const chatTokens = (text: string) => String(text == null ? '' : text).split('\n').map((line) => {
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

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// How long before a message appears, and how long the bot "types" first (ms).
export const chatTiming = (message: ChatMessage) => {
  const length = String((message && message.text) || '').length;
  if (message && message.from === 'bot') return { delay: 400, typing: clamp(600 + length * 2, 600, 2400) };
  return { delay: message && message.from === 'system' ? 600 : 900, typing: 0 };
};

// Flattens scenes into ordered steps; the last step of a scene holds long
// enough to read what the bot said before the next scene starts.
export const chatScript = (scenes: Chat['scenes'] | undefined) => (Array.isArray(scenes) ? scenes : []).flatMap((scene, sceneIndex) => {
  const messages = (scene && scene.messages) || [];
  const botChars = messages.filter((m) => m.from === 'bot').reduce((n, m) => n + String(m.text || '').length, 0);
  return messages.map((message, index) => {
    const last = index === messages.length - 1;
    return { scene: sceneIndex, index, message, ...chatTiming(message), last, hold: last ? clamp(2500 + botChars * 25, 3000, 20000) : 0 };
  });
});

export const safeLocalVideo = (src: unknown) => typeof src === 'string' && /^\.\/assets\/outside\/[\w.-]+\.mp4$/.test(src);

export const padCount = (value: unknown, width = 4) => {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return null;
  return String(Math.max(0, n)).padStart(width, '0');
};

export const safeUrl = (url: unknown) => {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  return /^(https?:\/\/|mailto:)\S+$/i.test(trimmed) ? trimmed : null;
};

// A resume is a PDF inside ./assets/ or an https link; anything else is ignored.
export const safeResume = (value: unknown) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^\.\/assets\/[\w.-]+\.pdf$/i.test(trimmed)) return trimmed;
  return /^https:\/\/\S+$/i.test(trimmed) ? trimmed : null;
};

const LINK_KEYS = ['discord', 'tiktok', 'facebook', 'linkedin', 'github', 'email', 'resume'];
const safeHttps = (value: unknown) => {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && url.hostname ? url.href : null;
  } catch { return null; }
};
// Resolve a Links row from the same profile used by the rest of the site.
export const profileLink = (profile: Record<string, string | null> = {}, key: string, hasResumePage = false) => {
  if (!profile || !LINK_KEYS.includes(key)) return { href: null, copy: null, detail: null };
  if (key === 'resume') {
    const pdf = safeResume(profile.resume);
    if (pdf && hasResumePage) return { href: './?view=resume', copy: null, detail: null };
    return { href: pdf, copy: null, detail: pdf ? 'PDF' : null };
  }
  const text = (value: unknown) => typeof value === 'string' && value.trim() ? value.trim() : null;
  const email = text(profile.email);
  const discord = text(profile.discord);
  const href = key === 'email' ? (email ? safeUrl(`mailto:${email}`) : null)
    : safeHttps(key === 'discord' ? profile.discordUrl : profile[key]);
  const copy = key === 'discord' && !href ? discord : null;
  const detail = key === 'discord' ? discord : key === 'email' ? email
    : key === 'github' && text(profile.githubUsername) ? `@${profile.githubUsername}` : null;
  return { href, copy, detail };
};

// How far down the page the reader is, 0–1 (0 when the page does not scroll).
export const scrollProgress = (scrollY: number, pageHeight: number, viewportHeight: number) => {
  const range = pageHeight - viewportHeight;
  if (!(range > 0)) return 0;
  return Math.min(1, Math.max(0, scrollY / range));
};

// A section label part-way through decoding (progress 0–1): characters settle left to
// right and the rest flicker through random glyphs; spaces stay so words keep their shape.
const DECODE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#_*+';
export const decodeText = (text: string, progress: number, random = Math.random) => {
  const chars = Array.from(String(text));
  const settled = Math.floor(Math.min(1, Math.max(0, Number(progress) || 0)) * chars.length);
  return chars.map((c, i) => (i < settled || /\s/.test(c) ? c : DECODE_GLYPHS[Math.floor(random() * DECODE_GLYPHS.length)])).join('');
};

export const isTypingTarget = (el: EventTarget | null) => {
  if (!el || !('tagName' in el)) return false;
  if ('isContentEditable' in el && el.isContentEditable) return true;
  const tag = String(el.tagName || '').toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select';
};

/* "Get in touch" terminal (pure). runCommand turns typed input into output
   lines plus an optional action; the DOM module only prints and performs.
   A line is { text, label?, href?, jump?, copy?, kind? } — always plain text. */
// chimken's 12x12 frames — drawn by the game, the footer's Play chimken button and `neofetch`.
// K = outline, W = body, S = shaded belly, A = comb, beak and legs.
const CHIMKEN_BODY = [
  '........A...', '.......KAK..', '.KK...KWWWK.', 'KWWK..KWKWAA', 'KWWWKKWWWWA.',
  'KWWWWWWWWWK.', 'KSWWWWWWWWK.', 'KSSWWWWWWK..', '.KSSSWWWK...', '..KKKKKK....',
];
export const CHIMKEN_SPRITE = [...CHIMKEN_BODY, '...A..A.....', '..AA.AA.....'];
export const CHIMKEN_WALK_B = [...CHIMKEN_BODY, '....AA......', '...AA.AA....'];
export const CHIMKEN_AIR = [...CHIMKEN_BODY, '..AA.AA.....', '............'];
// Which colour token each sprite letter is painted with.
export const CHIMKEN_INK: Record<string, string> = { K: '--chimken-line', W: '--chimken-body', S: '--chimken-shade', A: '--chimken-accent' };

// Two pixel rows become one text row of half blocks, so the art stays square.
export const spriteToBlocks = (rows: string[]) => {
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

export const TERMINAL_COMMANDS = [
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

export const TERMINAL_PROMPT = { user: 'chimkenchrls', path: '~', symbol: '$' };

// Philippine time has no DST, so UTC+8 is exact.
export const manilaClock = (ms: number) => {
  const local = new Date(ms + 8 * 60 * 60 * 1000);
  return `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`;
};

export const mailtoLink = (email: string, subject?: string, body?: string) => {
  const params = [];
  if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${email}${params.length ? `?${params.join('&')}` : ''}`;
};

export const runCommand = (input: string, context: TerminalContext): { lines: TerminalLine[]; action?: TerminalAction; clear?: boolean } => {
  const raw = String(input || '').trim();
  if (!raw) return { lines: [] };
  const [first, ...rest] = raw.split(/\s+/);
  const command = first.toLowerCase();
  const argText = raw.slice(first.length).trim();
  const data = (context && context.data) || {};
  const identity = (context && context.identity) || {};
  const profile: Partial<Portfolio['profile']> = data.profile || {};
  const email = typeof profile.email === 'string' && safeUrl(`mailto:${profile.email.trim()}`) ? profile.email.trim() : null;
  const github = safeUrl(profile.github);
  const linkedin = safeUrl(profile.linkedin);
  const discord = typeof profile.discord === 'string' && profile.discord.trim() ? profile.discord.trim() : null;
  const pretty = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  const muted = (text: string) => ({ text, kind: 'muted' });
  const jumpLine = (id: string, text: string) => ({ text, jump: id });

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
        .filter((text): text is string => typeof text === 'string' && !!text.trim())
        .map((text) => ({ text }));
      if (current) lines.push({ text: joinParts([current.degree, current.school], ' @ ') });
      if (identity.status) lines.push(muted(identity.status));
      return { lines: lines.length ? lines : [muted('nothing to say yet')] };
    }

    case 'projects': {
      const lines: TerminalLine[] = (data.projects || []).map((project) => ({ label: joinParts([project.title]), text: joinParts([project.meta]) }));
      lines.push(jumpLine('projects', '→ open the projects section'));
      return { lines };
    }

    case 'stack': {
      const lines: TerminalLine[] = (data.stack || []).map((group) => ({
        label: joinParts([group.category]),
        text: (group.items || []).map((item) => item && item.name).filter(Boolean).join(', '),
      }));
      lines.push(jumpLine('stack', '→ open the stack section'));
      return { lines };
    }

    case 'education': {
      const lines: TerminalLine[] = (data.education || []).map((entry) => ({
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
      const lines: TerminalLine[] = [muted('[sudo] password for recruiter: ********'), { text: 'access granted.' }];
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
        const bio = (identity.bio || []).filter((text): text is string => typeof text === 'string' && !!text.trim());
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
      const facts = ([
        ['role', identity.title],
        ['school', current && current.school],
        ['location', identity.location],
        ['stack', tools ? `${tools} tools in ${groups.length} groups` : null],
        ['projects', data.projects?.length ? String(data.projects.length) : null],
        ['chimken', game && Number.isInteger(game.highScore) ? `high score ${game.highScore}` : null],
        ['contact', email],
      ] as const).filter(([, value]) => typeof value === 'string' && value.trim());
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
export const completeCommand = (partial: string) => {
  const typed = String(partial || '').toLowerCase();
  if (!typed) return { value: '', options: [] };
  const options = TERMINAL_COMMANDS.filter((name) => name.startsWith(typed)).sort();
  if (!options.length) return { value: typed, options };
  let prefix = options[0];
  options.forEach((name) => { while (!name.startsWith(prefix)) prefix = prefix.slice(0, -1); });
  return { value: prefix, options };
};

// History cursor: 0 = oldest … history.length = the empty new line.
export const historyStep = (history: string[], index: number, direction: number) => Math.min(history.length, Math.max(0, index + direction));

/* Outside-the-IDE photo deck (pure). Cards are a stacked pile: the current
   card is on top and straight, the next two peek out tilted below it. */
export const cardDepth = (i: number, index: number, count: number) => (i - index + count) % count;
export const deckStep = (index: number, count: number, direction: number) => (index + direction + count) % count;
export const cardTilt = (i: number) => ((i * 7 + 3) % 11) - 5;
export const cardStyle = (depth: number, i: number) => (depth === 0
  ? { rotate: 0, y: 0, scale: 1, z: 100, visible: true }
  : { rotate: cardTilt(i), y: depth * 10, scale: 1 - depth * 0.04, z: 100 - depth, visible: depth <= 2 });
// Three neighbors on either side. Percentages scale with the card width.
export const fanCardStyle = (i: number, index: number, count: number) => {
  const depth = cardDepth(i, index, count);
  const offset = depth > Math.floor(count / 2) ? depth - count : depth;
  const distance = Math.abs(offset);
  return { x: offset * 17, y: distance ? -distance * 2.5 : 0, rotate: offset * 7, scale: 1 - distance * 0.06, z: 100 - distance, visible: distance <= 3 };
};

// A pointer gesture: small movement = tap, long horizontal = swipe, else ignore (scroll).
export const gestureAction = (dx: number, dy: number) => {
  if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return 'tap';
  if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'next' : 'prev';
  return null;
};

/* chimken vs ck: the site owner's fixed high score (data.js `game`) is the
   score to beat. Beating it unlocks a crown, fireworks, and a brag to copy. */
export const gameOverSummary = (state: GameState, rival: Rival | null, crownUnlocked: boolean) => {
  const lines = ['GAME OVER', `score ${padCount(state.score, 5)} · best ${padCount(state.hi, 5)}`];
  const beat = rival !== null && state.score > rival.highScore;
  if (rival) {
    lines.push(beat
      ? `you beat ${rival.owner}'s high score: ${rival.highScore}${crownUnlocked ? ' · crown unlocked' : ''}`
      : `you didn't beat ${rival.owner}'s high score: ${rival.highScore}`);
  }
  lines.push('space / tap to retry');
  return { beat, lines };
};

// Sidebar score row: your best against the owner's, as label + value text.
export const scoreRow = (hi: number, rival: Rival | null) => {
  if (!rival) return null;
  const best = Number.isFinite(hi) && hi > 0 ? Math.floor(hi) : 0;
  const number = (n: number) => Math.floor(n).toLocaleString('en-US');
  const theirs = { label: rival.owner, value: number(rival.highScore), mine: false };
  if (!best) return { lines: [theirs], beat: false, hint: `Play chimken. ${rival.owner}'s score to beat is ${number(rival.highScore)}.` };
  const beat = best > rival.highScore;
  return {
    lines: [{ label: 'you', value: number(best), mine: true }, theirs],
    beat,
    hint: `Play chimken. Your best is ${number(best)}; ${rival.owner}'s is ${number(rival.highScore)}${beat ? ', and you beat it' : ''}.`,
  };
};

export const passedRival = (previousScore: number, score: number, rival: Rival | null) => !!rival
  && previousScore <= rival.highScore && score > rival.highScore;

export const bragText = (score: number, rival: Rival, url: string) => `I scored ${score} on chimken and beat ${rival.owner}'s ${rival.highScore} 🐔 ${url}`;

const SPARK_GRAVITY = 400;
export const spawnSparks = (x: number, y: number, count: number, random = Math.random) => Array.from({ length: count }, () => {
  const angle = random() * Math.PI * 2;
  const speed = 80 + random() * 160;
  return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60, life: 0.8 + random() * 0.6 };
});

export const stepSparks = (sparks: ReturnType<typeof spawnSparks>, dt: number) => sparks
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
export const chimkenView = (cssWidth: number, cssHeight: number) => {
  const scale = Math.max(1, cssWidth / CHIMKEN.width);
  const width = cssWidth / scale;
  const height = cssHeight / scale;
  return { scale, width, height, groundY: height - (CHIMKEN.height - CHIMKEN.groundY) };
};

export const buildSky = (width: number, groundY: number, random = Math.random) => {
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
export const skyOffset = (distance: number, factor: number, wrap: number) => (((distance * factor) % wrap) + wrap) % wrap;

export const starAlpha = (phase: number, t: number, reduced: boolean) => (reduced
  ? 0.55
  : 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.6 + phase)));

export const resolveShortcut = (event: KeyboardEvent, typing = false): {type: 'page'; href: string} | {type: 'close' | 'theme' | 'game' | 'help'} | null => {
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
export const contactDraft = (raw: string | null) => {
  let parsed;
  try { parsed = JSON.parse(raw ?? ''); } catch { return null; }
  if (!parsed || typeof parsed !== 'object') return null;
  const draft: Record<string, string> = {};
  ['name', 'lastName', 'email', 'message'].forEach((key) => {
    draft[key] = typeof parsed[key] === 'string' ? parsed[key].slice(0, 4000) : '';
  });
  return Object.values(draft).some((value) => value.trim()) ? draft : null;
};

// Joins optional text parts, skipping missing ones so a bad data.js edit
// never prints "undefined".
export const joinParts = (parts: unknown[], separator = ' · ') => parts
  .filter((part) => typeof part === 'string' && part.trim() !== '')
  .join(separator);

// GitHub contributions payload → { days, total }, or null if unusable.
export const parseContributions = (payload: ContributionResponse) => {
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
export const buildContributionWeeks = (days: Contribution[]) => {
  const weeks: (Contribution | null)[][] = [];
  let week = new Array<Contribution | null>(new Date(`${days[0].date}T00:00:00Z`).getUTCDay()).fill(null);
  days.forEach((d) => {
    week.push(d);
    if (week.length === 7) { weeks.push(week); week = []; }
  });
  if (week.length) weeks.push(week);
  return weeks;
};

// An empty 53-week grid ending this week: the GitHub panel draws it right
// away so the page doesn't jump when the real data arrives.
export const skeletonDays = (nowMs: number) => {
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
export const monthLabels = (weeks: (Contribution | null)[][]) => {
  const labels: {col:number;label:string}[] = [];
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
export const mascotDirection = (dx: number, dy: number, previous = 4) => {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 44) return 4;
  const angle = Math.atan2(dy, dx);
  const sector = Math.PI / 4;
  const old = MASCOT_CLOCKWISE.indexOf(previous);
  const distance = old < 0 ? Infinity : Math.abs(Math.atan2(Math.sin(angle - old * sector), Math.cos(angle - old * sector)));
  if (distance < sector / 2 + 0.12) return previous;
  return MASCOT_CLOCKWISE[(Math.round(angle / sector) + 8) % 8];
};

export const assistantEndpoint = (value: unknown, base: string) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, base);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.username || url.password || url.hash || url.search) return null;
    return url.protocol === 'https:' || (local && url.protocol === 'http:') ? url.href : null;
  } catch { return null; }
};
export const assistantHistory = (history: Turn[], question: string) => {
  const messages = history.slice(-10).map(({ role, text }) => ({ role, text }));
  const newest = { role: 'user', text: question };
  const requestBytes = () => new TextEncoder().encode(JSON.stringify({ messages: [...messages, newest] })).byteLength;
  while (messages.length && messages[0].role !== 'user') messages.shift();
  while (messages.length && (messages.reduce((n, m) => n + m.text.length, question.length) > 18000 || requestBytes() > 32000)) messages.splice(0, 2);
  return [...messages, newest];
};

// Cells of the reactions atlas (3×3, left to right, top to bottom).
export const MASCOT_REACTION = { blink: 0, smile: 1, surprised: 3, wink: 4, grin: 5, sleepy: 6, doubt: 7, delighted: 8 };
// What CK's face does for a moment in the conversation; null once the moment has
// passed and he goes back to idling. `still` (reduced motion) holds one frame.
export const assistantPose = (mood: string, elapsed: number, still = false) => {
  const time = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  const react = (name: keyof typeof MASCOT_REACTION) => ({ direction: 4, reaction: MASCOT_REACTION[name] });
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
export const notchCurrent = (view: string) => ({ home: 'home', projects: 'projects', case: 'projects', stack: 'stack', resources: 'resources', more: 'more' })[view] || null;
// The noise threshold moves from full silver to clear as the name rises.
// CK looks down at the portrait, blinks, then faces the visitor.
export const posterTimeline = (elapsed: number) => {
  const silver = clamp((1200 - elapsed) / 750, 0, 1);
  const gaze: 'down' | 'blink' | 'front' = elapsed < 1050 ? 'down' : elapsed < 1170 ? 'blink' : 'front';
  return { silver, gaze, done: elapsed >= 1400 } as const;
};

// Where a stacked Home section sticks: at the top if it fits the screen, otherwise
// as soon as its bottom reaches the bottom of the screen, so all of it is seen first.
// The number shown above a Home panel's title ("01" for About); null for Home itself or an unknown id.
export const panelLabel = (id: string) => {
  const index = SECTIONS.findIndex((section) => section.id === id);
  return index > 0 ? String(index).padStart(2, '0') : null;
};
export const stickTop = (viewportHeight: number, height: number) => {
  const gap = Number(viewportHeight) - Number(height);
  return Number.isFinite(gap) && gap < 0 ? gap : 0;
};
// How much of the screen Projects has covered: 0 until it enters, 1 once it reaches the top.
const covered = (projectsTop: number, viewportHeight: number) => {
  const share = 1 - Number(projectsTop) / Number(viewportHeight);
  return Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0;
};
// How small About gets while Projects slides over it: full size, then 86%.
export const coverZoom = (projectsTop: number, viewportHeight: number) => Math.round((1 - 0.14 * covered(projectsTop, viewportHeight)) * 1000) / 1000;
// How dark the shade over About gets meanwhile: clear, then 0.9.
export const coverShade = (projectsTop: number, viewportHeight: number) => Math.round(0.9 * covered(projectsTop, viewportHeight) * 1000) / 1000;
const ordinal = (n: number) => {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th';
  return `${n}${suffix}`;
};
// About's two facts, from data only: the degree (with year and school) and the project count.
export const aboutFacts = (data: Partial<Portfolio> = {}) => {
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
export const featuredProjects = (projects: Project[], slugs: string[]) => {
  if (!Array.isArray(projects) || !Array.isArray(slugs)) return [];
  return slugs.map((slug) => projects.find((p) => p && projectSlug(p.title) === `project-${slug}`)).filter((project) => project !== undefined);
};
// How many words of About's sentence are lit: none while its top is below 85% of the
// screen, all once it has scrolled up through half the screen plus half its height.
export const litWords = (top: number, height: number, viewportHeight: number, count: number) => {
  const progress = (0.85 * viewportHeight - top) / (0.5 * viewportHeight + 0.5 * height);
  if (!Number.isFinite(progress) || !(count > 0)) return 0;
  return Math.round(Math.min(1, Math.max(0, progress)) * count);
};
// Where a certification card sits while they deal out: stacked on the middle card
// (x in % of a card's width) and tilted at 0, in its own place at 1.
export const dealOffset = (i: number, count: number, progress: number) => {
  const left = 1 - Math.min(1, Math.max(0, Number(progress) || 0));
  const mid = (count - 1) / 2;
  const tidy = (n: number) => Math.round(n * 1000) / 1000 || 0;
  return { x: tidy(left * (mid - i) * 100), rotate: tidy(left * (i - mid) * 6) };
};
// The page lifts off the footer only when the whole footer fits on the screen.
export const footerFits = (footerHeight: number, viewportHeight: number) => footerHeight > 0 && footerHeight <= viewportHeight;

// A small seeded generator, so the night sky is the same on every visit.
const skyRandom = (seed: number) => {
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
export const skyStars = (width: number, height: number, seed = 7) => {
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
export const skyPosition = (star: Star, width: number, height: number, seconds: number, scrollY: number) => {
  const wrap = (value: number, max: number) => (max > 0 ? ((value % max) + max) % max : 0);
  return { x: Math.floor(wrap(star.x - seconds * 4 * star.depth, width)), y: Math.floor(wrap(star.y - scrollY * 0.06 * star.depth, height)) };
};
// Near stars are brighter; one in five twinkles.
export const skyAlpha = (star: Star, seconds: number) => {
  const base = 0.25 + star.depth * 0.55;
  return star.twinkle ? base * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(seconds * 1.6 + star.phase))) : base;
};
// What is wrong with a contact message, per field (an empty object when it is fine).
// The Worker checks again; this is only so mistakes show up before sending.
export const contactProblems = ({ name, email, message }: Partial<ContactFields> = {}) => {
  const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
  const problems: Partial<ContactFields> = {};
  if (!text(name)) problems.name = 'Please enter your name.';
  if (!text(email)) problems.email = 'Please enter your email, so I can reply.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(email))) problems.email = 'That email address doesn’t look right.';
  if (!text(message)) problems.message = 'Please write a message.';
  else if (text(message).length < 10) problems.message = 'Please write a little more.';
  return problems;
};
export const guestbookDraft = (raw: string | null) => {
  if (!raw) return null;
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return null; }
  const name = typeof parsed?.name === 'string' ? parsed.name.slice(0, 60) : '';
  const message = typeof parsed?.message === 'string' ? parsed.message.slice(0, 500) : '';
  return name || message ? { name, message } : null;
};
export const guestbookProblems = ({ name, message }: Partial<ContactFields> = {}) => {
  const problems: Partial<ContactFields> = {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 60) problems.name = 'Please use a name of 1–60 characters.';
  if (typeof message !== 'string' || !message.trim() || message.trim().length > 500) problems.message = 'Please write a note of 1–500 characters.';
  return problems;
};
export const guestbookPage = (value: GuestPage) => {
  if (!value || !Array.isArray(value.entries) || value.entries.length > 20 || !Number.isSafeInteger(value.total) || value.total < value.entries.length) return null;
  const entries = value.entries;
  const ids = new Set<number>();
  for (const entry of entries) {
    if (!entry || !Number.isSafeInteger(entry.id) || entry.id < 1 || ids.has(entry.id)
      || Object.keys(guestbookProblems(entry)).length || typeof entry.createdAt !== 'string' || !Number.isFinite(Date.parse(entry.createdAt))) return null;
    ids.add(entry.id);
  }
  if (value.nextCursor !== null && (!entries.length || value.nextCursor !== String(entries.at(-1)?.id))) return null;
  return { entries: entries.map(({ id, name, message, createdAt }) => ({ id, name, message, createdAt })), total: value.total, nextCursor: value.nextCursor };
};
export const safeDemo = (demo: Project['demo']): demo is NonNullable<Project['demo']> => Boolean(demo && typeof demo === 'object'
  && /^\.\/assets\/projects\/[\w.-]+\.(mp4|webm)$/.test(String(demo.src))
  && /^\.\/assets\/projects\/[\w.-]+\.(jpg|png|webp)$/.test(String(demo.poster))
  && /^\.\/assets\/projects\/[\w.-]+\.vtt$/.test(String(demo.captions))
  && typeof demo.title === 'string' && demo.title.trim()
  && typeof demo.summary === 'string' && demo.summary.trim());
// Common slips in the big mail providers' domains, and what was meant.
const EMAIL_TYPOS: Record<string,string[]> = {
  'gmail.com': ['gmial.com', 'gmai.com', 'gmal.com', 'gnail.com', 'gamil.com', 'gmaill.com', 'gmail.co', 'gmail.con', 'gmail.cm', 'gmail.cmo', 'gmail.comm'],
  'yahoo.com': ['yahooo.com', 'yaho.com', 'yhoo.com', 'yahoo.co', 'yahoo.con', 'yahoo.cm'],
  'outlook.com': ['outlok.com', 'outloo.com', 'outlook.co', 'outlook.con', 'outllook.com'],
  'hotmail.com': ['hotmial.com', 'hotmai.com', 'hotmal.com', 'hotmail.co', 'hotmail.con'],
  'icloud.com': ['iclould.com', 'icoud.com', 'icloud.co', 'icloud.con'],
};
// The address they probably meant, or null when the domain is not a known slip.
export const emailSuggestion = (email: unknown) => {
  const value = typeof email === 'string' ? email.trim() : '';
  const at = value.lastIndexOf('@');
  if (at < 1) return null;
  const domain = value.slice(at + 1).toLowerCase();
  const meant = Object.keys(EMAIL_TYPOS).find((good) => EMAIL_TYPOS[good].includes(domain));
  return meant ? `${value.slice(0, at)}@${meant}` : null;
};
// Which projects use a tool: those with a tag whose words begin the tool's name
// ("Node.js" matches "Node.js 20 (Alpine)", "React" does not match "React Native").
export const stackUses = (tool: string, projects: TaggedProject[]) => {
  const words = (text: string) => String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];
  const name = words(tool);
  return (Array.isArray(projects) ? projects : []).filter((project) => (project.tags || []).some((tag) => {
    const tagWords = words(tag);
    return tagWords.length > 0 && tagWords.length <= name.length && tagWords.every((word, i) => word === name[i]);
  })).map((project) => project.title);
};
// Project slugs are shared by full cards, gallery prints and case-study routes.
export const projectSlug = (title: unknown) => `project-${String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
export const projectLink = (project: Project) => (project.caseStudy
  ? `./${projectSlug(project.title)}.html`
  : `./?view=projects#${projectSlug(project.title)}`);

// The initial HTML and in-place visits use the same public preview fields.
export const casePreview = (project: Project, site: string, siteName: string) => {
  const image = project.media?.cover || project.media?.desktop || project.chat?.botAvatar;
  if (image && (!SHOT_PATH.test(image) || !project.previewSize)) return null;
  const title = `${project.title} • ${siteName}`;
  const url = new URL(projectLink(project), site).href;
  const summary = project.summary || project.description;
  const meta: Record<string, string> = { description: summary, 'og:title': title, 'og:description': summary, 'og:url': url };
  // A project without a picture of its own keeps the site's preview image.
  if (image && project.previewSize) {
    const [width, height] = project.previewSize;
    Object.assign(meta, {
      'og:image': new URL(image, site).href,
      'og:image:width': String(width),
      'og:image:height': String(height),
      'og:image:type': image.endsWith('.png') ? 'image/png' : image.endsWith('.webp') ? 'image/webp' : 'image/jpeg',
      'og:image:alt': project.chat ? `${project.title} bot avatar` : `${project.title} preview`,
      'twitter:card': width > height ? 'summary_large_image' : 'summary',
    });
  }
  return { title, url, meta };
};

const staticCaseSlug = (path: string) => /\/project-([a-z0-9-]+)\.html$/.exec(path)?.[1];
export const caseSlug = (url: Pick<URL, 'pathname' | 'search'>) => staticCaseSlug(url.pathname) ?? new URLSearchParams(url.search).get('p');

// Hold the heading first, then slow each print as it crosses the center.
const GALLERY_START = 0.16;
export const galleryFrame = (progress: number, count: number) => {
  const reveal = clamp((progress / GALLERY_START - 0.16) / 0.84, 0, 1);
  if (!reveal || count < 1) return { reveal: 0, index: -1, position: 0 };
  const slide = clamp((progress - GALLERY_START) / (1 - GALLERY_START), 0, 1) * (count - 1);
  const fraction = slide % 1;
  const position = Math.floor(slide) + fraction * fraction * (3 - 2 * fraction) - 0.85 * (1 - reveal) ** 2;
  return { reveal, index: Math.max(0, Math.round(position)), position };
};
export const galleryStop = (index: number, count: number) => index < 0 ? 0
  : GALLERY_START + (1 - GALLERY_START) * index / Math.max(count - 1, 1);
// The project after this one with a case study, wrapping round; null when there is no other.
export const nextProject = (projects: Project[], current: Project) => {
  const studied = projects.filter((project) => project.caseStudy);
  if (studied.length < 2) return null;
  return studied[(studied.indexOf(current) + 1) % studied.length];
};
// Only this document's public views are eligible for in-place navigation.
export const portfolioRoute = (href: string, base: string, data: Partial<Portfolio> = {}) => {
  let url, current;
  try { url = new URL(href, base); current = new URL(base); } catch { return null; }
  const directory = current.pathname.slice(0, current.pathname.lastIndexOf('/') + 1);
  const fileSlug = staticCaseSlug(url.pathname);
  if (url.origin !== current.origin || url.username || url.password) return null;
  if (fileSlug) {
    if (url.pathname !== `${directory}project-${fileSlug}.html`) return null;
  } else if (url.pathname !== directory && url.pathname !== `${directory}index.html`) return null;
  let view = fileSlug ? 'case' : url.searchParams.get('view') || 'home';
  if (!['home', 'more', 'projects', 'stack', 'case', 'resources', 'links', 'guestbook', 'resume'].includes(view)) return null;
  let slug = fileSlug ?? url.searchParams.get('p');
  if (view === 'case' && !data.projects?.some((project) => project.caseStudy && projectSlug(project.title) === `project-${slug}`)) {
    if (fileSlug) return null;
    view = 'projects';
  }
  if (view !== 'case') slug = null;
  return { view, slug, hash: url.hash, url: url.href };
};
// The name the page curtain carries for a route: a case study carries its project's
// title; Home has none, because the curtain lifts straight into its intro.
const PAGE_NAMES: Record<string,string> = { projects: 'Projects', stack: 'Stack', resources: 'Resources', more: 'About', links: 'Links', guestbook: 'Guestbook', resume: 'Résumé' };
export const curtainTitle = (route: Route, data: Partial<Portfolio> = {}) => {
  if (!route) return null;
  if (route.view === 'case') {
    const project = (data.projects || []).find((item) => projectSlug(item.title) === `project-${route.slug}`);
    return project ? project.title : PAGE_NAMES.projects;
  }
  return PAGE_NAMES[route.view] || null;
};
// Each poke gets a different face; the order loops.
const POKE_FACES = ['surprised', 'wink', 'delighted', 'doubt', 'grin'] as const;
export const pokeReaction = (count: number) => MASCOT_REACTION[POKE_FACES[(Math.max(1, Math.floor(count) || 1) - 1) % POKE_FACES.length]];
// The pixel emote that hops above his head for each face (7×7, X = ink), plus the
// swirl for when he has been poked dizzy.
export const POKE_EMOTES = {
  surprised: ['..XX...', '..XX...', '..XX...', '..XX...', '..XX...', '.......', '..XX...'],
  wink: ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '.XXXXX.', 'XX...XX', 'X.....X'],
  delighted: ['..XXXXX', '..X...X', '..X...X', '..X...X', '.XX..XX', 'XXX.XXX', '.X...X.'],
  doubt: ['.XXXX..', 'XX..XX.', '....XX.', '...XX..', '..XX...', '.......', '..XX...'],
  grin: ['...X...', '...X...', '..XXX..', 'XXXXXXX', '..XXX..', '...X...', '...X...'],
  dizzy: ['.XXXXX.', 'X.....X', 'X.XXX.X', 'X.X.X.X', 'X.X...X', 'X.XXXX.', '.X.....'],
};
export const pokeEmote = (count: number) => POKE_FACES[(Math.max(1, Math.floor(count) || 1) - 1) % POKE_FACES.length];
// Five pokes inside two seconds make him dizzy.
export const pokeDizzy = (stamps: number[], now: number) => stamps.filter((at) => now - at >= 0 && now - at <= 2000).length >= 5;
// The saved poke count, however storage hands it back.
export const pokeCount = (stored: unknown) => {
  const n = Math.floor(Number(stored));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 9999999) : 0;
};
// The shared total as the server reports it; null when it is missing or nonsense.
export const pokeTotal = (value: number) => (Number.isSafeInteger(value) && value >= 0 ? value : null);
// How many characters of a reply are written out after `elapsed` ms. Long replies
// speed up so none takes more than 4.5 s.
export const assistantTyped = (length: number, elapsed: number) => {
  const total = Math.max(0, Math.floor(length) || 0);
  if (!total) return 0;
  if (!Number.isFinite(elapsed)) return total;
  const duration = Math.min(4500, Math.max(350, total * 18));
  return Math.min(total, Math.floor((Math.max(0, elapsed) / duration) * total));
};

export const mascotIdle = (elapsed: number) => {
  const clock = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  return { direction: 4, reaction: clock % 6000 >= 5800 ? 0 : null };
};

// Dot radius for an activity level (0–4), scaled like react-github-calendar.
export const dotRadius = (level: number, cellSize: number) => {
  const clamped = Math.min(Math.max(level, 0), 4);
  return (cellSize * (0.3 + (clamped / 4) * 0.7)) / 2;
};

/* chimken — a tiny endless runner (pure logic; drawing lives in the DOM section).
   Units: px and seconds. `y` is chimken's height above the ground. */
export const CHIMKEN = {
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

export const createChimkenState = (hi = 0) => ({
  status: 'ready',
  speed: CHIMKEN.startSpeed,
  distance: 0,
  score: 0,
  hi,
  overFor: 0,
  nextSpawnIn: CHIMKEN.width * 0.8,
  chimken: { y: 0, vy: 0, onGround: true },
  obstacles: [] as (Hitbox & {kind: string})[],
  bonus: 0,
  pickups: [] as Required<Hitbox>[],
});

// Distance until the next bug: always long enough to land and jump again.
export const spawnGap = (speed: number, random = Math.random) => speed * (0.8 + random() * 0.9);

export const obstaclePool = (score: number) => CHIMKEN.unlocks
  .filter((tier) => score >= tier.at)
  .flatMap((tier) => tier.kinds);

export const spawnObstacle = (random: Random, score: number) => {
  const pool = obstaclePool(score);
  const kind = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  return { x: CHIMKEN.width, kind, ...CHIMKEN.obstacles[kind as keyof typeof CHIMKEN.obstacles] };
};

// Box overlap with a little forgiveness; `thing.y` is its height above the ground.
export const hitsObstacle = (chimken: GameState['chimken'], thing: Hitbox) => {
  const left = CHIMKEN.chimkenX + 4;
  const right = left + CHIMKEN.chimkenSize - 8;
  const bottom = chimken.y;
  const top = chimken.y + CHIMKEN.chimkenSize - 4;
  const base = thing.y || 0;
  return left < thing.x + thing.w && right > thing.x && bottom < base + thing.h - 2 && top > base + 2;
};

export const milestone = (previousScore: number, score: number) => Math.floor(score / CHIMKEN.milestoneEvery)
  > Math.floor(previousScore / CHIMKEN.milestoneEvery);

export const stepChimken = (state: GameState, dt: number, input: GameInput, random = Math.random): GameState => {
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

export const validateData = (data: Portfolio | null) => {
  if (!data || typeof data !== 'object') return ['data: missing'];
  const errors: string[] = [];
  const isText = (v: unknown) => typeof v === 'string' && v.trim() !== '';
  const isOptionalText = (v: unknown) => v === null || isText(v);
  const isOptionalUrl = (v: unknown) => v === null || safeUrl(v) !== null;
  const checkList = <T>(name: string, list: T[], check: (item: T, path: string) => void) => {
    if (!Array.isArray(list)) { errors.push(`${name}: must be an array`); return; }
    list.forEach((item, i) => check(item || {} as T, `${name}[${i}]`));
  };

  const profile = data.profile;
  if (!profile) {
    errors.push('profile: missing');
  } else {
    if (!isText(profile.email)) errors.push('profile.email: required text');
    (['github', 'linkedin'] as const).forEach((k) => {
      if (!isOptionalUrl(profile[k])) errors.push(`profile.${k}: must be an https URL or null`);
    });
    if (!isOptionalText(profile.availability)) errors.push('profile.availability: text or null');
    if (!isOptionalText(profile.discord)) errors.push('profile.discord: text or null');
    if (profile.resume != null && !safeResume(profile.resume)) errors.push('profile.resume: a ./assets/*.pdf path, an https URL, or null');
    if (!isOptionalText(profile.githubUsername)) errors.push('profile.githubUsername: text or null');
    if (profile.siteName !== undefined && !isOptionalText(profile.siteName)) errors.push('profile.siteName: text or null');
    (['discordUrl', 'tiktok', 'facebook'] as const).forEach((key) => {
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
  if (data.showcase) {
    const { additionalProjects, outsidePhotos, skills } = data.showcase;
    if (!Array.isArray(additionalProjects) || !additionalProjects.every(isText)) errors.push('showcase.additionalProjects: expected project slugs');
    if (!Array.isArray(outsidePhotos) || !outsidePhotos.every(index => Number.isInteger(index) && data.outside?.[index])) errors.push('showcase.outsidePhotos: expected photo indexes');
    if (!Array.isArray(skills) || !skills.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(isText))) errors.push('showcase.skills: expected title and description pairs');
  }
  checkList('stack', data.stack, (g, p) => {
    if (!isText(g.category)) errors.push(`${p}.category: required text`);
    checkList<(typeof g.items)[number]>(`${p}.items`, g.items, (item, ip) => {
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
      if (typeof study !== 'object' || !(['problem', 'built', 'ships', 'learned'] as const).every((key) => isOptionalText(study[key]))) {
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
    if (!isOptionalText(pr.deployment)) errors.push(`${p}.deployment: text or null`);
    if (!isOptionalText(pr.kind)) errors.push(`${p}.kind: text or null`);
    if (!Array.isArray(pr.tags)) errors.push(`${p}.tags: must be an array`);
    if (!Array.isArray(pr.cardTags) || pr.cardTags.length > 3 || new Set(pr.cardTags).size !== pr.cardTags.length
      || !pr.cardTags.every(tag => isText(tag) && Array.isArray(pr.tags) && pr.tags.includes(tag))) {
      errors.push(`${p}.cardTags: choose up to three distinct project tags`);
    }
    const links = pr.links || {};
    (['source', 'live'] as const).forEach((k) => {
      if (links[k] !== undefined && !isOptionalUrl(links[k])) errors.push(`${p}.links.${k}: https URL or null`);
    });
    if (pr.chat !== undefined && pr.chat !== null) {
      const scenes = pr.chat.scenes;
      if (!isOptionalText(pr.chat.previewScene)) errors.push(`${p}.chat.previewScene: text or null`);
      const sceneOk = (scene: Chat['scenes'][number]) => scene && Array.isArray(scene.messages) && scene.messages.length > 0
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
      const nodeOk = (node: DiagramNode) => node && isText(node.name) && (node.note === undefined || isText(node.note));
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
        if (!SHOT_PATH.test(String(pr.media?.[kind as keyof typeof pr.media]))) errors.push(`${p}.media.${kind}: a file in ./assets/projects/`);
      });
    }
  });
  checkList('certifications', data.certifications, (c, p) => {
    if (!isText(c.title) || !isText(c.issuer)) errors.push(`${p}: title and issuer required`);
    if (!CERTIFICATION_STATUSES.includes(c.status)) errors.push(`${p}.status: in-progress or completed`);
    if (!isOptionalText(c.date) || (c.status === 'completed' && !isText(c.date))) errors.push(`${p}.date: completed entries need a date; otherwise text or null`);
    ([['photo', CERTIFICATE_PHOTO_PATH], ['thumb', CERTIFICATE_PHOTO_PATH], ['logo', CERTIFICATE_LOGO_PATH]] as const).forEach(([key, pattern]) => {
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
    const study = data.more?.caseStudy;
    if (!isText(study?.label) || !Array.isArray(data.projects) || !data.projects.some(p => p?.caseStudy && p.title === study.project)) {
      errors.push('more.caseStudy: label and project with a case study required');
    }
  }
  if (data.projectsPage !== undefined) {
    if (!data.projectsPage || !isText(data.projectsPage.title) || !isText(data.projectsPage.intro)
      || !isText(data.projectsPage.caseLabel) || !isText(data.projectsPage.copyLabel)) errors.push('projectsPage: title, intro and link labels required');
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
    for (const key of ['title', 'intro', 'nameLabel', 'messageLabel', 'submitLabel', 'sending', 'notice', 'empty', 'success', 'unavailable', 'failed', 'loading', 'notesLabel', 'retryLabel', 'moreLabel'] as const) {
      if (!isText(config[key])) errors.push(`guestbook.${key}: text required`);
    }
    if (config.endpoint !== null && !assistantEndpoint(config.endpoint, 'https://example.com/')) errors.push('guestbook.endpoint: a public endpoint or null');
  }
  if (data.linksPage !== undefined) {
    const page = data.linksPage || {};
    if (!isText(page.title) || !isText(page.intro)) errors.push('linksPage: title and intro text required');
    const keys = new Set<string>();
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
      checkList<Portfolio['resources'][number]['items'][number]>(`${p}.items`, group.items, (item, name) => {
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
