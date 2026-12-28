import type { Portfolio } from './types.ts';
import { TERMINAL_PROMPT } from './core.ts';
import { prefersReducedMotion, $, el, must, lazy } from './dom.ts';

// Get in touch — the About page terminal. Its session (terminal-session.ts) loads as
// the terminal nears the screen or is first pointed at, focused or used; a command
// sent before then runs once it has loaded.

export const terminal = (() => {
  const init = (data: Portfolio) => {
    const box = $('.terminal');
    if (!box) return;
    // A bare prompt in place of the no-JS contact lines: the intro types `contact` once on
    // screen. Reduced motion has no intro, so those lines stay until the session prints them.
    if (!prefersReducedMotion()) {
      const prompt = el('p', 'terminal-line is-cmd');
      prompt.append(el('span', 'terminal-ps1', TERMINAL_PROMPT.symbol));
      must('.terminal-screen', box).replaceChildren(prompt);
    }
    const session = lazy(() => import('./terminal-session.ts'));
    let ready = false;
    const start = (module: typeof import('./terminal-session.ts')) => {
      if (!ready) { ready = true; module.start(box, data); }
    };
    const warm = () => { if (!ready) session.preload(start); };
    const begin = (then: VoidFunction) => session.use((module) => { start(module); then(); });
    box.addEventListener('submit', (event) => {
      if (ready) return;
      event.preventDefault();
      begin(() => (event.target as HTMLFormElement).requestSubmit());
    });
    document.addEventListener('click', (event) => {
      const chip = !ready && (event.target as Element).closest<HTMLElement>('.terminal-chip');
      if (chip) begin(() => chip.click());
    });
    ['pointerover', 'focusin'].forEach((type) => box.addEventListener(type, warm, { once: true }));
    if (!('IntersectionObserver' in window)) { warm(); return; }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      warm();
    }, { rootMargin: '50% 0px' });
    observer.observe(box);
  };

  return { init };
})();
