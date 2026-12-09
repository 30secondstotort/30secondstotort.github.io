import { wait } from '../lib/wait.js';

const MAX_WAIT = 1500;

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const isInView = (element) => {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
};

function loadPictures(card) {
  // Some screenshots are hidden on narrow screens, and a hidden lazy image never loads.
  const images = [...card.querySelectorAll('img')].filter((image) => image.getClientRects().length > 0);
  return images.map((image) => image.decode());
}

/**
 * Shows a card once its pictures and effects are ready, so nobody sees it being put together.
 * A card in view fades in. The other ones just become visible. See .card in css/games.css.
 *
 * @param {HTMLElement} card
 * @param {Promise[]} effects
 */
export async function revealCard(card, effects = []) {
  await Promise.race([Promise.allSettled([...effects, ...loadPictures(card)]), wait(MAX_WAIT)]);
  // The first frame of the effects is drawn by now.
  await nextFrame();
  await nextFrame();
  card.classList.add(isInView(card) ? 'is-appearing' : 'is-ready');
}
