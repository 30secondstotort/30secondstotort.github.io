import { createCanvas } from './canvas.js';

const MAX_PIXEL_RATIO = 2;

/**
 * A small canvas that travels with an object. Clearing and compositing it is far cheaper
 * than redrawing the whole card. Drawing still uses the coordinates of the card.
 */
export class FollowingCanvas {
  #halfSize;
  #pixelRatio = 1;

  constructor(className, halfSize) {
    this.element = createCanvas(className);
    this.context = this.element.getContext('2d');
    this.#halfSize = halfSize;
  }

  resize() {
    this.#pixelRatio = Math.min(MAX_PIXEL_RATIO, devicePixelRatio || 1);
    const size = this.#halfSize * 2;
    this.element.width = size * this.#pixelRatio;
    this.element.height = size * this.#pixelRatio;
    this.element.style.width = `${size}px`;
    this.element.style.height = `${size}px`;
  }

  clear() {
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.clearRect(0, 0, this.element.width, this.element.height);
  }

  /** Clears the canvas and centers it on a point of the card. */
  moveTo(x, y) {
    // Whole pixels keep the picture sharp; the fraction stays in the drawing itself.
    const left = Math.round(x - this.#halfSize);
    const top = Math.round(y - this.#halfSize);
    this.clear();
    this.element.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    this.context.setTransform(this.#pixelRatio, 0, 0, this.#pixelRatio, 0, 0);
    this.context.translate(-left, -top);
  }
}
