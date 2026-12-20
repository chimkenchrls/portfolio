import type { Portfolio } from './types.ts';
import { clamp, manilaClock, footerFits } from './core.ts';
import { root, motionQuery, prefersReducedMotion, $, must } from './dom.ts';
import { showcase } from './home.ts';

// One scroll pass for Home and the closing panels on inner pages
export const panelStack = (() => {
  const init = (data: Portfolio) => {
    const updateHome = showcase(data);
    const closing = $('.closing');
    let queued = false;
    const update = () => {
      queued = false;
      if (root.classList.contains('is-home')) { updateHome(); return; }
      if (!closing) return;
      const h = window.innerHeight;
      const arrived = prefersReducedMotion() ? 1 : clamp((h - closing.getBoundingClientRect().top) / (0.6 * h), 0, 1);
      closing.style.scale = arrived < 1 ? String(0.9 + 0.1 * arrived) : '';
      closing.style.opacity = arrived < 1 ? String(0.2 + 0.8 * arrived) : '';
    };
    const schedule = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motionQuery.addEventListener('change', schedule);
    document.addEventListener('portfolio:navigate', schedule);
    update();
  };
  return { init };
})();

// Footer — the clock, back to the top, and the page lifting off it
export const siteFooter = (() => {
  const footer = $('.footer');
  const update = () => {
    if (!footer) return;
    // The fixed frame covers both ends of the viewport.
    const inset = parseFloat(getComputedStyle(footer).getPropertyValue('--frame-inset')) || 0;
    const height = footer.offsetHeight;
    const on = footerFits(height, window.innerHeight - 2 * inset) && !prefersReducedMotion();
    root.style.setProperty('--footer-h', `${height}px`);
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
      const main = must('#main');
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

// Home entrance — skip on input and leave direct links alone.
export const posterIntro = (() => {
  let timer: number;
  const stop = () => {
    clearTimeout(timer);
    root.classList.remove('intro-play');
    window.removeEventListener('keydown', stop);
    window.removeEventListener('pointerdown', stop);
    window.removeEventListener('wheel', stop);
  };
  const play = () => {
    if (prefersReducedMotion()) return stop();
    root.classList.add('intro-play');
    window.addEventListener('keydown', stop);
    window.addEventListener('pointerdown', stop);
    window.addEventListener('wheel', stop, { passive: true });
    timer = window.setTimeout(stop, 950);
  };
  const init = () => {
    root.setAttribute('data-intro', 'ready');
    if (root.classList.contains('intro-play')) play();
  };
  return { init, play, stop };
})();
