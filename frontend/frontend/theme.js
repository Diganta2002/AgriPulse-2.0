// ===============================================================
// AgriPulse shared theme loader
// Reads `localStorage.agripulse-theme` (set by landing.js) and
// applies it to <html data-theme="..."> as soon as possible
// to avoid a flash of wrong theme.
// ===============================================================
(function () {
    try {
        const saved = localStorage.getItem('agripulse-theme');
        if (saved === 'dark' || saved === 'light') {
            document.documentElement.setAttribute('data-theme', saved);
        }
    } catch (e) { /* ignore */ }
})();
