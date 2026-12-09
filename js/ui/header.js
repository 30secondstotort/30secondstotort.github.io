const SCROLLED_FROM = 8; // px

/** On a phone the header is a capsule that gets its background once there is something under it (css/layout.css). */
export function initHeader() {
  const header = document.querySelector('.site-header');
  const update = () => header.classList.toggle('is-scrolled', scrollY > SCROLLED_FROM);
  addEventListener('scroll', update, { passive: true });
  update();
}
