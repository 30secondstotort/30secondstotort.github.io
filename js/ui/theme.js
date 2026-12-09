import { saveSetting } from '../lib/storage.js';

/** Light, dark or automatic colors. The saved choice is applied by the inline script in index.html. */
export function initThemeSwitch() {
  const buttons = document.querySelectorAll('[data-theme-option]');

  function markActive(theme) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.themeOption === theme));
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    saveSetting('theme', theme);
    markActive(theme);
  }

  for (const button of buttons) button.addEventListener('click', () => applyTheme(button.dataset.themeOption));
  markActive(document.documentElement.dataset.theme);
}
