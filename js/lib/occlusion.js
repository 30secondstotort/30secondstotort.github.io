/** Phones cover a large part of every card. Whatever is fully behind one does not have to be drawn. */

const FRAME_INSET = 10; // keeps clear of the rounded corners

/**
 * Measures the phones of a card as rotated boxes in the coordinates of `layer`.
 * Sizes are halved: the test below works from the center of the box.
 */
export function measurePhones(card, layer) {
  const origin = layer.getBoundingClientRect();
  return Array.from(card.querySelectorAll('.phone'), (phone) => {
    const bounds = phone.getBoundingClientRect();
    const { a, b } = new DOMMatrix(getComputedStyle(phone).transform);
    const scale = Math.hypot(a, b) || 1;
    return {
      x: (bounds.left + bounds.right) / 2 - origin.left,
      y: (bounds.top + bounds.bottom) / 2 - origin.top,
      cos: a / scale,
      sin: b / scale,
      halfWidth: phone.offsetWidth / 2 - FRAME_INSET,
      halfHeight: phone.offsetHeight / 2 - FRAME_INSET,
    };
  });
}

export function isBehindPhone(phones, x, y, radius) {
  return phones.some((phone) => {
    const dx = x - phone.x;
    const dy = y - phone.y;
    return (
      Math.abs(dx * phone.cos + dy * phone.sin) < phone.halfWidth - radius &&
      Math.abs(dy * phone.cos - dx * phone.sin) < phone.halfHeight - radius
    );
  });
}
