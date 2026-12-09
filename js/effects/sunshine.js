import { addLightDust } from '../lib/light-dust.js';
import { addSunRays } from '../lib/sun-rays.js';

/** The same rays that are baked into assets/effects/rays-sun-*.webp: [angle, half width]. */
const RAYS = [
  [0.4094, 0.0148],
  [0.4566, 0.0279],
  [0.5224, 0.0443],
  [0.5238, 0.0269],
  [0.5443, 0.0182],
  [0.6884, 0.0145],
  [0.7943, 0.0129],
  [0.9417, 0.0152],
  [0.9554, 0.0416],
  [1.0573, 0.017],
  [1.0803, 0.0417],
  [1.1266, 0.0106],
  [1.4268, 0.0261],
  [1.4495, 0.0112],
];

/** Domino Delights: morning sun over the meadow. */
export function startSunshine(card) {
  const getSun = (width, height) => ({
    x: width * 0.08,
    y: height * -0.08,
    size: Math.hypot(width, height) * 1.04,
    glow: height * 0.72,
  });
  addSunRays(card, (rays) => card.append(rays), getSun, { variant: 'daylight' });

  addLightDust(card, (layer) => card.append(layer), {
    areaPerSpeck: 9000,
    radius: [0.6, 2.2],
    driftX: [-1.8, 4.2],
    twinkle: [0.5, 2],
    swayX: { amount: 5, speed: 0.6 },
    swayY: { amount: 2, speed: 0.4 },
    color: [255, 250, 215],
    sun: (width, height) => [width * 0.08 - 20, height * -0.08 - 20],
    rays: RAYS,
    raySpread: 2.2,
    growth: 0.7,
    brightness: [0.15, 0.7],
    pulse: [0.55, 0.45],
    falloff: [0.4, 0.8, 1.1],
  });
}
