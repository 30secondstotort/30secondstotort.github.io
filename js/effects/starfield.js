import { createCanvas, fillCircle, fitCanvas } from '../lib/canvas.js';
import { prefersReducedMotion } from '../lib/environment.js';
import { runWhileVisible } from '../lib/frame-loop.js';
import { createPointRenderer } from '../lib/gpu-points.js';
import { chance, random, TAU } from '../lib/math.js';
import { isBehindPhone, measurePhones } from '../lib/occlusion.js';
import { onLayout } from '../lib/resize.js';

const AREA_PER_STAR = 2600;
const BRIGHT_SHARE = 0.08;
const TWINKLE_INTERVAL = 30;

/** a = x, y, radius, phase; b = twinkle speed, is bright, is blue */
const STAR_SHADER = `
  float alpha = 0.25 + 0.75 * (0.5 + 0.5 * sin(a.w + uTime * b.x));
  bool isBright = b.y > 0.5;
  vec3 color = b.z > 0.5 ? vec3(0.812, 0.847, 1.0) : vec3(1.0);
  float sparkle = isBright ? max(0.0, (alpha - 0.75) * 2.4) : 0.0;
  emit(a.xy, a.z, isBright ? a.z * 4.0 + 1.0 : a.z + 1.0, alpha, color, sparkle);`;

/** Pocket Space: twinkling stars and an occasional shooting star. */
export function startStarfield(card) {
  const canvas = createCanvas('effect-layer');
  card.prepend(canvas);
  const renderer = createPointRenderer(card, canvas, { main: STAR_SHADER });
  const context = renderer ? null : canvas.getContext('2d');
  const updateMeteor = createMeteor(card, canvas);
  let stars = [];
  let lastDrawnAt = 0;

  function createStar() {
    const isBright = chance(BRIGHT_SHARE);
    return {
      x: random(0, card.clientWidth),
      y: random(0, card.clientHeight),
      radius: isBright ? random(1.2, 2.1) : random(0.4, 1.2),
      phase: random(0, TAU),
      speed: random(0.6, 2.4),
      isBright,
      isBlue: chance(0.5),
    };
  }

  function layout() {
    const { clientWidth: width, clientHeight: height } = card;
    stars = Array.from({ length: Math.round((width * height) / AREA_PER_STAR) }, createStar);
    if (renderer) {
      const pixelRatio = Math.min(1.5, devicePixelRatio || 1);
      const points = stars.flatMap((s) => [
        s.x,
        s.y,
        s.radius,
        s.phase,
        s.speed,
        Number(s.isBright),
        Number(s.isBlue),
        0,
      ]);
      renderer.setPoints(points, width, height, pixelRatio);
    } else {
      const phones = measurePhones(card, canvas);
      stars = stars.filter((star) => !isBehindPhone(phones, star.x, star.y, star.radius * 4));
      fitCanvas(context, width, height);
    }
    draw(prefersReducedMotion ? 0 : performance.now());
  }

  function draw(now) {
    if (renderer) {
      renderer.draw(now);
      return;
    }
    context.clearRect(0, 0, card.clientWidth, card.clientHeight);
    for (const { x, y, radius, phase, speed, isBright, isBlue } of stars) {
      const alpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(phase + (now / 1000) * speed));
      context.fillStyle = isBlue ? '#cfd8ff' : '#fff';
      context.globalAlpha = alpha;
      fillCircle(context, x, y, radius);
      if (!isBright || alpha <= 0.75) continue;
      context.globalAlpha = (alpha - 0.75) * 2.4;
      context.fillRect(x - radius * 4, y - 0.35, radius * 8, 0.7);
      context.fillRect(x - 0.35, y - radius * 4, 0.7, radius * 8);
    }
  }

  onLayout(layout);
  runWhileVisible(
    card,
    (now) => {
      updateMeteor(now);
      if (now - lastDrawnAt < TWINKLE_INTERVAL) return;
      lastDrawnAt = now;
      draw(now);
    },
    { onEnter: () => renderer?.updatePhones() },
  );
}

/** The shooting star is a single element moved by the compositor, so it needs no canvas. */
function createMeteor(card, layer) {
  const element = document.createElement('i');
  element.className = 'meteor';
  element.setAttribute('aria-hidden', 'true');
  layer.after(element);

  let flight = null;
  let nextFlightAt = 4000;

  function launch(now) {
    const path = card.clientWidth * random(0.18, 0.3);
    flight = {
      x: card.clientWidth * random(0.15, 0.75),
      y: card.clientHeight * random(0.04, 0.34),
      angle: Math.PI * random(0.12, 0.3),
      path,
      tail: path * 0.35,
      startedAt: now,
      duration: random(900, 1400),
    };
    element.style.width = `${flight.tail}px`;
  }

  return function update(now) {
    if (!flight && now > nextFlightAt) launch(now);
    if (!flight) return;

    const progress = (now - flight.startedAt) / flight.duration;
    if (progress >= 1) {
      flight = null;
      element.style.opacity = 0;
      nextFlightAt = now + random(12_000, 25_000);
      return;
    }
    const distance = flight.path * (1 - (1 - progress) ** 3);
    const x = flight.x + Math.cos(flight.angle) * distance - flight.tail;
    const y = flight.y + Math.sin(flight.angle) * distance;
    element.style.opacity = Math.sin(Math.PI * progress);
    element.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${flight.angle}rad) scaleX(${1 - progress / 2})`;
  };
}
