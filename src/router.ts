import type { Portfolio } from './types.ts';
import { type Route, scrollProgress, portfolioRoute, curtainTitle } from './core.ts';
import { root, prefersReducedMotion, $, $$, el, announce, must } from './dom.ts';
import { chatReplay } from './chat-replay.ts';
import { render } from './render.ts';
import { phoneMenu, nav } from './navigation.ts';
import { labelDecode } from './controls.ts';
import { loadPortrait } from './home.ts';
import { posterIntro } from './layout.ts';
import { guestbook } from './guestbook.ts';

// Navigation — preserve the shell and cache each main-content variant
type VisitOptions = { curtain?: boolean; replay?: boolean };
export const navigation = (() => {
  let visit: (href: string, options?: VisitOptions) => boolean = () => false;
  const init = (data: Portfolio) => {
    if (!data || !window.history || !history.pushState) return;
    const main = must('#main');
    const fragmentTarget = (hash: string) => {
      if (!hash) return null;
      let target;
      try { target = document.getElementById(decodeURIComponent(hash.slice(1))); }
      catch { return null; }
      if (!target || !main.contains(target) || !target.getClientRects().length) return null;
      // Measure the card at rest, before the scroll observer sees it.
      if (target.matches('.project.reveal')) target.classList.add('reveal-visible');
      return target;
    };
    // Scroll the card for its scroll margin, but start the tab order at its title.
    const fragmentFocus = (target: HTMLElement | null) => {
      if (target?.matches('.project')) return $('.project-open', target);
      return target?.matches('.case-title[tabindex]') ? target : null;
    };
    // Native fragment jumps can clear focus after the cards have rendered.
    const focusFragment = () => {
      if (document.activeElement !== document.body) return;
      fragmentFocus(fragmentTarget(window.location.hash))?.focus({ preventScroll: true });
    };
    if (root.matches('.view-projects, .view-case') && window.location.hash) {
      fragmentTarget(window.location.hash)?.scrollIntoView({ block: 'start', behavior: 'instant' });
      requestAnimationFrame(focusFragment);
    }
    window.addEventListener('hashchange', focusFragment);

    const positions = new Map<number, number>();
    let serial = 0;
    let current = 0;
    history.replaceState({ ...history.state, portfolioEntry: current }, '', window.location.href);
    positions.set(current, window.scrollY);
    window.addEventListener('scroll', () => positions.set(current, window.scrollY), { passive: true });

    const position = (route: Route, scroll: number | null, fallback = main) => {
      const target = fragmentTarget(route.hash);
      (fragmentFocus(target) ?? fallback).focus({ preventScroll: true });
      if (scroll !== null) window.scrollTo({ top: scroll, behavior: 'instant' });
      else if (target) target.scrollIntoView({ block: 'start', behavior: 'instant' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
    };
    let shown = portfolioRoute(window.location.href, window.location.href, data);
    const show = (route: Route, { replay = false, scroll = null, enter = true }: {replay?: boolean; scroll?: number | null; enter?: boolean} = {}) => {
      if (route.view === 'home') loadPortrait();
      const previous = shown;
      shown = route;
      // Jump within the open article without restarting media or entry animations.
      if (route.view === 'case' && route.slug === previous?.slug &&
          (route.hash === '#how-it-ships' || previous.hash === '#how-it-ships')) {
        settle();
        position(route, scroll, !route.hash ? $('.case-jump', main) ?? main : main);
        return;
      }
      const wasLit = nav.lit();
      document.dispatchEvent(new Event('portfolio:navigate'));
      $$<HTMLDialogElement>('dialog[open]').forEach((dialog) => dialog.close());
      $$<HTMLVideoElement>('video', main).forEach((video) => video.pause());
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
      position(route, scroll);
      announce(document.title);
      const intro = replay && route.view === 'home' && !route.hash;
      if (intro) posterIntro.play();
      // The highlight slides to the new link and the new page rises in, unless Home's intro replays.
      nav.slideFrom(wasLit);
      settle();
      if (enter && !root.classList.contains('intro-play')) arrive();
    };
    // The new page's blocks in view rise 14px out of a soft blur, one after another
    // (70ms apart, at most four). Reduced motion: a short fade, nothing moves.
    let entering: Animation[] = [];
    const settle = () => { entering.forEach((animation) => animation.cancel()); entering = []; };
    const open = (node: Element) => (getComputedStyle(node).display === 'contents' ? [...node.children] : [node]);
    // A block taller than the screen (a whole page in one section) staggers its own parts instead.
    const split = (node: Element) => (node.getBoundingClientRect().height > window.innerHeight && node.children.length > 1 ? [...node.children].flatMap(open) : [node]);
    const blocks = () => $$(':scope > *', main)
      .flatMap(open)
      .flatMap(split)
      .filter((node) => {
        if (node.matches('.showcase > header') || !node.getClientRects().length) return false;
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
    // the new page rises in. The first page change plays it in full (about 1.6s); later
    // ones pour in, hold the name and lift in under 0.6s, the name riding out with the
    // panel; going Home lifts straight into the intro, with no name.
    let poured = 0;
    let curtain: {panel:HTMLElement;finish:VoidFunction} | null = null;
    const pour = (route: Route, commit: VoidFunction) => {
      if (route.view === 'home') loadPortrait();
      const home = route.view === 'home' && !route.hash;
      const glide = 'cubic-bezier(0.65, 0, 0.35, 1)';
      const out = 'cubic-bezier(0.22, 1, 0.36, 1)';
      // ms. Repeat: letters in by 60 + 120 + 200 = 380, when the lift starts (240 + 140).
      const t = poured++
        ? { cover: 240, home: 200, inAt: 60, inStep: 10, inSpan: 120, inFor: 200, outAt: 0, outStep: 0, outFor: 0, lift: 140, liftFor: 200, pour: out, rise: out }
        : { cover: 560, home: 440, inAt: 300, inStep: 32, inSpan: Infinity, inFor: 520, outAt: 400, outStep: 24, outFor: 420, lift: 460, liftFor: 600, pour: glide, rise: glide };
      const panel = el('div', 'page-curtain');
      panel.setAttribute('aria-hidden', 'true');
      const letters: HTMLElement[] = [];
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
      must('.frame').append(panel);
      const running: Animation[] = [];
      const timers: number[] = [];
      const go = (node: HTMLElement, frames: Keyframe[], delay: number, duration: number, easing: string) => {
        const animation = node.animate(frames, { delay, duration, easing, fill: 'both' });
        running.push(animation);
        return animation;
      };
      const later = (fn: VoidFunction, ms: number) => timers.push(window.setTimeout(fn, ms));
      const cover = home ? t.home : t.cover;
      go(panel, [{ translate: '0 -100%' }, { translate: '0 0' }], 0, cover, t.pour);
      // No fade: the footer waits behind the page, and a see-through page would show it.
      const sink = go(main, [{ translate: '0 0' }, { translate: '0 24px' }], 0, cover, t.pour);
      letters.forEach((letter, i) => go(letter, [{ translate: '0 110%' }, { translate: '0 0' }], t.inAt + Math.min(i * t.inStep, t.inSpan), t.inFor, out));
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
        const lift = home ? 0 : t.lift;
        if (t.outFor) letters.forEach((letter, i) => go(letter, [{ translate: '0 0' }, { translate: '0 -110%' }], t.outAt + i * t.outStep, t.outFor, glide));
        go(panel, [{ translate: '0 0' }, { translate: '0 -100%' }], lift, t.liftFor, t.rise).finished.then(done, () => {});
        if (!home) later(arrive, lift);
      }, cover);
      // A click mid-curtain jumps to the end: the page it was heading to, with no curtain.
      curtain = { panel, finish: () => { if (!swapped) swap(); done(); } };
    };
    visit = (href, options: VisitOptions = {}) => {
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
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      // The shared header is inside main. Focus the visible page heading so
      // the next Tab lands in the page content, past the navigation.
      if (link.matches('.skip-link')) {
        const heading = $$('h1', main).find(node => node.getClientRects().length);
        if (heading) {
          event.preventDefault();
          heading.tabIndex = -1;
          heading.focus();
          return;
        }
      }
      if (!portfolioRoute(link.href, window.location.href, data)) return;
      event.preventDefault();
      visit(link.href, { replay: link.matches('[data-notch="home"]'), curtain: true });
    });
    // Back and forward stay instant, as people expect.
    window.addEventListener('popstate', (event) => {
      if (curtain) curtain.finish();
      const route = portfolioRoute(window.location.href, window.location.href, data);
      if (!route) return;
      const known = Number.isInteger(event.state && event.state.portfolioEntry);
      current = known ? event.state.portfolioEntry : ++serial;
      // A native fragment jump measures its target after popstate. Keep it still.
      const projectJump = !known && route.view === 'projects' && route.hash.startsWith('#project-');
      show(route, { scroll: positions.get(current), enter: !projectJump });
    });
  };
  return { init, go: (href: string, options?: VisitOptions) => visit(href, options) };
})();

// Scroll aids — reading-progress line

export const scrollAids = (() => {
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
