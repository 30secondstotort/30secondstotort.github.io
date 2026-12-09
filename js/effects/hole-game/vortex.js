import { fillCircle, tracePolyline, withStops } from '../../lib/canvas.js';
import { random, TAU } from '../../lib/math.js';

const FIRST_MULTIPLIER = 3;
const LIGHTNING_LEVEL = 1.4; // reached on the way to ×4
const STORM_LEVEL = 2.4; // reached on the way to ×5
const BOLT_DURATION = 190;
const BOLT_SEGMENTS = 10;
const MIN_BOLT_PAUSE = 260;
const ARM_SEGMENTS = 22;
const SPARK_COLORS = ['#ffd98a', '#ffffff', '#ff9df5'];
const SPARK_TRAIL = 5;

const rgb = (color, alpha) => `rgb(${color} / ${alpha})`;

/** A repeatable random number, so a spark keeps its angle for a whole flight without any stored state. */
const hash = (value) => {
  const noise = Math.sin(value * 91.7) * 43758.5;
  return noise - Math.floor(noise);
};

/**
 * From ×3 the hole turns into a vortex. ×4 adds lightning and ×5 is the full storm.
 * `level` is 1 at ×3, 2 at ×4 and 3 at ×5, and changes smoothly in between.
 */
export class Vortex {
  strength = 0;
  #level = 1;
  #angle = 0;
  #bolts = [];
  #nextBoltAt = 0;

  get isVisible() {
    return this.strength > 0.02;
  }

  update(multiplier, elapsed) {
    const isActive = multiplier >= FIRST_MULTIPLIER;
    const targetLevel = isActive ? multiplier - FIRST_MULTIPLIER + 1 : this.#level;
    this.strength += (Number(isActive) - this.strength) * Math.min(1, elapsed / 0.16);
    this.#level += (targetLevel - this.#level) * Math.min(1, elapsed / 0.22);
    // The angle is accumulated, so a change of speed never makes the vortex jump.
    this.#angle += elapsed * (1 + this.#level * 0.22);
  }

  /** Lightning answers a bite, unless the previous one is still in the air. */
  strike(now) {
    const lastBolt = this.#bolts.at(-1);
    if (!lastBolt || now - lastBolt.startedAt >= MIN_BOLT_PAUSE) this.#nextBoltAt = now;
  }

  drawAround(context, hole, now) {
    const { x, y, radius } = hole;
    const reach = 10 + this.#level * 8;
    context.save();
    context.globalAlpha = this.strength;
    this.#drawGlow(context, hole, radius + reach + 16);

    const angle = this.#angle;
    const level = this.#level;
    this.#drawArms(context, hole, {
      count: 4,
      inner: radius + 1,
      outer: radius + reach + 4,
      angle: angle * 2.1,
      span: 2.5,
      width: 9 + level * 2,
      color: '118 44 240',
      alpha: 0.75,
    });
    this.#drawArms(context, hole, {
      count: 3,
      inner: radius + 1,
      outer: radius + reach,
      angle: angle * 3.1 + 0.5,
      span: 2.2,
      width: 6 + level,
      color: '214 70 255',
      alpha: 0.8,
    });

    context.lineWidth = 5;
    context.strokeStyle = '#8a35f5';
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.stroke();

    context.globalCompositeOperation = 'lighter';
    this.#drawArms(context, hole, {
      count: 3,
      inner: radius,
      outer: radius + reach * 0.6,
      angle: angle * 4.4 + 1.3,
      span: 1.7,
      width: 3.2,
      color: '240 190 255',
      alpha: 0.85,
    });
    this.#drawSparks(context, hole, reach);
    if (level > LIGHTNING_LEVEL) this.#drawLightning(context, hole, now);
    context.restore();
  }

  /** Expects the context to be clipped to the hole. */
  drawInside(context, hole) {
    const { x, y, radius } = hole;
    context.save();
    context.globalAlpha = this.strength;
    context.fillStyle = withStops(context.createRadialGradient(x, y, radius * 0.55, x, y, radius), [
      [0, 'rgb(60 10 120 / 0%)'],
      [1, 'rgb(140 45 250 / 50%)'],
    ]);
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    context.globalCompositeOperation = 'lighter';
    const arms = { count: 2, inner: radius * 0.42, outer: radius * 0.98, span: 2.4, width: radius * 0.1, alpha: 0.38 };
    this.#drawArms(context, hole, { ...arms, angle: this.#angle * 3.6, color: '100 50 240' });
    this.#drawArms(context, hole, { ...arms, angle: this.#angle * 3.6 + TAU / 4, color: '180 70 255' });
    context.restore();
  }

  #drawGlow(context, { x, y, radius }, outerRadius) {
    context.fillStyle = withStops(context.createRadialGradient(x, y, radius * 0.9, x, y, outerRadius), [
      [0, rgb('168 70 255', 0.5 + 0.08 * this.#level)],
      [0.45, rgb('130 45 240', 0.26)],
      [1, rgb('110 40 230', 0)],
    ]);
    // A ring: the second arc runs backwards and cuts the hole out, so its center stays black.
    context.beginPath();
    context.arc(x, y, outerRadius, 0, TAU);
    context.arc(x, y, radius - 1, 0, TAU, true);
    context.fill();
  }

  /** Crescents that spiral from the outer radius to the inner one and get brighter on the way. */
  #drawArms(context, { x, y }, { count, inner, outer, angle, span, width, color, alpha }) {
    for (let arm = 0; arm < count; arm++) {
      const start = angle + (arm / count) * TAU;
      const outerEdge = [];
      const innerEdge = [];
      for (let i = 0; i <= ARM_SEGMENTS; i++) {
        const progress = i / ARM_SEGMENTS;
        const distance = outer + (inner - outer) * progress ** 0.8;
        const taper = Math.sin(Math.PI * Math.min(1, progress * 0.93 + 0.03)) ** 0.8;
        const halfWidth = (width * taper * (0.35 + 0.65 * progress)) / 2;
        const cos = Math.cos(start + span * progress);
        const sin = Math.sin(start + span * progress);
        outerEdge.push([x + cos * (distance + halfWidth), y + sin * (distance + halfWidth)]);
        innerEdge.unshift([x + cos * (distance - halfWidth), y + sin * (distance - halfWidth)]);
      }
      context.fillStyle = this.#createArmFill(context, x, y, start, span / TAU, color, alpha);
      tracePolyline(context, [...outerEdge, ...innerEdge]);
      context.fill();
    }
  }

  #createArmFill(context, x, y, start, turn, color, alpha) {
    if (!context.createConicGradient) return rgb(color, alpha * 0.7); // Safari before 16.1
    return withStops(context.createConicGradient(start, x, y), [
      [0, rgb(color, 0)],
      [turn * 0.55, rgb(color, alpha * 0.55)],
      [turn * 0.95, rgb(color, alpha)],
      [turn * 1.05, rgb(color, alpha)],
    ]);
  }

  #drawSparks(context, { x, y, radius }, reach) {
    const count = Math.round(5 + this.#level * 5);
    for (let i = 0; i < count; i++) {
      const flights = this.#angle * (0.75 + (i % 4) * 0.13) + i * 0.618;
      const flight = Math.floor(flights);
      const progress = flights - flight;
      const angle = hash(flight * 7.1 + i) * TAU + progress ** 2 * 3.6;
      const distance = radius + (reach + 16) * (1 - progress ** 2) - 2;
      const alpha = Math.min(1, progress * 5) * Math.min(1, (1 - progress) * 6);
      const size = (i % 3 ? 1.1 : 1.7) * (1 - progress * 0.4);
      const trail = 0.1 + progress * 0.35;

      context.fillStyle = SPARK_COLORS[i % SPARK_COLORS.length];
      for (let dot = 0; dot < SPARK_TRAIL; dot++) {
        const lag = dot / SPARK_TRAIL;
        const dotAngle = angle - trail * lag;
        const dotDistance = distance + trail * lag * 9;
        context.globalAlpha = this.strength * alpha * (1 - lag) ** 2;
        fillCircle(
          context,
          x + Math.cos(dotAngle) * dotDistance,
          y + Math.sin(dotAngle) * dotDistance,
          size * (1 - lag * 0.6),
        );
      }
    }
  }

  #createBolt(now) {
    const start = random(0, TAU);
    const span = random(0.9, 1.8);
    const points = Array.from({ length: BOLT_SEGMENTS + 1 }, (_, i) => {
      const isEnd = i === 0 || i === BOLT_SEGMENTS;
      const jump = Math.sin((Math.PI * i) / BOLT_SEGMENTS) * (8 + this.#level * 2);
      return {
        angle: start + (span * (i + (isEnd ? 0 : random(-0.3, 0.3)))) / BOLT_SEGMENTS,
        height: 1 + random(-0.25, 0.75) * jump,
      };
    });
    return { startedAt: now, points };
  }

  #drawLightning(context, { x, y, radius }, now) {
    if (now >= this.#nextBoltAt) {
      this.#bolts.push(this.#createBolt(now));
      this.#nextBoltAt = now + (this.#level > STORM_LEVEL ? random(380, 800) : random(600, 1300));
    }
    this.#bolts = this.#bolts.filter((bolt) => now - bolt.startedAt < BOLT_DURATION);

    context.lineCap = 'round';
    for (const bolt of this.#bolts) {
      const alpha = this.strength * (1 - ((now - bolt.startedAt) / BOLT_DURATION) ** 2);
      const points = bolt.points.map(({ angle, height }) => [
        x + Math.cos(angle) * (radius + height),
        y + Math.sin(angle) * (radius + height),
      ]);
      for (let i = 1; i < points.length; i++) {
        const taper = 0.25 + 0.75 * Math.sin((Math.PI * (i - 0.5)) / BOLT_SEGMENTS);
        tracePolyline(context, [points[i - 1], points[i]]);
        this.#strokeBolt(context, 6 * taper, '#4aa8ff', alpha * taper * 0.3);
        this.#strokeBolt(context, 1.5 * taper, '#d8f0ff', alpha * taper * 0.95);
      }
    }
  }

  #strokeBolt(context, width, color, alpha) {
    context.globalAlpha = alpha;
    context.lineWidth = width;
    context.strokeStyle = color;
    context.stroke();
  }
}
