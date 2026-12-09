import { clamp } from '../../lib/math.js';

const FOLLOW_MARGIN = 140; // slipping out of the card is easy, so the game goes on a bit outside of it
const EDGE_INSET = 24; // most of the hole stays inside of the card
const SCROLL_END_DELAY = 130;
const GRACE_PERIOD = 500;

/** Follows the mouse over a card and slightly around it. */
export function trackCursor(card) {
  let mouse = null; // in window coordinates
  let position = null; // the same, but only while the mouse plays
  let leftAt = -Infinity;
  let scrollTimer = 0;

  const isWithin = ({ x, y }, margin) => {
    const bounds = card.getBoundingClientRect();
    return (
      x >= bounds.left - margin && x <= bounds.right + margin && y >= bounds.top - margin && y <= bounds.bottom + margin
    );
  };

  function release() {
    if (!position) return;
    position = null;
    leftAt = performance.now();
  }

  addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return;
      mouse = { x: event.clientX, y: event.clientY };
      const isInside = card.contains(event.target);
      if (!position && !isInside) return;
      position = mouse;
      if (!isInside && !isWithin(position, FOLLOW_MARGIN)) release();
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    mouse = null;
    release();
  });

  addEventListener(
    'scroll',
    () => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        scrollTimer = 0;
        if (!mouse) return;
        if (isWithin(mouse, 0)) position = mouse;
        else release();
      }, SCROLL_END_DELAY);
    },
    { passive: true },
  );

  return {
    get isPresent() {
      return position !== null;
    },

    get isScrolling() {
      return scrollTimer !== 0;
    },

    /** An object that started to fall just before the mouse left still counts. */
    isPlaying: (now) => position !== null || now - leftAt < GRACE_PERIOD,

    /** The nearest point of the card, in its own coordinates. */
    getPointInCard() {
      const { left, top } = card.getBoundingClientRect();
      return {
        x: clamp(position.x - left, EDGE_INSET, card.clientWidth - EDGE_INSET),
        y: clamp(position.y - top, EDGE_INSET, card.clientHeight - EDGE_INSET),
      };
    },
  };
}
