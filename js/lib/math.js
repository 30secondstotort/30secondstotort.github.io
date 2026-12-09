export const TAU = Math.PI * 2;

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const lerp = (from, to, amount) => from + (to - from) * amount;
export const smoothstep = (t) => t * t * (3 - 2 * t);
export const modulo = (value, size) => ((value % size) + size) % size;

/** How far an exponential approach gets in `seconds` when `remaining` is left after one second. */
export const approach = (remaining, seconds) => 1 - remaining ** seconds;

/** Brings an angle into the -π..π range. */
export const wrapAngle = (angle) => modulo(angle + Math.PI, TAU) - Math.PI;

export const random = (min, max) => min + Math.random() * (max - min);
export const chance = (probability) => Math.random() < probability;
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const randomSign = () => (chance(0.5) ? -1 : 1);
