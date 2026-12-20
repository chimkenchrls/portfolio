import type { Portfolio } from './types.ts';
import { cardDepth, deckStep, cardStyle, fanCardStyle, gestureAction } from './core.ts';
import { motionQuery, prefersReducedMotion, $, $$, el, must } from './dom.ts';

// Outside the IDE — tap / swipe / arrow-key photo deck

export const photoDeck = (() => {
  const HOLD_MS = 300;
  const LEAVE_MS = 320;

  const init = (data: Portfolio) => {
    const section = document.getElementById('outside');
    const deck = $('.deck');
    const cards = $$('.deck-card');
    if (!section || !deck) return;
    if (!cards.length) { section.hidden = true; return; }

    const intro = must('.outside-intro', section);
    if (data && typeof data.outsideIntro === 'string' && data.outsideIntro.trim()) intro.textContent = data.outsideIntro;
    else intro.hidden = true;

    const counter = must('.deck-count', section);
    const fan = true; // The deck is shown only on More about me.
    deck.classList.toggle('is-fan', fan);
    const dots: HTMLButtonElement[] = [];
    if (fan) {
      counter.classList.add('visually-hidden');
      const choices = el('div', 'deck-dots');
      choices.setAttribute('role', 'group');
      choices.setAttribute('aria-label', 'Choose a photo');
      cards.forEach((card, i) => {
        const button = el('button', 'deck-dot');
        button.type = 'button';
        button.setAttribute('aria-label', `Show photo ${i + 1} of ${cards.length}`);
        button.append(el('span'));
        button.addEventListener('click', () => select(i));
        dots.push(button);
        choices.append(button);
      });
      deck.after(choices);
      if (data.outsideHint) {
        const hint = must('.deck-hint', section);
        hint.replaceChildren(el('span', 'deck-hint-action', data.outsideHint.action), el('br'), el('span', 'deck-hint-controls', data.outsideHint.controls));
      }
    }
    let index = 0;
    let busy = false;
    let inView = false;

    // Live Photo cards loop only while on top, on screen, and motion is allowed.
    const syncVideos = () => {
      cards.forEach((card, i) => {
        const video = $<HTMLVideoElement>('video', card);
        if (!video) return;
        const play = inView && i === index && !prefersReducedMotion();
        if (play) {
          if (video.preload !== 'auto') video.preload = 'auto';
          const attempt = video.play();
          if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {}); // autoplay blocked: poster stays
        } else if (!video.paused) {
          video.pause();
        }
      });
    };
    let holdTimer = 0;
    let start: {x:number;y:number;card:HTMLElement | null} | null = null;

    const layout = () => {
      cards.forEach((card, i) => {
        const depth = cardDepth(i, index, cards.length);
        const style = fan ? fanCardStyle(i, index, cards.length) : cardStyle(depth, i);
        card.style.transform = 'x' in style
          ? `translate(calc(${style.x}% * var(--fan-spread, 1)), ${style.y}%) rotate(${style.rotate}deg) scale(${style.scale})`
          : `translateY(${style.y}px) rotate(${style.rotate}deg) scale(${style.scale})`;
        card.style.zIndex = String(style.z);
        card.style.opacity = style.visible ? '1' : '0';
        card.setAttribute('aria-hidden', depth === 0 ? 'false' : 'true');
      });
      counter.textContent = `${index + 1} / ${cards.length}`;
      dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === index)));
      syncVideos();
    };

    // The fan's cards move by CSS transitions, which turn around mid-move, so a choice
    // is taken at once: quick clicks, keys and dots all count.
    const select = (next: number) => {
      if (next === index) return;
      index = next;
      layout();
    };
    const go = (direction: number) => {
      if (busy || cards.length < 2) return;
      if (fan) { select(deckStep(index, cards.length, direction)); return; }
      const top = cards[index];
      const finish = () => {
        top.classList.remove('is-leaving', 'is-leaving-back');
        index = deckStep(index, cards.length, direction);
        layout();
        busy = false;
      };
      if (prefersReducedMotion()) { finish(); return; }
      busy = true;
      top.classList.add(direction > 0 ? 'is-leaving' : 'is-leaving-back');
      window.setTimeout(finish, LEAVE_MS);
    };

    const endHold = () => {
      window.clearTimeout(holdTimer);
      deck.classList.remove('is-color');
    };
    // While a finger or mouse drags sideways, the fan follows it (a third of the way).
    const pile = must('.deck-cards', deck);
    const drag = (dx: number) => {
      pile.classList.toggle('is-dragging', dx !== 0);
      pile.style.translate = dx ? `${Math.round(dx * 0.35)}px 0` : '';
    };

    deck.addEventListener('pointerdown', (event) => {
      start = { x: event.clientX, y: event.clientY, card: (event.target as Element).closest<HTMLElement>('.deck-card') };
      // Keeps the gesture when the pointer strays off the deck mid-drag.
      try { deck.setPointerCapture(event.pointerId); } catch { /* not capturable */ }
      holdTimer = window.setTimeout(() => deck.classList.add('is-color'), HOLD_MS);
    });
    deck.addEventListener('pointermove', (event) => {
      if (!start) return;
      const dx = event.clientX - start.x;
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(event.clientY - start.y)) return;
      window.clearTimeout(holdTimer); // a drag is not a hold
      drag(dx);
    });
    deck.addEventListener('pointerup', (event) => {
      const wasHold = deck.classList.contains('is-color');
      endHold();
      drag(0);
      if (!start || wasHold) { start = null; return; }
      const action = gestureAction(event.clientX - start.x, event.clientY - start.y);
      const card = start.card;
      start = null;
      // A tap on a photo behind the front one brings that photo forward.
      const picked = card ? cards.indexOf(card) : -1;
      if (action === 'tap' && picked >= 0 && picked !== index) select(picked);
      else if (action === 'tap' || action === 'next') go(1);
      else if (action === 'prev') go(-1);
    });
    deck.addEventListener('pointercancel', () => { endHold(); drag(0); start = null; });
    deck.addEventListener('contextmenu', (event) => event.preventDefault());
    deck.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        go(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        go(-1);
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        select(event.key === 'Home' ? 0 : cards.length - 1);
      }
    });
    // A sideways trackpad swipe flips the deck; scrolling up and down is left to the page.
    let sideways = 0;
    let wheelRest = 0;
    deck.addEventListener('wheel', (event) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      sideways += event.deltaX;
      const now = performance.now();
      if (Math.abs(sideways) < 40 || now < wheelRest) return;
      go(sideways > 0 ? 1 : -1);
      sideways = 0;
      wheelRest = now + 280; // one flip per swipe, not one per wheel event
    }, { passive: false });

    motionQuery.addEventListener('change', syncVideos);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        syncVideos();
      }, { threshold: 0.25 }).observe(deck);
    }
    layout();
  };

  return { init };
})();
