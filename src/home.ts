import type { Portfolio } from './types.ts';
import { SHOT_PATH, clamp, safeUrl, isTypingTarget, joinParts, featuredProjects, projectLink, galleryFrame, galleryStop } from './core.ts';
import { root, motionQuery, prefersReducedMotion, $, $$, el, must, setImage } from './dom.ts';

// Home — chrome portrait, photos, pixel diagrams and project gallery
// Direct visits preload in the head. On an in-place visit start the same
// requests while the curtain closes, before the portrait becomes visible.
export const loadPortrait = () => {
  const noise = must<SVGFEImageElement>('#silver-burn feImage');
  if (noise.hasAttribute('href')) return;
  document.head.append(must<HTMLTemplateElement>('#portrait-preloads').content);
  noise.setAttribute('href', must<HTMLLinkElement>('#burn-noise').href);
};

// Click to keep the silver finish. The noise threshold travels from no
// silver to full coverage and reverses from the current frame on repeat clicks.
export const posterChrome = () => {
  const button = $<HTMLButtonElement>('#home .portrait');
  if (!button) return;
  if (root.classList.contains('is-home')) loadPortrait();
  const portrait = button;
  const lens = must('.chrome', portrait);
  const cut = $<SVGFEFuncAElement>('.silver-cut');
  const silver = () => portrait.getAttribute('aria-pressed') === 'true';
  let frame = 0;
  let level = 0;
  let waitForExit = false;
  let skipTap = false;

  function paintSilver(amount: number) {
    if (!cut) return;
    const slope = cut.slope.baseVal;
    cut.setAttribute('intercept', String((slope + 1) * amount - slope));
  }

  function clearLens() {
    lens.style.removeProperty('--lens-radius');
    portrait.classList.remove('using-lens');
  }
  function settle() {
    cancelAnimationFrame(frame);
    frame = 0;
    level = silver() ? 1 : 0;
    portrait.classList.remove('is-switching');
  }
  function toggle(event: PointerEvent) {
    if (skipTap && event.detail) {
      skipTap = false;
      return;
    }
    const target = silver() ? 0 : 1;
    waitForExit = event.pointerType !== 'touch' && portrait.matches(':hover');
    clearLens();
    portrait.setAttribute('aria-pressed', String(target === 1));
    portrait.title = target ? 'Switch to color' : 'Switch to silver';
    if (!cut || prefersReducedMotion() || level === target) return settle();

    cancelAnimationFrame(frame);
    const from = level;
    const start = performance.now();
    const duration = 850 * Math.abs(target - from);
    const paint = (now: number) => {
      const t = clamp((now - start) / duration, 0, 1);
      level = from + (target - from) * (1 - (1 - t) ** 2);
      paintSilver(level);
      if (t < 1) frame = requestAnimationFrame(paint);
      else settle();
    };
    portrait.classList.add('is-switching');
    paint(start);
  }
  // This runs before the window's pointerdown handler dismisses the intro.
  portrait.addEventListener('pointerdown', () => { skipTap = root.classList.contains('intro-play'); });
  portrait.addEventListener('click', toggle);
  portrait.addEventListener('pointermove', event => {
    if (waitForExit || frame || silver() || prefersReducedMotion() || root.classList.contains('intro-play')) return;
    const bounds = portrait.getBoundingClientRect();
    portrait.classList.add('using-lens');
    lens.style.setProperty('--x', (event.clientX - bounds.left) / bounds.width * 100 + '%');
    lens.style.setProperty('--y', (event.clientY - bounds.top) / bounds.height * 100 + '%');
    lens.style.setProperty('--lens-radius', portrait.offsetWidth * .32 + 'px');
  });
  portrait.addEventListener('pointerleave', () => {
    waitForExit = false;
    clearLens();
  });
  motionQuery.addEventListener('change', () => {
    clearLens();
    settle();
  });

  // The entrance shares the click effect but never changes the visitor's
  // selected finish, including when they return Home with silver locked.
  return (amount: number | null) => {
    if (amount === null || amount === 1 || frame) {
      clearLens();
      settle();
    }
    // Plain chrome needs no SVG filter until the dissolve starts.
    if (amount === null || amount === 1 || silver() || !cut) return;
    portrait.classList.add('is-switching');
    paintSilver(amount);
  };
};

export const showcase = (data: Portfolio) => {
  if (!data?.profile || !$('.main .showcase')) return () => {};
  // Older cached data has a profile and projects but no showcase settings.
  const { outsidePhotos, skills: skillList = [], additionalProjects } = data.showcase || {};
  const mobile = matchMedia('(max-width: 960px)');
  const unit = (value: number) => clamp(value, 0, 1);
  const add = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text?: string, className?: string) => {
    const node = el(tag, className, text);
    parent.append(node);
    return node;
  };

  must('#home .role').textContent = data.profile.title;
  must('.summary').textContent = data.profile.bio;
  must('.location').textContent = data.profile.location + ' · GMT+8';
  must('.bio p').textContent = data.profile.bio;
  const snapshots = must<HTMLButtonElement>('.snapshots');
  // Keep the initial images in place while they load, even without data.js.
  if (Array.isArray(outsidePhotos)) {
    const sources = outsidePhotos.map(index => data.outside?.[index]?.photo).filter(Boolean);
    sources.forEach((src, i) => {
      const image = (snapshots.children[i] as HTMLImageElement | undefined) || add(snapshots, 'img');
      image.alt = '';
      image.draggable = false;
      image.loading = 'lazy';
      image.decoding = 'async';
      // index.html carries the same sizes for the first three, so they load once.
      if (image.getAttribute('src') !== src) setImage(image, src, '(max-width: 840px) 180px, 280px');
    });
    while (snapshots.childElementCount > sources.length) snapshots.lastElementChild?.remove();
  }
  snapshots.hidden = !snapshots.childElementCount;
  snapshots.disabled = snapshots.childElementCount < 2;
  function rotatePhotos(backward: boolean) {
    if (!snapshots.firstElementChild || !snapshots.lastElementChild) return;
    if (backward) snapshots.append(snapshots.firstElementChild);
    else snapshots.prepend(snapshots.lastElementChild);
  }
  let holdTimer: number;
  let held = false;
  function endHold() {
    clearTimeout(holdTimer);
    snapshots.classList.remove('is-color');
  }
  snapshots.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    held = false;
    holdTimer = setTimeout(() => {
      held = true;
      snapshots.classList.add('is-color');
    }, 300);
  };
  snapshots.onpointerup = endHold;
  snapshots.onpointercancel = endHold;
  snapshots.onpointerleave = endHold;
  snapshots.oncontextmenu = event => event.preventDefault();
  snapshots.onclick = event => {
    if (held && event.detail) return;
    rotatePhotos(event.target === snapshots.firstElementChild);
  };
  snapshots.onkeydown = event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      rotatePhotos(event.key === 'ArrowLeft');
    }
  };

  const discord = must<HTMLButtonElement>('.discord');
  if (data.profile.discord) discord.dataset.copy = data.profile.discord;
  else discord.hidden = true;
  for (const link of $$<HTMLAnchorElement>('[data-profile-link]')) {
    const url = safeUrl(data.profile[link.dataset.profileLink as keyof typeof data.profile]);
    if (url) link.href = url;
    else link.hidden = true;
  }

  const sound = must<HTMLButtonElement>('.sound');
  let audio: AudioContext;
  function chime(note: number) {
    if (!audio || sound.getAttribute('aria-pressed') !== 'true') return;
    const wave = audio.createOscillator();
    const volume = audio.createGain();
    wave.frequency.value = note;
    volume.gain.setValueAtTime(.04, audio.currentTime);
    volume.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .32);
    wave.connect(volume).connect(audio.destination);
    wave.start();
    wave.stop(audio.currentTime + .35);
  }
  sound.onclick = () => {
    if (typeof AudioContext !== 'function') return;
    audio ||= new AudioContext();
    audio.resume();
    sound.setAttribute('aria-pressed', String(sound.getAttribute('aria-pressed') !== 'true'));
    chime(660);
  };
  document.addEventListener('click', event => {
    if (event.isTrusted && (event.target as Element).closest<HTMLElement>('button:not(.sound), a')) chime(440);
  });

  // Preserve the first paint's line boxes and running animations. Only the
  // letters inside each mask need to change for the scroll effect.
  const word = must('#hero-name');
  word.setAttribute('aria-label', data.profile.name);
  const parts = data.profile.name.split(' ');
  const lines = $$('.name-part', word);
  lines.slice(parts.length).forEach(line => line.remove());
  parts.forEach((part, index) => {
    const line = lines[index] || add(word, 'span', '', 'name-part');
    line.setAttribute('aria-hidden', 'true');
    const run = line.firstElementChild || add(line, 'span');
    run.replaceChildren(...Array.from(part, letter => el('span', 'letter', letter)));
  });
  const tracks = $$('.word .letter');

  const graphs = skillList.map(([title, description]) => {
    const panel = add(must('.skills'), 'article');
    add(add(panel, 'p', title), 'span', description);
    const canvas = add(panel, 'canvas');
    canvas.width = 360;
    canvas.height = 200;
    canvas.setAttribute('aria-hidden', 'true');
    return canvas.getContext('2d');
  });
  function drawGraphs(progress: number) {
    graphs.forEach((ctx, index) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, 360, 200);
      for (let x = 0; x < 40; x++) {
        for (let y = 0; y < 20; y++) {
          const phase = x / 6 - progress * 6;
          const distance = Math.hypot(x - 20, y - 10);
          let bright;
          if (index === 0) bright = x % 4 < 2 && y > 10 + Math.sin(phase) * 6;
          if (index === 1) bright = Math.abs(y - 10 - Math.sin(phase) * 6) < 1.6;
          if (index === 2) bright = (x % 10 < 8 && y % 7 < 5 && x / 40 < progress);
          if (index === 3) bright = (distance + progress * 9) % 5 < 1.35;
          ctx.fillStyle = bright ? '#eee' : '#ffffff26';
          ctx.fillRect(22 + x * 8, 22 + y * 8, bright ? 4 : 2, bright ? 4 : 2);
        }
      }
    });
  }
  // Each cover is a real anchor, including the two tilted side views.
  const gallery = must('#projects');
  const stage = must('.pinned', gallery);
  const featured = featuredProjects(data.projects, data.featured);
  const extra = additionalProjects ? featuredProjects(data.projects, additionalProjects) : data.projects || [];
  const chosen = [...new Set([...featured, ...extra])];
  const prints = chosen.flatMap(project => {
    const src = project.media?.cover || project.media?.desktop;
    if (!src || !SHOT_PATH.test(src)) return [];
    const link = add(must('.orbit'), 'a', '', 'print');
    link.href = projectLink(project);
    const summary = project.summary || project.description;
    link.setAttribute('aria-label', joinParts([project.title, summary], '. '));
    const img = add(link, 'img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    // The print's width: min(78vw, ...) on phones, min(39vw, ..., 880px) above (style.css 15).
    setImage(img, src, '(max-width: 960px) 78vw, (min-width: 2257px) 880px, 39vw');
    add(link, 'strong', project.title);
    add(link, 'span', summary);
    return { link, project };
  });
  const galleryTitle = must('.gallery-heading h2');
  const details = must('.gallery-details');
  const caption = must<HTMLAnchorElement>('.caption');
  const orbit = must('.orbit');
  let current = -1;
  const last = prints.length - 1;
  function showPrints(progress: number) {
    const { reveal, index, position } = galleryFrame(progress, prints.length);
    // Begin at the viewport center, then tuck the title behind the incoming print.
    const offsetY = orbit.offsetTop + (orbit.offsetHeight - stage.offsetHeight) / 2;
    galleryTitle.style.transform = `translateY(${offsetY * reveal}px)`;
    // Transparent covers still participate in Tab order. Focus brings one to center.
    orbit.style.pointerEvents = reveal ? '' : 'none';
    details.style.visibility = reveal > .35 ? 'visible' : 'hidden';
    orbit.style.opacity = String(unit(reveal * 4));
    details.style.opacity = String(unit((reveal - .35) / .65));
    if (!reveal) {
      current = -1;
      return;
    }
    if (index !== current) {
      const { link, project } = prints[index];
      caption.href = link.href;
      must('.caption strong').textContent = project.title;
      must('.caption small').textContent = project.kind || project.tags?.[0] || '';
      must('.caption span').textContent = project.summary || project.description;
      if (current >= 0) chime(330 + 55 * index);
      current = index;
    }
    prints.forEach(({ link }, i) => {
      const offset = i - position;
      const distance = Math.abs(offset);
      const side = mobile.matches ? 83 : 46;
      const travel = -Math.sin(offset * .94) * side;
      const scale = 1 - .23 * distance;
      const depth = unit(distance / 1.25);
      link.style.setProperty('--depth', String(depth * depth));
      link.style.setProperty('--glare', (50 + 49 * Math.tanh(offset * 2)) + '%');
      link.style.pointerEvents = distance >= 1.63 ? 'none' : '';
      link.style.opacity = String(unit((1.63 - distance) * 4));
      link.style.zIndex = String(10 - Math.round(distance * 5));
      link.style.transform = `translate(${travel}vw,${offset * 9}svh) perspective(1800px) rotateY(${-offset * 47}deg) rotateZ(${-offset * 3}deg) scale(${scale})`;
    });
  }
  function jumpTo(index: number, behavior: ScrollBehavior = 'smooth') {
    const distance = gallery.offsetHeight - stage.offsetHeight;
    const progress = galleryStop(index, prints.length);
    window.scrollTo({ top: scrollY + gallery.getBoundingClientRect().top + distance * progress, behavior });
  }
  prints.forEach(({ link }, index) => {
    link.addEventListener('focus', () => {
      if (prefersReducedMotion() || !link.matches(':focus-visible')) return;
      jumpTo(index, 'instant');
      update();
    });
  });
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || !root.classList.contains('is-home') || !inGallery || !prints.length || $<HTMLDialogElement>('dialog[open]') || isTypingTarget(event.target)) return;
    if (prefersReducedMotion() || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    if (orbit.contains(document.activeElement)) {
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      prints[(current + delta + prints.length) % prints.length].link.focus({ preventScroll: true });
    } else {
      jumpTo(event.key === 'ArrowRight' ? (current + 1) % prints.length : current < 0 ? last : current - 1);
    }
  });

  const skills = must('.skills');
  const home = must('#home');
  let inGallery = false;
  let previousProgress = -1;
  let lastGalleryProgress = -1;
  mobile.addEventListener('change', () => { lastGalleryProgress = -1; });
  function update() {
    if (!root.classList.contains('is-home')) return;
    if (prefersReducedMotion()) {
      if (previousProgress === -1) return;
      previousProgress = -1;
      tracks.forEach(track => track.style.transform = '');
      return;
    }
    const { top: workTop, height: workHeight } = gallery.getBoundingClientRect();
    const workLength = workHeight - stage.offsetHeight;
    inGallery = workTop < 60 && workTop + workHeight > 60;
    const graphTop = skills.getBoundingClientRect().top;
    const progress = unit(scrollY / home.offsetHeight);
    if (progress !== previousProgress) {
      previousProgress = progress;
      tracks.forEach((track, i) => {
        const turns = unit((progress - i * .015) / .7);
        track.style.transform = `translateY(${-turns * 265}%)`;
      });
    }
    if (graphTop < innerHeight && graphTop > -skills.offsetHeight) {
      drawGraphs(unit((innerHeight - graphTop) / innerHeight));
    }
    if (workLength > 0) {
      const progress = unit(-workTop / workLength);
      if (progress !== lastGalleryProgress) showPrints(progress);
      lastGalleryProgress = progress;
    }
  }
  function resize() {
    lastGalleryProgress = -1;
    if (prefersReducedMotion()) {
      for (const node of [galleryTitle, orbit, details]) node.removeAttribute('style');
      prints.forEach(({ link }) => link.removeAttribute('style'));
    }
    drawGraphs(1);
    update();
  }
  motionQuery.addEventListener('change', resize);
  document.fonts.ready.then(resize);
  resize();
  return update;
};
