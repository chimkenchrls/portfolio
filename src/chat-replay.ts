import type { Chat } from './types.ts';
import { lazy } from './dom.ts';

// Chat replay — render.ts registers each project's chat window; the player
// (chat-replay-player.ts) loads only when a rendered page has one.

export const chatReplay = (() => {
  const pending: [HTMLElement, Chat][] = [];
  const player = lazy(() => import('./chat-replay-player.ts'));
  return {
    register: (box: HTMLElement, chat: Chat) => pending.push([box, chat]),
    init: () => {
      if (!pending.length) return;
      const boxes = pending.splice(0);
      player.use((module) => boxes.forEach(([box, chat]) => module.start(box, chat)));
    },
  };
})();
