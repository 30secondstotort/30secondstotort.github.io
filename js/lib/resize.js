const listeners = [];
let lastWidth = innerWidth;

// Mobile browsers fire "resize" whenever the address bar hides. Only a new width changes the layout.
addEventListener('resize', () => {
  if (innerWidth === lastWidth) return;
  lastWidth = innerWidth;
  for (const listener of listeners) listener();
});

/** Runs `layout` now and again each time the page width changes. */
export function onLayout(layout) {
  layout();
  listeners.push(layout);
}
