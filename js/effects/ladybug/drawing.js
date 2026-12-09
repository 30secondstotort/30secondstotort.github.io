import { fillCircle, fillEllipse, tracePolyline, withStops } from '../../lib/canvas.js';

const BLACK = '#261c19';
const SHELL = [
  [0, '#ff8a5c'],
  [0.55, '#f0402c'],
  [1, '#b81f17'],
];
const SIDES = [-1, 1];

function enterPose(context, { x, y, angle }, scale) {
  context.save();
  context.translate(x, y);
  context.rotate(angle + Math.PI / 2); // drawn with the head up
  context.scale(scale, scale);
}

function drawAntennae(context, base, middle, end, width) {
  context.strokeStyle = BLACK;
  context.lineWidth = width;
  context.beginPath();
  for (const side of SIDES) {
    context.moveTo(side, base);
    context.quadraticCurveTo(side * middle[0], middle[1], side * end[0], end[1]);
  }
  context.stroke();
}

/** In flight: the shell is wide open and the wings are a blur. */
export function drawFlyingLadybug(context, pose, now) {
  const flap = Math.sin(now / 16);
  enterPose(context, pose, 1.3);
  context.lineCap = 'round';

  context.fillStyle = 'rgb(60 90 20 / 10%)';
  fillEllipse(context, 3, 10, 6, 3);

  context.strokeStyle = BLACK;
  context.lineWidth = 1;
  for (const side of SIDES) {
    tracePolyline(context, [
      [side * 1.5, 3],
      [side * 4, 7],
      [side * 4.5, 9.5],
    ]);
    context.stroke();
    tracePolyline(context, [
      [side * 1.5, 5],
      [side * 2.8, 9.5],
      [side * 2.6, 11.5],
    ]);
    context.stroke();
  }

  for (const side of SIDES) {
    context.save();
    context.translate(side * 1.2, 0);
    context.rotate(-side * (0.25 + flap * 0.3));
    context.fillStyle = 'rgb(236 242 250 / 78%)';
    context.strokeStyle = 'rgb(140 150 170 / 60%)';
    context.lineWidth = 0.4;
    fillEllipse(context, side * 3, 6.5, 3.2, 8, side * -0.15);
    context.stroke();
    tracePolyline(context, [
      [side, 1],
      [side * 4, 12],
    ]);
    context.stroke();
    tracePolyline(context, [
      [side * 2, 1],
      [side * 5.5, 9],
    ]);
    context.stroke();
    context.restore();
  }

  context.fillStyle = BLACK;
  fillEllipse(context, 0, 3, 3.2, 5.5);

  for (const side of SIDES) {
    context.save();
    context.translate(side * 2.2, -1.5);
    context.rotate(-side * (1.15 + flap * 0.08));
    context.fillStyle = withStops(context.createRadialGradient(0, 3, 0.5, 0, 4, 9), SHELL);
    context.beginPath();
    context.moveTo(-2.8, 0);
    context.bezierCurveTo(-3.4, 5, -2.4, 9.5, 0, 10.5);
    context.bezierCurveTo(2.4, 9.5, 3.4, 5, 2.8, 0);
    context.quadraticCurveTo(0, -1.4, -2.8, 0);
    context.fill();
    context.fillStyle = 'rgb(255 170 120 / 50%)';
    fillEllipse(context, -side * 0.8, 4, 0.9, 3.2);
    context.fillStyle = BLACK;
    fillCircle(context, 0.6, 2, 1.2);
    fillCircle(context, -1, 5.5, 1.1);
    fillCircle(context, 1, 8, 0.9);
    context.restore();
  }

  context.fillStyle = BLACK;
  fillCircle(context, 0, -3.4, 3.1);
  context.fillStyle = '#fff';
  for (const side of SIDES) fillEllipse(context, side * 1.7, -2.6, 1, 0.75);
  drawAntennae(context, -6, [2, -8.6], [3.4, -9], 0.7);
  context.restore();
}

/** @param {number} openness 1 right after landing, 0 when the shell is closed */
export function drawSittingLadybug(context, pose, openness, now) {
  const isClosed = openness < 0.2;
  enterPose(context, pose, 1.25);
  context.lineCap = 'round';

  context.fillStyle = 'rgb(60 90 20 / 16%)';
  fillEllipse(context, 1.2, 2.2, 6.6, 8);
  if (openness > 0) drawFoldingWings(context, openness, now);
  for (const side of SIDES) drawShellHalf(context, side, openness);

  if (isClosed) {
    context.strokeStyle = 'rgb(30 10 8 / 60%)';
    context.lineWidth = 0.6;
    tracePolyline(context, [
      [0, -3.5],
      [0, 9.4],
    ]);
    context.stroke();
  }

  context.fillStyle = BLACK;
  context.beginPath();
  context.ellipse(0, -4.6, 4.6, 3, 0, Math.PI, 0);
  context.lineTo(4.6, -3.4);
  context.quadraticCurveTo(0, -2.6, -4.6, -3.4);
  context.fill();
  context.fillStyle = '#fff';
  for (const side of SIDES) fillEllipse(context, side * 2.6, -5.2, 1.1, 0.8);
  context.fillStyle = BLACK;
  fillEllipse(context, 0, -7.8, 2.6, 1.7);
  drawAntennae(context, -9.2, [2.2, -11.4], [3.2, -11.8], 0.6);

  if (isClosed) {
    context.fillStyle = 'rgb(255 255 255 / 55%)';
    fillEllipse(context, -2.6, -0.4, 1.1, 2.2, -0.4);
    context.fillStyle = 'rgb(255 255 255 / 30%)';
    fillEllipse(context, 2.8, 0, 0.8, 1.6, 0.4);
  }
  context.restore();
}

function drawFoldingWings(context, openness, now) {
  const flap = Math.sin(now / 14) * 0.5 + 0.5;
  for (const side of SIDES) {
    context.save();
    context.rotate(side * (0.45 + flap * 0.6) * openness);
    context.fillStyle = `rgb(235 245 255 / ${(0.3 + flap * 0.25) * openness})`;
    context.strokeStyle = `rgb(120 130 150 / ${0.35 * openness})`;
    context.lineWidth = 0.4;
    fillEllipse(context, side * 7.5, 3, 4.6, 10, side * 0.25);
    context.stroke();
    context.restore();
  }
}

function drawShellHalf(context, side, openness) {
  context.save();
  context.translate(0, -3.5);
  context.rotate(side * 0.5 * openness);
  context.translate(0, 3.5);
  context.beginPath();
  context.moveTo(0, -3.6);
  context.bezierCurveTo(side * 7.2, -3.6, side * 7.6, 4, side * 5.4, 7);
  context.bezierCurveTo(side * 3.6, 9.2, 0, 9.6, 0, 9.6);
  context.closePath();
  context.fillStyle = withStops(context.createRadialGradient(side * 2.2, -0.5, 0.5, side * 2.6, 2.5, 9), SHELL);
  context.fill();
  context.clip();
  context.fillStyle = BLACK;
  const spots = [
    [3.2, -0.6, 1.45],
    [5.2, 3.4, 1.25],
    [2.3, 5.6, 1.3],
    [4.6, 7.6, 0.9],
  ];
  for (const [x, y, radius] of spots) fillCircle(context, side * x, y, radius);
  context.restore();
}
