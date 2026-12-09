import { createCanvas } from '../lib/canvas.js';
import { hasFinePointer } from '../lib/environment.js';
import { throwConfetti } from './confetti.js';

/** Small rewards for playing with the cards. They reset on reload, so every visit can earn them again. */

const ACHIEVEMENTS = {
  'black-hole': { icon: '🕳️', title: 'Black Hole', text: 'Hit a ×5 combo in Hole.io', needsMouse: true },
  'bug-hunter': { icon: '🐞', title: 'Bug Hunter', text: 'Shooed the ladybug away' },
  'going-bananas': { icon: '🍌', title: 'Going Bananas', text: 'Found the secret triple-banana shot' },
};

const FINAL_ICON = '🏆';
const ICON_SIZE = 96; // sharp on any screen, CSS scales it down
const TOAST_DURATION = 3200;
const FINAL_TOAST_DURATION = 20_000;
const HIDE_DURATION = 400;
const CONFETTI_DELAY = 250;

const available = Object.keys(ACHIEVEMENTS).filter((id) => hasFinePointer || !ACHIEVEMENTS[id].needsMouse);
const unlocked = new Set();
const icons = new Map();
let stack;
let lastToast = Promise.resolve();

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Draws the emoji ahead of time. The first emoji on a page makes the browser load a huge font,
 * and doing that at the moment of a toast would freeze the game that has earned it.
 */
export function prepareAchievements() {
  const emojis = [...Object.values(ACHIEVEMENTS).map(({ icon }) => icon), FINAL_ICON];
  for (const emoji of emojis) {
    const canvas = createCanvas('');
    canvas.width = ICON_SIZE;
    canvas.height = ICON_SIZE;
    const context = canvas.getContext('2d', { willReadFrequently: true }); // drawn at once, not when it is shown
    context.font = `${ICON_SIZE * 0.8}px sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(emoji, ICON_SIZE / 2, ICON_SIZE * 0.54);
    icons.set(emoji, canvas);
  }
}

/** Shows toasts one after another. `untilClosed` resolves when the toast should go away. */
function enqueueToast({ className, icon, content }, untilClosed) {
  lastToast = lastToast.then(async () => {
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'toast-stack';
      document.body.append(stack);
    }
    const toast = document.createElement('div');
    toast.className = className;
    toast.setAttribute('role', 'status');
    toast.innerHTML = content;
    toast.querySelector('.toast__icon').append(icons.get(icon));
    stack.append(toast);
    toast.getBoundingClientRect(); // commits the hidden state, so the transition has a start
    toast.classList.add('toast--visible');

    await untilClosed(toast);
    toast.classList.remove('toast--visible');
    await wait(HIDE_DURATION);
    toast.remove();
  });
}

const createBody = ({ label, title, text }) => `
  <div class="toast__icon"></div>
  <div><small>${label}</small><b>${title}</b><span>${text}</span></div>`;

function showAchievement({ icon, title, text }, count) {
  const label = `Achievement unlocked · ${count}/${available.length}`;
  const content = createBody({ label, title, text });
  enqueueToast({ className: 'toast', icon, content }, () => wait(TOAST_DURATION));
}

function showFinalCard() {
  const body = createBody({
    label: `All achievements unlocked · ${available.length}/${available.length}`,
    title: 'You clearly like to play.',
    text: 'So do I. Let’s build something together.',
  });
  const content = `
    <button class="toast__close" type="button" aria-label="Close">
      <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
        <path d="M1 1l10 10M11 1L1 11" />
      </svg>
    </button>
    <div class="toast__body">${body}</div>
    <a class="toast__action" href="mailto:30secondstotort@gmail.com">Say hi</a>`;

  enqueueToast({ className: 'toast toast--final', icon: FINAL_ICON, content }, async (toast) => {
    setTimeout(() => throwConfetti(toast), CONFETTI_DELAY);
    const closed = new Promise((resolve) => {
      toast.querySelector('.toast__close').addEventListener('click', resolve, { once: true });
    });
    await Promise.race([closed, wait(FINAL_TOAST_DURATION)]);
    toast.classList.add('toast--closing');
  });
}

/** @param {keyof typeof ACHIEVEMENTS} id */
export function unlockAchievement(id) {
  if (unlocked.has(id)) return;
  unlocked.add(id);
  const count = available.filter((key) => unlocked.has(key)).length;
  showAchievement(ACHIEVEMENTS[id], count);
  if (count === available.length) showFinalCard();
}
