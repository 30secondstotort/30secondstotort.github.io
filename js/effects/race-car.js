import { createCanvas, fillCircle, fitCanvas, tracePolyline, withStops } from '../lib/canvas.js';
import { prefersReducedMotion } from '../lib/environment.js';
import { runWhileVisible } from '../lib/frame-loop.js';
import { chance, pick, random } from '../lib/math.js';
import { onLayout } from '../lib/resize.js';

const STREAK_SCALE = 0.3; // a tiny canvas stretched over the card gives soft streaks without a blur filter
const REMEASURE_INTERVAL = 4000;
const PIPE_HEIGHTS = [0.27, 0.73];
const ROAD_SPEED = 900;
const DASH = { period: 90, length: 46, slant: 4 };
const BACKFIRE_DURATION = 170;

const createLayer = (card) => {
  const canvas = createCanvas('effect-layer');
  card.prepend(canvas);
  return canvas.getContext('2d');
};

const isAlive = (particle, now) => now - particle.startedAt < particle.lifetime;

/** Racemasters: the phone is the body of a car that rushes along a road. */
export function startRaceCar(card) {
  if (prefersReducedMotion) return;

  const car = card.querySelector('.race-car');
  const exhaust = card.querySelector('.race-car__exhaust');
  const wheels = [...card.querySelectorAll('.race-car__wheel')];
  const context = createLayer(card);
  const streakContext = createLayer(card); // prepended last, so it is under the road
  let width;
  let height;
  let bounce = 0;
  let measured = null;
  let roadOffset = 0;
  let smoke = [];
  let dust = [];
  let streaks = [];
  let backfireAt = -Infinity;
  let nextBackfireAt = 1500;

  onLayout(() => {
    width = card.clientWidth;
    height = card.clientHeight;
    fitCanvas(context, width, height);
    streakContext.canvas.width = width * STREAK_SCALE;
    streakContext.canvas.height = height * STREAK_SCALE;
    streakContext.setTransform(STREAK_SCALE, 0, 0, STREAK_SCALE, 0, 0);
    measured = null;
  });

  /** Positions of the pipes and the wheels. Measuring is slow, so it is done only once in a while. */
  function measureCar(now) {
    const origin = card.getBoundingClientRect();
    const pipe = exhaust.getBoundingClientRect();
    measured = {
      at: now,
      bounce,
      pipeX: pipe.left - origin.left + 2,
      pipeYs: PIPE_HEIGHTS.map((share) => pipe.top - origin.top + pipe.height * share),
      wheels: wheels.map((wheel) => {
        const bounds = wheel.getBoundingClientRect();
        return { x: (bounds.left + bounds.right) / 2 - origin.left, y: bounds.bottom - origin.top - 6 };
      }),
    };
  }

  function emit(now, wheelShift) {
    const { pipeX, pipeYs } = measured;
    if (chance(0.6)) {
      smoke.push({
        x: pipeX,
        y: pick(pipeYs),
        velocityX: random(-180, -90),
        velocityY: random(-37, -12),
        radius: random(4, 8),
        startedAt: now,
        lifetime: random(1000, 1600),
        color: '235 235 240',
        alpha: 0.5,
      });
    }
    for (const wheel of measured.wheels) {
      if (!chance(0.4)) continue;
      dust.push({
        x: wheel.x - 16,
        y: wheel.y + wheelShift,
        velocityX: random(-320, -160),
        velocityY: random(-70, -20),
        radius: random(2, 5),
        startedAt: now,
        lifetime: random(600, 1000),
      });
    }
    if (chance(0.22)) streaks.push(createStreak());
    if (now > nextBackfireAt) backfire(now);
  }

  function createStreak() {
    const isNear = chance(0.3);
    return {
      x: width + 60,
      y: height * (isNear ? random(0.45, 0.9) : random(0.3, 0.9)),
      length: isNear ? random(200, 440) : random(90, 210),
      speed: isNear ? random(1100, 1600) : random(550, 800),
      alpha: isNear ? random(0.1, 0.17) : random(0.05, 0.1),
      thickness: isNear ? random(2.5, 4.5) : random(1.5, 2.7),
    };
  }

  function backfire(now) {
    backfireAt = now;
    nextBackfireAt = now + random(1800, 4400);
    for (const y of measured.pipeYs) {
      for (let i = 0; i < 5; i++) {
        smoke.push({
          x: measured.pipeX,
          y,
          velocityX: random(-260, -140),
          velocityY: random(-20, 20),
          radius: random(3, 6),
          startedAt: now,
          lifetime: 700,
          color: '70 65 75',
          alpha: 0.35,
        });
      }
    }
  }

  function drawFlames(now) {
    const progress = (now - backfireAt) / BACKFIRE_DURATION;
    if (progress >= 1) return;
    const { pipeX: x, pipeYs } = measured;
    for (const y of pipeYs) {
      const length = random(26, 40) * (1 - progress * 0.4);
      context.fillStyle = withStops(context.createLinearGradient(x, 0, x - length, 0), [
        [0, 'rgb(255 255 220 / 95%)'],
        [0.35, 'rgb(255 190 60 / 90%)'],
        [1, 'rgb(255 90 30 / 0%)'],
      ]);
      context.beginPath();
      context.moveTo(x, y - 4);
      context.quadraticCurveTo(x - length * 0.6, y - 7, x - length, y);
      context.quadraticCurveTo(x - length * 0.6, y + 7, x, y + 4);
      context.fill();
    }
  }

  function drawRoad(top) {
    const roadHeight = height - top;
    context.fillStyle = withStops(context.createLinearGradient(0, top, 0, height), [
      [0, 'rgb(40 18 10 / 20%)'],
      [1, 'rgb(40 18 10 / 30%)'],
    ]);
    context.fillRect(0, top, width, roadHeight);

    const y = top + roadHeight * 0.62;
    context.fillStyle = 'rgb(255 240 215 / 35%)';
    for (let x = -roadOffset; x < width + DASH.period; x += DASH.period) {
      tracePolyline(context, [
        [x, y - 2],
        [x + DASH.length, y - 2],
        [x + DASH.length + DASH.slant, y + 2.5],
        [x + DASH.slant, y + 2.5],
      ]);
      context.fill();
    }
  }

  function drawStreaks(elapsed) {
    streakContext.clearRect(0, 0, width, height);
    streakContext.lineCap = 'round';
    for (const streak of streaks) {
      streak.x -= streak.speed * elapsed;
      const { x, y, length, alpha, thickness } = streak;
      streakContext.strokeStyle = withStops(streakContext.createLinearGradient(x, 0, x + length, 0), [
        [0, 'rgb(255 255 255 / 0%)'],
        [0.18, `rgb(255 248 240 / ${alpha})`],
        [1, 'rgb(255 248 240 / 0%)'],
      ]);
      streakContext.lineWidth = thickness;
      tracePolyline(streakContext, [
        [x, y],
        [x + length, y],
      ]);
      streakContext.stroke();
    }
    streaks = streaks.filter((streak) => streak.x + streak.length > -10);
  }

  function drawDust(now, elapsed) {
    for (const speck of dust) {
      const age = (now - speck.startedAt) / speck.lifetime;
      speck.x += speck.velocityX * elapsed;
      speck.y += speck.velocityY * elapsed;
      speck.velocityY += 60 * elapsed;
      context.fillStyle = `rgb(255 215 170 / ${(1 - age) * 0.45})`;
      fillCircle(context, speck.x, speck.y, speck.radius * (1 + age * 1.8));
    }
  }

  function drawSmoke(now, elapsed) {
    for (const puff of smoke) {
      const age = (now - puff.startedAt) / puff.lifetime;
      puff.x += puff.velocityX * elapsed;
      puff.y += puff.velocityY * elapsed;
      puff.velocityX *= 0.985;
      context.fillStyle = `rgb(${puff.color} / ${(1 - age) * puff.alpha})`;
      fillCircle(context, puff.x, puff.y, puff.radius * (1 + age * 3));
    }
  }

  runWhileVisible(card, (now, elapsed) => {
    if (!measured || now - measured.at > REMEASURE_INTERVAL) measureCar(now);

    bounce = -1.5 * (1 - Math.cos((now / 500) * Math.PI));
    car.style.transform = `translate3d(0, ${bounce.toFixed(2)}px, 0)`;
    const wheelShift = bounce - measured.bounce;
    roadOffset = (roadOffset + ROAD_SPEED * elapsed) % DASH.period;
    smoke = smoke.filter((puff) => isAlive(puff, now));
    dust = dust.filter((speck) => isAlive(speck, now));
    emit(now, wheelShift);

    drawStreaks(elapsed);
    context.clearRect(0, 0, width, height);
    drawFlames(now);
    drawRoad(measured.wheels[0].y + wheelShift - 14);
    drawDust(now, elapsed);
    drawSmoke(now, elapsed);
  });
}
