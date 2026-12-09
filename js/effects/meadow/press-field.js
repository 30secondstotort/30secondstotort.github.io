import { clamp, smoothstep } from '../../lib/math.js';

const CELL_SIZE = 15;
const CHANNELS = 4; // of the texture; the last one is not used
const RADIUS = 92;
const FULL_PRESS_SPEED = 420;
const MAX_STEP = 0.017;
const REST_THRESHOLD = 0.003;

/**
 * Grass under the mouse. The meadow is covered with a coarse grid of damped springs: the cursor pushes
 * them along its path, then they swing back. The grid goes to the GPU as a small texture.
 */
export class PressField {
  columns = 0;
  rows = 0;
  offsets = new Float32Array();
  #velocities = new Float32Array();
  #width = 0;
  #height = 0;
  #cursor = null; // where the mouse is, null when it is outside
  #hand = null; // follows the cursor smoothly and presses the grass
  #handVelocity = { x: 0, y: 0 };

  resize(width, height) {
    this.#width = width;
    this.#height = height;
    this.columns = Math.ceil(width / CELL_SIZE);
    this.rows = Math.ceil(height / CELL_SIZE);
    this.offsets = new Float32Array(this.columns * this.rows * CHANNELS);
    this.#velocities = new Float32Array(this.offsets.length);
  }

  get isPressed() {
    return this.#cursor !== null;
  }

  press(x, y) {
    this.#cursor = { x, y };
    this.#hand ??= { x, y };
  }

  release() {
    this.#cursor = null;
  }

  /** Returns true if the grass has moved. */
  update(elapsed) {
    if (!this.#hand || elapsed <= 0) return false;
    const steps = Math.ceil(elapsed / MAX_STEP);
    for (let i = 0; i < steps; i++) this.#step(elapsed / steps);
    return true;
  }

  #step(elapsed) {
    const start = this.#hand;
    const push = this.#moveHand(start, elapsed);
    let energy = 0;

    for (let row = 0, index = 0; row < this.rows; row++) {
      for (let column = 0; column < this.columns; column++, index += CHANNELS) {
        const x = ((column + 0.5) / this.columns) * this.#width;
        const y = ((row + 0.5) / this.rows) * this.#height;
        const press = this.isPressed ? this.#getPress(x, y, start, push) : null;
        energy = Math.max(energy, this.#moveCell(index, press, elapsed));
      }
    }

    if (this.isPressed || energy >= REST_THRESHOLD) return;
    this.offsets.fill(0);
    this.#velocities.fill(0);
    this.#hand = null;
  }

  /** Moves the hand and returns the direction and the strength of its push. */
  #moveHand(start, elapsed) {
    if (this.#cursor) {
      const follow = 1 - Math.exp(-elapsed * 16);
      this.#hand = {
        x: start.x + (this.#cursor.x - start.x) * follow,
        y: start.y + (this.#cursor.y - start.y) * follow,
      };
    }
    const smoothing = 1 - Math.exp(-elapsed * 12);
    const velocity = this.#handVelocity;
    velocity.x += ((this.#hand.x - start.x) / elapsed - velocity.x) * smoothing;
    velocity.y += ((this.#hand.y - start.y) / elapsed - velocity.y) * smoothing;

    const speed = Math.hypot(velocity.x, velocity.y);
    if (speed <= 1) return { x: 0, y: 0, strength: Math.min(1, speed / FULL_PRESS_SPEED) };
    return { x: velocity.x / speed, y: velocity.y / speed, strength: Math.min(1, speed / FULL_PRESS_SPEED) };
  }

  /** How the hand bends one cell on its way from `start`, or null if the cell is too far. */
  #getPress(x, y, start, push) {
    const pathX = this.#hand.x - start.x;
    const pathY = this.#hand.y - start.y;
    const pathLength = pathX ** 2 + pathY ** 2;
    const along = pathLength > 0.01 ? clamp(((x - start.x) * pathX + (y - start.y) * pathY) / pathLength, 0, 1) : 1;
    const awayX = x - (start.x + pathX * along);
    const awayY = (y - (start.y + pathY * along)) * 1.3; // the field is seen at an angle
    const distance = Math.hypot(awayX, awayY);
    if (distance >= RADIUS) return null;

    const weight = smoothstep(1 - distance / RADIUS);
    return {
      weight,
      targets: [
        (push.x * push.strength * 1.15 + (awayX / RADIUS) * 1.1) * weight,
        (push.y * push.strength * 0.8 + (awayY / RADIUS) * 0.3) * weight,
        weight * (0.45 + 0.5 * push.strength),
      ],
    };
  }

  /** Advances the three springs of a cell and returns how much it still moves. */
  #moveCell(index, press, elapsed) {
    const { offsets } = this;
    const velocities = this.#velocities;
    const stiffness = press ? 40 + 150 * press.weight : 34;
    const damping = 2 * Math.sqrt(stiffness) * (press ? 0.95 : 0.5);
    for (let axis = 0; axis < 3; axis++) {
      const target = press ? press.targets[axis] : 0;
      const at = index + axis;
      velocities[at] += ((target - offsets[at]) * stiffness - velocities[at] * damping) * elapsed;
      offsets[at] += velocities[at] * elapsed;
    }
    return Math.abs(offsets[index]) + Math.abs(velocities[index]) + Math.abs(offsets[index + 2]);
  }
}
