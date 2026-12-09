import { onLayout } from './resize.js';

const RAY_LAYERS = 3;

/**
 * Adds the baked sun rays of css/effects.css to a card.
 *
 * @param {(rays: Element) => void} place puts the element into the card
 * @param {(width: number, height: number) => { x: number, y: number, size: number, glow: number }} getSun
 *   position of the sun, size of the ray images and radius of the glow
 * @param {{ variant: 'sunset' | 'daylight' }} options
 */
export function addSunRays(card, place, getSun, { variant }) {
  const rays = document.createElement('div');
  rays.className = `sun-rays sun-rays--${variant}`;
  rays.setAttribute('aria-hidden', 'true');
  rays.append(...Array.from({ length: RAY_LAYERS }, () => document.createElement('i')));
  place(rays);

  onLayout(() => {
    const { x, y, size, glow } = getSun(card.clientWidth, card.clientHeight);
    // Sunset rays spread to the left of the sun, daylight rays to the right.
    const raysX = variant === 'sunset' ? x - size : x;
    const properties = { '--sun-x': x, '--sun-y': y, '--rays-x': raysX, '--rays-size': size, '--glow-radius': glow };
    for (const [name, value] of Object.entries(properties)) rays.style.setProperty(name, `${value}px`);
  });
}
