import type { Portfolio, Pose } from './types.ts';
import { mascotDirection, assistantEndpoint, MASCOT_REACTION, assistantPose, pokeReaction, POKE_EMOTES, pokeEmote, pokeDizzy, pokeCount, pokeTotal, mascotIdle } from './core.ts';
import { motionQuery, prefersReducedMotion, $, $$, storage, el, must, lazy } from './dom.ts';

// Portfolio assistant — CK, the floating character, and his pokes; the chat
// with him (assistant-dialog.ts, the private Gemini connection) loads on first use.
export const portfolioAssistant = (() => {
  // Only the navigation sprite participates in the poster entrance.
  let greet: (gaze: 'down' | 'blink' | 'front' | null) => void = () => {};
  const init = (data: Portfolio) => {
    const config = data && data.assistant;
    // CK in the notch: he blinks, idles and looks around; a click on him goes home, or opens the phone menu (phoneMenu).
    const launcher = $('.notch-ck');
    const dialog = $<HTMLDialogElement>('.assistant-dialog');
    if (!config || !launcher || !dialog || typeof dialog.showModal !== 'function') return;
    const character = must('.assistant-character', dialog);
    const sprites = [must('.assistant-sprite', launcher), must('.assistant-sprite', character)];
    const poke = $('.poke');
    const pokeButton = must<HTMLButtonElement>('.poke-button');
    const pokeValue = must('.poke-value');
    const pokeSprite = pokeButton && $('.assistant-sprite', pokeButton);
    // The phone menu's CK, on his stage: the same pokes, the same count.
    const menuPoke = $<HTMLButtonElement>('.phone-menu-poke');
    const menuSprite = menuPoke && $('.assistant-sprite', menuPoke);
    const aboutPoke = $<HTMLButtonElement>('.about-poke');
    const aboutSprite = aboutPoke && $('.assistant-sprite', aboutPoke);
    let aboutDirection = 4;
    let pokes = pokeCount(storage.get('localStorage', 'ck-pokes'));
    let pokeFace: number | null = null;
    let pokeUntil = 0;
    const reactions = new Image();
    // Resolved by Vite to the same fingerprinted file the stylesheet uses, so it downloads once.
    reactions.src = new URL('../assets/mascot/mini-ck-reactions.webp', import.meta.url).href;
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

    document.body.classList.add('has-assistant');

    const still = () => prefersReducedMotion();
    const show = (sprite: HTMLElement, pose: Pose) => {
      const cell = pose.reaction === null ? pose.direction : pose.reaction;
      sprite.classList.toggle('is-reacting', pose.reaction !== null);
      sprite.style.backgroundPosition = `${(cell % 3) * 50}% ${Math.floor(cell / 3) * 50}%`;
    };
    let introPose: Pose | null = null;
    const paint = () => {
      const now = performance.now();
      let pose: Pose | null = dialog.open ? assistantPose(mood.name, now - mood.at, still()) : null;
      if (!pose) {
        if (still()) pose = { direction: 4, reaction: null };
        else if (phone.matches && now - scrollAt < 700 && scrollAt > pointerAt + 150) pose = { direction: scrollDirection, reaction: null };
        else if (now - pointerAt < 1800) pose = { direction, reaction: null };
        else if (dialog.open && now - activeAt > 40000) pose = { direction: 4, reaction: MASCOT_REACTION.sleepy };
        else pose = mascotIdle(now);
      }
      const poked = now < pokeUntil ? { direction: 4, reaction: pokeFace } : null;
      const sprite = sprites[dialog.open ? 1 : 0];
      show(sprite, (!dialog.open && (introPose || poked)) || pose);
      // The footer's poke CK idles like the launcher, rests while the chat is open,
      // and pulls a face for a moment after each poke.
      if (pokeSprite) show(pokeSprite, poked || (dialog.open ? { direction: 4, reaction: null } : pose));
      if (menuSprite) show(menuSprite, poked || pose);
      if (aboutSprite) {
        const looking = !still() && now - pointerAt < 1800 && !dialog.open && scrollAt <= pointerAt + 150;
        show(aboutSprite, poked || (looking ? { direction: aboutDirection, reaction: null } : pose));
      }
    };
    greet = (gaze) => {
      introPose = gaze && {
        direction: gaze === 'down' ? 7 : 4,
        reaction: gaze === 'blink' ? MASCOT_REACTION.blink : null,
      };
      paint();
    };
    const setMood = (name: string) => {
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
    // A poke squashes him down and he springs back; too many too fast and he sways.
    const squash = [{ scale: '1 1' }, { scale: '1.14 0.82', offset: 0.22 }, { scale: '0.95 1.08', offset: 0.55 }, { scale: '1 1' }];
    const sway = [0, -4, 4, -3, 3, -2, 2, 0].map((x) => ({ translate: `${x}px 0`, rotate: `${x * 1.5}deg` }));
    const spring = { duration: 380, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' };
    const DIZZY_MS = 1600;
    let recent: number[] = [];
    let dizzyUntil = 0;
    // A small pixel drawing: one <rect> per run of ink, in the current text colour.
    const pixelIcon = (rows: string[]) => {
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
    const showEmote = (host: HTMLElement, name: keyof typeof POKE_EMOTES, hold: number) => {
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
    let total: number | null = null;
    let unsent = 0;
    let flushTimer = 0;
    const shownPokes = () => pokeEndpoint && total === null ? '—' : (total === null ? pokes : total).toLocaleString('en-US');
    const showPokes = () => {
      $$('.poke-value').forEach((value) => { value.textContent = shownPokes(); });
      if (pokeLabel) pokeLabel.textContent = pokeEndpoint ? 'Total pokes' : 'Your pokes';
    };
    const pokeRequest = (options: RequestInit) => fetch(pokeEndpoint!, { credentials: 'omit', ...options })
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
    const pokeOnce = (sprite: HTMLElement, host: HTMLElement) => {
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
    const reel = (sprite: HTMLElement, host: HTMLElement, now: number) => {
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
    // The chat itself (assistant-dialog.ts) loads on the first click, or on hover or focus.
    const chat = lazy(() => import('./assistant-dialog.ts'));
    let open: ((from: HTMLElement) => void) | null = null;
    const host = {
      config, email: data.profile.email, dialog, launcher, character, setMood, syncMotion,
      touch: () => { activeAt = performance.now(); },
      rest: () => { direction = 4; pointerAt = -Infinity; syncMotion(); },
    };
    const warm = () => chat.preload();
    $$('[data-chat]').forEach((button) => {
      button.addEventListener('click', () => chat.use((module) => { open ??= module.create(host); open(button); }));
      button.addEventListener('pointerenter', warm, { once: true });
      button.addEventListener('focus', warm, { once: true });
    });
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
    if (aboutSprite) {
      const hint = must('.poke-hint span', aboutPoke);
      const prompt = hint.textContent;
      const feedback = must('.poke-feedback');
      let hintTimer: number;
      aboutPoke.disabled = false;
      aboutPoke.addEventListener('click', () => {
        if (!pokeOnce(aboutSprite, aboutPoke)) return;
        const count = shownPokes();
        const message = count === '—' ? '+1 poke' : count + (count === '1' ? ' poke' : ' pokes');
        hint.textContent = message;
        feedback.textContent = 'CK poked. ' + message;
        clearTimeout(hintTimer);
        hintTimer = window.setTimeout(() => {
          hint.textContent = prompt;
          feedback.textContent = '';
        }, 2000);
      });
    }
    // He looks at the cursor, and on touch screens at every tap and drag.
    const lookAt = (x: number, y: number, finger = false) => {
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
        if (aboutPoke && !dialog.open) {
          const face = aboutPoke.getBoundingClientRect();
          if (face.bottom > 0 && face.top < innerHeight) {
            aboutDirection = mascotDirection(x - face.left - face.width / 2, y - face.top - face.height / 2, aboutDirection);
          }
        }
        pointerAt = performance.now();
        activeAt = pointerAt;
        paint();
      });
    };
    // Browsers send a pointermove when the page scrolls under a still cursor; that is not a look.
    let lastPointer = '';
    const lookAtPointer = (event: PointerEvent) => {
      const at = `${event.clientX},${event.clientY}`;
      if (event.type === 'pointermove' && at === lastPointer) return;
      lastPointer = at;
      lookAt(event.clientX, event.clientY, event.pointerType === 'touch');
    };
    window.addEventListener('pointermove', lookAtPointer, { passive: true });
    window.addEventListener('pointerdown', lookAtPointer, { passive: true });
    // A scrolling finger stops sending pointer events, but still sends touch moves,
    // so he keeps following it for the whole swipe.
    const lookAtTouch = (event: TouchEvent) => {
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
    motionQuery.addEventListener('change', syncMotion);
    syncMotion();
  };
  return { init, get greet() { return greet; } };
})();
