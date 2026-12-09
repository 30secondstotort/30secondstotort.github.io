import { createCanvas, fitCanvas } from '../lib/canvas.js';
import { prefersReducedMotion } from '../lib/environment.js';
import { random, TAU } from '../lib/math.js';

const COLORS = ['#f0b43c', '#ffd25e', '#f0932b', '#0071e3', '#d8344a', '#8b4cf0'];
const PIECES = 140;
const DURATION = 3200;
const FADE_FROM = 0.7;
const GRAVITY = 520;
const MAX_FALL_SPEED = 260;

/** Throws confetti up from behind an element. */
export function throwConfetti(source) {
  if (prefersReducedMotion) return;

  const context = createCanvas('confetti').getContext('2d');
  const { canvas } = context;
  document.body.append(canvas);
  fitCanvas(context, innerWidth, innerHeight, 1); // covers the whole window, so every pixel counts

  const bounds = source.getBoundingClientRect();
  const pieces = Array.from({ length: PIECES }, (_, index) => {
    const angle = Math.PI * random(1.05, 1.95);
    const speed = random(260, 780);
    return {
      x: random(bounds.left, bounds.right),
      y: bounds.top + bounds.height / 2,
      velocityX: Math.cos(angle) * speed,
      velocityY: Math.sin(angle) * speed,
      rotation: random(0, TAU),
      spin: random(-6, 6),
      width: random(4, 9),
      height: random(7, 14),
      color: COLORS[index % COLORS.length],
    };
  });

  const startedAt = performance.now();
  let previous = startedAt;

  requestAnimationFrame(function draw(now) {
    const elapsed = Math.min(0.05, Math.max(0, now - previous) / 1000);
    const progress = (now - startedAt) / DURATION;
    previous = now;

    context.clearRect(0, 0, innerWidth, innerHeight);
    context.globalAlpha = Math.min(1, Math.max(0, (1 - progress) / (1 - FADE_FROM)));
    for (const piece of pieces) {
      piece.velocityX *= 0.98;
      piece.velocityY = Math.min(piece.velocityY + GRAVITY * elapsed, MAX_FALL_SPEED);
      piece.x += piece.velocityX * elapsed;
      piece.y += piece.velocityY * elapsed;
      piece.rotation += piece.spin * elapsed;

      const visibleHeight = piece.height * Math.abs(Math.cos(piece.rotation * 1.7));
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.rotation);
      context.fillStyle = piece.color;
      context.fillRect(-piece.width / 2, -piece.height / 2, piece.width, visibleHeight);
      context.restore();
    }

    if (progress < 1) requestAnimationFrame(draw);
    else canvas.remove();
  });
}
