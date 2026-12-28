import { $, lazy } from './dom.ts';

// Image viewer — enlarges project shots and certificate photos. The dialog
// (viewer-dialog.ts) loads on the first click on a shot, or when one is hovered or focused.

export const shotViewer = (() => {
  const init = () => {
    const dialog = $<HTMLDialogElement>('.shot-viewer');
    if (!dialog || !$('.shot-viewer-stage') || typeof dialog.showModal !== 'function') return;
    const viewer = lazy(() => import('./viewer-dialog.ts'));
    const shot = (event: Event) => (event.target as Element).closest<HTMLElement>('[data-shot]');
    document.addEventListener('click', (event) => {
      const frame = shot(event);
      if (frame) viewer.use((module) => module.open(frame));
    });
    const warm = (event: Event) => {
      if (!shot(event)) return;
      viewer.preload();
      ['pointerover', 'focusin'].forEach((type) => document.removeEventListener(type, warm));
    };
    ['pointerover', 'focusin'].forEach((type) => document.addEventListener(type, warm));
  };
  return { init };
})();
