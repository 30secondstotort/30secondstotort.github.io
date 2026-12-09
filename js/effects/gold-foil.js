import { createCanvas, fitCanvas, withStops } from '../lib/canvas.js';
import { hasFinePointer } from '../lib/environment.js';
import { runWhileVisible } from '../lib/frame-loop.js';
import { approach } from '../lib/math.js';
import { onLayout } from '../lib/resize.js';
import { getScrollProgress } from '../lib/scroll-progress.js';

const PATTERN_URL = new URL('../../assets/effects/card-suits.svg', import.meta.url);
const PATTERN_SIZE = 112; // the same as the CSS background of the card
const IDLE_INTERVAL = 30;
const GOLD = [
  [0, '#ffe9a8'],
  [0.35, '#f5c451'],
  [0.6, '#fff0bf'],
  [1, '#d9a13a'],
];
const LIGHT = [
  [0, 'rgb(255 255 255 / 75%)'],
  [0.5, 'rgb(255 255 255 / 30%)'],
  [1, 'rgb(255 255 255 / 0%)'],
];
const GLOW = [
  [0, 'rgb(255 200 120 / 14%)'],
  [1, 'rgb(255 180 100 / 0%)'],
];

/** Solitaire Fortune: the suits on the card are gold foil that shines where the light falls. */
export async function startGoldFoil(card) {
  const image = new Image();
  image.src = PATTERN_URL;
  await image.decode();

  const canvas = createCanvas('effect-layer gold-foil');
  const context = canvas.getContext('2d');
  const foil = createCanvas('').getContext('2d');
  card.prepend(canvas);

  const light = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let isMouseOver = false;
  let width;
  let height;

  onLayout(() => {
    width = card.clientWidth;
    height = card.clientHeight;
    fitCanvas(context, width, height);
    bakeFoil(foil, image, width, height);
    light.x ||= width * 0.5;
    light.y ||= height * 0.3;
    draw();
  });

  card.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const bounds = card.getBoundingClientRect();
    light.targetX = event.clientX - bounds.left;
    light.targetY = event.clientY - bounds.top;
    isMouseOver = true;
  });
  card.addEventListener('pointerleave', () => (isMouseOver = false));

  /** Without a mouse the light wanders on its own and is gently pushed back from the edges. */
  function wander(time, elapsed) {
    const returnX = Math.max(0, -light.x) + Math.min(0, width - light.x);
    const returnY = Math.max(0, -light.y) + Math.min(0, height - light.y);
    light.x += (Math.sin(time * 0.37) * 26 + Math.sin(time * 0.13 + 1.7) * 16 + returnX * 0.3) * elapsed;
    light.y += (Math.cos(time * 0.29 + 0.6) * 20 + Math.sin(time * 0.11) * 12 + returnY * 0.3) * elapsed;
  }

  function moveLight(now, elapsed) {
    if (!isMouseOver && hasFinePointer) {
      wander(now / 1000, elapsed);
      return;
    }
    if (!isMouseOver) {
      const progress = getScrollProgress(card);
      light.targetX = width * (1.05 - 1.1 * progress);
      light.targetY = height * (0.2 + 0.75 * progress);
    }
    const amount = approach(isMouseOver ? 0.08 : 0.05, elapsed);
    light.x += (light.targetX - light.x) * amount;
    light.y += (light.targetY - light.y) * amount;
  }

  function fillWithLight(radius, stops) {
    context.fillStyle = withStops(context.createRadialGradient(light.x, light.y, 0, light.x, light.y, radius), stops);
    context.fillRect(0, 0, width, height);
  }

  function draw() {
    const radius = isMouseOver ? 190 : 240;
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, width, height);
    fillWithLight(radius, LIGHT);
    context.globalCompositeOperation = 'source-in'; // the foil shows only where the light is
    context.drawImage(foil.canvas, 0, 0, width, height);
    context.globalCompositeOperation = 'lighter';
    fillWithLight(radius * 1.1, GLOW);
  }

  runWhileVisible(
    card,
    (now, elapsed) => {
      moveLight(now, elapsed);
      draw();
    },
    { interval: () => (isMouseOver ? 0 : IDLE_INTERVAL) },
  );
}

/** Fills the suit pattern with a gold gradient. */
function bakeFoil(context, image, width, height) {
  const pixelRatio = fitCanvas(context, width, height);
  context.fillStyle = withStops(context.createLinearGradient(0, 0, width, height), GOLD);
  context.fillRect(0, 0, width, height);

  const tile = createCanvas('');
  tile.width = PATTERN_SIZE * pixelRatio;
  tile.height = PATTERN_SIZE * pixelRatio;
  tile.getContext('2d').drawImage(image, 0, 0, tile.width, tile.height);
  context.setTransform(1, 0, 0, 1, 0, 0); // tiles are already in device pixels
  context.globalCompositeOperation = 'destination-in';
  context.fillStyle = context.createPattern(tile, 'repeat');
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
}
