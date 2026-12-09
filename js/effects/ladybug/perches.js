import { pick, random } from '../../lib/math.js';

const PERCH_LETTERS = 'DlhtLkbd'; // tall ones with a flat or thin top
const LETTER_PERCHES = 3;
const BOTTOM_MARGIN = 30;

/**
 * Places where the ladybug may land: the tops of letters and the screens of the phones.
 * An `area` is a rectangle to crawl around in; on a letter it only paces `reach` pixels back and forth.
 */
export function findPerches(card) {
  return [...findLetterPerches(card), ...findScreenPerches(card)];
}

function findScreenPerches(card) {
  const origin = card.getBoundingClientRect();
  const maxBottom = card.clientHeight - BOTTOM_MARGIN;

  return Array.from(card.querySelectorAll('.phone'), (phone) => {
    const bounds = phone.getBoundingClientRect();
    const left = bounds.left - origin.left;
    const top = bounds.top - origin.top;
    const isMain = phone.classList.contains('phone--tablet');
    // The main phone covers the inner halves of the side ones.
    const isLeft = left < card.clientWidth / 2;
    const inset = isMain ? { x: 18, y: 18 } : { x: 34, y: 40 };
    const area = {
      left: isMain || isLeft ? left + inset.x : left + bounds.width / 2,
      right: isMain || !isLeft ? left + bounds.width - inset.x : left + bounds.width / 2,
      top: top + inset.y,
      bottom: Math.min(top + bounds.height - BOTTOM_MARGIN, maxBottom),
    };
    return {
      x: random(area.left, area.right),
      y: area.top + (area.bottom - area.top) * random(0.2, 0.6),
      area,
    };
  }).filter(({ area }) => area.right - area.left > 20 && area.bottom - area.top > 40);
}

function findLetterPerches(card) {
  const title = card.querySelector('.card__title');
  const text = title.firstChild;
  const origin = card.getBoundingClientRect();
  const style = getComputedStyle(title);
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const fontAscent = measure.measureText('Hg').fontBoundingBoxAscent;

  const candidates = [...text.data.matchAll(new RegExp(`[${PERCH_LETTERS}]`, 'g'))];
  return Array.from({ length: LETTER_PERCHES }, () => {
    const { index, 0: letter } = pick(candidates);
    const range = document.createRange();
    range.setStart(text, index);
    range.setEnd(text, index + 1);
    const bounds = range.getBoundingClientRect();
    const letterAscent = measure.measureText(letter).actualBoundingBoxAscent;
    return {
      x: bounds.left - origin.left + bounds.width / 2,
      y: bounds.top - origin.top + fontAscent - letterAscent + 5,
      area: null,
      reach: Math.max(2, bounds.width / 4),
    };
  });
}
