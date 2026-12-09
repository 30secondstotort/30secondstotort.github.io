import { prefersReducedMotion } from './environment.js';

/** Ambient effects look the same at 60 fps, so on a 120 Hz screen they skip every other frame. */
export const AMBIENT_INTERVAL = 9.2;

const MAX_STEP = 0.05;

/**
 * Calls `onFrame(now, elapsedSeconds)` while at least one of the targets is on screen.
 *
 * @param {Element | Element[]} targets
 * @param {(now: number, elapsed: number) => void} onFrame
 * @param {object} [options]
 * @param {() => number} [options.interval] minimum time between frames, ms
 * @param {() => void} [options.onEnter] called when the targets come into view
 * @param {string} [options.rootMargin] starts the loop before the targets are visible
 * @param {boolean} [options.essential] runs even when the visitor prefers reduced motion
 */
export function runWhileVisible(targets, onFrame, options = {}) {
  const { interval = () => AMBIENT_INTERVAL, onEnter, rootMargin = '0px', essential = false } = options;
  if (prefersReducedMotion && !essential) return;

  const visible = new Set();
  let frameId = 0;
  let previous = -Infinity;

  function tick(now) {
    frameId = requestAnimationFrame(tick);
    if (now - previous < interval()) return;
    const elapsed = Math.min(MAX_STEP, (now - previous) / 1000);
    previous = now;
    onFrame(now, elapsed);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) visible.add(target);
        else visible.delete(target);
      }
      cancelAnimationFrame(frameId);
      if (visible.size === 0) return;
      onEnter?.();
      frameId = requestAnimationFrame(tick);
    },
    { rootMargin },
  );
  for (const target of [targets].flat()) observer.observe(target);
}
