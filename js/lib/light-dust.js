import { createCanvas, fillCircle, fitCanvas } from './canvas.js';
import { prefersReducedMotion } from './environment.js';
import { runWhileVisible } from './frame-loop.js';
import { createPointRenderer } from './gpu-points.js';
import { modulo, random, TAU } from './math.js';
import { isBehindPhone, measurePhones } from './occlusion.js';
import { onLayout } from './resize.js';

const FRAME_INTERVAL = 30;
const MARGIN = 5; // particles wrap around this far outside of the card

/** Writes a number the way GLSL expects a float. */
const float = (value) => value.toFixed(4);

/**
 * Specks of dust that drift through sun rays and light up inside them.
 * The position is a function of time, so the shader and the 2D fallback share one formula.
 *
 * @typedef {object} DustStyle
 * @property {number} areaPerSpeck card area for one speck, px²
 * @property {[number, number]} radius
 * @property {[number, number]} driftX px per second
 * @property {[number, number]} twinkle speed, radians per second
 * @property {{ amount: number, speed: number }} swayX
 * @property {{ amount: number, speed: number }} swayY
 * @property {[number, number, number]} color
 * @property {(width: number, height: number) => [number, number]} sun
 * @property {number[][]} rays [angle, half width], radians
 * @property {number} raySpread how much wider than a ray its light is
 * @property {number} growth how much a lit speck grows
 * @property {[number, number]} brightness outside of a ray, added inside of it
 * @property {[number, number]} pulse base and amplitude of twinkling
 * @property {[number, number, number]} falloff base, gain near the sun, reach in card heights
 */

/** @param {DustStyle} style */
export function addLightDust(card, place, style) {
  const canvas = createCanvas('effect-layer');
  place(canvas);

  const { swayX, swayY, rays, raySpread, growth, brightness, pulse, falloff } = style;
  const renderer = createPointRenderer(card, canvas, { main: createShader(style), rays });
  const context = renderer ? null : canvas.getContext('2d');
  let specks = [];
  let phones = [];
  let width;
  let height;

  function createSpeck() {
    return {
      x: random(0, width),
      y: random(0, height),
      radius: random(...style.radius),
      phase: random(0, TAU),
      driftX: random(...style.driftX),
      driftY: random(-7, -2),
      twinkle: random(...style.twinkle),
    };
  }

  function layout() {
    width = card.clientWidth;
    height = card.clientHeight;
    specks = Array.from({ length: Math.round((width * height) / style.areaPerSpeck) }, createSpeck);
    if (renderer) {
      const points = specks.flatMap((s) => [s.x, s.y, s.radius, s.phase, s.driftX, s.driftY, s.twinkle, 0]);
      renderer.setPoints(points, width, height, 1);
      renderer.draw(0);
    } else {
      fitCanvas(context, width, height, 1);
      phones = measurePhones(card, canvas);
      draw(0);
    }
  }

  function getRayLight(angle) {
    return rays.reduce(
      (light, [ray, halfWidth]) => Math.max(light, 1 - Math.abs(angle - ray) / (halfWidth * raySpread)),
      0,
    );
  }

  function draw(now) {
    const time = now / 1000;
    const [sunX, sunY] = style.sun(width, height);
    context.clearRect(0, 0, width, height);
    context.fillStyle = `rgb(${style.color.join(' ')})`;
    for (const speck of specks) {
      const offsetX = speck.driftX * time - (swayX.amount / swayX.speed) * Math.cos(time * swayX.speed + speck.phase);
      const offsetY = speck.driftY * time + (swayY.amount / swayY.speed) * Math.sin(time * swayY.speed + speck.phase);
      const x = modulo(speck.x + offsetX + MARGIN, width + MARGIN * 2) - MARGIN;
      const y = modulo(speck.y + offsetY + MARGIN, height + MARGIN * 2) - MARGIN;
      if (isBehindPhone(phones, x, y, 4)) continue;

      const light = getRayLight(Math.atan2(y - sunY, x - sunX));
      const nearness = Math.max(0, 1 - Math.hypot(x - sunX, y - sunY) / (height * falloff[2]));
      const twinkling = pulse[0] + pulse[1] * Math.sin(time * speck.twinkle + speck.phase);
      const alpha = (brightness[0] + light * brightness[1]) * twinkling * (falloff[0] + falloff[1] * nearness);
      context.globalAlpha = Math.min(1, alpha);
      fillCircle(context, x, y, speck.radius * (1 + light * growth));
    }
  }

  onLayout(layout);
  runWhileVisible(card, (now) => (renderer ?? { draw }).draw(prefersReducedMotion ? 0 : now), {
    interval: () => FRAME_INTERVAL,
    onEnter: () => renderer?.updatePhones(),
  });
}

/** a = x, y, radius, phase; b = drift x, drift y, twinkle speed */
function createShader({ swayX, swayY, sun, raySpread, growth, brightness, pulse, falloff, color }) {
  // The position of the sun is linear in the card size, so two samples give both coefficients.
  const [offsetX, offsetY] = sun(0, 0);
  const [endX, endY] = sun(1, 1);
  const [red, green, blue] = color.map((channel) => float(channel / 255));
  return `
  vec2 offset = b.xy * uTime + vec2(
    -${float(swayX.amount / swayX.speed)} * cos(uTime * ${float(swayX.speed)} + a.w),
    ${float(swayY.amount / swayY.speed)} * sin(uTime * ${float(swayY.speed)} + a.w));
  vec2 point = mod(a.xy + offset + ${float(MARGIN)}, uSize + ${float(MARGIN * 2)}) - ${float(MARGIN)};
  vec2 sun = uSize * vec2(${float(endX - offsetX)}, ${float(endY - offsetY)}) + vec2(${float(offsetX)}, ${float(offsetY)});

  float light = getRayLight(point - sun, ${float(raySpread)});
  float nearness = max(0.0, 1.0 - length(point - sun) / (uSize.y * ${float(falloff[2])}));
  float twinkling = ${float(pulse[0])} + ${float(pulse[1])} * sin(uTime * b.z + a.w);
  float alpha = (${float(brightness[0])} + light * ${float(brightness[1])}) * twinkling
    * (${float(falloff[0])} + ${float(falloff[1])} * nearness);
  float radius = a.z * (1.0 + light * ${float(growth)});
  emit(point, radius, radius + 1.0, min(1.0, alpha), vec3(${red}, ${green}, ${blue}), 0.0);`;
}
