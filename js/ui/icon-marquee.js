/** Doubles the row of icons, so the CSS animation can loop it without a seam. */
export function initIconMarquee() {
  const track = document.querySelector('.icon-marquee__track');
  const icons = [...track.children];
  for (const icon of icons) {
    const copy = icon.cloneNode();
    copy.alt = '';
    copy.setAttribute('aria-hidden', 'true');
    track.append(copy);
  }
  track.style.setProperty('--icon-count', icons.length);
}
