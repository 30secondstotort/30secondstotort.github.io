/**
 * Marks the card under the mouse, which turns the cursor into a crosshair, see css/effects.css.
 *
 * A plain CSS cursor stays the same until scrolling stops, even over another card. A change of the style
 * makes the browser pick the cursor again at once, so the mark is also updated while the page scrolls.
 */
export function initAimCursor(cards) {
  let pointer = null;
  let isUpdatePlanned = false;

  function mark(element) {
    for (const card of cards) card.classList.toggle('is-aimed-at', card.contains(element));
  }

  addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return;
      pointer = { x: event.clientX, y: event.clientY };
      mark(event.target);
    },
    { passive: true },
  );

  addEventListener(
    'scroll',
    () => {
      if (!pointer || isUpdatePlanned) return;
      isUpdatePlanned = true;
      requestAnimationFrame(() => {
        isUpdatePlanned = false;
        mark(document.elementFromPoint(pointer.x, pointer.y));
      });
    },
    { passive: true },
  );
}
