import { fillCircle, fillEllipse, fillRoundRect, tracePolyline, withStops } from '../../lib/canvas.js';
import { random } from '../../lib/math.js';
import { getWeaponScale, WEAPONS } from './weapons.js';

function fillShape(context, points, color) {
  context.fillStyle = color;
  tracePolyline(context, points);
  context.closePath();
  context.fill();
}

/** Tank Stars ammunition, pointing to the right. */
const SHELLS = {
  shell(context) {
    context.fillStyle = withStops(context.createRadialGradient(0, 0, 0, 0, 0, 12), [
      [0, 'rgb(255 220 140 / 70%)'],
      [1, 'rgb(255 180 80 / 0%)'],
    ]);
    fillCircle(context, 0, 0, 12);
    context.fillStyle = '#2b2d42';
    fillEllipse(context, 0, 0, 6, 3.4);
    context.fillStyle = '#ffd166';
    fillCircle(context, 4, 0, 1.6);
  },

  rocket(context) {
    const flame = random(6, 12);
    fillShape(
      context,
      [
        [-9, 0],
        [-9 - flame, -2.6],
        [-9 - flame * 0.7, 0],
        [-9 - flame, 2.6],
      ],
      'rgb(255 170 60 / 90%)',
    );
    context.fillStyle = '#d9dde3';
    fillRoundRect(context, -9, -3.2, 16, 6.4, 3);
    fillShape(
      context,
      [
        [7, -3.2],
        [12, 0],
        [7, 3.2],
      ],
      '#e04f3a',
    );
    fillShape(
      context,
      [
        [-9, -3],
        [-12, -7],
        [-5, -3],
      ],
      '#e04f3a',
    );
    fillShape(
      context,
      [
        [-9, 3],
        [-12, 7],
        [-5, 3],
      ],
      '#e04f3a',
    );
  },

  nuke(context) {
    const body = '#3b4a2f';
    const sign = '#ffd23f';
    context.fillStyle = body;
    fillEllipse(context, 0, 0, 10, 7);
    context.fillStyle = sign;
    fillCircle(context, 0, 0, 4.2);
    context.fillStyle = body;
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      context.beginPath();
      context.moveTo(0, 0);
      context.arc(0, 0, 3.8, angle, angle + 0.8);
      context.fill();
    }
    context.fillStyle = sign;
    fillCircle(context, 0, 0, 1);
    context.fillStyle = '#2b3322';
    context.fillRect(-13, -4, 4, 8);
  },

  cluster(context) {
    context.fillStyle = '#6d7282';
    fillRoundRect(context, -9, -5, 18, 10, 4);
    context.fillStyle = '#ffd166';
    context.fillRect(-3, -5, 2, 10);
    context.fillRect(2, -5, 2, 10);
  },

  firework(context) {
    context.fillStyle = '#ff5fa2';
    fillRoundRect(context, -8, -3, 16, 6, 2);
    fillShape(
      context,
      [
        [8, -3],
        [13, 0],
        [8, 3],
      ],
      '#ffe066',
    );
    for (const color of ['#fff', '#ffe066', '#7cf']) {
      context.fillStyle = color;
      fillCircle(context, random(-18, -10), random(-3, 3), 1.2);
    }
  },

  bouncer(context) {
    context.fillStyle = '#5ad16b';
    fillCircle(context, 0, 0, 6.5);
    context.fillStyle = 'rgb(255 255 255 / 50%)';
    fillCircle(context, -2, -2, 2);
  },
};

/** "triple" is a launch pattern of three plain shells, see duel.js. */
export const REGULAR_SHELLS = [...Object.keys(SHELLS), 'triple'];

export function drawFlyingShell(context, name, { x, y, heading, now }) {
  context.save();
  context.translate(x, y);
  context.rotate(heading);
  if (name === 'banana') {
    const scale = getWeaponScale('banana');
    context.rotate(now / 95);
    context.scale(scale, scale);
    WEAPONS.banana.draw(context);
  } else {
    SHELLS[name](context);
  }
  context.restore();
}
