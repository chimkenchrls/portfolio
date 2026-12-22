import type { Portfolio, Turn, Pose } from './types.ts';
import { mascotDirection, assistantEndpoint, assistantHistory, MASCOT_REACTION, assistantPose, pokeReaction, POKE_EMOTES, pokeEmote, pokeDizzy, pokeCount, pokeTotal, assistantTyped, mascotIdle } from './core.ts';
import { motionQuery, prefersReducedMotion, $, $$, storage, el, must } from './dom.ts';
import { phoneMenu } from './navigation.ts';

// Portfolio assistant — floating character, private Gemini connection
export const portfolioAssistant = (() => {
  // Only the navigation sprite participates in the poster entrance.
  let greet: (gaze: 'down' | 'blink' | 'front' | null) => void = () => {};
  const init = (data: Portfolio) => {
    const config = data && data.assistant;
    // CK in the notch: he blinks, idles and looks around; a click on him goes home, or opens the phone menu (phoneMenu).
    const launcher = $('.notch-ck');
    const dialog = $<HTMLDialogElement>('.assistant-dialog');
    if (!config || !launcher || !dialog || typeof dialog.showModal !== 'function') return;
    const form = must<HTMLFormElement>('.assistant-form', dialog);
    const input = must<HTMLTextAreaElement>('#assistant-input', dialog);
    const sendButton = must<HTMLButtonElement>('.assistant-send', dialog);
    const scene = must('.assistant-scene', dialog);
    const log = must('.assistant-log', dialog);
    const speech = must('.assistant-speech', dialog);
    const say = must('.assistant-say', dialog);
    const dots = must('.assistant-dots', dialog);
    const status = must('.assistant-status', dialog);
    const suggestions = must('.assistant-suggestions', dialog);
    const recovery = must('.assistant-recovery', dialog);
    const character = must('.assistant-character', dialog);
    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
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
    let opener = launcher;
    let pokes = pokeCount(storage.get('localStorage', 'ck-pokes'));
    let pokeFace: number | null = null;
    let pokeUntil = 0;
    const reactions = new Image();
    // Resolved by Vite to the same fingerprinted file the stylesheet uses, so it downloads once.
    reactions.src = new URL('../assets/mascot/mini-ck-reactions.webp', import.meta.url).href;
    let history: Turn[] = [];
    let busy = false;
    let lastQuestion: string | null = null;
    let controller: AbortController | null = null;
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
    let typing: {at:number;frame:number} | null = null;
    let greeted = false;

    must('#assistant-title', dialog).textContent = config.title;
    must('.assistant-speaker', dialog).textContent = config.name;
    must<HTMLAnchorElement>('.assistant-email', dialog).href = `mailto:${data.profile.email}`;
    say.textContent = spoken;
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

    // Earlier turns scroll up above the speech bubble as a quieter transcript.
    const archive = (role: string, text: string) => {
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
    const speak = (text: string, type = false) => {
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
    const setBusy = (value: boolean) => {
      busy = value;
      form.setAttribute('aria-busy', String(value));
      $$<HTMLButtonElement>('.assistant-suggestion', suggestions).forEach((button) => { button.disabled = value; });
      must<HTMLButtonElement>('.assistant-retry', dialog).disabled = value;
      updateInput();
    };
    const showError = (text: string) => {
      spokenIsReply = false;
      speak(text);
      status.textContent = text;
      recovery.hidden = false;
      setMood('error');
      toBottom();
    };
    const submit = async (question: string, retry = false) => {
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
      } catch (caught) {
        const error = caught instanceof Error ? caught : new Error();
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
    must<HTMLButtonElement>('.assistant-retry', dialog).addEventListener('click', () => { if (lastQuestion) submit(lastQuestion, true); });
    // A tap on the bubble skips the typing and shows the whole answer.
    speech.addEventListener('click', finishTyping);
    const fitViewport = () => {
      if (!dialog.open || !window.visualViewport) return;
      dialog.style.setProperty('--assistant-height', `${window.visualViewport.height}px`);
      // Phones: the sheet sits on the bottom of what is visible, so above the keyboard.
      dialog.style.setProperty('--assistant-bottom', `${Math.max(0, window.innerHeight - window.visualViewport.offsetTop - window.visualViewport.height)}px`);
      dialog.classList.toggle('is-compact', window.visualViewport.height < 540);
    };
    const open = (from: HTMLElement) => {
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
    must('.assistant-close', dialog).addEventListener('click', () => dialog.close());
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
    motionQuery.addEventListener('change', () => { finishTyping(); syncMotion(); });
    window.visualViewport?.addEventListener('resize', fitViewport);
    window.visualViewport?.addEventListener('scroll', fitViewport);
    syncMotion();
  };
  return { init, get greet() { return greet; } };
})();
