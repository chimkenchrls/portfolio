import { PAGE_KEYS, decodeText, isTypingTarget, resolveShortcut } from './core.ts';
import { prefersReducedMotion, $, $$, el, announce, must } from './dom.ts';
import { theme, phoneMenu } from './navigation.ts';
import { game } from './game.ts';
import { navigation } from './router.ts';

// Keyboard shortcuts

export const keyboard = (() => {
  // The "?" list, built from PAGE_KEYS so it cannot drift from what the keys do.
  const helpDialog = () => {
    const dialog = $<HTMLDialogElement>('.keys-dialog');
    if (!dialog) return null;
    const list = must('.keys-list', dialog);
    if (!list.childElementCount) {
      const rows: [string[], string][] = [
        ...PAGE_KEYS.map<[string[], string]>((page) => [[page.key], page.label]),
        [['T'], 'Switch light / dark'], [['Alt', 'K'], 'Play chimken'], [['?'], 'Show this list'], [['Esc'], 'Close'],
      ];
      rows.forEach(([keys, label]) => {
        const dt = el('dt');
        keys.forEach((key, i) => { if (i) dt.append(' + '); dt.append(el('kbd', null, key)); });
        list.append(dt, el('dd', null, label));
      });
      must('.contact-dialog-close', dialog).addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    }
    return dialog;
  };
  const openHelp = () => {
    const dialog = helpDialog();
    if (!dialog) return;
    if (dialog.open) dialog.close();
    else if (!$<HTMLDialogElement>('dialog[open]')) dialog.showModal();
  };

  const init = () => {
    $$('[data-keys]').forEach((button) => button.addEventListener('click', openHelp));
    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.repeat) return;
      const action = resolveShortcut(event, isTypingTarget(event.target));
      if (!action) return;
      switch (action.type) {
        case 'close':
          game.close();
          phoneMenu.close();
          break;
        case 'game':
          event.preventDefault();
          game.open();
          break;
        case 'theme':
          theme.toggle();
          break;
        case 'help':
          event.preventDefault();
          openHelp();
          break;
        case 'page': {
          event.preventDefault();
          game.close();
          const help = $<HTMLDialogElement>('.keys-dialog');
          if (help && help.open) help.close();
          // Keys are repeated and shouldn't wait on decoration: no curtain, no intro replay.
          if (!navigation.go(action.href)) window.location.href = action.href;
          break;
        }
        default:
          break;
      }
    });
  };
  return { init };
})();

// Clipboard — copy email / discord with a manual-copy fallback

export const clipboard = (() => {
  const toast = $('.toast');
  const toastText = $('.toast-text');
  const toastInput = $<HTMLInputElement>('.toast-input');
  let toastTimer = 0;
  let returnFocus: HTMLElement | null = null;

  const isVisible = (node: HTMLElement) => Boolean(node) && node.getClientRects().length > 0;

  const hideToast = () => {
    if (!toast) return;
    toast.hidden = true;
    if (document.activeElement === toastInput && returnFocus && isVisible(returnFocus)) {
      returnFocus.focus({ preventScroll: true });
    }
    returnFocus = null;
  };

  // Visible feedback that works in rail mode, where button labels are hidden.
  // With copyText, shows a pre-selected read-only field (text inside a
  // <button> can't be selected in Firefox).
  const showToast = (message: string, copyText: string | null, ms: number, button: HTMLElement) => {
    if (!toast || !toastText || !toastInput) return;
    toastText.textContent = message;
    toastInput.hidden = !copyText;
    toast.hidden = false;
    if (copyText) {
      returnFocus = button;
      toastInput.value = copyText;
      toastInput.focus();
      toastInput.select();
    }
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, ms);
  };

  const flashLabel = (button: HTMLElement, message: string) => {
    const label = $('[data-copy-label]', button);
    if (!label || !isVisible(label)) return false;
    if (label.dataset.original === undefined) label.dataset.original = label.textContent;
    label.textContent = message;
    window.clearTimeout(Number(button.dataset.timer));
    button.dataset.timer = String(window.setTimeout(() => {
      label.textContent = label.dataset.original ?? '';
    }, 1500));
    return true;
  };

  const copy = async (button: HTMLElement) => {
    const text = button.dataset.copy;
    if (!text) return;
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(text);
      if (!flashLabel(button, 'copied!')) showToast(`copied ${text}`, null, 1500, button);
      announce(`Copied ${text} to clipboard`);
    } catch {
      showToast('press ctrl+c to copy', text, 6000, button);
      announce(`Press Control plus C to copy ${text}`);
    }
  };

  const init = () => {
    if (!toast || !toastText || !toastInput) return;
    document.addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('[data-copy]');
      if (button) copy(button);
    });
    toastInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') hideToast();
    });
    // A part of the page that loads on first use could not be fetched (see lazy in dom.ts).
    document.addEventListener('portfolio:load-failed', () => {
      showToast("couldn't load that. check your connection and reload the page", null, 4000, document.body);
      announce("Couldn't load that. Check your connection and reload the page.");
    });
  };

  return { init };
})();

// Scroll reveal — fade + slide up once, staggered in lists

export const reveal = (() => {
  const SINGLE = ['.github-panel', '.contact-intro', '.terminal', '.terminal-chips', '.divider', '.timeline-block'];
  const STAGGERED = ['.project', '.outside-text', '.deck'];
  const STAGGER_MS = 60;
  const STAGGER_CAP = 8;

  const init = () => {
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
    const observer: IntersectionObserver | null = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('reveal-visible');
        observer?.unobserve(entry.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -10% 0px' });

    const track = (node: HTMLElement, delay = 0) => {
      node.classList.add('reveal');
      if (delay) node.style.setProperty('--stagger', `${delay}ms`);
      observer?.observe(node);
    };

    $$(SINGLE.join(',')).forEach((node) => track(node));
    STAGGERED.forEach((selector) => {
      $$(selector).forEach((node, i) => track(node, Math.min(i, STAGGER_CAP) * STAGGER_MS));
    });
  };

  return { init };
})();

// Label decode — section labels flicker into place once per page visit

export const labelDecode = (() => {
  let observer: IntersectionObserver | null = null;
  const running = new Map<HTMLElement, VoidFunction>(); // label → finish
  const play = (label: HTMLElement) => {
    // A second start must not take the half-decoded text for the real one.
    running.get(label)?.();
    const node = [...label.childNodes].reverse().find((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim());
    if (!node) return;
    const text = node.textContent ?? '';
    // Screen readers get the real heading while it flickers.
    label.setAttribute('aria-label', text.trim());
    const start = performance.now();
    let timer = 0;
    const finish = () => {
      clearInterval(timer);
      running.delete(label);
      node.textContent = text;
      label.removeAttribute('aria-label');
    };
    const step = () => {
      const progress = (performance.now() - start) / 480;
      if (progress >= 1) finish();
      else node.textContent = decodeText(text, progress);
    };
    running.set(label, finish);
    timer = window.setInterval(step, 40);
    step();
  };
  const init = () => {
    running.forEach((finish) => finish());
    if (observer) observer.disconnect();
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer?.unobserve(entry.target);
        if (entry.target instanceof HTMLElement) play(entry.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -10% 0px' });
    $$('#main .divider-label, #main .fact-value').forEach((label) => observer?.observe(label));
  };
  return { init };
})();
