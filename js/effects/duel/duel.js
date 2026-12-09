import { createCanvas, fitCanvas } from '../../lib/canvas.js';
import { prefersReducedMotion } from '../../lib/environment.js';
import { runWhileVisible } from '../../lib/frame-loop.js';
import { chance, pick, random, randomSign } from '../../lib/math.js';
import { onLayout } from '../../lib/resize.js';
import { unlockAchievement } from '../../ui/achievements.js';
import { initAimCursor } from './aim-cursor.js';
import { BowmastersImpacts } from './bowmasters-impacts.js';
import { drawFlyingShell, REGULAR_SHELLS } from './shells.js';
import { TankStarsExplosions } from './tank-stars-explosions.js';
import { showTargetMark } from './target-mark.js';
import { drawFlyingWeapon, REGULAR_WEAPONS, WEAPON_REACH, WEAPON_SCALE, WEAPONS } from './weapons.js';

const FIRST_SHOT_DELAY = 1500;
const PAUSE_AFTER_CLICK = 8000;
const CLICK_INTERVAL = 300;
const MAX_PROJECTILES = 10;
const BANANA_SHOT = 10;
const SHELL_REACH = 45;
const OFFSCREEN_START = 40;

const createStage = (card) => {
  const canvas = createCanvas('effect-layer');
  card.prepend(canvas);
  return { card, context: canvas.getContext('2d'), width: 0, height: 0 };
};

/**
 * Bowmasters and Tank Stars shoot at each other. A projectile is a Bowmasters weapon over one card and
 * a tank shell over the other. When the cards are stacked on a narrow screen, each one is shot at separately.
 *
 * All coordinates are relative to the Bowmasters card. The Tank Stars card starts at `tankOffset`.
 */
export function startDuel(bowCard) {
  const bow = createStage(bowCard);
  const tank = createStage(document.querySelector('[data-game="tank-stars"]'));
  const impacts = new BowmastersImpacts();
  const explosions = new TankStarsExplosions();
  let projectiles = [];
  let isClean = false; // nothing is drawn, so there is nothing to clear
  let nextShotAt = FIRST_SHOT_DELAY;
  let nextTarget = bow;
  let lastClickAt = -Infinity;
  let shotCount = 0;

  onLayout(() => {
    for (const stage of [bow, tank]) {
      stage.width = stage.card.clientWidth;
      stage.height = stage.card.clientHeight;
      fitCanvas(stage.context, stage.width, stage.height);
    }
  });

  function measure() {
    const bowBounds = bow.card.getBoundingClientRect();
    const tankBounds = tank.card.getBoundingClientRect();
    const isSideBySide = Math.abs(bowBounds.top - tankBounds.top) < 4 && tankBounds.left > bowBounds.left;
    return { isSideBySide, tankOffset: isSideBySide ? tankBounds.left - bowBounds.left : 0 };
  }

  /** A shot from outside of a single card. */
  function planSingleShot(stage, aim) {
    const target = aim ?? {
      x: stage.width * (chance(0.5) ? random(0.1, 0.45) : random(0.55, 0.9)),
      y: stage.height * random(0.1, 0.42),
    };
    return {
      cards: [stage],
      from: {
        x: target.x < stage.width / 2 ? stage.width + OFFSCREEN_START : -OFFSCREEN_START,
        y: stage.height * random(0.42, 0.54),
      },
      to: target,
      arc: stage.height * (stage === bow ? 0.22 : 0.25),
      duration: stage === bow ? 1300 : 1200,
    };
  }

  /** A shot from one card to the other. */
  function planCrossShot(stage, aim, tankOffset) {
    const isAtTank = stage === tank;
    const shooter = isAtTank ? bow : tank;
    const from = {
      x: isAtTank ? bow.width * random(0.04, 0.12) : tankOffset + tank.width * random(0.88, 0.96),
      y: shooter.height * random(0.44, 0.54),
    };
    const local = aim ?? {
      x: stage.width * (isAtTank ? random(0.3, 0.85) : random(0.15, 0.7)),
      y: stage.height * random(0.12, 0.42),
    };
    const to = { x: local.x + (isAtTank ? tankOffset : 0), y: local.y };
    return {
      cards: [bow, tank],
      from,
      to,
      arc: Math.max(40, Math.min(from.y, to.y) - bow.height * 0.03),
      duration: 1500 + Math.abs(to.x - from.x) * 0.6,
    };
  }

  function shootAt(stage, now, { aim, isBanana = false } = {}) {
    const { isSideBySide, tankOffset } = measure();
    const shot = {
      ...(isSideBySide ? planCrossShot(stage, aim, tankOffset) : planSingleShot(stage, aim)),
      target: stage,
      startedAt: now,
      weapon: pick(REGULAR_WEAPONS),
      shell: pick(REGULAR_SHELLS),
      spin: randomSign() * random(8, 14),
      hasBounced: false,
    };
    shot.previous = shot.from;

    if (isBanana) projectiles.push(...splitIntoBananas(shot));
    else if (shot.shell === 'triple') projectiles.push(...splitTripleShell(shot));
    else projectiles.push(shot);
  }

  const vary = (shot, { x, y, arc, duration }) => ({
    ...shot,
    to: { x: shot.to.x + x, y: shot.to.y + y },
    arc: shot.arc * (1 + arc),
    duration: shot.duration * (1 + duration),
  });

  const splitIntoBananas = (shot) =>
    [-1, 0, 1].map((side) => ({
      ...vary(shot, { x: side * 52, y: Math.abs(side) * 14, arc: side * 0.16, duration: side * 0.09 }),
      weapon: 'banana',
      shell: 'banana',
      spin: (side || 1) * random(7, 10),
    }));

  const splitTripleShell = (shot) => {
    const sides = shot.target === tank ? [0, -1, 1] : [0];
    return sides.map((side) => ({
      ...vary(shot, { x: side * 46, y: side * 10, arc: side * 0.12, duration: side * 0.06 }),
      shell: 'shell',
    }));
  };

  function getPosition({ from, to, arc }, progress) {
    return {
      x: from.x + (to.x - from.x) * progress,
      y: from.y + (to.y - from.y) * progress - 4 * arc * progress * (1 - progress),
    };
  }

  /** A long weapon follows the arc with its whole body, so its heading is measured over its length. */
  function getWeaponHeading(shot, progress, position, heading) {
    const { tip, fliesStraight } = WEAPONS[shot.weapon];
    if (!fliesStraight) return heading;
    const length = tip[0] * WEAPON_SCALE * 1.6;
    let tail = position;
    for (let at = progress; at > 0 && Math.hypot(position.x - tail.x, position.y - tail.y) < length;) {
      at = Math.max(0, at - 0.008);
      tail = getPosition(shot, at);
    }
    return Math.atan2(position.y - tail.y, position.x - tail.x) || heading;
  }

  function land(shot, { x, y, heading, now, tankOffset }) {
    if (shot.weapon === 'banana') unlockAchievement('going-bananas');
    if (shot.target === bow) {
      impacts.hit(shot.weapon, { x, y, heading, now });
      return;
    }
    if (shot.shell === 'bouncer' && !shot.hasBounced) {
      const direction = Math.sign(shot.to.x - shot.from.x) || 1;
      const to = { x: x + direction * random(70, 130), y: y + 10 };
      projectiles.push({ ...shot, hasBounced: true, from: { x, y }, to, arc: 40, startedAt: now, duration: 600 });
      explosions.flash(x - tankOffset, y, 0.35, now);
      return;
    }
    explosions.explode(shot.shell, x - tankOffset, y, now);
  }

  function updateProjectile(shot, now, tankOffset) {
    const progress = Math.min(1, (now - shot.startedAt) / shot.duration);
    const position = getPosition(shot, progress);
    const { x, y } = position;
    const heading = Math.atan2(y - shot.previous.y, x - shot.previous.x);
    const weaponHeading = getWeaponHeading(shot, progress, position, heading);
    shot.previous = position;

    // Over the gap between the cards both canvases draw it: each one until it is completely out of sight.
    if (shot.cards.includes(bow) && x <= bow.width + WEAPON_REACH) {
      drawFlyingWeapon(bow.context, shot.weapon, { x, y, heading: weaponHeading, rotation: (now / 1000) * shot.spin });
    }
    const tankX = x - tankOffset;
    if (shot.cards.includes(tank) && tankX >= -SHELL_REACH) {
      if (tankX > -8) explosions.leaveTrail(shot.shell, tankX, y, now);
      drawFlyingShell(tank.context, shot.shell, { x: tankX, y, heading, now });
    }
    if (progress < 1) return true;
    land(shot, { x, y, heading: weaponHeading, now, tankOffset });
    return false;
  }

  function handleClick(stage, event) {
    const now = performance.now();
    const isBusy = now - lastClickAt < CLICK_INTERVAL || projectiles.length >= MAX_PROJECTILES;
    if (isBusy || event.target.closest('a, button')) return;
    lastClickAt = now;
    nextShotAt = Math.max(nextShotAt, now + PAUSE_AFTER_CLICK);

    // The tenth shot is a triple banana, once per visit. There is no other way to see one.
    const isBanana = ++shotCount === BANANA_SHOT;
    if (prefersReducedMotion) {
      if (isBanana) unlockAchievement('going-bananas');
      return;
    }
    const bounds = stage.card.getBoundingClientRect();
    const aim = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    showTargetMark(stage.card, aim);
    shootAt(stage, now, { aim, isBanana });
  }

  initAimCursor([bow.card, tank.card]);
  for (const stage of [bow, tank]) stage.card.addEventListener('click', (event) => handleClick(stage, event));

  runWhileVisible(
    [bow.card, tank.card],
    (now, elapsed) => {
      if (now > nextShotAt) {
        shootAt(nextTarget, now);
        nextTarget = nextTarget === bow ? tank : bow;
        nextShotAt = now + random(2200, 3800);
      }

      const isQuiet = projectiles.length === 0 && impacts.isEmpty && explosions.isEmpty;
      if (isQuiet && isClean) return;
      isClean = isQuiet;

      for (const { context, width, height } of [bow, tank]) context.clearRect(0, 0, width, height);
      explosions.draw(tank.context, now, elapsed);
      impacts.draw(bow.context, { now, elapsed, height: bow.height });

      const { tankOffset } = measure();
      const inFlight = projectiles;
      projectiles = []; // bouncing shells are added while the others are updated
      projectiles.push(...inFlight.filter((shot) => updateProjectile(shot, now, tankOffset)));
    },
    { interval: () => 0 },
  );
}
