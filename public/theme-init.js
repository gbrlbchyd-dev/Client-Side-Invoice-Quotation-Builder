// Minimal FOUC prevention: applies explicit stored theme before first paint.
try {
  var stored = window.localStorage.getItem('invq:theme');
  if (stored === 'light' || stored === 'dark') {
    document.documentElement.dataset.theme = stored;
  }
} catch (_err) {
  // Ignore storage access errors (e.g., restricted browser contexts).
}
