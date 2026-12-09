import { prefersReducedMotion } from '../../lib/environment.js';
import { FollowingCanvas } from '../../lib/following-canvas.js';
import { runWhileVisible } from '../../lib/frame-loop.js';
import { chance, clamp, pick, random, wrapAngle } from '../../lib/math.js';
import { onLayout } from '../../lib/resize.js';
import { unlockAchievement } from '../../ui/achievements.js';
import { drawFlyingLadybug, drawSittingLadybug } from './drawing.js';
import { findPerches } from './perches.js';

const CANVAS_REACH = 45;
const FIRST_VISIT_DELAY = 2500;
const SCARE_DISTANCE = 55; // of the mouse
const TAP_DISTANCE = 60; // of a finger
const FOLD_DURATION = 250;
const PAUSE_BEFORE_WALK = 900;
const LETTER_WALK_DURATION = 3600;
const AREA_EDGE = 16;
/** Radians per second. It never turns around in an instant. */
const TURN_SPEED = { crawling: 2.4, flying: 7 };

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const bezier = ([a, b, c, d], t) => {
  const u = 1 - t;
  return u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d;
};
const bezierSlope = ([a, b, c, d], t) => {
  const u = 1 - t;
  return 3 * (u * u * (b - a) + 2 * u * t * (c - b) + t * t * (d - c));
};

/** Domino Delights: a ladybug lands on the card, crawls around and flies away when it is disturbed. */
export function startLadybug(card) {
  if (prefersReducedMotion) return;

  const layer = new FollowingCanvas('effect-sprite ladybug', CANVAS_REACH);
  layer.element.style.visibility = 'hidden';
  card.append(layer.element);
  onLayout(() => layer.resize());

  let bug = null;
  let nextVisitAt = FIRST_VISIT_DELAY;
  let mouse = null;

  const toCardPoint = ({ clientX, clientY }) => {
    const { left, top } = card.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top };
  };
  const isNearBug = (point, distance) => Math.hypot(point.x - bug.x, point.y - bug.y) < distance;

  function createFlight(from, to, duration) {
    const { clientWidth: width, clientHeight: height } = card;
    return {
      startedAt: performance.now(),
      duration,
      xs: [from.x, from.x + random(-0.25, 0.25) * width, to.x + random(-80, 80), to.x],
      ys: [from.y, from.y - random(0, 0.25) * height - 60, to.y - 120, to.y],
    };
  }

  function arrive() {
    const perch = pick(findPerches(card));
    const start = { x: chance(0.5) ? -30 : card.clientWidth + 30, y: card.clientHeight * random(0.1, 0.6) };
    bug = {
      ...start,
      angle: start.x < 0 ? 0 : Math.PI,
      state: 'arriving',
      flight: createFlight(start, perch, random(2600, 3800)),
      perch,
      heading: 0, // where it wants to crawl; the body turns after it
      seed: random(0, 100),
      landedAt: 0,
      leavesAt: 0,
    };
  }

  function leave() {
    const { clientWidth: width, clientHeight: height } = card;
    const exit = { x: bug.x < width / 2 ? -40 : width + 40, y: random(0, 0.3) * height - 40 };
    bug.state = 'leaving';
    bug.flight = createFlight(bug, exit, random(1800, 2600));
  }

  function scare() {
    unlockAchievement('bug-hunter');
    leave();
  }

  function land(now) {
    const { area } = bug.perch;
    bug.state = 'sitting';
    bug.landedAt = now;
    bug.leavesAt = now + (area ? random(7000, 12_000) : random(4000, 7000));
    bug.heading = bug.angle;
    if (!area) bug.heading = Math.cos(bug.angle) > 0 ? 0 : Math.PI; // along the letter
  }

  function turn(speed, elapsed) {
    const difference = wrapAngle(bug.heading - bug.angle);
    bug.angle += clamp(difference * 6, -speed, speed) * elapsed;
  }

  function fly(now, elapsed) {
    const { startedAt, duration, xs, ys } = bug.flight;
    const progress = Math.min(1, (now - startedAt) / duration);
    const position = easeInOut(progress);
    const wobble = 2 * Math.sin(progress * Math.PI); // none at the ends, so the start and the landing are smooth
    bug.x = bezier(xs, position) + Math.sin(now / 90) * wobble;
    bug.y = bezier(ys, position) + Math.cos(now / 70) * wobble;
    bug.heading = Math.atan2(bezierSlope(ys, position), bezierSlope(xs, position));
    turn(TURN_SPEED.flying, elapsed);
    if (progress < 1) return;

    if (bug.state === 'arriving') {
      land(now);
    } else {
      bug = null;
      nextVisitAt = now + random(9000, 18_000);
    }
  }

  /** Wanders over a phone screen, stops from time to time and turns back at the edges. */
  function crawl(now, elapsed) {
    const { left, right, top, bottom } = bug.perch.area;
    const time = now / 1000;
    bug.heading += (Math.sin(time * 1.7 + bug.seed) * 1.1 + Math.sin(time * 0.63 + bug.seed * 2) * 0.8) * elapsed;

    const isAtEdge =
      bug.x < left + AREA_EDGE || bug.x > right - AREA_EDGE || bug.y < top + AREA_EDGE || bug.y > bottom - AREA_EDGE;
    if (isAtEdge) {
      const toCenter = Math.atan2((top + bottom) / 2 - bug.y, (left + right) / 2 - bug.x);
      bug.heading += wrapAngle(toCenter - bug.heading) * Math.min(1, elapsed * 3);
    }

    if (Math.sin(time * 0.9 + bug.seed) > -0.35) {
      const speed = 14 + Math.sin(time * 3 + bug.seed) * 3;
      bug.x += Math.cos(bug.angle) * speed * elapsed;
      bug.y += Math.sin(bug.angle) * speed * elapsed;
    }
    bug.x = clamp(bug.x, left, right);
    bug.y = clamp(bug.y, top, bottom);
  }

  /** Walks back and forth on the top of a letter and turns around on the spot. */
  function pace(elapsed) {
    const { x, reach } = bug.perch;
    const isTurning = Math.abs(wrapAngle(bug.heading - bug.angle)) > 0.3;
    if (isTurning) return;
    bug.x += Math.cos(bug.heading) * 5 * elapsed;
    if (Math.abs(bug.x - x) <= reach) return;
    bug.x = clamp(bug.x, x - reach, x + reach);
    bug.heading = bug.heading === 0 ? Math.PI : 0;
  }

  function sit(now, elapsed) {
    turn(TURN_SPEED.crawling, elapsed);
    const walkingFor = now - bug.landedAt - PAUSE_BEFORE_WALK;
    if (walkingFor > 0 && bug.perch.area) crawl(now, elapsed);
    else if (walkingFor > 0 && walkingFor < LETTER_WALK_DURATION) pace(elapsed);

    if (mouse && isNearBug(mouse, SCARE_DISTANCE)) scare();
    else if (now > bug.leavesAt) leave();
  }

  card.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') mouse = toCardPoint(event);
  });
  card.addEventListener('pointerleave', () => (mouse = null));
  card.addEventListener('pointerdown', (event) => {
    if (bug?.state === 'sitting' && isNearBug(toCardPoint(event), TAP_DISTANCE)) scare();
  });

  runWhileVisible(card, (now, elapsed) => {
    if (!bug && now > nextVisitAt) arrive();
    if (bug?.state === 'sitting') sit(now, elapsed);
    else if (bug) fly(now, elapsed);

    layer.element.style.visibility = bug ? '' : 'hidden';
    if (!bug) return;
    layer.moveTo(bug.x, bug.y);
    if (bug.state === 'sitting') {
      const openness = Math.max(0, 1 - (now - bug.landedAt) / FOLD_DURATION);
      drawSittingLadybug(layer.context, bug, openness, now);
    } else {
      drawFlyingLadybug(layer.context, bug, now);
    }
  });
}
