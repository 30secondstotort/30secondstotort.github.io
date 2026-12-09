import { clamp, lerp, random, smoothstep } from '../../lib/math.js';

const SAMPLE_STEP = 6; // px of height between two points of the route
const ITEM_SPACING = 62;
const ITEM_OFFSET = 22; // looks scattered, but the hole still reaches it
const TOP = 0.1;
const BOTTOM = 0.96;
const WIDE_LANE = 90;

/**
 * The way of the hole on a phone, where scrolling moves it. It is one smooth wave: from the left to the right behind
 * the text, then a long bend back, and down along the phone, where the hole stays in sight.
 *
 * @param {number} width
 * @param {number} height
 * @param {{ left: number, top: number }} phone
 */
export function createRoute(width, height, phone) {
  const lane = phone.left / 2; // the middle of the free space next to the phone
  const start = { x: width * 0.3, y: height * TOP };
  const bend = { x: width * 0.8, y: height * 0.32 };
  // A tablet has room on the right side too, so there the hole does not have to cross the card.
  const end = { x: lane > WIDE_LANE ? width - lane : lane, y: phone.top + 90 };

  const ease = (from, to, y) => lerp(from.x, to.x, smoothstep(clamp((y - from.y) / (to.y - from.y), 0, 1)));

  /** @param {number} progress 0 at the top, 1 at the bottom */
  function getPoint(progress) {
    const y = height * lerp(TOP, BOTTOM, progress);
    return { x: y < bend.y ? ease(start, bend, y) : ease(bend, end, y), y };
  }

  const sampleCount = Math.round((height * (BOTTOM - TOP)) / SAMPLE_STEP);
  const samples = Array.from({ length: sampleCount + 1 }, (_, index) => getPoint(index / sampleCount));
  const length = samples.reduce((sum, point, index) => {
    const previous = samples[Math.max(0, index - 1)];
    return sum + Math.hypot(point.x - previous.x, point.y - previous.y);
  }, 0);

  /** The middle of the widest gap between the items, so that the way is always covered evenly. */
  function findGap(items, hole, clearance) {
    let widest = null;
    let widestGap = -1;
    for (const point of samples) {
      if (Math.hypot(point.x - hole.x, point.y - hole.y) < clearance) continue;
      let gap = Infinity;
      for (const item of items) gap = Math.min(gap, Math.hypot(point.x - item.x, point.y - item.y));
      if (gap <= widestGap) continue;
      widest = point;
      widestGap = gap;
    }
    const { x, y } = widest ?? samples[0];
    return { x: x + random(-ITEM_OFFSET, ITEM_OFFSET), y: y + random(-ITEM_OFFSET, ITEM_OFFSET) };
  }

  return { getPoint, findGap, itemCount: Math.round(length / ITEM_SPACING) };
}
