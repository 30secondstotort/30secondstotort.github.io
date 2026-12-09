import { createCanvas, fillCircle, fitCanvas, withStops } from '../../lib/canvas.js';
import { hasFinePointer, prefersReducedMotion } from '../../lib/environment.js';
import { FollowingCanvas } from '../../lib/following-canvas.js';
import { AMBIENT_INTERVAL, runWhileVisible } from '../../lib/frame-loop.js';
import { clamp, lerp, random, TAU } from '../../lib/math.js';
import { isBehindPhone, measurePhones } from '../../lib/occlusion.js';
import { onLayout } from '../../lib/resize.js';
import { getScrollProgress } from '../../lib/scroll-progress.js';
import { unlockAchievement } from '../../ui/achievements.js';
import { Combo, MAX_MULTIPLIER } from './combo.js';
import { trackCursor } from './cursor.js';
import { createItem, DISTANCE_FROM_HOLE, drawItem, findFreeSpot } from './items.js';
import { drawCombo, drawPopup, POPUP_DURATION } from './labels.js';
import { createRoute } from './route.js';
import { createScoreboard } from './scoreboard.js';
import { Vortex } from './vortex.js';

const BASE_RADIUS = 24;
const MAX_RADIUS = 70;
const SHRINK_RATE = 0.4; // share of the extra size lost per second
const GROWTH_PER_SIZE = 0.09;
const FOLLOW_TIME = 0.055; // seconds; quick, because the hole replaces the cursor

const AREA_PER_ITEM = 17_000;
const AREA_PER_ITEM_OFF_ROUTE = 30_000;
const ROLLING_SPEED = 30; // px per second
const ITEM_ALPHA = 0.8;
const ITEM_ALPHA_UNDER_TEXT = 0.45;
const ITEM_REACH = 15; // no item is larger than this around its center
const FADE_DURATION = 600;
const FALL_DURATION = 380;
const CAR_BONUS = 2;

const HOLE_CANVAS_REACH = 124;
const LABEL_CANVAS_REACH = 156;

/**
 * Hole.io: the hole follows the mouse, or the scroll on a phone, and swallows everything it can.
 * Combos are only for the mouse: on a phone their effects would cover the text.
 */
export function startHoleGame(card) {
  // From top to bottom: labels, items, hole. Items are redrawn only where one of them changes.
  const labelLayer = new FollowingCanvas('effect-sprite', LABEL_CANVAS_REACH);
  const itemLayer = createCanvas('effect-layer').getContext('2d');
  const holeLayer = new FollowingCanvas('effect-sprite', HOLE_CANVAS_REACH);
  card.prepend(holeLayer.element, itemLayer.canvas, labelLayer.element);

  const cursor = hasFinePointer ? trackCursor(card) : null;
  const scoreboard = hasFinePointer ? createScoreboard(card) : null;
  const combo = new Combo();
  const vortex = new Vortex();
  const hole = { x: 0, y: 0, radius: 20, velocityX: 0, velocityY: 0 };
  const target = { x: 0, y: 0 };
  let items = [];
  let popups = [];
  let hasLabels = false;
  let phones = [];
  let home = null; // where the idle hole wanders
  let route = null; // the way of the hole on a phone
  let textBottom;
  let width;
  let height;

  /** On a phone some of the items lie on the way of the hole, and an eaten one comes back to it. */
  function spawnItem(isOnRoute, spawnedAt) {
    if (isOnRoute) {
      const others = items.filter((item) => item.isOnRoute && item.fallsSince === null);
      const spot = route.findGap(others, hole, hole.radius + DISTANCE_FROM_HOLE);
      const alpha = spot.y < card.querySelector('.awards').offsetTop ? ITEM_ALPHA_UNDER_TEXT : ITEM_ALPHA;
      return { ...createItem(spot, spawnedAt), alpha, isOnRoute };
    }
    const isHidden = ({ x, y }) => route !== null && isBehindPhone(phones, x, y, 0);
    const spot = findFreeSpot({ width, height, textBottom, hole, isHidden });
    return { ...createItem(spot, spawnedAt), alpha: ITEM_ALPHA, isOnRoute };
  }

  function fillWithItems() {
    items = [];
    for (let count = route?.itemCount ?? 0; count > 0; count--) items.push(spawnItem(true, -Infinity));
    const areaPerItem = route ? AREA_PER_ITEM_OFF_ROUTE : AREA_PER_ITEM;
    for (let count = Math.round((width * height) / areaPerItem); count > 0; count--) {
      items.push(spawnItem(false, -Infinity));
    }
  }

  function layout() {
    const isResized = card.clientWidth !== width;
    width = card.clientWidth;
    height = card.clientHeight;
    textBottom = height * 0.44;
    fitCanvas(itemLayer, width, height);
    holeLayer.resize();
    labelLayer.resize();
    phones = measurePhones(card, itemLayer.canvas);
    if (!hasFinePointer) {
      const { left, top } = card.getBoundingClientRect();
      const phone = card.querySelector('.phone--main').getBoundingClientRect();
      route = createRoute(width, height, { left: phone.left - left, top: phone.top - top });
      textBottom = card.querySelector('.card__links').offsetTop;
    }
    if (items.length === 0 || (route && isResized)) {
      Object.assign(hole, route ? route.getPoint(getScrollProgress(card)) : { x: width * 0.5, y: height * 0.62 });
      Object.assign(target, { x: hole.x, y: hole.y });
      fillWithItems();
    }
    for (const item of items) {
      if (item.fallsSince === null) drawItem(itemLayer, item, item.alpha);
    }
  }

  function updateTarget(now) {
    if (!cursor) {
      Object.assign(target, route.getPoint(getScrollProgress(card)));
    } else if (cursor.isPresent) {
      home = null;
      // While the page scrolls, the hole keeps its place in the card.
      Object.assign(target, cursor.isScrolling ? { x: hole.x, y: hole.y } : cursor.getPointInCard());
    } else if (!prefersReducedMotion) {
      home ??= { ...target };
      target.x = clamp(home.x + Math.sin(now / 2300) * 50 + Math.sin(now / 1300) * 18, 30, width - 30);
      target.y = clamp(home.y + Math.cos(now / 2900) * 36, 30, height - 30);
    }
  }

  const isRolling = () => Math.hypot(hole.velocityX, hole.velocityY) > ROLLING_SPEED;

  function moveHole(elapsed) {
    if (hasFinePointer) {
      const amount = 1 - Math.exp(-elapsed / FOLLOW_TIME);
      hole.x = lerp(hole.x, target.x, amount);
      hole.y = lerp(hole.y, target.y, amount);
    } else {
      // A critically damped spring rounds off the jerks of finger scrolling.
      const stiffness = 4.2;
      hole.velocityX += (stiffness ** 2 * (target.x - hole.x) - 2 * stiffness * hole.velocityX) * elapsed;
      hole.velocityY += (stiffness ** 2 * (target.y - hole.y) - 2 * stiffness * hole.velocityY) * elapsed;
      hole.x += hole.velocityX * elapsed;
      hole.y += hole.velocityY * elapsed;
    }
    hole.radius += (BASE_RADIUS - hole.radius) * SHRINK_RATE * elapsed;
  }

  function redrawItemsAround({ x, y }, now) {
    itemLayer.save();
    itemLayer.beginPath();
    itemLayer.rect(x - ITEM_REACH, y - ITEM_REACH, ITEM_REACH * 2, ITEM_REACH * 2);
    itemLayer.clip();
    itemLayer.clearRect(x - ITEM_REACH, y - ITEM_REACH, ITEM_REACH * 2, ITEM_REACH * 2);
    for (const item of items) {
      const isNear = Math.abs(item.x - x) < ITEM_REACH * 2 && Math.abs(item.y - y) < ITEM_REACH * 2;
      if (item.fallsSince !== null || !isNear) continue;
      drawItem(itemLayer, item, Math.min(1, (now - item.spawnedAt) / FADE_DURATION) * item.alpha);
    }
    itemLayer.restore();
  }

  function swallow(item, now) {
    hole.radius = Math.min(MAX_RADIUS, hole.radius + item.size * GROWTH_PER_SIZE);
    // The idle hole eats too, but it neither feeds the combo nor breaks it.
    const isPlaying = Boolean(cursor?.isPlaying(now));
    if (isPlaying) combo.bite(now);
    if (combo.multiplier > 3) vortex.strike(now);

    const points = (isPlaying ? combo.multiplier : 1) * (item.kind === 'car' ? CAR_BONUS : 1);
    popups.push({ offset: random(-0.3, 0.3), startedAt: now, points });
    if (!isPlaying) return;
    scoreboard.add(points);
    if (combo.multiplier === MAX_MULTIPLIER) unlockAchievement('black-hole');
  }

  function updateItems(now) {
    items = items.map((item) => {
      if (item.fallsSince !== null) {
        if (now - item.fallsSince < FALL_DURATION) return item;
        swallow(item, now);
        return spawnItem(item.isOnRoute, now);
      }
      const isOverHole = Math.hypot(item.x - hole.x, item.y - hole.y) < hole.radius * 0.85;
      if (isOverHole && item.size < hole.radius * 0.9) item.fallsSince = now;
      if (item.fallsSince !== null || now - item.spawnedAt < FADE_DURATION + 100) redrawItemsAround(item, now);
      return item;
    });
  }

  function drawFallingItems(context, now) {
    for (const item of items) {
      if (item.fallsSince === null) continue;
      const progress = Math.min(1, (now - item.fallsSince) / FALL_DURATION);
      const depth = progress ** 2;
      const falling = {
        ...item,
        x: lerp(item.x, hole.x, depth),
        y: lerp(item.y, hole.y, depth) + depth * hole.radius * 0.3,
        size: item.size * (1 - progress * 0.75),
        rotation: item.rotation + progress * 2,
      };
      drawItem(context, falling, 1 - progress * 0.6);
    }
  }

  function drawHole(now) {
    const { x, y, radius } = hole;
    const isHidden = isBehindPhone(phones, x, y, radius + 12 + vortex.strength * 40);
    holeLayer.element.style.visibility = isHidden ? 'hidden' : '';
    if (isHidden) return;

    holeLayer.moveTo(x, y);
    const { context } = holeLayer;
    context.save();
    context.fillStyle = withStops(context.createRadialGradient(x, y, radius, x, y, radius + 10), [
      [0, 'rgb(90 185 255 / 28%)'],
      [1, 'rgb(90 185 255 / 0%)'],
    ]);
    fillCircle(context, x, y, radius + 10);
    context.fillStyle = withStops(context.createRadialGradient(x, y, 0, x, y, radius), [
      [0, '#04031a'],
      [0.75, '#0a0b33'],
      [1, '#1b2470'],
    ]);
    fillCircle(context, x, y, radius);
    context.lineWidth = 3;
    context.strokeStyle = '#5ab9ff';
    context.stroke();
    if (vortex.isVisible) vortex.drawAround(context, hole, now);

    context.beginPath();
    context.arc(x, y, radius - 1.5, 0, TAU);
    context.clip();
    if (vortex.isVisible) vortex.drawInside(context, hole);
    drawFallingItems(context, now);
    context.restore();
  }

  function drawLabels(now) {
    popups = popups.filter((popup) => now - popup.startedAt < POPUP_DURATION);
    if (popups.length === 0 && combo.multiplier === 1) {
      if (hasLabels) labelLayer.clear();
      hasLabels = false;
      return;
    }
    hasLabels = true;
    labelLayer.moveTo(hole.x, hole.y);
    for (const popup of popups) drawPopup(labelLayer.context, hole, popup, now);
    if (combo.multiplier > 1) {
      drawCombo(labelLayer.context, hole, combo, {
        now,
        cardWidth: width,
        clearance: vortex.strength * 17,
      });
    }
  }

  onLayout(layout);
  runWhileVisible(
    card,
    (now, elapsed) => {
      updateTarget(now);
      if (cursor) card.classList.toggle('hole-is-cursor', cursor.isPresent && !cursor.isScrolling);
      moveHole(elapsed);
      updateItems(now);
      combo.update(now);
      vortex.update(combo.multiplier, elapsed);
      drawHole(now);
      drawLabels(now);
    },
    {
      essential: true,
      interval: () => (cursor?.isPresent || isRolling() ? 0 : AMBIENT_INTERVAL),
      onEnter: () => (phones = measurePhones(card, itemLayer.canvas)),
    },
  );
}
