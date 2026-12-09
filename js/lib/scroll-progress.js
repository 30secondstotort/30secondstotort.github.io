import { clamp } from './math.js';

/** 0 when the element is about to enter the screen from below, 1 when it has left through the top. */
export function getScrollProgress(element) {
  const { top, height } = element.getBoundingClientRect();
  return clamp((innerHeight - top) / (innerHeight + height), 0, 1);
}
