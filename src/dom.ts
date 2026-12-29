import { BRAND_COLOR, imageSet } from './core.ts';

export const root = document.documentElement;
export const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
// Reading .matches in an animation frame can consume a pending change in Chrome.
// Register first so every module sees the same preference in its change handler.
let reducedMotion = motionQuery.matches;
motionQuery.addEventListener('change', event => { reducedMotion = event.matches; });
export const prefersReducedMotion = () => reducedMotion;
export const $ = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = document) => scope.querySelector<T>(selector);
export const $$ = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = document) => Array.from(scope.querySelectorAll<T>(selector));

export function must<T extends Element = HTMLElement>(selector: string, scope: ParentNode = document): T {
  const node = $<T>(selector, scope);
  if (!node) throw new Error(`Missing element: ${selector}`);
  return node;
}

export const storage = {
  get(area: 'sessionStorage' | 'localStorage', key: string) {
    try { return window[area].getItem(key); } catch { return null; }
  },
  set(area: 'sessionStorage' | 'localStorage', key: string, value: string) {
    try { window[area].setItem(key, value); } catch { /* storage blocked — keep going */ }
  },
  remove(area: 'sessionStorage' | 'localStorage', key: string) {
    try { window[area].removeItem(key); } catch { /* storage blocked — keep going */ }
  },
};

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string | null, text?: string | number | null) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
};

// Points an <img> at a data image with its pixel size (no layout shift) and, given the CSS
// width it is drawn at (`sizes`), lets the browser fetch a smaller copy. Set loading first.
export const setImage = (img: HTMLImageElement, src: string, sizes?: string) => {
  const set = imageSet(src);
  if (set) { img.width = set.width; img.height = set.height; }
  if (set?.srcset && sizes) { img.sizes = sizes; img.srcset = set.srcset; } else img.removeAttribute('srcset');
  img.src = src;
};

export const stackIconEl = (slug: string, color?: string | null) => {
  const span = el('span', 'icon icon-sm stack-brand');
  span.setAttribute('aria-hidden', 'true');
  // CSS custom properties resolve URLs relative to the bundled stylesheet.
  const icon = new URL(`./assets/icons/stack/${slug}.svg`, document.baseURI);
  span.style.setProperty('--icon', `url("${icon.href}")`);
  if (typeof color === 'string' && BRAND_COLOR.test(color)) span.style.setProperty('--brand-color', color);
  return span;
};

export const externalLink = (href: string, text: string, className = 'text-link') => {
  const a = el('a', className, text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
};

export const announce = (message: string) => {
  const region = $('.sr-status');
  if (!region) return;
  region.textContent = '';
  window.setTimeout(() => { region.textContent = message; }, 50);
};

// A module loaded on first use, once. preload loads it quietly (on hover, focus or
// approach); use reports a failure (offline, or a newer deploy replaced the file),
// which the browser keeps until a reload: clipboard shows the toast.
export const lazy = <T>(load: () => Promise<T>) => {
  let pending: Promise<T> | null = null;
  const get = () => (pending ??= load());
  return {
    preload: (run?: (module: T) => void) => { get().then(run, () => {}); },
    use: (run: (module: T) => void) => { get().then(run, () => document.dispatchEvent(new Event('portfolio:load-failed'))); },
  };
};
