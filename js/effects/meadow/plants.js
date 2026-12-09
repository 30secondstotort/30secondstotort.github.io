import { chance, clamp, lerp, pick, random, smoothstep, TAU } from '../../lib/math.js';
import { isBehindPhone } from '../../lib/occlusion.js';

const FLOWER_COLORS = [
  [1, 0.56, 0.78],
  [0.8, 0.62, 1],
  [1, 1, 1],
  [1, 0.84, 0.42],
  [1, 0.45, 0.52],
];
const FLOWER_CHANCE = 0.013;
const SMALL_SCREEN = 600;
const DETAILED_FROM_HEIGHT = 26; // smaller blades get a simpler mesh
const FADING_DEPTH = 0.06; // blades at the horizon are transparent
const OCCLUSION_MARGIN = 4;

/** The same noise as in shaders.js. It tints neighboring blades alike. */
function noise(x, y) {
  const hash = (cellX, cellY) => {
    const value = Math.sin(cellX * 127.1 + cellY * 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  const u = smoothstep(x - cellX);
  const v = smoothstep(y - cellY);
  return lerp(
    lerp(hash(cellX, cellY), hash(cellX + 1, cellY), u),
    lerp(hash(cellX, cellY + 1), hash(cellX + 1, cellY + 1), u),
    v,
  );
}

/**
 * Plants the meadow in rows, from the horizon to the viewer. Every plant is eight numbers, see shaders.js.
 * @returns {{ near: number[], far: number[], fading: number[], flowers: number[] }}
 */
export function plantMeadow(width, height, phones) {
  const near = [];
  const far = [];
  const fading = [];
  const flowers = [];
  const baseScale = width < SMALL_SCREEN ? 0.8 : 1;
  const isHidden = (x, y) => isBehindPhone(phones, x, y, OCCLUSION_MARGIN);

  const getHorizon = (x) => {
    const u = x / width;
    return height * (0.085 + 0.06 * Math.sin(u * 3.3 + 2.5) + 0.014 * Math.sin(u * 8 + 1));
  };

  for (let rowY = 0; rowY < height + 34;) {
    const closeness = Math.min(1, rowY / height);
    const scale = (0.2 + 0.8 * closeness ** 1.15) * baseScale;
    const density = Math.max(scale, 0.36 * baseScale); // far rows are not packed endlessly
    const step = density * 7.8;

    for (let columnX = random(-20, step - 20); columnX < width + 20; columnX += step) {
      const x = columnX + random(-0.5, 0.5) * step;
      const horizon = getHorizon(x);
      const y = horizon + Math.max(0, rowY + random(-4, 4) * density) * (1 - horizon / height);
      const bladeHeight = scale * random(40, 74);
      const top = y - bladeHeight;
      const reach = bladeHeight / 2;
      if (isHidden(x, y) && isHidden(x - reach, top) && isHidden(x + reach, top)) continue;

      const depth = clamp((y - horizon) / (height - horizon), 0, 1);
      const tint = noise(x * 0.006, depth * 5) * 0.6 + random(0, 0.4);
      const depthAndShade = Math.round(depth * 1000) + random(0, 0.99);
      const blade = [
        x,
        y,
        bladeHeight,
        density * random(6, 10.5),
        random(-0.42, 0.42),
        random(0, TAU),
        tint,
        depthAndShade,
      ];
      if (depth < FADING_DEPTH) fading.push(blade);
      else if (bladeHeight < DETAILED_FROM_HEIGHT) far.push(blade);
      else near.push(blade);

      const canBloom = closeness > 0.1 && !isHidden(x, y - bladeHeight * 0.8);
      if (canBloom && chance(FLOWER_CHANCE * Math.min(1, closeness * 2))) {
        flowers.push([
          x,
          y,
          bladeHeight * random(0.8, 1),
          scale * random(8, 11.5),
          ...pick(FLOWER_COLORS),
          random(0, TAU),
        ]);
      }
    }
    rowY += density * 8.6;
  }

  return {
    // Opaque grass goes front to back, so the depth test skips the pixels hidden by closer blades.
    near: near.reverse().flat(),
    far: far.reverse().flat(),
    // Transparent plants have to go back to front.
    fading: fading.flat(),
    flowers: flowers.flat(),
  };
}
