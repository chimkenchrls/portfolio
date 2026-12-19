import { $, el, must } from './dom.ts';

// Image viewer — enlarges project shots and certificate photos

export const shotViewer = (() => {
  const init = () => {
    const dialog = $<HTMLDialogElement>('.shot-viewer');
    const stage = $('.shot-viewer-stage');
    if (!dialog || !stage || typeof dialog.showModal !== 'function') return;
    let returnFocus: HTMLElement | null = null;

    document.addEventListener('click', (event) => {
      const frame = (event.target as Element).closest<HTMLElement>('[data-shot]');
      if (!frame) return;
      const img = el('img');
      img.src = frame.dataset.shot ?? '';
      img.alt = frame.dataset.shotLabel || '';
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
        img.addEventListener('error', () => {
          if (img.isConnected) stage.replaceChildren(el('p', 'image-preview-error', 'Certificate image could not load. Close this preview and try again.'));
        }, { once: true });
      }
      stage.replaceChildren(img);
      stage.classList.toggle('is-mobile', frame.classList.contains('device-mobile'));
      returnFocus = frame;
      dialog.showModal();
    });
    must('.shot-viewer-close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      stage.replaceChildren();
      if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
      returnFocus = null;
    });
  };
  return { init };
})();
