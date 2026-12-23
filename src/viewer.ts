import { gestureAction } from './core.ts';
import { $, $$, el, must } from './dom.ts';

// Image viewer — enlarges project shots and certificate photos

export const shotViewer = (() => {
  const init = () => {
    const dialog = $<HTMLDialogElement>('.shot-viewer');
    const stage = $('.shot-viewer-stage');
    if (!dialog || !stage || typeof dialog.showModal !== 'function') return;
    let returnFocus: HTMLElement | null = null;
    const nav = must('.certificate-nav', dialog);
    const [previous, next] = $$('button', nav);
    const status = must('[role="status"]', nav);
    let certificates: HTMLElement[] = [];
    let current = 0;

    const show = (frame: HTMLElement) => {
      const img = el('img');
      img.src = frame.dataset.shot ?? '';
      img.alt = frame.dataset.shotLabel || '';
      img.draggable = false;
      const certificate = frame.hasAttribute('data-certificate');
      dialog.setAttribute('aria-label', `${certificate ? 'Certificate' : 'Screenshot'}: ${img.alt}`);
      stage.classList.toggle('is-certificate', certificate);
      const aspect = Number(frame.dataset.cropAspect);
      const position = Number(frame.dataset.cropPosition);
      const cropped = certificate && Number.isFinite(aspect) && aspect > 0 && aspect <= 3
        && Number.isFinite(position) && position >= 0 && position <= 100;
      stage.classList.toggle('is-cropped', cropped);
      if (cropped) {
        stage.style.setProperty('--photo-aspect', String(aspect));
        stage.style.setProperty('--photo-position', `${position}%`);
      }
      if (certificate) {
        status.replaceChildren(`${current + 1} / ${certificates.length}`, el('span', 'visually-hidden', ` — ${img.alt}`));
        img.addEventListener('error', () => {
          if (img.isConnected) stage.replaceChildren(el('p', 'image-preview-error', 'Certificate image could not load. Close this preview and try again.'));
        }, { once: true });
      }
      stage.replaceChildren(img);
      stage.classList.toggle('is-mobile', frame.classList.contains('device-mobile'));
    };

    const step = (direction: number) => {
      current = (current + direction + certificates.length) % certificates.length;
      show(certificates[current]);
    };
    previous.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    dialog.addEventListener('keydown', (event) => {
      if (nav.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    });
    // A sideways swipe on the picture steps through the certificates, as the arrow keys do.
    let swipeStart: { x: number; y: number } | null = null;
    let swiped = false;
    dialog.addEventListener('pointerdown', () => { swiped = false; });
    stage.addEventListener('pointerdown', (event) => { swipeStart = { x: event.clientX, y: event.clientY }; });
    stage.addEventListener('pointercancel', () => { swipeStart = null; });
    stage.addEventListener('pointerup', (event) => {
      if (!swipeStart || nav.hidden) { swipeStart = null; return; }
      const action = gestureAction(event.clientX - swipeStart.x, event.clientY - swipeStart.y);
      swipeStart = null;
      swiped = action === 'next' || action === 'prev';
      if (swiped) step(action === 'next' ? 1 : -1);
    });
    document.addEventListener('click', (event) => {
      const frame = (event.target as Element).closest<HTMLElement>('[data-shot]');
      if (!frame) return;
      certificates = frame.hasAttribute('data-certificate') ? $$('[data-certificate][data-shot]') : [];
      current = certificates.indexOf(frame);
      nav.hidden = certificates.length < 2;
      returnFocus = frame;
      show(frame);
      dialog.showModal();
    });
    must('.shot-viewer-close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      // A mouse drag that ends off the picture still fires a click; it must not close the viewer.
      if (swiped) { swiped = false; return; }
      if (event.target === dialog || (event.target === stage && stage.classList.contains('is-certificate'))) dialog.close();
    });
    dialog.addEventListener('close', () => {
      stage.replaceChildren();
      if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
      returnFocus = null;
    });
  };
  return { init };
})();
