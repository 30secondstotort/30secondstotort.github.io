import { addLightDust } from '../lib/light-dust.js';
import { addSunRays } from '../lib/sun-rays.js';

/** The same rays that are baked into assets/effects/rays-sunset-*.webp: [angle, half width]. */
const RAYS = [
  [2.9776, 0.0252],
  [2.7731, 0.0224],
  [2.7004, 0.0256],
  [2.6874, 0.0149],
  [2.6482, 0.0274],
  [2.6171, 0.0081],
  [2.5885, 0.0155],
  [2.5847, 0.0317],
  [2.3972, 0.0106],
  [2.3671, 0.0324],
  [2.3188, 0.0097],
  [2.2542, 0.0122],
  [2.1636, 0.0354],
  [2.1597, 0.0259],
  [1.961, 0.0203],
  [1.9386, 0.0107],
  [1.9328, 0.0268],
  [1.9009, 0.0265],
  [1.8319, 0.0345],
  [1.8007, 0.0121],
  [1.6796, 0.0235],
  [1.671, 0.026],
];

const getSunPosition = (width, height) => [width * 1.02, height * -0.06];

/** Owners Club: evening light over the race track. */
export function startSunset(card) {
  addLightDust(card, (layer) => card.prepend(layer), {
    areaPerSpeck: 5200,
    radius: [0.5, 2.1],
    driftX: [-3, 3],
    twinkle: [0.6, 2],
    swayX: { amount: 4, speed: 0.5 },
    swayY: { amount: 0, speed: 1 },
    color: [255, 215, 160],
    sun: getSunPosition,
    rays: RAYS,
    raySpread: 1.6,
    growth: 0.6,
    brightness: [0.08, 0.75],
    pulse: [0.6, 0.4],
    falloff: [1, 0, 1],
  });

  const getSun = (width, height) => {
    const [x, y] = getSunPosition(width, height);
    return { x, y, size: Math.hypot(width, height) * 1.25, glow: height * 0.95 };
  };
  addSunRays(card, (rays) => card.prepend(rays), getSun, { variant: 'sunset' });
}
