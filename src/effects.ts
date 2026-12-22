import { CHIMKEN_SPRITE, CHIMKEN_INK, skyStars, skyPosition, skyAlpha } from './core.ts';
import { root, motionQuery, prefersReducedMotion, $, $$ } from './dom.ts';

// chimken art — the footer's Play chimken button shows the full sprite

export const chimkenArt = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // One <rect> per run of same-coloured pixels.
  const spriteSvg = (rows: string[]) => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${rows[0].length} ${rows.length}`);
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    rows.forEach((row, y) => {
      for (const run of row.matchAll(/([^.])\1*/g)) {
        const rect = document.createElementNS(SVG_NS, 'rect');
        rect.setAttribute('x', String(run.index));
        rect.setAttribute('y', String(y));
        rect.setAttribute('width', String(run[0].length));
        rect.setAttribute('height', '1');
        if (CHIMKEN_INK[run[1]]) rect.style.fill = `var(${CHIMKEN_INK[run[1]]})`;
        svg.append(rect);
      }
    });
    return svg;
  };

  const init = () => {
    // The Play chimken button shows the real chimken instead of the one-colour icon.
    $$('.game-trigger .icon-chimken').forEach((icon) => {
      const art = spriteSvg(CHIMKEN_SPRITE);
      art.classList.add('chimken-art');
      icon.replaceWith(art);
    });
  };

  return { init };
})();

// Night sky — a slow pixel starfield behind the page (dark theme only)
export const nightSky = (() => {
  const init = () => {
    const canvas = $<HTMLCanvasElement>('.sky');
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!canvas || !ctx) return;
    const started = performance.now();
    let stars: ReturnType<typeof skyStars> = [];
    let width = 0;
    let height = 0;
    let ink = '#ececee';
    let frame = 0;
    let drawn = 0;
    let resizing = 0;
    let shot: {at:number;x:number;y:number} | null = null;
    let nextShot = started + 8000;
    const dark = () => root.getAttribute('data-theme') === 'dark';

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      stars = skyStars(width, height);
    };
    // A pixel shooting star: a 2px head and a fading trail, about once every half minute.
    const shoot = (now: number) => {
      if (!shot && now >= nextShot) {
        shot = { at: now, x: width * (0.35 + Math.random() * 0.6), y: height * Math.random() * 0.35 };
        nextShot = now + 22000 + Math.random() * 24000;
      }
      if (!shot) return;
      const age = (now - shot.at) / 1000;
      if (age > 0.9) { shot = null; return; }
      for (let i = 0; i < 12; i++) {
        const t = age - i * 0.012;
        if (t < 0) break;
        ctx.globalAlpha = (1 - age / 0.9) * (1 - i / 12) * 0.9;
        ctx.fillRect(Math.floor(shot.x - t * 520), Math.floor(shot.y + t * 230), 2, 2);
      }
    };
    const draw = (now: number) => {
      const moving = !prefersReducedMotion();
      const seconds = moving ? (now - started) / 1000 : 0;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = ink;
      stars.forEach((star) => {
        const at = skyPosition(star, width, height, seconds, moving ? window.scrollY : 0);
        ctx.globalAlpha = skyAlpha(star, seconds);
        ctx.fillRect(at.x, at.y, star.size, star.size);
      });
      if (moving) shoot(now);
      ctx.globalAlpha = 1;
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - drawn < 33) return; // ~30 frames a second is plenty for a slow drift
      drawn = now;
      draw(now);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      canvas.hidden = !dark();
      if (!dark()) return;
      ink = getComputedStyle(root).getPropertyValue('--fg').trim() || ink;
      draw(performance.now());
      if (!prefersReducedMotion() && !document.hidden) frame = requestAnimationFrame(loop);
    };

    resize();
    sync();
    window.addEventListener('resize', () => {
      cancelAnimationFrame(resizing);
      resizing = requestAnimationFrame(() => { resize(); sync(); });
    });
    document.addEventListener('visibilitychange', sync);
    motionQuery.addEventListener('change', sync);
    if (typeof MutationObserver === 'function') new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  };
  return { init };
})();
