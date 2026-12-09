import { startDuel } from './effects/duel/duel.js';
import { startGoldFoil } from './effects/gold-foil.js';
import { startHoleGame } from './effects/hole-game/hole-game.js';
import { startLadybug } from './effects/ladybug/ladybug.js';
import { startMeadow } from './effects/meadow/meadow.js';
import { startMoneyRain } from './effects/money-rain.js';
import { startRaceCar } from './effects/race-car.js';
import { startStarfield } from './effects/starfield.js';
import { startSunset } from './effects/sunset.js';
import { startSunshine } from './effects/sunshine.js';
import { byDistanceToView } from './lib/distance-to-view.js';
import { prepareAchievements } from './ui/achievements.js';
import { initAnchorLinks } from './ui/anchor-links.js';
import { revealCard } from './ui/card-reveal.js';
import { initCareerTimeline } from './ui/career-timeline.js';
import { initHeader } from './ui/header.js';
import { initIconMarquee } from './ui/icon-marquee.js';
import { pauseOffscreenAnimations } from './ui/pause-offscreen.js';
import { initThemeSwitch } from './ui/theme.js';
import { initVideos } from './ui/videos.js';

/** Names used by the data-effect attribute of the cards in index.html. */
const EFFECTS = {
  sunset: startSunset,
  'hole-game': startHoleGame,
  duel: startDuel,
  starfield: startStarfield,
  meadow: startMeadow,
  sunshine: startSunshine,
  ladybug: startLadybug,
  'gold-foil': startGoldFoil,
  'money-rain': startMoneyRain,
  'race-car': startRaceCar,
};

// Safari has no requestIdleCallback.
const whenIdle = window.requestIdleCallback ?? ((callback) => setTimeout(callback, 30));

const idle = () => new Promise((resolve) => whenIdle(resolve, { timeout: 150 }));

const takeNearest = (cards) => {
  const [nearest] = [...cards].sort(byDistanceToView);
  cards.delete(nearest);
  return nearest;
};

async function startEffect(name, card) {
  try {
    await EFFECTS[name](card);
  } catch (error) {
    console.error(error); // a broken decoration must not stop the other ones
  }
}

/** Starts the effects one at a time, so that opening the page is never blocked by them. */
async function startCards() {
  const cards = new Set(document.querySelectorAll('.card'));
  while (cards.size > 0) {
    const card = takeNearest(cards);
    const effects = [];
    for (const name of card.dataset.effect?.split(' ') ?? []) {
      await idle();
      effects.push(startEffect(name, card));
    }
    revealCard(card, effects);
  }
  await idle();
  prepareAchievements();
}

initThemeSwitch();
initHeader();
initAnchorLinks();
initIconMarquee();
pauseOffscreenAnimations();
initVideos();
initCareerTimeline();
startCards();
