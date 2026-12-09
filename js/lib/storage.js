/** localStorage that never throws: it can be blocked or full, and the page works without it. */

export function readSetting(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not saved: the value lives until the page is closed.
  }
}
