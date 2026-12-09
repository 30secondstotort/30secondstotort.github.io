import { fillCircle, withStops } from '../../lib/canvas.js';
import { chance, random, TAU } from '../../lib/math.js';

const FLASH_DURATION = 450;
const BOMBLET_GRAVITY = 900;
const FIREWORK_COLORS = ['255 95 162', '255 224 102', '120 204 255', '140 255 170'];

/** Fire, smoke and explosions of the Tank Stars card. */
export class TankStarsExplosions {
  #flashes = [];
  #puffs = [];
  #bomblets = [];

  get isEmpty() {
    return this.#flashes.length + this.#puffs.length + this.#bomblets.length === 0;
  }

  explode(shell, x, y, now) {
    if (shell === 'nuke') this.#explodeNuke(x, y, now);
    else if (shell === 'cluster') this.#scatterBomblets(x, y, now);
    else if (shell === 'firework') this.#burstFirework(x, y, now);
    else this.#explodeShell(x, y, now);
  }

  flash(x, y, size, now) {
    this.#flashes.push({ x, y, size, startedAt: now });
  }

  /** Smoke or fire behind a flying shell. */
  leaveTrail(shell, x, y, now) {
    if (shell === 'bouncer' || shell === 'banana' || !chance(0.9)) return;
    this.#puffs.push({
      x,
      y,
      velocityX: random(-4, 4),
      velocityY: -5,
      radius: random(2, 4),
      startedAt: now,
      lifetime: 600,
      isFire: shell === 'rocket',
    });
  }

  #explodeShell(x, y, now) {
    this.flash(x, y, 1, now);
    for (let i = 0; i < 14; i++) {
      this.#throwFire(x, y, random(40, 160), 40, { radius: random(3, 8), startedAt: now, lifetime: random(700, 1200) });
    }
    for (let i = 0; i < 8; i++) {
      this.#puffs.push({
        x: x + random(-10, 10),
        y: y + random(-5, 5),
        velocityX: random(-10, 10),
        velocityY: random(-40, -15),
        radius: random(8, 18),
        startedAt: now + 80,
        lifetime: random(1800, 2700),
        isFire: false,
      });
    }
  }

  #explodeNuke(x, y, now) {
    this.flash(x, y, 2, now);
    this.#explodeShell(x, y, now);
    this.#explodeShell(x, y - 10, now);
    for (let i = 0; i < 10; i++) {
      this.#puffs.push({
        x: x + random(-15, 15),
        y: y - 10 - i * 6,
        velocityX: random(-7, 7),
        velocityY: random(-50, -30),
        radius: random(12, 24),
        startedAt: now + 100,
        lifetime: random(2200, 3100),
        isFire: false,
      });
    }
  }

  #scatterBomblets(x, y, now) {
    this.flash(x, y, 0.6, now);
    for (let i = 0; i < 5; i++) {
      const angle = -Math.PI / 2 + (i - 2) * 0.45;
      this.#bomblets.push({
        x,
        y,
        velocityX: Math.cos(angle) * random(120, 180),
        velocityY: Math.sin(angle) * random(160, 240),
        explodesAt: now + 450 + i * 40,
      });
    }
  }

  #burstFirework(x, y, now) {
    this.flash(x, y, 0.7, now);
    for (let i = 0; i < 40; i++) {
      const color = FIREWORK_COLORS[i % FIREWORK_COLORS.length];
      this.#throwFire(x, y, random(60, 230), 0, {
        radius: random(1.6, 3.4),
        startedAt: now,
        lifetime: random(900, 1500),
        color,
      });
    }
  }

  #throwFire(x, y, speed, lift, puff) {
    const angle = random(0, TAU);
    this.#puffs.push({
      x,
      y,
      velocityX: Math.cos(angle) * speed,
      velocityY: Math.sin(angle) * speed - lift,
      isFire: true,
      ...puff,
    });
  }

  draw(context, now, elapsed) {
    this.#puffs = this.#puffs.filter((puff) => now - puff.startedAt < puff.lifetime);
    this.#flashes = this.#flashes.filter((flash) => now - flash.startedAt < FLASH_DURATION);
    for (const puff of this.#puffs) this.#drawPuff(context, puff, now, elapsed);
    for (const flash of this.#flashes) this.#drawFlash(context, flash, now);
    this.#bomblets = this.#bomblets.filter((bomblet) => this.#updateBomblet(context, bomblet, now, elapsed));
  }

  #drawPuff(context, puff, now, elapsed) {
    const age = (now - puff.startedAt) / puff.lifetime;
    if (age < 0) return; // smoke starts a moment after the flash
    puff.x += puff.velocityX * elapsed;
    puff.y += puff.velocityY * elapsed;
    puff.velocityX *= 0.96;
    puff.velocityY = puff.isFire ? puff.velocityY * 0.96 + 30 * elapsed : puff.velocityY * 0.99;

    if (puff.isFire) {
      const fade = puff.color ? 1 - age : (1 - age) * 0.9;
      const color = puff.color ?? `255 ${Math.round(200 - age * 140)} ${Math.round(80 - age * 60)}`;
      context.fillStyle = `rgb(${color} / ${fade})`;
      fillCircle(context, puff.x, puff.y, puff.radius * (1 - age * 0.5));
    } else {
      context.fillStyle = `rgb(190 190 215 / ${(1 - age) * 0.22})`;
      fillCircle(context, puff.x, puff.y, puff.radius * (1 + age * 1.6));
    }
  }

  #drawFlash(context, { x, y, size, startedAt }, now) {
    const age = (now - startedAt) / FLASH_DURATION;
    const radius = (10 + age * 55) * size;
    context.fillStyle = withStops(context.createRadialGradient(x, y, 0, x, y, radius), [
      [0, `rgb(255 250 220 / ${1 - age})`],
      [0.4, `rgb(255 200 90 / ${(1 - age) * 0.7})`],
      [1, 'rgb(255 140 40 / 0%)'],
    ]);
    fillCircle(context, x, y, radius);
  }

  /** Returns false once the bomblet has exploded. */
  #updateBomblet(context, bomblet, now, elapsed) {
    bomblet.velocityY += BOMBLET_GRAVITY * elapsed;
    bomblet.x += bomblet.velocityX * elapsed;
    bomblet.y += bomblet.velocityY * elapsed;
    context.fillStyle = '#4b4f5e';
    fillCircle(context, bomblet.x, bomblet.y, 3.2);
    if (now < bomblet.explodesAt) return true;

    this.flash(bomblet.x, bomblet.y, 0.5, now);
    for (let i = 0; i < 6; i++) {
      this.#throwFire(bomblet.x, bomblet.y, 60, 20, { radius: random(2, 5), startedAt: now, lifetime: 500 });
    }
    return false;
  }
}
