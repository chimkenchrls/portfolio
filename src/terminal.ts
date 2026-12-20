import type { Portfolio, TerminalLine, TerminalAction } from './types.ts';
import { TERMINAL_PROMPT, manilaClock, runCommand, completeCommand, historyStep } from './core.ts';
import { prefersReducedMotion, $, $$, el, must } from './dom.ts';
import { theme, nav } from './navigation.ts';
import { game } from './game.ts';
import { navigation } from './router.ts';

// Get in touch — terminal UI over the pure runCommand interpreter

export const terminal = (() => {
  const init = (data: Portfolio) => {
    const box = $('.terminal');
    if (!box) return;
    const screen = must('.terminal-screen', box);
    const form = must<HTMLFormElement>('.terminal-form', box);
    const input = must<HTMLInputElement>('.terminal-input', box);
    const textOf = (selector: string) => {
      const node = $(selector);
      return node ? node.textContent.replace(/\s+/g, ' ').trim() : '';
    };
    const history: string[] = [];
    const context = {
      data: data || {},
      history, // live reference, so `history` always sees the latest
      identity: {
        name: data?.profile?.name || textOf('#hero-name'),
        title: data.profile?.title || textOf('#home .role'),
        location: data.profile?.location,
        status: box.dataset.status || null,
        bio: [data.profile?.bio || textOf('#about .bio p')].filter(Boolean),
      },
    };
    let cursor = 0;
    input.setAttribute('autocorrect', 'off');

    // Every line is built with textContent — typed input is never parsed as HTML.
    const promptEl = () => el('span', 'terminal-ps1', TERMINAL_PROMPT.symbol);

    const lineEl = (line: TerminalLine) => {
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
        // Command output links to Home sections, outside the About view.
        body.href = `./#${line.jump}`;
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
    const artEl = (group: TerminalLine[]) => {
      const block = el('div', 'terminal-art');
      const picture = el('pre', 'terminal-art-pic', group.map((line) => line.label).join('\n').replace(/\s+$/, ''));
      picture.setAttribute('aria-hidden', 'true');
      const info = el('div', 'terminal-art-info');
      group.filter((line) => line.text).forEach((line) => info.append(el('p', 'terminal-line', line.text)));
      block.append(picture, info);
      return block;
    };

    const print = (lines: TerminalLine[]) => {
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

    const perform = async (action: TerminalAction | undefined) => {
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
    let run: (value: string, options?: {record?: boolean}) => void = () => {};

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
      chip.addEventListener('click', () => run(chip.dataset.command ?? ''));
    });

    // Clicking the screen focuses the prompt — mouse only, so phones don't pop the keyboard.
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    screen.addEventListener('click', (event) => {
      if (!finePointer.matches || (event.target as Element).closest<HTMLElement>('a, button')) return;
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
