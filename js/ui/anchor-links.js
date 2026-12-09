/** In-page links scroll without leaving a hash in the URL, so a reload keeps the reader's place. */

const removeHash = () => {
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
};

const isPlainClick = (event) =>
  !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

export function initAnchorLinks() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    const section = link && document.getElementById(link.hash.slice(1));
    if (!section || !isPlainClick(event)) return;

    event.preventDefault();
    removeHash();
    if (section.id === 'top') scrollTo(0, 0);
    else section.scrollIntoView();
  });

  // The browser needs the hash to scroll to the section on load.
  addEventListener('load', () => setTimeout(removeHash, 300));
}
