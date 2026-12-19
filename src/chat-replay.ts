import type { Chat, ChatMessage } from './types.ts';
import { SHOT_PATH, ICON_NAME, chatTokens, chatScript } from './core.ts';
import { prefersReducedMotion, $$, el, must } from './dom.ts';

// Chat replay — plays a project's real conversation into its chat window

export const chatReplay = (() => {
  const pending: [HTMLElement, Chat][] = [];
  const LINE_MS = 320; // the real bot streams its replies; long ones arrive line by line

  const messageEl = (message: ChatMessage, chat: Chat) => {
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

  const start = (box: HTMLElement, chat: Chat) => {
    const log = must('.chat-log', box);
    const toggle = must<HTMLButtonElement>('.chat-toggle', box);
    const sceneLabel = must('.chat-scene', box);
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
    let unfinished: HTMLElement | null = null; // the message currently streaming in, if any

    const wait = (fn: VoidFunction, ms: number) => { timer = window.setTimeout(fn, ms); };
    const toBottom = () => { log.scrollTop = log.scrollHeight; };

    const reveal = (row: HTMLElement, done: VoidFunction) => {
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
    register: (box: HTMLElement, chat: Chat) => pending.push([box, chat]),
    init: () => { pending.splice(0).forEach(([box, chat]) => start(box, chat)); },
  };
})();
