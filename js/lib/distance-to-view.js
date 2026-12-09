/** How far an element is from the visible part of the page, in pixels. Zero when it is on screen. */
export function getDistanceToView(element) {
  const { top, bottom } = element.getBoundingClientRect();
  return Math.max(0, top - innerHeight, -bottom);
}

export const byDistanceToView = (a, b) => getDistanceToView(a) - getDistanceToView(b);
