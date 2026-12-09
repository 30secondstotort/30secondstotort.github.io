/** Two small rings that spread from the point of a click: the shot is on its way. Styled in css/effects.css. */
export function showTargetMark(card, { x, y }) {
  const mark = document.createElement('i');
  mark.className = 'target-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.style.left = `${x}px`;
  mark.style.top = `${y}px`;
  mark.addEventListener('animationend', ({ pseudoElement }) => {
    if (pseudoElement === '::after') mark.remove(); // the second ring is the last one
  });
  card.append(mark);
}
