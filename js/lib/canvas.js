import { TAU } from './math.js';

export function createCanvas(className) {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

/**
 * Sizes a canvas for the screen density and makes its context use CSS pixels.
 * Soft moving effects do not need the full density of a retina screen, hence the limit.
 * @returns {number} the pixel ratio in use
 */
export function fitCanvas(context, width, height, maxPixelRatio = 1.5) {
  const pixelRatio = Math.min(maxPixelRatio, devicePixelRatio || 1);
  context.canvas.width = width * pixelRatio;
  context.canvas.height = height * pixelRatio;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  return pixelRatio;
}

export function fillCircle(context, x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, TAU);
  context.fill();
}

export function fillEllipse(context, x, y, radiusX, radiusY, rotation = 0) {
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, rotation, 0, TAU);
  context.fill();
}

export function fillRoundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

/** Draws straight segments through `points`, an array of [x, y]. */
export function tracePolyline(context, points) {
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
}

/** Adds [offset, color] stops to a gradient and returns it. */
export function withStops(gradient, stops) {
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}
