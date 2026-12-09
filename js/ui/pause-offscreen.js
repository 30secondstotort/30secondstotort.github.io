const MARGIN = '120px 0px'; // resumes before the block is visible

/** Pauses the CSS animations of blocks that are out of view. */
export function pauseOffscreenAnimations() {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) target.classList.toggle('is-offscreen', !isIntersecting);
    },
    { rootMargin: MARGIN },
  );
  for (const block of document.querySelectorAll('.card, .icon-marquee')) observer.observe(block);
}
