import { fillCircle, fillEllipse } from '../../lib/canvas.js';
import { random, randomSign, smoothstep, TAU } from '../../lib/math.js';
import { drawStuckWeapon, getWeaponScale, PENETRATION, WEAPON_SCALE, WEAPONS } from './weapons.js';

const LIFETIME = 2200;
const FADE_FROM = 0.65;
const FALL_LIFETIME = 1400;
const DROP_GRAVITY = 520;
const WEAPON_GRAVITY = 1500;
const BLOOD = '205 25 35';
const SPARKS = '255 255 255';

/** What happens when a weapon hits the Bowmasters card. */
export class BowmastersImpacts {
  #stuck = [];
  #falling = [];
  #splashes = [];

  get isEmpty() {
    return this.#stuck.length + this.#falling.length + this.#splashes.length === 0;
  }

  /** @param {{ x: number, y: number, heading: number, now: number }} impact */
  hit(weapon, impact) {
    if (WEAPONS[weapon].isSharp) this.#stickIn(weapon, impact);
    else this.#bounceOff(weapon, impact);
  }

  #stickIn(weapon, { x, y, heading, now }) {
    const { tip } = WEAPONS[weapon];
    const depth = Math.hypot(...tip) * PENETRATION * WEAPON_SCALE;
    this.#stuck.push({ weapon, x, y, angle: heading - Math.atan2(tip[1], tip[0]), startedAt: now });
    const wound = { x: x - Math.cos(heading) * depth, y: y - Math.sin(heading) * depth };
    this.#splashes.push({
      ...wound,
      startedAt: now,
      stains: Array.from({ length: 7 }, () => ({ x: random(-8, 8), y: random(-5, 5), radius: random(2, 6.5) })),
      drops: Array.from({ length: 14 }, () =>
        createDrop(wound, heading + Math.PI + random(-1.1, 1.1), random(60, 230), 60, random(1.4, 3.8), BLOOD),
      ),
    });
  }

  #bounceOff(weapon, { x, y, heading, now }) {
    this.#falling.push({
      weapon,
      x,
      y,
      angle: heading,
      velocityX: -Math.cos(heading) * random(90, 170),
      velocityY: random(-280, -160),
      spin: randomSign() * random(6, 12),
      startedAt: now,
    });
    this.#splashes.push({
      x,
      y,
      startedAt: now,
      stains: [],
      drops: Array.from({ length: 8 }, () =>
        createDrop({ x, y }, random(0, TAU), random(40, 130), 40, random(1.6, 3.2), SPARKS),
      ),
    });
  }

  draw(context, { now, elapsed, height }) {
    const isAlive = ({ startedAt }) => now - startedAt < LIFETIME;
    this.#splashes = this.#splashes.filter(isAlive);
    this.#stuck = this.#stuck.filter(isAlive);
    this.#falling = this.#falling.filter(({ y, startedAt }) => y < height + 60 && now - startedAt < FALL_LIFETIME);

    for (const splash of this.#splashes) this.#drawSplash(context, splash, { now, elapsed, height });
    for (const weapon of this.#falling) this.#drawFalling(context, weapon, now, elapsed);
    for (const weapon of this.#stuck) this.#drawStuck(context, weapon, now);
  }

  #drawSplash(context, splash, { now, elapsed, height }) {
    const age = now - splash.startedAt;
    const alpha = Math.min(1, (1 - age / LIFETIME) / 0.3);
    context.fillStyle = `rgb(190 20 30 / ${0.85 * alpha})`;
    for (const stain of splash.stains) {
      fillCircle(context, splash.x + stain.x, splash.y + stain.y, stain.radius * Math.min(1, age / 120));
    }
    for (const drop of splash.drops) {
      if (drop.y < splash.y + height) {
        drop.velocityY += DROP_GRAVITY * elapsed;
        drop.x += drop.velocityX * elapsed;
        drop.y += drop.velocityY * elapsed;
      }
      context.fillStyle = `rgb(${drop.color} / ${0.9 * alpha})`;
      const heading = Math.atan2(drop.velocityY, drop.velocityX);
      fillEllipse(context, drop.x, drop.y, drop.radius, drop.radius * 1.25, heading + Math.PI / 2);
    }
  }

  #drawFalling(context, item, now, elapsed) {
    item.velocityY += WEAPON_GRAVITY * elapsed;
    item.x += item.velocityX * elapsed;
    item.y += item.velocityY * elapsed;
    item.angle += item.spin * elapsed;

    const scale = getWeaponScale(item.weapon);
    context.save();
    context.globalAlpha = Math.min(1, (FALL_LIFETIME - (now - item.startedAt)) / 500);
    context.translate(item.x, item.y);
    context.rotate(item.angle);
    context.scale(scale, scale);
    WEAPONS[item.weapon].draw(context);
    context.restore();
  }

  #drawStuck(context, item, now) {
    const seconds = (now - item.startedAt) / 1000;
    const wobble = Math.sin(seconds * 22) * 0.12 * Math.exp(-seconds * 6);
    const remaining = 1 - (now - item.startedAt) / LIFETIME;
    context.globalAlpha = smoothstep(Math.min(1, remaining / (1 - FADE_FROM)));
    drawStuckWeapon(context, item.weapon, { x: item.x, y: item.y, angle: item.angle + wobble });
    context.globalAlpha = 1;
  }
}

function createDrop({ x, y }, angle, speed, lift, radius, color) {
  return { x, y, velocityX: Math.cos(angle) * speed, velocityY: Math.sin(angle) * speed - lift, radius, color };
}
