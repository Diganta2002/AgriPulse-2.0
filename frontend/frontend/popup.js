// ===============================================================
// AgriPulse shared popup modal (alert replacement)
// Call: showPopup({ title, message, type: 'error'|'success'|'info' })
// ===============================================================
(function () {
    const STYLE_ID = 'agripulse-popup-style';
    if (!document.getElementById(STYLE_ID)) {
        const s = document.createElement('style');
        s.id = STYLE_ID;
        s.textContent = `
        .ap-popup-overlay {
            position: fixed; inset: 0; z-index: 9999;
            background: rgba(15, 25, 20, 0.55);
            backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
            display: flex; align-items: center; justify-content: center;
            padding: 1rem;
            animation: apFadeIn 0.2s ease;
        }
        .ap-popup {
            background: #fff; max-width: 420px; width: 100%;
            border-radius: 1.25rem; padding: 2rem 1.75rem 1.5rem;
            box-shadow: 0 24px 80px rgba(0,0,0,0.25);
            text-align: center; position: relative;
            animation: apPopIn 0.28s cubic-bezier(0.16, 1, 0.3, 1);
            font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
        }
        .ap-popup-icon {
            width: 68px; height: 68px; margin: 0 auto 1rem;
            border-radius: 50%; display: flex; align-items: center; justify-content: center;
            font-size: 2.2rem;
        }
        .ap-popup.error .ap-popup-icon { background: hsla(348,83%,47%,0.1); color: hsl(348,83%,47%); }
        .ap-popup.success .ap-popup-icon { background: hsla(150,78%,40%,0.1); color: hsl(150,78%,38%); }
        .ap-popup.info .ap-popup-icon { background: hsla(210,90%,55%,0.1); color: hsl(210,90%,50%); }
        .ap-popup h3 {
            font-family: 'Fraunces', Georgia, serif;
            font-size: 1.4rem; margin: 0 0 0.5rem; color: hsl(220,30%,15%);
            letter-spacing: -0.01em;
        }
        .ap-popup p {
            color: hsl(215,15%,45%); font-size: 0.95rem; line-height: 1.55;
            margin: 0 0 1.5rem;
        }
        .ap-popup-btn {
            width: 100%; padding: 0.85rem 1rem; border: none;
            border-radius: 0.75rem; font-family: 'Space Grotesk', sans-serif;
            font-size: 0.95rem; font-weight: 700; cursor: pointer;
            transition: transform 0.2s ease, box-shadow 0.2s ease;
            color: #fff; letter-spacing: 0.02em;
        }
        .ap-popup.error .ap-popup-btn { background: linear-gradient(135deg, hsl(348,83%,52%), hsl(348,83%,42%)); }
        .ap-popup.success .ap-popup-btn { background: linear-gradient(135deg, hsl(150,78%,40%), hsl(140,70%,35%)); }
        .ap-popup.info .ap-popup-btn { background: linear-gradient(135deg, hsl(210,90%,55%), hsl(210,90%,45%)); }
        .ap-popup-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(0,0,0,0.15); }
        @keyframes apFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes apPopIn  { from { opacity: 0; transform: scale(0.92) translateY(12px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        `;
        document.head.appendChild(s);
    }

    window.showPopup = function ({ title = 'Notice', message = '', type = 'info', buttonText = 'OK', onClose } = {}) {
        const overlay = document.createElement('div');
        overlay.className = 'ap-popup-overlay';
        const iconMap = {
            error: 'ph-fill ph-warning-circle',
            success: 'ph-fill ph-check-circle',
            info: 'ph-fill ph-info'
        };
        overlay.innerHTML = `
            <div class="ap-popup ${type}" role="dialog" aria-modal="true" data-testid="popup-modal">
                <div class="ap-popup-icon"><i class="${iconMap[type] || iconMap.info}"></i></div>
                <h3 data-testid="popup-title">${title}</h3>
                <p data-testid="popup-message">${message}</p>
                <button class="ap-popup-btn" data-testid="popup-ok-btn">${buttonText}</button>
            </div>
        `;
        function close() {
            overlay.remove();
            document.removeEventListener('keydown', onKey);
            if (typeof onClose === 'function') onClose();
        }
        function onKey(e) {
            if (e.key === 'Escape' || e.key === 'Enter') close();
        }
        overlay.querySelector('.ap-popup-btn').addEventListener('click', close);
        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
        document.addEventListener('keydown', onKey);
        document.body.appendChild(overlay);
    };
})();
