import type { Portfolio, Rival } from './types.ts';
import { CHIMKEN_SPRITE, CHIMKEN_WALK_B, CHIMKEN_AIR, CHIMKEN_INK, gameOverSummary, scoreRow, passedRival, bragText, spawnSparks, stepSparks, chimkenView, buildSky, skyOffset, starAlpha, CHIMKEN, createChimkenState, milestone, stepChimken } from './core.ts';
import { root, prefersReducedMotion, $, $$, storage, el, announce, must } from './dom.ts';
import { phoneMenu } from './navigation.ts';

// chimken — Alt+K mini game drawn over the pure engine in section 1

export const game = (() => {
  const dialog = $<HTMLDialogElement>('.game');
  const canvas = $<HTMLCanvasElement>('.game-canvas');
  const scoreEl = must('.game-score');
  const closeButton = must('.game-close');
  const ctx = canvas?.getContext('2d');
  if (!ctx || !canvas || !dialog) return { init() {}, open() {}, close() {} };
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
  let returnFocus: HTMLElement | null = null;
  let view = chimkenView(CHIMKEN.width, CHIMKEN.height);
  const bragButton = must<HTMLButtonElement>('.game-brag');
  const CROWN_KEY = 'chimken-crown';
  let rival: Rival | null = null;
  let crowned = false;
  let newlyCrowned = false;
  let crownedThisRun = false;
  let sparks: ReturnType<typeof spawnSparks> = [];
  let flashUntil = 0;
  let cornPopUntil = 0;
  let milestoneTimer = 0;
  let sky: ReturnType<typeof buildSky>;
  let clock = 0;

  const pad = (n: number) => String(n).padStart(5, '0');
  const token = (name: string) => getComputedStyle(root).getPropertyValue(name).trim();

  // Same seed every time so the sky layout is stable between opens.
  const seededRandom = (seed: number) => () => {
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
  const drawSprite = (rows: string[], x: number, bottom: number, ink?: Record<string, string>) => {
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
  const drawPlate = (top: number, bottom: number, width: number) => {
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = token('--bg');
    ctx.fillRect(Math.round((view.width - width) / 2), Math.round(top), Math.round(width), Math.round(bottom - top));
    ctx.globalAlpha = 1;
  };

  const drawText = (text: string, y: number, font: string, fill: string) => {
    ctx.font = font;
    ctx.fillStyle = fill;
    ctx.textAlign = 'center';
    ctx.fillText(text, view.width / 2, y);
  };

  // Wraps a drifting x back to the right edge once it leaves on the left.
  const drift = (x: number, factor: number, travel: number, margin: number) => {
    const span = view.width + margin * 2;
    return ((((x + margin - travel * factor) % span) + span) % span) - margin;
  };

  const drawSky = (fg: string, muted: string) => {
    const dark = root.getAttribute('data-theme') === 'dark';
    const reduced = prefersReducedMotion();
    const travel = reduced ? 0 : state.distance;
    const bottomOf = (body: {y:number}, rows: string[]) => body.y + rows.length * PIXEL;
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
    const ink: Record<string,string> = {};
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
      drawText(hint ?? '', mid + 36, mono, muted);
    }

    const score = `${pad(state.score)}  HI ${pad(state.hi)}`;
    if (score !== shownScore) { scoreEl.textContent = score; shownScore = score; }
  };

  const frame = (now: number) => {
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
      if (summary.beat && rival) {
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
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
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
  const isJumpKey = (event: KeyboardEvent) => event.key === ' ' || event.key === 'ArrowUp' || event.code === 'Space';

  const init = (data: Portfolio) => {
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
