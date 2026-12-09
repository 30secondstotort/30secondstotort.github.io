import { fillCircle, fillEllipse, fillRoundRect, tracePolyline } from '../../lib/canvas.js';
import { TAU } from '../../lib/math.js';

export const WEAPON_SCALE = 1.35;
const BANANA_SCALE = WEAPON_SCALE * 1.15;

/** Longer than any weapon: the longest one, the spear, trails its whole length behind the tip. */
export const WEAPON_REACH = 95;

/** Share of a sharp weapon that sinks into the target. */
export const PENETRATION = 0.32;

function strokeLine(context, points, color, width) {
  context.strokeStyle = color;
  context.lineWidth = width;
  tracePolyline(context, points);
  context.stroke();
}

function fillShape(context, points, color) {
  context.fillStyle = color;
  tracePolyline(context, points);
  context.closePath();
  context.fill();
}

/**
 * Bowmasters arsenal. Weapons point to the right and are drawn around their center of rotation.
 *
 * tip: the point that touches the target
 * isSharp: sticks in the target; blunt weapons bounce off
 * fliesStraight: keeps its tip forward; the other ones spin in flight
 */
export const WEAPONS = {
  arrow: {
    tip: [26, 0],
    isSharp: true,
    fliesStraight: true,
    draw(context) {
      strokeLine(
        context,
        [
          [-18, 0],
          [19, 0],
        ],
        '#6b4a2b',
        2,
      );
      fillShape(
        context,
        [
          [26, 0],
          [17, -4],
          [17, 4],
        ],
        '#d9dde3',
      );
      fillShape(
        context,
        [
          [-18, 0],
          [-25, -5],
          [-13, 0],
          [-25, 5],
        ],
        '#ff5a5f',
      );
    },
  },

  spear: {
    tip: [34, 0],
    isSharp: true,
    fliesStraight: true,
    draw(context) {
      strokeLine(
        context,
        [
          [-26, 0],
          [22, 0],
        ],
        '#7a5230',
        2.8,
      );
      context.fillStyle = '#cfd5dc';
      context.beginPath();
      context.moveTo(34, 0);
      context.quadraticCurveTo(26, -6, 20, 0);
      context.quadraticCurveTo(26, 6, 34, 0);
      context.fill();
      context.fillStyle = '#e04f3a';
      context.fillRect(16, -2.5, 4, 5);
    },
  },

  sword: {
    tip: [32, 0],
    isSharp: true,
    fliesStraight: true,
    draw(context) {
      fillShape(
        context,
        [
          [-1, -3],
          [26, -2.5],
          [32, 0],
          [26, 2.5],
          [-1, 3],
        ],
        '#e6eaf0',
      );
      context.fillStyle = '#b9c0cb';
      context.fillRect(0, -0.6, 24, 1.2);
      context.fillStyle = '#5a3a24';
      context.fillRect(-14, -2.2, 10, 4.4);
      context.fillStyle = '#e0b23c';
      context.fillRect(-4, -8, 4, 16);
      fillCircle(context, -15, 0, 3);
    },
  },

  trident: {
    tip: [28, 0],
    isSharp: true,
    fliesStraight: true,
    draw(context) {
      strokeLine(
        context,
        [
          [-26, 0],
          [14, 0],
        ],
        '#7a5230',
        2.6,
      );
      strokeLine(
        context,
        [
          [25, -7],
          [14, -7],
          [14, 7],
          [25, 7],
        ],
        '#d4d9e0',
        2.2,
      );
      strokeLine(
        context,
        [
          [14, 0],
          [28, 0],
        ],
        '#d4d9e0',
        2.2,
      );
    },
  },

  plunger: {
    tip: [22, 0],
    isSharp: false,
    fliesStraight: true,
    draw(context) {
      strokeLine(
        context,
        [
          [-24, 0],
          [13, 0],
        ],
        '#9c6b3f',
        3,
      );
      context.fillStyle = '#d2373b';
      context.beginPath();
      context.moveTo(12, -9);
      context.quadraticCurveTo(24, -10, 22, 0);
      context.quadraticCurveTo(24, 10, 12, 9);
      context.fill();
    },
  },

  axe: {
    tip: [16, -9],
    isSharp: true,
    fliesStraight: false,
    draw(context) {
      strokeLine(
        context,
        [
          [0, -14],
          [0, 16],
        ],
        '#7a5230',
        3,
      );
      context.fillStyle = '#cfd5dc';
      context.beginPath();
      context.moveTo(0, -14);
      context.quadraticCurveTo(15, -16, 16, -4);
      context.quadraticCurveTo(9, -6, 0, -4);
      context.fill();
    },
  },

  knife: {
    tip: [0, -13],
    isSharp: true,
    fliesStraight: false,
    draw(context) {
      fillShape(
        context,
        [
          [0, -13],
          [3, 4],
          [-3, 4],
        ],
        '#e5e9ee',
      );
      context.fillStyle = '#2b2d42';
      context.fillRect(-2.5, 4, 5, 9);
    },
  },

  shuriken: {
    tip: [11, 0],
    isSharp: true,
    fliesStraight: false,
    draw(context) {
      const points = Array.from({ length: 8 }, (_, i) => {
        const radius = i % 2 ? 3 : 11;
        const angle = (i / 8) * TAU;
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      });
      fillShape(context, points, '#4a4f5e');
      context.fillStyle = '#d9dde3';
      fillCircle(context, 0, 0, 2);
    },
  },

  hammer: {
    tip: [0, -18],
    isSharp: false,
    fliesStraight: false,
    draw(context) {
      strokeLine(
        context,
        [
          [0, -12],
          [0, 16],
        ],
        '#8a5a33',
        3,
      );
      context.fillStyle = '#6d7282';
      fillRoundRect(context, -10, -19, 20, 8, 2);
    },
  },

  donut: {
    tip: [12, 0],
    isSharp: false,
    fliesStraight: false,
    draw(context) {
      const rings = [
        ['#d99a55', 8],
        ['#ff7eb6', 5.6],
      ];
      for (const [color, width] of rings) {
        context.strokeStyle = color;
        context.lineWidth = width;
        context.beginPath();
        context.arc(0, 0, 8, 0, TAU);
        context.stroke();
      }
      context.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const radius = i % 2 ? 7 : 9;
        const x = Math.cos(i * 0.9) * radius;
        const y = Math.sin(i * 0.9) * radius;
        strokeLine(
          context,
          [
            [x - 1, y - 1],
            [x + 1, y + 1],
          ],
          ['#fff', '#ffe066', '#7fe0ff'][i % 3],
          1.5,
        );
      }
    },
  },

  fish: {
    tip: [16, 0],
    isSharp: false,
    fliesStraight: true,
    draw(context) {
      context.fillStyle = '#7fb7e8';
      fillEllipse(context, 2, 0, 14, 6);
      fillShape(
        context,
        [
          [-10, 0],
          [-19, -7],
          [-19, 7],
        ],
        '#7fb7e8',
      );
      context.fillStyle = '#1d1d1f';
      fillCircle(context, 10, -1.5, 1.4);
    },
  },

  banana: {
    tip: [11, -7],
    isSharp: false,
    fliesStraight: false,
    draw(context) {
      context.fillStyle = '#ffd43b';
      context.beginPath();
      context.moveTo(-14.5, -7);
      context.bezierCurveTo(-8, -2, 5, -2.4, 10.5, -10);
      context.lineTo(14.2, -8.6);
      context.bezierCurveTo(14, 3, 4, 8, -3.5, 6);
      context.bezierCurveTo(-9.5, 4.4, -13.5, -1.5, -14.5, -7);
      context.fill();
      context.lineCap = 'round';
      strokeLine(
        context,
        [
          [12.4, -9.6],
          [13.3, -12.4],
        ],
        '#5b4220',
        3,
      );
      context.fillStyle = '#5b4220';
      fillCircle(context, -14, -6.6, 1.3);
    },
  },
};

/** The banana is a secret, see duel.js. */
export const REGULAR_WEAPONS = Object.keys(WEAPONS).filter((name) => name !== 'banana');

export const getWeaponScale = (name) => (name === 'banana' ? BANANA_SCALE : WEAPON_SCALE);

/** @param {{ x: number, y: number, heading: number, rotation: number }} pose heading of the tip, own rotation */
export function drawFlyingWeapon(context, name, { x, y, heading, rotation }) {
  const { tip, fliesStraight, draw } = WEAPONS[name];
  const scale = getWeaponScale(name);
  context.save();
  context.translate(x, y);
  context.rotate(fliesStraight ? heading : rotation);
  context.scale(scale, scale);
  if (fliesStraight) context.translate(-tip[0], -tip[1]);
  draw(context);
  context.restore();
}

/** Draws a weapon with its tip hidden inside the target. */
export function drawStuckWeapon(context, name, { x, y, angle }) {
  const { tip, draw } = WEAPONS[name];
  const tipAngle = Math.atan2(tip[1], tip[0]);
  const depth = Math.hypot(...tip) * PENETRATION;
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.scale(WEAPON_SCALE, WEAPON_SCALE);
  context.rotate(tipAngle);
  context.beginPath();
  context.rect(-200, -200, 200 - depth, 400);
  context.clip();
  context.rotate(-tipAngle);
  context.translate(-tip[0], -tip[1]);
  draw(context);
  context.restore();
}
