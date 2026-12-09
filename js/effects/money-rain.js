import { createCanvas, fillCircle, fillRoundRect, fitCanvas } from '../lib/canvas.js';
import { prefersReducedMotion } from '../lib/environment.js';
import { runWhileVisible } from '../lib/frame-loop.js';
import { random, TAU } from '../lib/math.js';
import { isBehindPhone, measurePhones } from '../lib/occlusion.js';
import { onLayout } from '../lib/resize.js';

const AREA_PER_BILL = 26_000;
const BILL = { width: 26, height: 13, padding: 1, reach: 20 };
const FACE_COLORS = ['#5fbf5a', '#4aa846'];

/** Partymasters: banknotes flutter down behind the phone. */
export function startMoneyRain(card) {
  const canvas = createCanvas('effect-layer');
  const context = canvas.getContext('2d');
  card.prepend(canvas);
  let bills = [];
  let phones = [];
  let faces = [];
  let pixelRatio = 1;

  function createBill(y) {
    return {
      x: random(0, card.clientWidth),
      y,
      scale: random(0.7, 1.3),
      fallSpeed: random(22, 48),
      phase: random(0, TAU),
      flipSpeed: random(1.2, 2.8),
      sway: random(14, 36),
      rotation: random(0, TAU),
      spin: random(-0.4, 0.4),
      alpha: random(0.55, 0.9),
    };
  }

  function layout() {
    const { clientWidth: width, clientHeight: height } = card;
    pixelRatio = fitCanvas(context, width, height);
    faces = FACE_COLORS.map((color) => bakeFace(color, pixelRatio * 1.2));
    phones = measurePhones(card, canvas);
    if (bills.length === 0) {
      bills = Array.from({ length: Math.round((width * height) / AREA_PER_BILL) }, () => createBill(random(0, height)));
    }
    draw(0);
  }

  function drawBill(bill, time) {
    const x = bill.x + Math.sin(time * 0.8 + bill.phase) * bill.sway;
    if (isBehindPhone(phones, x, bill.y, BILL.reach)) return;

    // Squashing the height imitates a bill turning around its long side.
    const turn = Math.cos(time * bill.flipSpeed + bill.phase);
    const squash = 0.25 + 0.75 * Math.abs(turn);
    const angle = bill.rotation + Math.sin(time / 1.4 + bill.phase) * 0.4;
    const cos = Math.cos(angle) * bill.scale * pixelRatio;
    const sin = Math.sin(angle) * bill.scale * pixelRatio;
    const width = BILL.width + BILL.padding * 2;
    const height = BILL.height + BILL.padding * 2;
    context.setTransform(cos, sin, -sin * squash, cos * squash, x * pixelRatio, bill.y * pixelRatio);
    context.globalAlpha = bill.alpha;
    context.drawImage(faces[turn > 0 ? 0 : 1], -width / 2, -height / 2, width, height);
  }

  function draw(now) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const bill of bills) drawBill(bill, now / 1000);
  }

  onLayout(layout);
  if (prefersReducedMotion) return;
  runWhileVisible(
    card,
    (now, elapsed) => {
      bills = bills.map((bill) => {
        bill.y += bill.fallSpeed * bill.scale * elapsed;
        bill.rotation += bill.spin * elapsed;
        return bill.y > card.clientHeight + 30 ? createBill(random(-card.clientHeight, 0) - 30) : bill;
      });
      draw(now);
    },
    { onEnter: () => (phones = measurePhones(card, canvas)) },
  );
}

/** Draws one side of a bill once. Each frame only stamps the ready image. */
function bakeFace(color, scale) {
  const { width, height, padding } = BILL;
  const face = createCanvas('');
  face.width = Math.ceil((width + padding * 2) * scale);
  face.height = Math.ceil((height + padding * 2) * scale);

  const context = face.getContext('2d');
  context.scale(scale, scale);
  context.translate(padding + width / 2, padding + height / 2);
  context.fillStyle = color;
  fillRoundRect(context, -width / 2, -height / 2, width, height, 2);
  context.strokeStyle = 'rgb(30 90 30 / 55%)';
  context.strokeRect(-width / 2 + 2.5, -height / 2 + 2.5, width - 5, height - 5);
  context.fillStyle = 'rgb(220 255 210 / 85%)';
  fillCircle(context, 0, 0, height * 0.32);
  context.fillStyle = '#2f7a2c';
  context.font = '700 7px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('$', 0, 0.5);
  return face;
}
