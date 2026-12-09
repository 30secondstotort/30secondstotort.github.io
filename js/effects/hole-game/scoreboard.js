import { readSetting, saveSetting } from '../../lib/storage.js';

const STORAGE_KEY = 'holeBest';
const RECORD_FLASH = [{ boxShadow: '0 0 0 0 rgb(90 185 255 / 80%)' }, { boxShadow: '0 0 0 14px rgb(90 185 255 / 0%)' }];
const RECORD_FLASH_DURATION = 900;

/** The score of this visit and the best one ever, kept in the browser. */
export function createScoreboard(card) {
  const element = document.createElement('div');
  element.className = 'hole-score';
  element.innerHTML = '<span>Score <b>0</b></span><span>Best <b></b></span>';
  card.append(element);

  const [scoreOutput, bestOutput] = element.querySelectorAll('b');
  let score = 0;
  let flash = null;
  let best = Number(readSetting(STORAGE_KEY, 0)) || 0;
  bestOutput.textContent = best;

  return {
    add(points) {
      score += points;
      scoreOutput.textContent = score;
      if (score <= best) return;

      best = score;
      bestOutput.textContent = best;
      saveSetting(STORAGE_KEY, best);
      flash?.cancel();
      flash = element.animate(RECORD_FLASH, { duration: RECORD_FLASH_DURATION, easing: 'ease' });
    },
  };
}
