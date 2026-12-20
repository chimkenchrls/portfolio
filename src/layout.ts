import type { Portfolio } from './types.ts';
import { clamp, manilaClock, footerFits, posterTimeline } from './core.ts';
import { root, motionQuery, prefersReducedMotion, $, must } from './dom.ts';
import { showcase } from './home.ts';
import { portfolioAssistant } from './assistant.ts';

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
  let frame = 0;
  let silver: ((amount: number | null) => void) | undefined;
  const stop = () => {
    if (!root.classList.contains('intro-play')) return;
    cancelAnimationFrame(frame);
    root.classList.remove('intro-play');
    silver?.(null);
    portfolioAssistant.greet(null);
    window.removeEventListener('keydown', stop);
    window.removeEventListener('pointerdown', stop);
    window.removeEventListener('wheel', stop);
    window.removeEventListener('scroll', onScroll);
    motionQuery.removeEventListener('change', stop);
  };
  const onScroll = () => { if (window.scrollY > 0) stop(); };
  const play = () => {
    if (prefersReducedMotion()) return stop();
    root.classList.add('intro-play');
    window.addEventListener('keydown', stop);
    window.addEventListener('pointerdown', stop);
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    motionQuery.addEventListener('change', stop);

    // The CSS entrance can start before the module loads. Join it in progress.
    const entrance = $('.portrait')?.getAnimations().find(a => a instanceof CSSAnimation && a.animationName === 'portrait-in');
    const start = performance.now();
    let previous: ReturnType<typeof posterTimeline> | undefined;
    const update = (now: number) => {
      const state = posterTimeline(now - Number(entrance?.startTime ?? start));
      if (state.done) return stop();
      if (previous?.silver !== state.silver) silver?.(state.silver);
      if (previous?.gaze !== state.gaze) portfolioAssistant.greet(state.gaze);
      previous = state;
      frame = requestAnimationFrame(update);
    };
    update(start);
  };
  const init = (paint: typeof silver) => {
    silver = paint;
    root.setAttribute('data-intro', 'ready');
    if (root.classList.contains('intro-play')) play();
  };
  return { init, play, stop };
})();
