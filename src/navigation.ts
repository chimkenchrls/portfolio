import { SECTIONS, notchCurrent } from './core.ts';
import { root, prefersReducedMotion, $, $$, storage, must } from './dom.ts';
import { navigation } from './router.ts';

// Theme — light/dark with a circular View Transition ripple

export const theme = (() => {
  // Keep the header, phone menu and footer in sync.
  const buttons = $$<HTMLButtonElement>('.theme-toggle');
  const current = () => (root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

  const syncButton = () => {
    const t = current();
    buttons.forEach((node) => {
      const label = $('.theme-label', node);
      if (label) label.textContent = t === 'dark' ? 'Light mode' : 'Dark mode';
      const icon = must('.theme-icon', node);
      icon.classList.toggle('icon-sun', t === 'light');
      icon.classList.toggle('icon-moon', t === 'dark');
      node.setAttribute('aria-label', `Switch to ${t === 'dark' ? 'light' : 'dark'} mode`);
    });
  };

  const apply = (t: string) => {
    root.setAttribute('data-theme', t);
    storage.set('localStorage', 'theme', t);
    syncButton();
  };

  const toggle = (origin = buttons.find((node) => node.getClientRects().length)) => {
    const next = current() === 'dark' ? 'light' : 'dark';
    if (typeof document.startViewTransition !== 'function' || prefersReducedMotion()) {
      apply(next);
      return;
    }
    const rect = origin ? origin.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.style.setProperty('--ripple-x', `${x}px`);
    root.style.setProperty('--ripple-y', `${y}px`);
    root.style.setProperty('--ripple-radius', `${radius}px`);
    document.startViewTransition(() => apply(next));
  };

  const init = () => {
    syncButton();
    buttons.forEach((node) => node.addEventListener('click', () => toggle(node)));
  };

  return { init, toggle };
})();

// Phone menu — CK opens it where there is no hover

export const phoneMenu = (() => {
  const menu = $<HTMLDialogElement>('.phone-menu');
  const ck = $('.notch-ck');
  // Without hover (phones, touch screens) CK opens this menu; with hover he is the Home link.
  const touchQuery = window.matchMedia('(hover: none)');
  const focusables = () => $$('a[href], button:not([disabled])', menu ?? document).filter((node) => node.getClientRects().length);

  const label = () => {
    if (!ck || !menu) return;
    if (touchQuery.matches) {
      ck.setAttribute('role', 'button');
      ck.setAttribute('aria-haspopup', 'dialog');
      ck.setAttribute('aria-controls', 'phone-menu');
      ck.setAttribute('aria-expanded', String(Boolean(menu && menu.open)));
      ck.setAttribute('aria-label', 'Open menu');
    } else {
      ['role', 'aria-haspopup', 'aria-controls', 'aria-expanded'].forEach((name) => ck.removeAttribute(name));
      ck.setAttribute('aria-label', 'Home');
    }
  };
  const open = () => {
    if (!menu || menu.open) return;
    menu.classList.remove('is-closing');
    menu.showModal();
    label();
    const first = focusables()[0];
    if (first) first.focus({ preventScroll: true });
  };
  // Choosing something closes it at once; Escape and × play the fade out first.
  const close = ({ restoreFocus = true } = {}) => {
    if (!menu || !menu.open) return;
    const done = () => {
      menu.classList.remove('is-closing');
      if (menu.open) menu.close();
      label();
      if (restoreFocus && ck) ck.focus({ preventScroll: true });
    };
    if (!restoreFocus || prefersReducedMotion()) { done(); return; }
    menu.classList.add('is-closing');
    window.setTimeout(done, 200);
  };

  const init = () => {
    if (!ck || !menu) return;
    label();
    touchQuery.addEventListener('change', () => { close({ restoreFocus: false }); label(); });
    if (!menu || typeof menu.showModal !== 'function') return;
    ck.addEventListener('click', (event) => {
      if (!touchQuery.matches) return;
      event.preventDefault();
      open();
    });
    ck.addEventListener('keydown', (event) => {
      if (!touchQuery.matches || event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) open();
    });
    must('.phone-menu-close', menu).addEventListener('click', () => close());
    menu.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
    menu.addEventListener('click', (event) => {
      if ((event.target as Element).closest<HTMLElement>('a[href], [data-chat]')) close({ restoreFocus: false });
    });
    menu.addEventListener('keydown', (event) => {
      // Page shortcuts stay off while the menu is open; Tab goes round inside it.
      event.stopPropagation();
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  };

  return { init, open, close };
})();

// Nav — active section tracking and programmatic jumps

export const nav = (() => {
  const links = $$('[data-notch]');

  const setActive = (id: string) => {
    links.forEach((link) => {
      // Every Home section keeps Home lit; the other links open their own pages.
      const on = link.dataset.section === id || link.dataset.section === SECTIONS[0].id;
      link.classList.toggle('is-active', on);
      if (on) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  const jumpTo = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    // A section this page does not show (the Projects and More about me pages show only their own): go home for it.
    if (target.offsetParent === null && /\bview-/.test(root.className)) { navigation.go(`./#${id}`); return; }
    target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(history.state, '', `#${id}`);
    if (!/\bview-/.test(root.className)) setActive(id);
  };

  // The last section is short and may never cross the band; pin it at page bottom.
  const atBottom = () => window.innerHeight + window.scrollY >= root.scrollHeight - 4;
  const lastId = SECTIONS[SECTIONS.length - 1].id;

  const sync = () => {
    links.forEach((link) => link.classList.remove('is-active'));
    if (/\bview-/.test(root.className)) {
      const view = (/\bview-([a-z]+)/.exec(root.className) || [])[1];
      const lit = notchCurrent(view);
      links.forEach((link) => {
        if (link.dataset.notch === lit) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
    } else setActive(SECTIONS[0].id);
  };
  // The link lit right now, so a page change can slide the highlight from it.
  const lit = () => links.find((link) => link.closest('.top-nav') && link.matches('[aria-current], .is-active'));
  const slideFrom = (old: HTMLElement | undefined) => {
    const now = lit();
    if (!old || !now || old === now || now.matches('.brand') || prefersReducedMotion()) return;
    now.style.setProperty('--nav-from', `${old.getBoundingClientRect().left - now.getBoundingClientRect().left}px`);
    now.classList.remove('nav-slide');
    void now.offsetWidth; // restart the animation if it is still running
    now.classList.add('nav-slide');
    now.addEventListener('animationend', () => now.classList.remove('nav-slide'), { once: true });
  };
  const init = () => {
    sync();
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      if (/\bview-/.test(root.className)) return;
      if (atBottom()) { setActive(lastId); return; }
      entries.forEach((entry) => { if (entry.isIntersecting) setActive(entry.target.id); });
    }, { rootMargin: '-35% 0px -60% 0px' });
    SECTIONS.forEach(({ id }) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        if (/\bview-/.test(root.className)) return;
        if (atBottom()) setActive(lastId);
      });
    }, { passive: true });
  };

  return { init, jumpTo, sync, lit, slideFrom };
})();
