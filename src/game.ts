import type { Portfolio, Rival } from './types.ts';
import { scoreRow } from './core.ts';
import { $, $$, storage, el, lazy } from './dom.ts';

// chimken — Alt+K mini game. The footer score row is drawn at boot; the game itself
// (game-dialog.ts) loads on the first open, or when a trigger is hovered or focused.

export const HI_KEY = 'chimken-hi';

export const game = (() => {
  const dialog = $<HTMLDialogElement>('.game');
  const canvas = $<HTMLCanvasElement>('.game-canvas');
  const playable = Boolean(dialog && canvas?.getContext('2d') && typeof dialog.showModal === 'function');
  const play = lazy(() => import('./game-dialog.ts'));
  let rival: Rival | null = null;

  // Footer: "you 799  ck 3,236", each score beside its own label, kept in step with the saved best.
  const paintScoreRow = () => {
    const row = $('.score-row');
    const score = scoreRow(Number(storage.get('localStorage', HI_KEY)), rival);
    if (!row || !score) return;
    row.replaceChildren(...score.lines.map((line) => {
      const pair = el('span', 'score-pair');
      const value = el('span', 'score-value', line.value);
      if (line.mine && score.beat) value.classList.add('is-winning');
      pair.append(el('span', 'meta-label score-label', line.label), value);
      return pair;
    }));
    row.setAttribute('aria-label', score.hint);
    row.hidden = false;
  };

  const open = () => { if (playable) play.use((module) => module.open(rival, paintScoreRow)); };
  const close = () => { if (dialog?.open) dialog.close(); };

  const init = (data: Portfolio) => {
    const game = data && data.game;
    if (game && typeof game.owner === 'string' && Number.isInteger(game.highScore) && game.highScore >= 0) {
      rival = { owner: game.owner, highScore: game.highScore };
    }
    const triggers = $$('.game-trigger, .score-row');
    if (!playable) {
      triggers.forEach((button) => { button.hidden = true; });
      return;
    }
    const warm = () => play.preload();
    triggers.forEach((button) => {
      button.addEventListener('click', open);
      button.addEventListener('pointerenter', warm, { once: true });
      button.addEventListener('focus', warm, { once: true });
    });
    paintScoreRow();
  };

  return { init, open, close };
})();
