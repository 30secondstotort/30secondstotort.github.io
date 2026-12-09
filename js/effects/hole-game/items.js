import { fillCircle, fillRoundRect } from '../../lib/canvas.js';
import { pick, random } from '../../lib/math.js';

const COLORS = ['#ffd166', '#ff6b8b', '#3ddc97', '#8ecae6', '#ffffff', '#f4a261', '#c9a7ff'];
const EDGE = 12;
const MAX_ATTEMPTS = 30;

export const DISTANCE_FROM_HOLE = 40;

/** All shapes are drawn around the origin. */
const SHAPES = {
  box(context, size, color) {
    context.fillStyle = color;
    fillRoundRect(context, -size / 2, -size / 2, size, size, 2);
    context.fillStyle = 'rgb(0 0 0 / 18%)';
    context.fillRect(-size / 2, size / 4, size, size / 4);
  },

  ball(context, size, color) {
    context.fillStyle = color;
    fillCircle(context, 0, 0, size / 2);
    context.fillStyle = 'rgb(255 255 255 / 35%)';
    fillCircle(context, -size / 6, -size / 6, size / 6);
  },

  tree(context, size) {
    context.fillStyle = '#8a5a3b';
    context.fillRect(-1.2, 0, 2.4, size * 0.55);
    context.fillStyle = '#3ddc97';
    fillCircle(context, 0, -size * 0.1, size * 0.5);
  },

  car(context, size, color) {
    context.fillStyle = color;
    fillRoundRect(context, -size / 2, -size * 0.28, size, size * 0.56, 3);
    context.fillStyle = 'rgb(20 20 40 / 70%)';
    fillCircle(context, -size * 0.28, size * 0.3, size * 0.13);
    fillCircle(context, size * 0.28, size * 0.3, size * 0.13);
    context.fillStyle = 'rgb(180 220 255 / 80%)';
    context.fillRect(-size * 0.15, -size * 0.22, size * 0.3, size * 0.18);
  },
};

/** Boxes and balls are twice as common. */
const SPAWN_LIST = ['box', 'box', 'ball', 'ball', 'tree', 'car'];

/** @param {{ x: number, y: number }} spot */
export function createItem(spot, spawnedAt) {
  const kind = pick(SPAWN_LIST);
  return {
    x: spot.x,
    y: spot.y,
    kind,
    size: kind === 'car' ? random(11, 16) : random(7, 13),
    color: pick(COLORS),
    rotation: random(-0.5, 0.5),
    spawnedAt,
    fallsSince: null,
  };
}

/** A random place that is not under the text. New items keep away from the hole. */
export function findFreeSpot({ width, height, textBottom, hole, isHidden }) {
  let spot;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    spot = { x: random(EDGE, width - EDGE), y: random(height * 0.06, height - EDGE) };
    const isOverText = spot.x > width * 0.2 && spot.x < width * 0.8 && spot.y < textBottom;
    const isNearHole = Math.hypot(spot.x - hole.x, spot.y - hole.y) < hole.radius + DISTANCE_FROM_HOLE;
    if (!isOverText && !isNearHole && !isHidden(spot)) break;
  }
  return spot;
}

export function drawItem(context, { x, y, rotation, kind, size, color }, alpha) {
  context.save();
  context.globalAlpha = alpha;
  context.translate(x, y);
  context.rotate(rotation);
  SHAPES[kind](context, size, color);
  context.restore();
}
