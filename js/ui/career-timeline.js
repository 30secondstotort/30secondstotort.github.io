import { runWhileVisible } from '../lib/frame-loop.js';
import { approach, clamp, lerp } from '../lib/math.js';

/** Where the timeline is on the screen when its line starts and when it is complete, 0 is the top edge. */
const START = 0.86;
const END = 0.46;
const SMOOTHNESS = 0.0005; // what is left of the way to the scroll position after a second

/** The line grows while the timeline moves up the screen, and the logos light up when it gets to them. */
export function initCareerTimeline() {
  const timeline = document.querySelector('.timeline');
  const logos = [...timeline.querySelectorAll('.timeline__logos img')].map((element) => ({
    element,
    at: parseFloat(element.style.getPropertyValue('--at')) / 100,
  }));
  let progress = 0;

  function getTarget() {
    const { top, height } = timeline.getBoundingClientRect();
    const position = (top + height / 2) / innerHeight;
    return clamp((START - position) / (START - END), 0, 1);
  }

  function render() {
    timeline.style.setProperty('--reached', `${(progress * 100).toFixed(2)}%`);
    for (const { element, at } of logos) element.classList.toggle('is-reached', progress >= at);
  }

  runWhileVisible(
    timeline,
    (now, elapsed) => {
      progress = lerp(progress, getTarget(), approach(SMOOTHNESS, elapsed));
      if (progress > 0.998) progress = 1;
      render();
    },
    { interval: () => 0, onEnter: () => (progress = getTarget()) },
  );
}
