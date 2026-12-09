import { byDistanceToView } from '../lib/distance-to-view.js';
import { hasFinePointer, prefersReducedMotion } from '../lib/environment.js';
import { wait } from '../lib/wait.js';

/**
 * Gameplay videos are loaded ahead of time, the nearest one first, and start shortly before they are seen.
 * They load strictly one by one: two decoders starting together can freeze the whole page in Safari.
 */

/** A computer loads all videos right away. A phone saves traffic and loads only the ones that come next. */
const PRELOAD_MARGIN = hasFinePointer ? '100000px 0px' : '3000px 0px';
const PLAY_MARGIN = '500px 0px';
const PAUSE_BETWEEN_LOADS = 180;
const LOAD_TIMEOUT = 2500;

const queue = [];
const ready = new WeakSet();
const nearView = new WeakSet();
let isLoading = false;

/**
 * Until the video plays, it is covered with its poster. The poster is the first frame of the video,
 * so there is always a picture on the screen and the start is not noticed.
 */
function coverWithFirstFrame(video) {
  const cover = document.createElement('img');
  cover.className = 'phone__first-frame';
  cover.src = video.poster;
  cover.alt = '';
  video.after(cover);

  const uncover = () => {
    cover.addEventListener('transitionend', () => cover.remove());
    cover.classList.add('is-off');
  };
  if (!video.requestVideoFrameCallback) {
    video.addEventListener('timeupdate', uncover, { once: true });
    return;
  }
  // The first frame is only on its way to the screen, the second one means that it is there.
  const waitForFrame = () =>
    video.requestVideoFrameCallback(() => {
      if (video.paused) waitForFrame();
      else video.requestVideoFrameCallback(uncover);
    });
  waitForFrame();
}

async function play(video) {
  try {
    await video.play();
  } catch {
    // Paused again before it could start, or not allowed in power saving mode: the first frame stays.
  }
}

function load(video) {
  const loaded = new Promise((resolve) => {
    video.addEventListener('canplay', resolve, { once: true });
    video.addEventListener('error', resolve, { once: true });
  });
  video.preload = 'auto';
  video.load();
  return Promise.race([loaded, wait(LOAD_TIMEOUT)]);
}

async function processQueue() {
  if (isLoading) return;
  isLoading = true;
  while (queue.length > 0) {
    const video = queue.sort(byDistanceToView).shift();
    await load(video);
    ready.add(video);
    if (nearView.has(video)) play(video);
    await wait(PAUSE_BETWEEN_LOADS);
  }
  isLoading = false;
}

export function initVideos() {
  if (prefersReducedMotion) return;

  const preloader = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        preloader.unobserve(target);
        queue.push(target);
      }
      processQueue();
    },
    { rootMargin: PRELOAD_MARGIN },
  );

  const player = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) nearView.add(target);
        else nearView.delete(target);
        if (!ready.has(target)) continue;
        if (isIntersecting) play(target);
        else target.pause();
      }
    },
    { rootMargin: PLAY_MARGIN },
  );

  for (const video of document.querySelectorAll('video')) {
    coverWithFirstFrame(video);
    player.observe(video);
    preloader.observe(video);
  }
}
