import { fillRoundRect } from '../../lib/canvas.js';
import { clamp } from '../../lib/math.js';

export const POPUP_DURATION = 750;

const ACCENT = '#ffd25e';
const OUTLINE = 'rgb(12 8 50 / 85%)';
const FONT = 'system-ui, sans-serif';
const BAR = { width: 46, height: 5 };
const EDGE_GAP = 8;
const RAISE_DURATION = 260;

const getFont = (size) => `800 ${size}px ${FONT}`;

function drawText(context, text, x, y, size, color) {
  context.font = getFont(size);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  context.lineWidth = size * 0.22;
  context.strokeStyle = OUTLINE;
  context.strokeText(text, x, y);
  context.fillStyle = color;
  context.fillText(text, x, y);
}

/** "+3" that floats out of the hole. */
export function drawPopup(context, hole, popup, now) {
  const progress = (now - popup.startedAt) / POPUP_DURATION;
  const x = hole.x + popup.offset * hole.radius;
  const y = hole.y + hole.radius * 0.25 - progress * (hole.radius + 12);
  context.globalAlpha = Math.min(1, (1 - progress) * 2);
  drawText(context, `+${popup.points}`, x, y, Math.min(24, 12 + popup.points * 1.4), '#fff');
  context.globalAlpha = 1;
}

/** "COMBO ×3" with a bar of the time left. `clearance` makes room for the vortex. */
export function drawCombo(context, hole, combo, { now, cardWidth, clearance }) {
  const above = hole.y - hole.radius - 26 - clearance;
  const below = hole.y + hole.radius + 22 + clearance;
  const y = above > 16 ? above : below;

  const settled = Math.min(1, (now - combo.raisedAt) / RAISE_DURATION);
  const scale = 1 + 0.6 * (1 - settled) ** 2;
  const text = `COMBO ×${combo.multiplier}`;
  const size = 13 + combo.multiplier;
  context.font = getFont(size);
  // As close to the hole as the edge of the card allows.
  const margin = (context.measureText(text).width / 2) * scale + EDGE_GAP;
  const x = clamp(hole.x, margin, cardWidth - margin);

  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  drawText(context, text, 0, 0, size, ACCENT);
  context.restore();

  const left = x - BAR.width / 2;
  context.fillStyle = 'rgb(12 8 50 / 70%)';
  fillRoundRect(context, left, y + 11, BAR.width, BAR.height, 2.5);
  context.fillStyle = ACCENT;
  fillRoundRect(context, left + 1, y + 12, Math.max(3, (BAR.width - 2) * combo.getTimeLeft(now)), BAR.height - 2, 1.5);
}
