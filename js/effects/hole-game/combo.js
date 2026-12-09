/** Time for the next bite at each multiplier, ms. The higher the multiplier, the less time there is. */
const WINDOWS = [3400, 3200, 3000, 2800, 2600];

/** Bites in a row needed for ×2, ×3, ×4 and ×5. */
const STEPS = [3, 7, 12, 18];

export const MAX_MULTIPLIER = STEPS.length + 1;

/** Every bite in time is worth more. A missed window burns the whole combo. */
export class Combo {
  multiplier = 1;
  raisedAt = -Infinity;
  #chain = 0;
  #lastBiteAt = -Infinity;

  /** Share of the window that is left, 0..1. */
  getTimeLeft(now) {
    return Math.max(0, 1 - (now - this.#lastBiteAt) / WINDOWS[this.multiplier - 1]);
  }

  update(now) {
    if (this.getTimeLeft(now) > 0) return;
    this.#chain = 0;
    this.multiplier = 1;
  }

  bite(now) {
    this.update(now);
    this.#chain += 1;
    this.#lastBiteAt = now;
    const multiplier = 1 + STEPS.filter((step) => this.#chain >= step).length;
    if (multiplier > this.multiplier) this.raisedAt = now;
    this.multiplier = multiplier;
  }
}
