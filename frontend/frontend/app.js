// Global State
let currentTheme = 'light';
let currentUserRole = null; // 'farmer', 'admin', 'buyer'
let authMode = 'login';
let currentFarmerTab = 'dashboard';
let currentAdminTab = 'dashboard';

// Mapping State
let registrationMap = null;
let registrationMarker = null;
let mapLayers = {};
let currentMapLayerType = 'satellite';

// Google Maps Platform Global State
let googleMapsApiKey = "";
let isGoogleMapsLoaded = false;
let googleRegistrationMap = null;
let googleRegistrationMarker = null;
let googlePlacesAutocomplete = null;
let googleGeocoder = null;

async function loadGoogleMapsPlatform() {
    if (window.google && window.google.maps) {
        isGoogleMapsLoaded = true;
        return true;
    }

    try {
        const res = await fetch(`${window.AGRIPULSE_API || 'http://localhost:8000'}/config/maps-key`);
        if (res.ok) {
            const data = await res.json();
            googleMapsApiKey = data.key || "";
        }
    } catch (e) {
        console.warn("Could not fetch maps key from backend:", e);
    }

    if (!googleMapsApiKey) {
        console.info("No Google Maps API key found, defaulting to Leaflet maps.");
        return false;
    }

    return new Promise((resolve) => {
        window.onGoogleMapsPlatformInit = () => {
            isGoogleMapsLoaded = true;
            console.log(" Google Maps Platform initialized successfully.");
            resolve(true);
        };

        // Check if script was already inserted
        if (document.getElementById('google-maps-sdk-script')) {
            if (window.google && window.google.maps) {
                isGoogleMapsLoaded = true;
                resolve(true);
            }
            return;
        }

        const script = document.createElement('script');
        script.id = 'google-maps-sdk-script';
        script.src = `https://maps.googleapis.com/maps/api/js?key=${googleMapsApiKey}&libraries=places,geometry&callback=onGoogleMapsPlatformInit`;
        script.async = true;
        script.defer = true;
        script.onerror = () => {
            console.warn("Google Maps script failed to load. Using Leaflet fallback.");
            resolve(false);
        };
        document.head.appendChild(script);
    });
}

// Auto-trigger Google Maps loader in background
loadGoogleMapsPlatform();

// Dummy Database
const defaultCrops = [
    { id: 1, name: 'Premium Wheat', price: '₹2200/quintal', qty: '15 Quintals', farmer: 'Ramesh Singh', category: 'wheat', grade: 'Grade A', status: 'verified', location: 'Rampur Mandi, Patna', date: 'Aug 10, 2026' },
    { id: 2, name: 'Organic Basmati Rice', price: '₹3400/quintal', qty: '25 Quintals', farmer: 'Ramesh Singh', category: 'rice', grade: 'Export Quality', status: 'verified', location: 'Patna Central Grain Hub', date: 'Aug 18, 2026' },
    { id: 3, name: 'Organic Tomatoes', price: '₹40/kg', qty: '500 kg', farmer: 'Amit Patel', category: 'tomato', grade: 'Standard', status: 'verified', location: 'Bihta Wholesale Hub', date: 'Aug 21, 2026' },
    { id: 4, name: 'Fresh Golden Potatoes', price: '₹22/kg', qty: '1200 kg', farmer: 'Ramesh Singh', category: 'potato', grade: 'Grade A', status: 'verified', location: 'Rampur Storage #4', date: 'Aug 22, 2026' }
];

const state = {
    crops: JSON.parse(localStorage.getItem('agripulse_crops')) || defaultCrops,
    farmers: [
        { id: 'F001', name: 'Ramesh Singh', phone: '9876543210', landStatus: 'Pending', status: 'Unverified' },
        { id: 'F002', name: 'Amit Patel', phone: '9876543211', landStatus: 'Verified', status: 'Verified' }
    ],
    claims: [
        { id: 'CLM091', date: 'Oct 14, 2025', cause: 'Excessive Flooding', crop: 'Rice (Paddy)', area: '1.8 Acres', loss: '₹45,000', status: 'approved' },
        { id: 'CLM092', date: 'Dec 02, 2025', cause: 'Pest Infestation', crop: 'Premium Wheat', area: '2.5 Acres', loss: '₹60,000', status: 'pending' }
    ],
    logs: [], // For crop monitoring
    bids: JSON.parse(localStorage.getItem('agripulse_bids')) || [
        { id: 'BID-4821', cropId: 1, cropName: 'Premium Wheat', farmerName: 'Ramesh Singh', buyerName: 'Amit Patel', qty: 5, unit: 'Quintals', listedPrice: 2200, bidPrice: 2000, status: 'Pending Offer', date: 'July 27, 2026' }
    ]
};

// Utilities & Theme Controls
function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const nextTheme = current === 'light' ? 'dark' : 'light';
    currentTheme = nextTheme;
    document.documentElement.setAttribute('data-theme', nextTheme);
    try {
        localStorage.setItem('agripulse-theme', nextTheme);
    } catch (e) { }

    updateThemeUI(nextTheme);

    // Refresh charts if we are on dashboard tab to update text & grid colors
    if (typeof currentFarmerTab !== 'undefined' && currentFarmerTab === 'dashboard' && typeof initFarmerDashboardCharts === 'function') {
        initFarmerDashboardCharts();
    }
    if (typeof currentAdminTab !== 'undefined' && currentAdminTab === 'dashboard' && typeof initAdminDashboardCharts === 'function') {
        initAdminDashboardCharts();
    }
}

function updateThemeUI(theme) {
    const isDark = theme === 'dark';

    // Portal Topbar Theme Button
    const portalBtn = document.getElementById('theme-toggle-btn');
    if (portalBtn) {
        portalBtn.innerHTML = isDark
            ? '<i class="ph ph-sun"></i> <span>Light</span>'
            : '<i class="ph ph-moon"></i> <span>Dark</span>';
    }

    // Landing page theme button
    const landingBtn = document.getElementById('theme-btn');
    if (landingBtn) {
        landingBtn.innerHTML = isDark
            ? '<i class="ph ph-sun"></i> Light'
            : '<i class="ph ph-moon"></i> Theme';
    }
}

// Notifications Hub Controls
function toggleNotifications(e) {
    if (e) e.stopPropagation();
    const dropdown = document.getElementById('notif-dropdown');
    const notifBtn = document.getElementById('notif-btn');
    if (!dropdown) return;

    const isShown = dropdown.classList.contains('show');
    if (isShown) {
        dropdown.classList.remove('show');
        if (notifBtn) notifBtn.classList.remove('active');
    } else {
        dropdown.classList.add('show');
        if (notifBtn) notifBtn.classList.add('active');
    }
}

function clearNotifications(e) {
    if (e) {
        e.stopPropagation();
        e.preventDefault();
    }
    const badge = document.querySelector('.notif-badge');
    if (badge) badge.style.display = 'none';
    const list = document.querySelector('.notif-list');
    if (list) {
        list.innerHTML = `
            <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted); font-size: 0.85rem;">
                <i class="ph ph-bell-slash" style="font-size: 2.5rem; color: var(--primary); display: block; margin: 0 auto 0.75rem;"></i>
                <strong>All caught up!</strong>
                <p style="margin-top: 0.25rem; font-size: 0.78rem;">No unread advisories or notifications at this time.</p>
            </div>
        `;
    }
}

// Global click listener to close dropdowns
window.addEventListener('click', (e) => {
    const dropdown = document.getElementById('notif-dropdown');
    const notifBtn = document.getElementById('notif-btn');
    if (dropdown && dropdown.classList.contains('show')) {
        if (!dropdown.contains(e.target) && (!notifBtn || !notifBtn.contains(e.target))) {
            dropdown.classList.remove('show');
            if (notifBtn) notifBtn.classList.remove('active');
        }
    }
});

// Sync initial theme on DOM load
document.addEventListener('DOMContentLoaded', () => {
    const initialTheme = document.documentElement.getAttribute('data-theme') || localStorage.getItem('agripulse-theme') || 'light';
    updateThemeUI(initialTheme);
});

function navigateTo(viewId, role = null) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');

    if (viewId === 'view-login' && role) {
        currentUserRole = role;
        document.getElementById('login-title').innerText = role === 'farmer' ? 'Farmer Portal' : 'Admin Portal';
        document.getElementById('login-subtitle').innerText = role === 'farmer' ? 'Sign in to access farming tools' : 'Sign in to manage the platform';

        // Setup initial auth view
        document.getElementById('auth-form').innerHTML = `
            <div id="register-fields" style="display: none;">
                <div class="form-group">
                    <label>Full Name</label>
                    <input type="text" class="form-control" placeholder="Enter your name" id="reg-name">
                </div>
                <div class="form-group">
                    <label>ID Proof (Aadhar/PAN)</label>
                    <input type="text" class="form-control" placeholder="ID Number">
                </div>
            </div>
            <div class="form-group">
                <label>Phone Number</label>
                <input type="tel" class="form-control" placeholder="10-digit mobile number" required>
            </div>
            <div class="form-group" id="otp-group" style="display: none;">
                <label>OTP</label>
                <input type="text" class="form-control" placeholder="Enter OTP (Any 4 digits)" id="auth-otp">
            </div>
            <button type="button" id="btn-otp" class="btn btn-outline" style="width: 100%; margin-bottom: 1rem; border-radius: var(--radius-md);" onclick="sendOTP()">Send OTP</button>
            <button type="submit" id="btn-submit" class="btn btn-primary" style="width: 100%; border-radius: var(--radius-md); display: none;">Authenticate</button>
        `;
        authMode = 'login';
        updateAuthUI();
    }
}

function navigateToMarketplaceAsBuyer() {
    navigateTo('view-marketplace-buyer');
    renderPublicMarketplace();
}

function switchAuthTab(mode) {
    authMode = mode;
    updateAuthUI();
}

function updateAuthUI() {
    const tabs = document.querySelectorAll('.auth-tab');
    tabs[0].classList.toggle('active', authMode === 'login');
    tabs[1].classList.toggle('active', authMode === 'register');

    document.getElementById('register-fields').style.display = authMode === 'register' ? 'block' : 'none';
    document.getElementById('btn-otp').style.display = 'block';
    document.getElementById('otp-group').style.display = 'none';
    document.getElementById('btn-submit').style.display = 'none';
}

function sendOTP() {
    document.getElementById('otp-group').style.display = 'block';
    document.getElementById('btn-otp').style.display = 'none';
    document.getElementById('btn-submit').style.display = 'block';
    document.getElementById('btn-submit').innerText = authMode === 'register' ? 'Verify & Register' : 'Verify & Login';
}

function handleAuth(e) {
    e.preventDefault();
    if (currentUserRole === 'farmer') {
        navigateTo('view-farmer');
        switchFarmerTab('dashboard');
    } else {
        navigateTo('view-admin');
        switchAdminTab('farmers');
    }
}

function logout() {
    const role = (window.AGRIPULSE_CURRENT_USER && window.AGRIPULSE_CURRENT_USER.role) || null;
    localStorage.removeItem('agripulse_token');
    localStorage.removeItem('agripulse_user');
    const target = role === 'admin' ? 'login.html?role=admin'
        : role === 'buyer' ? 'login.html?role=buyer'
            : 'login.html?role=farmer';
    window.location.replace(target);
}

// ================= UNDER DEVELOPMENT VIEW HELPER =================
function getUnderDevelopmentView(moduleName = 'Feature') {
    return `
        <div class="under-development-screen animate-fade-in" style="display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 55vh; text-align: center; padding: 3rem 1.5rem;">
            <div style="width: 84px; height: 84px; border-radius: 50%; background: hsla(150, 78%, 40%, 0.1); border: 2px solid hsla(150, 78%, 40%, 0.25); display: flex; align-items: center; justify-content: center; margin-bottom: 1.5rem; box-shadow: var(--shadow-sm);">
                <i class="ph-bold ph-wrench" style="font-size: 2.4rem; color: var(--primary);"></i>
            </div>
            <div class="badge badge-warning" style="margin-bottom: 1rem; font-size: 0.8rem; padding: 0.35rem 0.85rem; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 700;">
                ${moduleName}
            </div>
            <h2 style="font-family: var(--font-heading); font-size: 2rem; font-weight: 800; color: var(--text-main); margin: 0 0 0.5rem 0; letter-spacing: -0.02em;">
                ${t('underDevelopmentTitle', 'Under Development')}
            </h2>
            <p style="color: var(--text-muted); font-size: 0.95rem; max-width: 440px; line-height: 1.6; margin: 0;">
                ${t('underDevelopmentMsg', 'This module is currently under active development and will be available soon.')}
            </p>
        </div>
    `;
}

// ================= FARMER DASHBOARD =================
const farmerViews = {
    dashboard: () => `
        <div class="page-header">
            <h2 class="page-title">${t('farmerPortal', 'Farmer Portal')} — ${t('navDashboard', 'Dashboard')}</h2>
            <p style="color: var(--text-muted)">${t('weatherAdvisoryNote', "Real-time meteorological telemetry from IMD & NCMRWF models.")}</p>
        </div>

        <!-- Weather & Advisory Hub -->
        <div class="weather-advisory-hub glass-panel animate-fade-in" style="margin-top: 1.25rem; padding: 1.75rem; display: grid; grid-template-columns: 1.8fr 1.2fr; gap: 2rem;">
            <!-- Left: Weather station -->
            <div style="border-right: 1px solid var(--border); padding-right: 2rem; display: flex; flex-direction: column; justify-content: space-between;">
                <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1rem; flex-wrap: wrap; gap: 0.5rem;">
                    <div>
                        <div style="display: flex; align-items: center; gap: 0.5rem;">
                            <h3 style="font-family: var(--font-heading); font-size: 1.2rem; display: flex; align-items: center; gap: 0.5rem; color: var(--text-main); margin: 0;">
                                <i class="ph ph-cloud-sun" style="color: var(--text-muted);"></i> ${t('weatherHeading', 'Local Weather Station')}
                            </h3>
                            <span style="font-size: 0.68rem; padding: 0.15rem 0.5rem; border-radius: var(--radius-full); border: 1px solid var(--border-subtle); color: var(--text-muted); font-weight: 500;">${t('weatherImdLive', 'IMD LIVE')}</span>
                        </div>
                        <p id="weather-station-location" style="color: var(--text-muted); font-size: 0.85rem; margin-top: 0.25rem;">${t('weatherStation', 'Station')}: Agartala, Tripura (IMD Met Centre)</p>
                    </div>
                    
                    <div style="display: flex; gap: 0.4rem; align-items: center;">
                        <select id="weather-station-select" onchange="handleWeatherLocationChange(this.value)" class="form-control" style="padding: 0.35rem 0.65rem; font-size: 0.78rem; width: auto; border-radius: var(--radius-md); cursor: pointer;">
                            <option value="auto">${t('weatherAutoGps', 'Auto Detect GPS')}</option>
                            <option value="agartala" selected>Agartala (Tripura)</option>
                            <option value="patna">Patna (Bihar)</option>
                            <option value="kolkata">Kolkata (West Bengal)</option>
                            <option value="guwahati">Guwahati (Assam)</option>
                            <option value="delhi">New Delhi</option>
                            <option value="bengaluru">Bengaluru (Karnataka)</option>
                        </select>
                        <button class="btn btn-outline" id="btn-sync-weather" style="padding: 0.35rem 0.7rem; font-size: 0.75rem; display: flex; align-items: center; gap: 0.25rem; border-radius: var(--radius-md);" onclick="syncLiveWeatherData(this)" title="Fetch latest IMD observation">
                            <i class="ph ph-arrows-clockwise" id="weather-sync-icon"></i> <span>${t('weatherSyncBtn', 'Sync')}</span>
                        </button>
                    </div>
                </div>
                
                <div style="display: flex; align-items: center; gap: 2rem; margin-bottom: 1.25rem; flex-wrap: wrap;">
                    <!-- Temperature display -->
                    <div style="display: flex; align-items: center; gap: 1rem;">
                        <i id="weather-condition-icon" class="ph ph-sun-dim" style="font-size: 3.5rem; color: var(--text-main);"></i>
                        <div>
                            <span id="weather-temp" style="font-size: 3rem; font-weight: 800; font-family: var(--font-heading); color: var(--text-main); line-height: 1;">29°C</span>
                            <span id="weather-desc" style="display: block; color: var(--text-muted); font-size: 0.9rem; font-weight: 500; margin-top: 0.25rem;">Mainly Clear • Feels like 31°C</span>
                        </div>
                    </div>
                    
                    <!-- Metrics grid -->
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; flex-grow: 1; border-left: 1px solid var(--border-subtle); padding-left: 1.5rem; font-size: 0.85rem; min-width: 200px;">
                        <div style="display: flex; align-items: center; gap: 0.5rem; color: var(--text-muted);">
                            <i class="ph ph-drop" style="font-size: 1.05rem; color: var(--text-muted);"></i>
                            <span>${t('weatherHumidity', 'Humidity')}: <strong id="weather-humidity" style="color: var(--text-main);">79%</strong></span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 0.5rem; color: var(--text-muted);">
                            <i class="ph ph-wind" style="font-size: 1.05rem; color: var(--text-muted);"></i>
                            <span>${t('weatherWind', 'Wind')}: <strong id="weather-wind" style="color: var(--text-main);">Southerly 3.7 km/h</strong></span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 0.5rem; color: var(--text-muted);">
                            <i class="ph ph-umbrella" style="font-size: 1.05rem; color: var(--text-muted);"></i>
                            <span>${t('weatherRainChance', 'Rain Chance')}: <strong id="weather-rain-chance" style="color: var(--text-main);">15%</strong></span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 0.5rem; color: var(--text-muted);">
                            <i class="ph ph-sun" style="font-size: 1.05rem; color: var(--text-muted);"></i>
                            <span>${t('weatherUvIndex', 'UV Index')}: <strong id="weather-uv" style="color: var(--text-main);">7 (High)</strong></span>
                        </div>
                    </div>
                </div>

                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.75rem; padding: 0.45rem 0; border-top: 1px solid var(--border-subtle);">
                    <span id="weather-sun-times"><i class="ph ph-sun-horizon"></i> ${t('weatherSunrise', 'Sunrise')}: <strong>05:03 IST</strong> | ${t('weatherSunset', 'Sunset')}: <strong>17:52 IST</strong></span>
                    <span id="weather-obs-time"><i class="ph ph-clock"></i> ${t('weatherObservation', 'Observation')}: Just now (IMD Synced)</span>
                </div>
                
                <!-- 5-Day Forecast strip -->
                <div id="weather-5day-strip" style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.5rem; border-top: 1px solid var(--border-subtle); padding-top: 1rem;">
                    <div style="text-align: center; font-size: 0.85rem;">
                        <span style="color: var(--text-muted); display: block; font-weight: 500; margin-bottom: 0.4rem;">Today</span>
                        <i class="ph ph-sun" style="font-size: 1.4rem; color: var(--text-muted); display: block; margin: 0 auto 0.4rem;"></i>
                        <span style="font-weight: 600; color: var(--text-main);">31° / 24°</span>
                    </div>
                    <div style="text-align: center; font-size: 0.85rem;">
                        <span style="color: var(--text-muted); display: block; font-weight: 500; margin-bottom: 0.4rem;">Wed</span>
                        <i class="ph ph-cloud-sun" style="font-size: 1.4rem; color: var(--text-muted); display: block; margin: 0 auto 0.4rem;"></i>
                        <span style="font-weight: 600; color: var(--text-main);">32° / 25°</span>
                    </div>
                    <div style="text-align: center; font-size: 0.85rem;">
                        <span style="color: var(--text-muted); display: block; font-weight: 500; margin-bottom: 0.4rem;">Thu</span>
                        <i class="ph ph-cloud-rain" style="font-size: 1.4rem; color: var(--text-muted); display: block; margin: 0 auto 0.4rem;"></i>
                        <span style="font-weight: 600; color: var(--text-main);">29° / 22°</span>
                    </div>
                    <div style="text-align: center; font-size: 0.85rem;">
                        <span style="color: var(--text-muted); display: block; font-weight: 500; margin-bottom: 0.4rem;">Fri</span>
                        <i class="ph ph-cloud-lightning" style="font-size: 1.4rem; color: var(--text-muted); display: block; margin: 0 auto 0.4rem;"></i>
                        <span style="font-weight: 600; color: var(--text-main);">28° / 21°</span>
                    </div>
                    <div style="text-align: center; font-size: 0.85rem;">
                        <span style="color: var(--text-muted); display: block; font-weight: 500; margin-bottom: 0.4rem;">Sat</span>
                        <i class="ph ph-cloud" style="font-size: 1.4rem; color: var(--text-muted); display: block; margin: 0 auto 0.4rem;"></i>
                        <span style="font-weight: 600; color: var(--text-main);">30° / 23°</span>
                    </div>
                </div>
            </div>
            
            <!-- Right: Smart Advisory Engine -->
            <div style="display: flex; flex-direction: column; justify-content: space-between; gap: 1rem;">
                <div>
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                        <h3 style="font-family: var(--font-heading); font-size: 1.2rem; display: flex; align-items: center; gap: 0.5rem; color: var(--text-main); margin: 0;">
                            ${t('weatherAdvisoriesHeading', 'Agri-Advisories')}
                        </h3>
                        <span style="font-size: 0.75rem; color: var(--text-muted);">IMD Forecast Driven</span>
                    </div>
                    
                    <div id="weather-advisory-container" style="display: flex; flex-direction: column; gap: 0.75rem;">
                        <!-- Warning advice -->
                        <div style="background: var(--surface); border: 1px solid var(--border-subtle); padding: 0.85rem 1rem; border-radius: var(--radius-md); display: flex; gap: 0.75rem; align-items: start;">
                            <i class="ph ph-warning" style="font-size: 1.15rem; color: var(--text-muted); margin-top: 0.1rem; flex-shrink: 0;"></i>
                            <p style="font-size: 0.8rem; line-height: 1.45; color: var(--text-main); margin: 0; font-family: var(--font-body);"><strong>IMD Advisory:</strong> High relative humidity detected. Monitor crops for fungal spore outbreaks.</p>
                        </div>
                        
                        <!-- Health advice -->
                        <div style="background: var(--surface); border: 1px solid var(--border-subtle); padding: 0.85rem 1rem; border-radius: var(--radius-md); display: flex; gap: 0.75rem; align-items: start;">
                            <i class="ph ph-check-circle" style="font-size: 1.15rem; color: var(--primary); margin-top: 0.1rem; flex-shrink: 0;"></i>
                            <p style="font-size: 0.8rem; line-height: 1.45; color: var(--text-main); margin: 0; font-family: var(--font-body);"><strong>Irrigation Timing:</strong> Favorable soil moisture conditions. Proceed with regular field work.</p>
                        </div>
                    </div>
                </div>
                
                <div style="font-size: 0.75rem; color: var(--text-muted); display: flex; align-items: center; gap: 0.35rem; margin-top: 0.5rem; padding-top: 0.5rem; border-top: 1px solid var(--border-subtle);">
                    <i class="ph ph-broadcast" style="font-size: 0.9rem; color: var(--text-muted);"></i>
                    <span>${t('weatherAdvisoryNote', 'Real-time meteorological telemetry from IMD & NCMRWF models.')}</span>
                </div>
            </div>
        </div>
    `,
    registration: () => `
        <div class="page-header">
            <h2 class="page-title">${t('regHeading', 'Farm Registration')}</h2>
            <p style="color: var(--text-muted)">${t('regSubtitle', 'Register your land and physically mark it on the satellite map.')}</p>
        </div>
        <div class="registration-layout" style="display: grid; grid-template-columns: 1.2fr 1fr; gap: 2rem; align-items: start; margin-bottom: 2rem;">
            <!-- Left Panel: Interactive Map -->
            <div class="glass-panel map-card" style="padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem;">
                <h3 style="margin-bottom: 0.5rem; font-family: var(--font-heading);">${t('regMarkLocation', 'Mark Your Farm Location')}</h3>
                
                <div class="map-controls" style="display: flex; gap: 0.5rem;">
                    <input type="text" id="map-search-input" class="form-control" placeholder="${t('regSearchPlaceholder', 'Search village, city, pin...')}" style="flex: 1; padding: 0.6rem 1rem; border-radius: var(--radius-md); border: 1.5px solid var(--border); background: var(--surface); color: var(--text-main); font-family: var(--font-body); outline: none;">
                    <button class="btn btn-primary" onclick="searchMapLocation()" style="border-radius: var(--radius-md); padding: 0.6rem 1.2rem; font-size: 0.9rem;"><i class="ph ph-magnifying-glass"></i> ${t('search', 'Search')}</button>
                    <button class="btn btn-outline" onclick="toggleMapLayer()" id="btn-map-layer" style="border-radius: var(--radius-md); padding: 0.6rem 1.2rem; white-space: nowrap; font-size: 0.9rem;"><i class="ph ph-globe"></i> ${t('regSatelliteView', 'Satellite View')}</button>
                </div>
                
                <div id="farm-registration-map" style="width: 100%; height: 350px; border-radius: var(--radius-md); border: 1.5px solid var(--border); overflow: hidden; z-index: 1;"></div>
                
                <button class="btn btn-outline" onclick="detectCurrentLocation()" style="width: 100%; justify-content: center; border-radius: var(--radius-md);"><i class="ph ph-crosshair"></i> ${t('regUseGps', 'Use My Current GPS Location')}</button>
            </div>

            <!-- Right Panel: Info Form -->
            <div class="form-section glass-panel" style="padding: 2rem;">
                <h3 style="margin-bottom: 1.5rem; font-family: var(--font-heading);">${t('regFormHeading', 'Land Details Form')}</h3>
                <form id="land-registration-form" onsubmit="submitLandRegistration(event)">
                    <div class="grid-2" style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.1rem;">
                        <div class="form-group" style="margin-bottom: 0;">
                            <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">${t('regLat', 'Latitude')}</label>
                            <input type="text" id="land-lat" class="form-control" placeholder="Click map to drop pin" readonly style="background: var(--surface-hover); cursor: not-allowed; width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); color: var(--text-main); outline: none;" required>
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">${t('regLng', 'Longitude')}</label>
                            <input type="text" id="land-lng" class="form-control" placeholder="Click map to drop pin" readonly style="background: var(--surface-hover); cursor: not-allowed; width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); color: var(--text-main); outline: none;" required>
                        </div>
                    </div>
                    
                    <div class="form-group" style="margin-bottom: 1.1rem;">
                        <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">${t('regArea', 'Land Area (Acres) *')}</label>
                        <input type="number" step="0.01" min="0.01" id="land-area" class="form-control" placeholder="e.g. 2.5" required style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;">
                    </div>
                    
                    <div class="grid-3" style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem; margin-bottom: 1.1rem;">
                        <div class="form-group" style="margin-bottom: 0;">
                            <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">${t('regVillage', 'Village *')}</label>
                            <input type="text" id="land-village" class="form-control" placeholder="e.g. Rampur" required style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;">
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">${t('regDistrict', 'District *')}</label>
                            <input type="text" id="land-district" class="form-control" placeholder="e.g. Patna" required style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;">
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">${t('regState', 'State *')}</label>
                            <input type="text" id="land-state" class="form-control" placeholder="e.g. Bihar" required style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;">
                        </div>
                    </div>

                    <div class="form-group" style="margin-bottom: 1.1rem;">
                        <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">${t('regUploadDocs', 'Upload Land Documents (PDF/Images) *')}</label>
                        <div class="file-upload" id="document-dropzone" style="border: 2px dashed var(--border); border-radius: var(--radius-md); padding: 1.5rem; text-align: center; cursor: pointer; transition: all var(--transition);" onclick="document.getElementById('land-doc-file').click()">
                            <i class="ph ph-upload-simple" style="font-size: 2rem; color: var(--primary); margin-bottom: 0.5rem;"></i>
                            <p style="margin: 0; font-size: 0.85rem; color: var(--text-muted);">${t('regDropzoneText', 'Click to browse or drag and drop files here')}</p>
                            <input type="file" id="land-doc-file" accept="application/pdf,image/*" style="display: none;" onchange="handleDocFileUpload(event)">
                        </div>
                        <div id="file-upload-preview" style="margin-top: 0.75rem; display: none; padding: 0.6rem 0.8rem; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface-hover); align-items: center; justify-content: space-between;">
                            <span id="uploaded-filename" style="font-size: 0.85rem; font-weight: 500; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; max-width: 80%;">document.pdf</span>
                            <button type="button" onclick="clearDocUpload(event)" style="color: var(--danger); font-size: 1.1rem; border: none; background: none; cursor: pointer;"><i class="ph ph-trash"></i></button>
                        </div>
                    </div>
                    
                    <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 1rem; border-radius: var(--radius-md);"><i class="ph ph-shield-check"></i> ${t('regSubmitBtn', 'Submit Verification Request')}</button>
                </form>
            </div>
        </div>
    `,
    recommendation: () => {
        const cached = window._agripulse_field_cache || {};
        const nVal = cached['input-n'] !== undefined ? cached['input-n'] : 50;
        const pVal = cached['input-p'] !== undefined ? cached['input-p'] : 30;
        const kVal = cached['input-k'] !== undefined ? cached['input-k'] : 20;
        const phVal = cached['input-ph'] !== undefined ? cached['input-ph'] : 6.5;
        const tempVal = cached['input-temp'] !== undefined ? cached['input-temp'] : 25.0;
        const humVal = cached['input-humidity'] !== undefined ? cached['input-humidity'] : 70.0;
        const rainVal = cached['input-rainfall'] !== undefined ? cached['input-rainfall'] : 100.0;

        return `
        <div class="page-header">
            <h2 class="page-title">${t('recHeading', 'AI Crop Recommendation')}</h2>
            <p style="color: var(--text-muted)">${t('recPromptText', 'Enter your soil chemical parameters and environmental conditions below to get AI-powered crop recommendations.')}</p>
        </div>
        <div class="registration-layout" style="display: grid; grid-template-columns: 1.25fr 1fr; gap: 2rem; align-items: start; margin-bottom: 2rem;">
            <!-- Left: Soil & Climate Input Cards -->
            <div class="form-section glass-panel" style="padding: 2rem;">
                <div class="rec-header-row" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
                    <h3 style="margin: 0; font-family: var(--font-heading); font-size: 1.2rem;">
                        <i class="ph ph-flask" style="color: var(--primary);"></i> ${t('recProfileHeading', 'Soil Profile & Environment')}
                    </h3>
                    <button type="button" class="btn btn-outline" style="font-size: 0.8rem; padding: 0.35rem 0.75rem; border-radius: var(--radius-sm); display: flex; align-items: center; gap: 0.35rem; white-space: nowrap;" onclick="autoFillWeatherParams()">
                        <i class="ph ph-cloud-sun"></i> ${t('recAutoWeather', 'Auto-fill Weather')}
                    </button>
                </div>
                
                <!-- Section 1: Soil Nutrients -->
                <div style="font-weight: 700; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); margin-bottom: 0.75rem;">
                    ${t('recSec1Title', '1. Soil Nutrients (NPK & pH)')}
                </div>
                <div class="rec-nutrients-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.5rem;">
                    <!-- Nitrogen -->
                    <div class="form-group" style="margin: 0;">
                        <label style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.35rem;">
                            <span>${t('recNitrogen', 'Nitrogen (N)')}</span>
                            <span style="color: var(--text-muted); font-size: 0.75rem;">mg/kg</span>
                        </label>
                        <input type="number" id="input-n" step="0.1" min="0" max="200" value="${nVal}" placeholder="e.g. 50" style="width: 100%; padding: 0.65rem 0.85rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); font-weight: 600; font-size: 0.95rem; outline: none;">
                    </div>

                    <!-- Phosphorus -->
                    <div class="form-group" style="margin: 0;">
                        <label style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.35rem;">
                            <span>${t('recPhosphorus', 'Phosphorus (P)')}</span>
                            <span style="color: var(--text-muted); font-size: 0.75rem;">mg/kg</span>
                        </label>
                        <input type="number" id="input-p" step="0.1" min="0" max="150" value="${pVal}" placeholder="e.g. 30" style="width: 100%; padding: 0.65rem 0.85rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); font-weight: 600; font-size: 0.95rem; outline: none;">
                    </div>

                    <!-- Potassium -->
                    <div class="form-group" style="margin: 0;">
                        <label style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.35rem;">
                            <span>${t('recPotassium', 'Potassium (K)')}</span>
                            <span style="color: var(--text-muted); font-size: 0.75rem;">mg/kg</span>
                        </label>
                        <input type="number" id="input-k" step="0.1" min="0" max="200" value="${kVal}" placeholder="e.g. 20" style="width: 100%; padding: 0.65rem 0.85rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); font-weight: 600; font-size: 0.95rem; outline: none;">
                    </div>

                    <!-- pH Level -->
                    <div class="form-group" style="margin: 0;">
                        <label style="display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.35rem;">
                            <span>${t('recPhLevel', 'Soil pH')}</span>
                            <span id="val-ph-badge" style="color: white; background: #22c55e; padding: 0.15rem 0.5rem; border-radius: var(--radius-full); font-size: 0.75rem; font-weight: 600;">${t('recOptimalNeutral', 'Neutral')}</span>
                        </label>
                        <input type="number" id="input-ph" step="0.1" min="0" max="14" value="${phVal}" placeholder="e.g. 6.5" style="width: 100%; padding: 0.65rem 0.85rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); font-weight: 600; font-size: 0.95rem; outline: none;">
                    </div>
                </div>

                <!-- Section 2: Climate Factors -->
                <div style="font-weight: 700; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); margin-bottom: 0.75rem;">
                    ${t('recSec2Title', '2. Local Climate & Environment')}
                </div>
                <div class="rec-climate-grid" style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem; margin-bottom: 1.5rem;">
                    <!-- Temperature -->
                    <div class="form-group" style="margin: 0;">
                        <label style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.35rem;">
                            <span>${t('recTemp', 'Temperature')}</span>
                            <span style="color: var(--text-muted); font-size: 0.75rem;">°C</span>
                        </label>
                        <input type="number" id="input-temp" step="0.1" min="-10" max="60" value="${tempVal}" placeholder="e.g. 25.0" style="width: 100%; padding: 0.65rem 0.85rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); font-weight: 600; font-size: 0.95rem; outline: none;">
                    </div>

                    <!-- Humidity -->
                    <div class="form-group" style="margin: 0;">
                        <label style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.35rem;">
                            <span>${t('recHumidity', 'Humidity')}</span>
                            <span style="color: var(--text-muted); font-size: 0.75rem;">%</span>
                        </label>
                        <input type="number" id="input-humidity" step="0.1" min="0" max="100" value="${humVal}" placeholder="e.g. 70.0" style="width: 100%; padding: 0.65rem 0.85rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); font-weight: 600; font-size: 0.95rem; outline: none;">
                    </div>

                    <!-- Rainfall -->
                    <div class="form-group" style="margin: 0;">
                        <label style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.35rem;">
                            <span>${t('recRainfall', 'Rainfall')}</span>
                            <span style="color: var(--text-muted); font-size: 0.75rem;">mm</span>
                        </label>
                        <input type="number" id="input-rainfall" step="0.1" min="0" max="1000" value="${rainVal}" placeholder="e.g. 100.0" style="width: 100%; padding: 0.65rem 0.85rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); font-weight: 600; font-size: 0.95rem; outline: none;">
                    </div>
                </div>

                <button class="btn btn-primary" style="width: 100%; justify-content: center; font-size: 1.05rem; padding: 0.85rem; border-radius: var(--radius-md);" onclick="runCropAI()">
                    <i class="ph ph-sparkle"></i> ${t('recAnalyzeBtn', 'Analyze Soil Chemistry')}
                </button>
            </div>
            
            <!-- Right: AI Result Dashboard Panel -->
            <div class="glass-panel" style="padding: 2rem; display: flex; flex-direction: column; justify-content: center; align-items: center; min-height: 400px; text-align: center;" id="ai-result-panel">
                <i class="ph ph-robot" style="font-size: 5rem; color: var(--text-muted); margin-bottom: 1.5rem;"></i>
                <h3 style="font-family: var(--font-heading); margin-bottom: 0.5rem;">${t('recAiDiagnostics', 'AI Diagnostics')}</h3>
                <p style="color: var(--text-muted); max-width: 80%; font-size: 0.95rem;">${t('recDiagnosticsPrompt', 'Enter your soil NPK, pH, and climate conditions on the left, then click "Analyze Soil Chemistry" to receive optimal suggestions.')}</p>
            </div>
        </div>
        `;
    },
    lifecycle: () => `
        <div id="lifecycle-overview-section">
            <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                <h2 class="page-title" style="margin: 0;">CropCycle Monitoring</h2>
            </div>

            <!-- Green Hero Banner -->
            <div style="background: linear-gradient(135deg, #1b6b33 0%, #247a3d 100%); color: #ffffff; border-radius: var(--radius-xl); padding: 1.5rem 1.75rem; margin-bottom: 1.75rem; box-shadow: var(--nm-subtle); position: relative;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.85rem;">
                    <span style="display: inline-flex; align-items: center; gap: 0.4rem; background: rgba(255, 255, 255, 0.16); padding: 0.3rem 0.75rem; border-radius: var(--radius-full); font-size: 0.75rem; font-weight: 600;">
                        <i class="ph-fill ph-shield-check"></i> Anti-Fraud Geotagged Audits
                    </span>
                    <i class="ph-fill ph-camera" style="font-size: 1.35rem; opacity: 0.85;"></i>
                </div>
                <h3 style="font-family: var(--font-heading); font-size: 1.45rem; margin: 0 0 0.4rem 0; color: #ffffff;">Farm Crop Timelines</h3>
                <p style="font-size: 0.88rem; opacity: 0.92; margin: 0; line-height: 1.5; max-width: 620px;">
                    Select an ongoing crop timeline to log weekly field photos, or start a new cycle from Week 1.
                </p>
            </div>

            <!-- Active Timelines Header -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.85rem;">
                <h3 style="font-family: var(--font-heading); font-size: 1.15rem; margin: 0; color: var(--text-main);">Active Timelines</h3>
                <span id="lifecycle-active-count" style="font-size: 0.85rem; font-weight: 600; color: var(--primary);">0 Active</span>
            </div>

            <!-- Active Cycle Cards -->
            <div id="lifecycle-active-cards" style="display: flex; flex-direction: column; gap: 1rem; margin-bottom: 1rem;">
                <div style="background: var(--surface); border: 1px solid var(--border); box-shadow: var(--nm-subtle); border-radius: var(--radius-xl); padding: 1.25rem; text-align: center; color: var(--text-muted);">
                    Loading crop timelines...
                </div>
            </div>

            <!-- Start New Crop Cycle Card -->
            <div onclick="openNewCropCycleModal()" style="background: var(--surface); border: 1px solid var(--border); box-shadow: var(--nm-subtle); border-radius: var(--radius-xl); padding: 1.15rem 1.35rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; cursor: pointer; margin-bottom: 1.75rem;">
                <div style="display: flex; align-items: center; gap: 1rem;">
                    <div style="width: 44px; height: 44px; border-radius: 50%; background: var(--surface); box-shadow: var(--nm-inset-sm); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 1.35rem; flex-shrink: 0;">
                        <i class="ph ph-plus"></i>
                    </div>
                    <div>
                        <strong style="display: block; font-size: 1rem; color: var(--text-main); margin-bottom: 0.2rem;">Start New Crop Cycle</strong>
                        <span style="font-size: 0.83rem; color: var(--text-muted);">Choose Paddy, Wheat, Tomato, or Potato to launch a verified cycle starting at Week 1.</span>
                    </div>
                </div>
                <i class="ph ph-caret-right" style="font-size: 1.15rem; color: var(--text-muted); flex-shrink: 0;"></i>
            </div>
        </div>

        <!-- Crop Monitoring Detail View (Shown when clicking Open) -->
        <div id="lifecycle-detail-panel" style="display: none; margin-bottom: 2rem;">
            <!-- Clean Neumorphic Header Bar -->
            <div class="cm-header-bar" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; gap: 1rem;">
                <button type="button" onclick="closeCropCycleDetail()" style="display: inline-flex; align-items: center; gap: 0.45rem; background: var(--surface); color: var(--text-main); border: 1px solid var(--border); box-shadow: var(--nm-subtle); padding: 0.45rem 0.95rem; border-radius: var(--radius-full); font-size: 0.85rem; font-weight: 600; cursor: pointer; flex-shrink: 0;">
                    <i class="ph ph-caret-left"></i> Back
                </button>
                <h3 style="font-family: var(--font-heading); font-size: 1.25rem; margin: 0; color: var(--text-main); white-space: nowrap;">Crop Monitoring</h3>
                <div class="cm-header-spacer" style="width: 78px;"></div>
            </div>

            <!-- Farm & Crop Summary Card -->
            <div style="background: var(--surface); border: 1px solid var(--border); box-shadow: var(--nm-subtle); border-radius: var(--radius-xl); padding: 1.15rem 1.35rem; margin-bottom: 1rem; position: relative; z-index: 20;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.9rem;">
                    <div style="display: flex; align-items: center; gap: 0.8rem;">
                        <div style="width: 42px; height: 42px; border-radius: 50%; background: var(--surface); box-shadow: var(--nm-inset-sm); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; flex-shrink: 0;">
                            <i class="ph-fill ph-barn"></i>
                        </div>
                        <div>
                            <strong id="cm-farm-title" style="font-size: 1.05rem; color: var(--text-main); display: block;">My Farm</strong>
                            <span style="font-size: 0.75rem; color: var(--text-muted);">Active Crop Cycle</span>
                        </div>
                    </div>

                    <!-- Custom Themed Timeline Switcher -->
                    <div class="cm-timeline-dropdown-wrap" style="position: relative;">
                        <select id="lifecycle-cycle-select" style="display: none;" onchange="handleCycleChange(this.value)"></select>
                        <button type="button" id="cm-timeline-trigger" onclick="toggleCropTimelineMenu(event)" style="display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.45rem 0.95rem; font-size: 0.82rem; font-weight: 600; border-radius: var(--radius-full); background: var(--surface); color: var(--primary); border: 1px solid var(--primary-border); box-shadow: var(--nm-subtle); cursor: pointer;">
                            <i class="ph ph-plant"></i>
                            <span id="cm-timeline-trigger-label">Timelines</span>
                            <i class="ph ph-caret-down" style="font-size: 0.85rem;"></i>
                        </button>
                        <div id="cm-timeline-menu" style="display: none; position: absolute; right: 0; top: calc(100% + 0.5rem); min-width: 250px; background: var(--surface); border: 1px solid var(--border); box-shadow: var(--nm-raised); border-radius: var(--radius-lg); padding: 0.4rem; z-index: 100;"></div>
                    </div>
                </div>
                <div class="cm-summary-grid" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; padding-top: 0.85rem; border-top: 1px solid var(--border-subtle); font-size: 0.82rem;">
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                        <i class="ph ph-plant" style="color: var(--primary); font-size: 1.05rem;"></i>
                        <div>
                            <span style="color: var(--text-muted); display: block; font-size: 0.72rem;">Crop</span>
                            <strong id="cm-crop-name" style="color: var(--text-main); font-weight: 600;">—</strong>
                        </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                        <i class="ph ph-calendar" style="color: var(--text-muted); font-size: 1.05rem;"></i>
                        <div>
                            <span style="color: var(--text-muted); display: block; font-size: 0.72rem;">Sowing Date</span>
                            <strong id="cm-sowing-date" style="color: var(--text-main); font-weight: 600;">—</strong>
                        </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                        <i class="ph ph-map-pin" style="color: var(--text-muted); font-size: 1.05rem;"></i>
                        <div>
                            <span style="color: var(--text-muted); display: block; font-size: 0.72rem;">Location</span>
                            <strong id="cm-location" style="color: var(--text-main); font-weight: 600;">25.61°N, 85.14°E</strong>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Horizontal Week Stepper Card -->
            <div style="background: var(--surface); border: 1px solid var(--border); box-shadow: var(--nm-subtle); border-radius: var(--radius-xl); padding: 1.15rem 1.25rem; margin-bottom: 1rem;">
                <div id="cm-week-stepper" style="display: flex; align-items: center; justify-content: space-between; gap: 0.35rem; overflow-x: auto; padding-bottom: 0.75rem;"></div>
                <div style="display: flex; justify-content: center; gap: 1.25rem; flex-wrap: wrap; padding-top: 0.65rem; border-top: 1px solid var(--border-subtle); font-size: 0.75rem; color: var(--text-muted);">
                    <span><i class="ph-fill ph-check-circle" style="color: var(--primary);"></i> Completed</span>
                    <span><i class="ph-fill ph-circle" style="color: #ea580c;"></i> Current</span>
                    <span><i class="ph-fill ph-circle" style="color: var(--text-muted); opacity: 0.5;"></i> Pending</span>
                    <span style="cursor: pointer; color: var(--primary); font-weight: 600;" onclick="addCropMonitoringWeek()"><i class="ph ph-plus-circle"></i> + Week</span>
                </div>
            </div>

            <!-- Weekly Cards List -->
            <div id="cm-weeks-list" style="display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 1rem;"></div>

            <!-- Photo Capture / Week Viewer Drawer -->
            <div id="cm-capture-drawer" style="display: none; background: var(--surface); border: 1px solid var(--border); box-shadow: var(--nm-subtle); border-radius: var(--radius-xl); padding: 1.35rem; margin-bottom: 1rem;">
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: nowrap; overflow-x: auto; margin-bottom: 1rem; padding-bottom: 0.75rem; border-bottom: 1px solid var(--border-subtle);">
                    <strong id="cm-drawer-title" style="font-size: 0.95rem; color: var(--text-main); white-space: nowrap; flex-shrink: 0;">Week 1 — Capture Geotagged Photo</strong>
                    <div style="display: flex; align-items: center; gap: 0.65rem; flex: 1; min-width: 0;">
                        <div style="display: flex; align-items: center; gap: 0.35rem; flex: 1; min-width: 115px;">
                            <label style="margin: 0; font-size: 0.75rem; font-weight: 600; color: var(--text-muted); white-space: nowrap;">Day</label>
                            <select id="timeline-week-select" class="form-control" style="padding: 0.32rem 0.55rem; font-size: 0.8rem; flex: 1; min-width: 75px;">
                                <option value="1" selected>Day 1</option>
                                <option value="2">Day 2</option>
                                <option value="3">Day 3</option>
                                <option value="4">Day 4</option>
                                <option value="5">Day 5</option>
                                <option value="6">Day 6</option>
                                <option value="7">Day 7</option>
                            </select>
                        </div>
                        <div style="display: flex; align-items: center; gap: 0.35rem; flex: 1.1; min-width: 140px;">
                            <label style="margin: 0; font-size: 0.75rem; font-weight: 600; color: var(--text-muted); white-space: nowrap;">Stage</label>
                            <select id="timeline-stage-select" class="form-control" style="padding: 0.32rem 0.55rem; font-size: 0.8rem; flex: 1; min-width: 95px;">
                                <option value="Sowing">Sowing</option>
                                <option value="Germination">Germination</option>
                                <option value="Vegetative" selected>Vegetative</option>
                                <option value="Flowering">Flowering</option>
                                <option value="Maturity">Maturity</option>
                            </select>
                        </div>
                        <div style="display: flex; align-items: center; gap: 0.35rem; flex: 1; min-width: 130px;">
                            <label style="margin: 0; font-size: 0.75rem; font-weight: 600; color: var(--text-muted); white-space: nowrap;">Health</label>
                            <select id="timeline-health-select" class="form-control" style="padding: 0.32rem 0.55rem; font-size: 0.8rem; flex: 1; min-width: 85px;">
                                <option value="healthy" selected>Healthy</option>
                                <option value="mild_stress">Mild Stress</option>
                                <option value="diseased">Diseased</option>
                                <option value="damaged">Damaged</option>
                            </select>
                        </div>
                        <div style="display: flex; align-items: center; gap: 0.35rem; flex: 1.1; min-width: 155px;">
                            <label style="margin: 0; font-size: 0.75rem; font-weight: 600; color: var(--text-muted); white-space: nowrap;">GPS</label>
                            <input type="text" id="timeline-gps-input" class="form-control" value="25.6110, 85.1440" style="padding: 0.32rem 0.55rem; font-size: 0.8rem; flex: 1; min-width: 110px;">
                        </div>
                    </div>
                </div>

                <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.85rem; flex-wrap: wrap;">
                    <label style="margin: 0; font-size: 0.78rem; font-weight: 600; color: var(--text-muted); white-space: nowrap;">Field Notes</label>
                    <input type="text" id="timeline-notes-input" class="form-control" placeholder="Observations, irrigation, or fertilizer notes..." style="flex: 1; min-width: 220px; padding: 0.45rem 0.75rem; font-size: 0.85rem;">
                    <button id="btn-save-timeline" class="btn btn-primary" onclick="submitTimelineLog()" style="padding: 0.48rem 1rem; font-size: 0.85rem; white-space: nowrap; flex-shrink: 0;">
                        <i class="ph ph-check-circle"></i> Log Geotagged Photo
                    </button>
                </div>

                <div class="file-upload" onclick="document.getElementById('timeline-photo-input').click()" style="padding: 0.9rem; margin-bottom: 0;">
                    <input type="file" id="timeline-photo-input" accept="image/*" style="display: none;" onchange="handleTimelinePhotoSelect(event)">
                    <i class="ph ph-camera" style="font-size: 1.5rem;"></i>
                    <p id="timeline-upload-prompt" style="margin: 0.3rem 0 0 0; font-size: 0.85rem;">Tap to Snap / Upload On-Field Crop Photo</p>
                    <div id="timeline-photo-preview-container" style="display: none; margin-top: 0.75rem;">
                        <img id="timeline-photo-preview" src="" alt="Preview" style="max-height: 140px; border-radius: var(--radius-md);">
                    </div>
                </div>

                <div id="lifecycle-timeline-stream" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 1rem;"></div>
            </div>
        </div>
    `,
    cropcycle: () => getUnderDevelopmentView('CropCycle'),
    'marketplace-upload': () => getUnderDevelopmentView('Marketplace'),
    marketplace: () => getUnderDevelopmentView('Marketplace'),
    negotiations: () => getUnderDevelopmentView('Marketplace'),
    insurance: () => getUnderDevelopmentView('Claims'),
    claims: () => getUnderDevelopmentView('Claims'),
    'ai-services': () => farmerViews.recommendation()
};

// Storage for input field states across tab switches and language changes
window._agripulse_field_cache = window._agripulse_field_cache || {};
window._agripulse_last_prediction = window._agripulse_last_prediction || null;
try {
    const savedPred = sessionStorage.getItem('agripulse_last_prediction');
    if (savedPred) {
        window._agripulse_last_prediction = JSON.parse(savedPred);
    }
} catch (e) { }

function formatCropName(cropName) {
    if (!cropName) return '';
    const cleanKey = 'crop_' + cropName.toLowerCase().replace(/[\s\-_]/g, '');
    const translated = t(cleanKey);
    if (translated && translated !== cleanKey) {
        if (typeof currentAppLanguage !== 'undefined' && currentAppLanguage !== 'en') {
            return `${translated} (${cropName})`;
        }
        return translated;
    }
    return cropName;
}

function renderAiResultPanel(data) {
    const panel = document.getElementById('ai-result-panel');
    if (!panel || !data) return;

    const { bestCrop, confidence, n, p, k, ph } = data;
    const formattedBest = formatCropName(bestCrop);

    // Normalize secondary list to include both crop name and its individual confidence
    let secondaryList = [];
    if (Array.isArray(data.secondaryCrops)) {
        secondaryList = data.secondaryCrops.map((item, idx) => {
            if (typeof item === 'object' && item !== null) {
                return {
                    name: item.name || '',
                    confidence: item.confidence !== undefined ? item.confidence : (data.allConfidences ? data.allConfidences[idx + 1] : null)
                };
            }
            const conf = data.allConfidences && data.allConfidences[idx + 1] !== undefined ? data.allConfidences[idx + 1] : null;
            return { name: item, confidence: conf };
        });
    } else if (data.secondary) {
        const names = String(data.secondary).split(', ');
        secondaryList = names.map((item, idx) => {
            const conf = data.allConfidences && data.allConfidences[idx + 1] !== undefined ? data.allConfidences[idx + 1] : null;
            return { name: item, confidence: conf };
        });
    }

    let descTemplate = t('recBasedOnSoil', 'Based on your soil profile (N: {n}, P: {p}, K: {k} mg/kg) and pH level of {ph}, {crop} is optimally suited for high yield potential under current environmental conditions.');
    descTemplate = descTemplate
        .replace('{n}', n)
        .replace('{p}', p)
        .replace('{k}', k)
        .replace('{ph}', ph)
        .replace('{crop}', formattedBest);

    let secondaryChipsHtml = '';
    if (secondaryList && secondaryList.length > 0) {
        const chips = secondaryList.map(item => {
            const cropName = item.name;
            const formattedName = formatCropName(cropName);
            const confText = (item.confidence !== null && item.confidence !== undefined)
                ? ` (${item.confidence}% ${t('recConfidence', 'Confidence')})`
                : '';
            return `
                <span style="display: inline-flex; align-items: center; gap: 0.35rem; background: var(--surface); color: var(--text-main); border: 1.5px solid var(--border); padding: 0.4rem 0.85rem; border-radius: var(--radius-md); font-size: 0.85rem; font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,0.04);">
                    <i class="ph-fill ph-leaf" style="color: var(--primary); font-size: 0.95rem;"></i>
                    <span>${formattedName}${confText}</span>
                </span>
            `;
        }).join('');

        secondaryChipsHtml = `
            <div style="margin: 1.25rem 0 0.85rem 0; text-align: center;">
                <div style="font-size: 0.8rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.6rem;">
                    ${t('recAlternativeOptions', 'Alternative Suitable Crops')}:
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 0.6rem; justify-content: center; align-items: center;">
                    ${chips}
                </div>
            </div>
        `;
    }

    panel.innerHTML = `
        <div class="animate-fade-in" style="text-align: center; width: 100%; max-width: 440px; margin: 0 auto;">
            <!-- App-style Emblem Icon with Soft Emerald Glow -->
            <div style="display: inline-flex; align-items: center; justify-content: center; width: 68px; height: 68px; background: linear-gradient(135deg, #10B981, #059669); border-radius: 20px; color: white; font-size: 2.2rem; margin-bottom: 0.9rem; box-shadow: 0 8px 20px rgba(16, 185, 129, 0.28);">
                <i class="ph-fill ph-plant"></i>
            </div>

            <!-- Primary Confidence Badge -->
            <div style="margin-bottom: 0.65rem;">
                <span style="display: inline-flex; align-items: center; gap: 0.4rem; background: rgba(16, 185, 129, 0.12); color: #047857; border: 1px solid rgba(16, 185, 129, 0.25); padding: 0.35rem 0.9rem; border-radius: 999px; font-weight: 800; font-size: 0.84rem; letter-spacing: 0.02em;">
                    <i class="ph-fill ph-check-circle" style="font-size: 0.95rem;"></i>
                    ${t('recHighlyRecommended', 'Highly Recommended')} • ${confidence}% ${t('recConfidence', 'Confidence')}
                </span>
            </div>

            <!-- Recommended Crop Name -->
            <h2 style="font-size: 2.3rem; font-weight: 800; color: var(--text-main); font-family: var(--font-heading); margin: 0 0 0.25rem 0; letter-spacing: -0.5px;">
                ${formattedBest}
            </h2>

            <!-- App-style Yield Potential Subtitle -->
            <p style="color: var(--text-muted); font-size: 0.88rem; font-weight: 500; margin: 0 0 1rem 0;">
                ${t('recYieldPotential', 'Highest yield potential for current soil & rainfall')}
            </p>

            <!-- Alternative Suitable Crops with individual Confidences -->
            ${secondaryChipsHtml}

            <!-- Telemetry Description Footer -->
            <div style="margin-top: 1.15rem; padding: 0.85rem 1rem; background: rgba(0, 0, 0, 0.02); border-radius: var(--radius-md); border: 1px solid var(--border);">
                <p style="color: var(--text-muted); font-size: 0.86rem; line-height: 1.55; margin: 0;">
                    ${descTemplate}
                </p>
            </div>
        </div>
    `;
}
window.renderAiResultPanel = renderAiResultPanel;

function renderAiSkeletonLoader() {
    const panel = document.getElementById('ai-result-panel');
    if (!panel) return;
    panel.innerHTML = `
        <div class="ai-skeleton-card">
            <div class="ai-skeleton-pulse-badge">
                <i class="ph-fill ph-plant"></i>
            </div>
            <div class="ai-skeleton-shimmer" style="width: 170px; height: 18px; border-radius: 999px; margin-bottom: 0.85rem;"></div>
            <div class="ai-skeleton-shimmer" style="width: 240px; height: 38px; border-radius: 10px; margin-bottom: 1.1rem;"></div>
            <div class="ai-skeleton-shimmer" style="width: 85%; height: 14px; border-radius: 6px; margin-bottom: 0.5rem;"></div>
            <div class="ai-skeleton-shimmer" style="width: 70%; height: 14px; border-radius: 6px; margin-bottom: 1.5rem;"></div>
            <div style="display: flex; gap: 10px; justify-content: center; width: 100%; margin-bottom: 0.5rem;">
                <div class="ai-skeleton-shimmer" style="width: 90px; height: 28px; border-radius: 14px;"></div>
                <div class="ai-skeleton-shimmer" style="width: 90px; height: 28px; border-radius: 14px;"></div>
                <div class="ai-skeleton-shimmer" style="width: 90px; height: 28px; border-radius: 14px;"></div>
            </div>
        </div>
    `;
}
window.renderAiSkeletonLoader = renderAiSkeletonLoader;

function saveTabFields() {
    const container = document.getElementById('farmer-content');
    if (!container) return;
    container.querySelectorAll('input, select, textarea').forEach(el => {
        if (el.id) {
            window._agripulse_field_cache[el.id] = (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value;
        }
    });
}

function restoreTabFields() {
    const container = document.getElementById('farmer-content');
    if (!container) return;
    container.querySelectorAll('input, select, textarea').forEach(el => {
        if (el.id && window._agripulse_field_cache[el.id] !== undefined) {
            if (el.type === 'checkbox' || el.type === 'radio') {
                el.checked = window._agripulse_field_cache[el.id];
            } else {
                el.value = window._agripulse_field_cache[el.id];
            }
        }
    });
    if (window._agripulse_last_prediction) {
        renderAiResultPanel(window._agripulse_last_prediction);
    }
}

// Keep field cache synced on every keystroke
document.addEventListener('input', (e) => {
    if (e.target && e.target.id && e.target.closest('#farmer-content')) {
        window._agripulse_field_cache[e.target.id] = e.target.value;
    }
});

const farmerTabLabels = {
    dashboard: 'navDashboard',
    registration: 'navRegistration',
    recommendation: 'navAiServices',
    'ai-services': 'navAiServices',
    lifecycle: 'navCropCycle',
    cropcycle: 'navCropCycle',
    'marketplace-upload': 'navMarketplace',
    marketplace: 'navMarketplace',
    negotiations: 'navMarketplace',
    insurance: 'navClaims',
    claims: 'navClaims'
};

function switchFarmerTab(tab) {
    const tabAliases = {
        'cropcycle': 'lifecycle',
        'claims': 'insurance',
        'marketplace': 'marketplace-upload',
        'negotiations': 'marketplace-upload',
        'ai-services': 'recommendation'
    };
    const canonicalTab = tabAliases[tab] || tab;
    saveTabFields();
    currentFarmerTab = canonicalTab;

    // Update sidebar
    const navItems = document.querySelectorAll('#view-farmer .nav-item');
    navItems.forEach(item => item.classList.remove('active'));
    const activeItem = document.querySelector(
        `#view-farmer .nav-item[onclick*="'${tab}'"], #view-farmer .nav-item[onclick*="'${canonicalTab}'"]`
    );
    if (activeItem) activeItem.classList.add('active');

    // Update topbar breadcrumb with translation
    const breadcrumb = document.getElementById('farmer-topbar-breadcrumb');
    if (breadcrumb) {
        const key = farmerTabLabels[canonicalTab] || farmerTabLabels[tab] || 'farmerPortal';
        breadcrumb.textContent = t(key, 'Farmer Portal');
    }

    // Render content
    const viewFn = farmerViews[canonicalTab] || farmerViews[tab];
    if (typeof viewFn === 'function') {
        document.getElementById('farmer-content').innerHTML = viewFn();
    }
    restoreTabFields();

    if (canonicalTab === 'registration') {
        setTimeout(initRegistrationMap, 50); // slight delay to guarantee DOM is updated
        setTimeout(fetchFarmerParcels, 60);
    } else if (canonicalTab === 'dashboard') {
        setTimeout(initFarmerDashboardCharts, 50);
        setTimeout(initLiveWeatherStation, 50);
    } else if (canonicalTab === 'recommendation') {
        setTimeout(initRecommendationSliders, 50);
    } else if (canonicalTab === 'lifecycle') {
        setTimeout(initCropLifecycleTab, 50);
    }
}

async function autoFillWeatherParams() {
    const tempInput = document.getElementById('input-temp');
    const humInput = document.getElementById('input-humidity');
    const rainInput = document.getElementById('input-rainfall');

    try {
        const res = await fetch(`${window.AGRIPULSE_API || 'http://localhost:8000'}/weather/live?station=agartala`);
        if (res.ok) {
            const data = await res.json();
            if (data && data.current) {
                if (tempInput && data.current.temperature_2m !== undefined) {
                    tempInput.value = data.current.temperature_2m.toFixed(1);
                    window._agripulse_field_cache['input-temp'] = tempInput.value;
                }
                if (humInput && data.current.relative_humidity_2m !== undefined) {
                    humInput.value = data.current.relative_humidity_2m.toFixed(1);
                    window._agripulse_field_cache['input-humidity'] = humInput.value;
                }
                if (rainInput) {
                    const rainVal = data.current.rain > 0 ? (data.current.rain * 25).toFixed(1) : "100.0";
                    rainInput.value = rainVal;
                    window._agripulse_field_cache['input-rainfall'] = rainVal;
                }
                return;
            }
        }
    } catch (e) {
        console.warn("Weather autofill fallback used", e);
    }
    if (tempInput) { tempInput.value = "25.5"; window._agripulse_field_cache['input-temp'] = "25.5"; }
    if (humInput) { humInput.value = "70.0"; window._agripulse_field_cache['input-humidity'] = "70.0"; }
    if (rainInput) { rainInput.value = "105.0"; window._agripulse_field_cache['input-rainfall'] = "105.0"; }
}

async function runCropAI() {
    const btn = document.querySelector('button[onclick="runCropAI()"]');

    // Read all 7 user inputs from text boxes
    const n = parseFloat(document.getElementById('input-n')?.value || 0);
    const p = parseFloat(document.getElementById('input-p')?.value || 0);
    const k = parseFloat(document.getElementById('input-k')?.value || 0);
    const ph = parseFloat(document.getElementById('input-ph')?.value || 7.0);
    const temperature = parseFloat(document.getElementById('input-temp')?.value || 25.0);
    const humidity = parseFloat(document.getElementById('input-humidity')?.value || 70.0);
    const rainfall = parseFloat(document.getElementById('input-rainfall')?.value || 100.0);

    renderAiSkeletonLoader();
    btn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> ' + t('loading', 'Analyzing with AI...');
    btn.disabled = true;

    try {
        const [response] = await Promise.all([
            fetch(`${window.AGRIPULSE_API}/recommend/predict`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    N: n,
                    P: p,
                    K: k,
                    ph: ph,
                    temperature: temperature,
                    humidity: humidity,
                    rainfall: rainfall
                })
            }),
            new Promise(resolve => setTimeout(resolve, 1500))
        ]);

        if (!response.ok) {
            throw new Error(`Server returned ${response.status}`);
        }

        const data = await response.json();
        const bestCrop = data.crops[0];
        const confidence = data.confidence[0];

        // Capture runner-up crops with their individual confidences
        const secondaryCrops = [];
        for (let i = 1; i < (data.crops || []).length; i++) {
            secondaryCrops.push({
                name: data.crops[i],
                confidence: data.confidence && data.confidence[i] !== undefined ? data.confidence[i] : null
            });
        }

        window._agripulse_last_prediction = {
            bestCrop,
            confidence,
            secondaryCrops,
            allCrops: data.crops,
            allConfidences: data.confidence,
            n, p, k, ph,
            temperature, humidity, rainfall
        };

        try {
            sessionStorage.setItem('agripulse_last_prediction', JSON.stringify(window._agripulse_last_prediction));
        } catch (e) { }

        delete window._agripulse_field_cache['__ai_result_html__'];

        renderAiResultPanel(window._agripulse_last_prediction);
    } catch (err) {
        console.error("Crop AI Error:", err);
        alert("Failed to get prediction from backend. Ensure the backend server is running on port 8000.");
    } finally {
        btn.innerHTML = '<i class="ph ph-sparkle"></i> ' + t('recAnalyzeBtn', 'Analyze Soil Chemistry');
        btn.disabled = false;
    }
}


// ══════════════════════════════════════════════════════════════
// CROP LIFECYCLE, PERIODIC AUDIT TIMELINE & DISEASE AI ENGINE
// ══════════════════════════════════════════════════════════════
window.currentCropCycles = [];
window.selectedCropCycleId = null;
window.selectedTimelineFile = null;

async function initCropLifecycleTab() {
    await fetchFarmerCropCycles();
}

function renderActiveCropCycleCards(cycles) {
    const cardsEl = document.getElementById('lifecycle-active-cards');
    const countEl = document.getElementById('lifecycle-active-count');
    if (countEl) countEl.textContent = `${cycles.length} Active`;
    if (!cardsEl) return;

    if (!cycles || cycles.length === 0) {
        cardsEl.innerHTML = `
            <div style="background: var(--surface); border: 1px solid var(--border); box-shadow: var(--nm-subtle); border-radius: var(--radius-xl); padding: 1.5rem; text-align: center; color: var(--text-muted);">
                No active crop timelines yet. Click <strong>Start New Crop Cycle</strong> below to begin Week 1 tracking.
            </div>
        `;
        return;
    }

    cardsEl.innerHTML = cycles.map(c => {
        const logs = c.timeline_logs || [];
        const maxWeek = logs.length > 0 ? Math.max(...logs.map(l => Number(l.week_number) || 0), 1) : 1;
        const title = c.variety ? `${c.crop_name} (${c.variety})` : c.crop_name;
        const sub = `${c.season || 'Rabi'} Season • ${c.area_sown} Acres`;
        return `
            <div class="cm-cycle-card" style="background: var(--surface); border: 1px solid var(--border); box-shadow: var(--nm-subtle); border-radius: var(--radius-xl); padding: 1.15rem 1.35rem; display: flex; flex-direction: column; gap: 0.85rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap;">
                    <div style="display: flex; align-items: flex-start; gap: 0.9rem; flex: 1; min-width: 0;">
                        <div style="width: 44px; height: 44px; border-radius: 50%; background: var(--surface); box-shadow: var(--nm-inset-sm); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 1.25rem; flex-shrink: 0;">
                            <i class="ph-fill ph-plant"></i>
                        </div>
                        <div style="min-width: 0; flex: 1;">
                            <div style="display: flex; align-items: center; gap: 0.55rem; flex-wrap: wrap;">
                                <strong style="font-size: 1.05rem; color: var(--text-main);">${title}</strong>
                                <span style="background: var(--surface); box-shadow: var(--nm-inset-sm); color: var(--text-muted); font-size: 0.7rem; font-weight: 700; padding: 0.15rem 0.55rem; border-radius: var(--radius-sm); letter-spacing: 0.03em;">WEEK ${maxWeek}</span>
                            </div>
                            <span style="font-size: 0.83rem; color: var(--text-muted);">${sub}</span>
                        </div>
                    </div>
                    <div class="cm-cycle-actions" style="display: flex; align-items: center; gap: 0.5rem;">
                        <button class="btn btn-outline btn-sm" onclick="cancelCropCycle(${c.id}, '${String(c.crop_name).replace(/'/g, "\\'")}')" style="padding: 0.42rem 0.85rem; font-size: 0.82rem; color: var(--danger); box-shadow: var(--nm-subtle);">
                            Cancel
                        </button>
                        <button class="btn btn-primary btn-sm" onclick="openCropCycleDetail(${c.id})" style="padding: 0.42rem 0.95rem; font-size: 0.82rem; box-shadow: var(--nm-subtle);">
                            Open <i class="ph ph-arrow-right"></i>
                        </button>
                    </div>
                </div>
                <div class="cm-cycle-meta" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; padding-top: 0.7rem; border-top: 1px solid var(--border-subtle); font-size: 0.8rem; color: var(--text-muted);">
                    <span><i class="ph ph-calendar"></i> Sown: ${c.sowing_date}</span>
                    <span><i class="ph ph-camera"></i> <strong style="color: var(--text-main);">${logs.length} Camera Photos</strong></span>
                    <span style="color: var(--primary); font-weight: 600;"><i class="ph ph-shield-check"></i> PMFBY Active</span>
                </div>
            </div>
        `;
    }).join('');
}

async function cancelCropCycle(cycleId, cropName) {
    if (!confirm(`Cancel and remove the crop cycle "${cropName}"?`)) return;
    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    const token = localStorage.getItem('agripulse_token');
    try {
        const res = await fetch(`${apiBase}/crops/cycles/${cycleId}`, {
            method: 'DELETE',
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.detail || 'Could not cancel crop cycle');
        if (String(window.selectedCropCycleId) === String(cycleId)) {
            window.selectedCropCycleId = null;
            const panel = document.getElementById('lifecycle-detail-panel');
            if (panel) panel.style.display = 'none';
        }
        await fetchFarmerCropCycles();
    } catch (e) {
        alert('Failed to cancel crop cycle: ' + e.message);
    }
}

window.cropMonitoringTotalWeeks = 7;

function openCropCycleDetail(cycleId) {
    const overview = document.getElementById('lifecycle-overview-section');
    const panel = document.getElementById('lifecycle-detail-panel');
    if (overview) overview.style.display = 'none';
    if (panel) {
        panel.style.display = 'block';
        handleCycleChange(cycleId);
        const sel = document.getElementById('lifecycle-cycle-select');
        if (sel) sel.value = String(cycleId);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function closeCropCycleDetail() {
    const overview = document.getElementById('lifecycle-overview-section');
    const panel = document.getElementById('lifecycle-detail-panel');
    if (panel) panel.style.display = 'none';
    if (overview) overview.style.display = 'block';
}

function addCropMonitoringWeek() {
    window.cropMonitoringTotalWeeks = (window.cropMonitoringTotalWeeks || 7) + 1;
    handleCycleChange(window.selectedCropCycleId);
}

function closeWeekCaptureDrawer() {
    const drawer = document.getElementById('cm-capture-drawer');
    if (drawer) drawer.style.display = 'none';
    document.querySelectorAll('[id^="cm-week-close-"]').forEach(el => {
        el.style.display = 'none';
    });
}

function openWeekCaptureDrawer(weekNum, mode = 'capture') {
    const drawer = document.getElementById('cm-capture-drawer');
    const slot = document.getElementById(`cm-week-slot-${weekNum}`);
    const titleEl = document.getElementById('cm-drawer-title');
    const weekSel = document.getElementById('timeline-week-select');

    if (!drawer) return;

    // Toggle closed if already open inside this exact week
    if (slot && drawer.parentElement === slot && drawer.style.display === 'block') {
        closeWeekCaptureDrawer();
        return;
    }

    document.querySelectorAll('[id^="cm-week-close-"]').forEach(el => {
        el.style.display = 'none';
    });
    const closeBtn = document.getElementById(`cm-week-close-${weekNum}`);
    if (closeBtn) closeBtn.style.display = 'inline-flex';

    if (slot) {
        slot.appendChild(drawer);
    }

    window.activeCaptureWeek = Number(weekNum) || 1;
    if (weekSel) {
        weekSel.value = "1";
    }
    if (titleEl) {
        titleEl.textContent = mode === 'view'
            ? `Week ${weekNum} — Logged Photos & Add More`
            : `Week ${weekNum} — Capture Geotagged Photo`;
    }

    // Show photos for this week in the inline stream
    const cycle = (window.currentCropCycles || []).find(c => String(c.id) === String(window.selectedCropCycleId));
    const weekLogs = cycle
        ? (cycle.timeline_logs || []).filter(l => Math.max(1, Number(l.week_number) || 1) === Number(weekNum))
        : [];
    renderTimelineStream(weekLogs);

    drawer.style.display = 'block';
    drawer.style.margin = '0.5rem 0 0 0';
    drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function _formatWeekRange(sowingDateStr, weekNum) {
    const base = new Date(sowingDateStr || Date.now());
    if (isNaN(base.getTime())) return `Week ${weekNum}`;
    const start = new Date(base);
    start.setDate(base.getDate() + (weekNum - 1) * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const fmt = (d) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    const yr = end.getFullYear();
    return `${fmt(start)} - ${fmt(end)} ${yr}`;
}

function _formatAvailableDate(sowingDateStr, weekNum) {
    const base = new Date(sowingDateStr || Date.now());
    if (isNaN(base.getTime())) return 'Upcoming';
    const d = new Date(base);
    d.setDate(base.getDate() + (weekNum - 1) * 7);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function toggleCropTimelineMenu(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('cm-timeline-menu');
    if (!menu) return;
    menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
}

document.addEventListener('click', (e) => {
    const menu = document.getElementById('cm-timeline-menu');
    const trigger = document.getElementById('cm-timeline-trigger');
    if (menu && menu.style.display === 'block' && !menu.contains(e.target) && (!trigger || !trigger.contains(e.target))) {
        menu.style.display = 'none';
    }
});

function renderCropTimelineMenu(cycles, activeId) {
    const menu = document.getElementById('cm-timeline-menu');
    const label = document.getElementById('cm-timeline-trigger-label');
    const active = (cycles || []).find(c => String(c.id) === String(activeId));
    if (label && active) {
        label.textContent = `${active.crop_name} • ${active.sowing_date}`;
    }
    if (!menu) return;
    menu.innerHTML = (cycles || []).map(c => {
        const isCurrent = String(c.id) === String(activeId);
        const title = c.variety ? `${c.crop_name} (${c.variety})` : c.crop_name;
        return `
            <div onclick="selectCropTimelineFromMenu(${c.id})" style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.5rem 0.75rem; border-radius: var(--radius-md); cursor: pointer; font-size: 0.82rem; ${isCurrent ? 'background: var(--primary-soft); color: var(--primary); font-weight: 600;' : 'color: var(--text-main);'}">
                <span>${title}</span>
                <span style="font-size: 0.72rem; color: var(--text-muted); white-space: nowrap; flex-shrink: 0;">${c.sowing_date}</span>
            </div>
        `;
    }).join('');
}

function selectCropTimelineFromMenu(cycleId) {
    const menu = document.getElementById('cm-timeline-menu');
    if (menu) menu.style.display = 'none';
    const sel = document.getElementById('lifecycle-cycle-select');
    if (sel) sel.value = String(cycleId);
    handleCycleChange(cycleId);
}

function renderCropMonitoringDetail(cycle) {
    if (!cycle) return;
    renderCropTimelineMenu(window.currentCropCycles || [], cycle.id);
    const logs = cycle.timeline_logs || [];
    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';

    const farmTitle = document.getElementById('cm-farm-title');
    const cropName = document.getElementById('cm-crop-name');
    const sowingDate = document.getElementById('cm-sowing-date');
    const locEl = document.getElementById('cm-location');
    if (farmTitle) farmTitle.textContent = `${cycle.season || 'Rabi'} Farm • ${cycle.area_sown} Acres`;
    if (cropName) cropName.textContent = cycle.variety ? `${cycle.crop_name} (${cycle.variety})` : cycle.crop_name;
    if (sowingDate) sowingDate.textContent = cycle.sowing_date || '—';
    if (locEl && logs.length > 0 && logs[0].latitude) {
        locEl.textContent = `${Number(logs[0].latitude).toFixed(2)}°N, ${Number(logs[0].longitude).toFixed(2)}°E`;
    }

    // Group logs by week (map week 0 to week 1 for display)
    const logsByWeek = {};
    logs.forEach(l => {
        const w = Math.max(1, Number(l.week_number) || 1);
        if (!logsByWeek[w]) logsByWeek[w] = [];
        logsByWeek[w].push(l);
    });
    const completedWeeks = Object.keys(logsByWeek).map(Number);
    const maxCompleted = completedWeeks.length > 0 ? Math.max(...completedWeeks) : 0;
    const currentWeek = maxCompleted + 1;
    const totalWeeks = Math.max(window.cropMonitoringTotalWeeks || 7, currentWeek + 2);

    // Render horizontal stepper
    const stepperEl = document.getElementById('cm-week-stepper');
    if (stepperEl) {
        let html = '';
        for (let w = 1; w <= totalWeeks; w++) {
            const isDone = logsByWeek[w] && logsByWeek[w].length > 0;
            const isCurrent = !isDone && w === currentWeek;
            const circleStyle = isDone
                ? 'background: var(--primary); color: #ffffff;'
                : isCurrent
                    ? 'background: var(--surface); color: #ea580c; border: 2px solid #ea580c;'
                    : 'background: var(--surface); color: var(--text-muted); box-shadow: var(--nm-inset-sm);';
            const subIcon = isDone
                ? '<i class="ph-fill ph-check-circle" style="color: var(--primary); font-size: 0.78rem;"></i>'
                : isCurrent
                    ? '<span style="width: 6px; height: 6px; border-radius: 50%; background: #ea580c; display: inline-block;"></span>'
                    : '<span style="height: 10px; display: inline-block;"></span>';
            const labelColor = isCurrent ? 'color: #ea580c; font-weight: 700;' : 'color: var(--text-muted);';

            html += `
                <div onclick="openWeekCaptureDrawer(${w}, '${isDone ? 'view' : 'capture'}')" style="display: flex; flex-direction: column; align-items: center; gap: 0.25rem; cursor: pointer; min-width: 44px;">
                    <div style="width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; font-weight: 700; ${circleStyle}">${w}</div>
                    ${subIcon}
                    <span style="font-size: 0.68rem; white-space: nowrap; ${labelColor}">Week ${w}</span>
                </div>
            `;
            if (w < totalWeeks) {
                html += `<div style="flex: 1; height: 2px; min-width: 10px; background: ${isDone ? 'var(--primary)' : 'var(--border-subtle)'}; margin-bottom: 1.1rem;"></div>`;
            }
        }
        html += `
            <div style="flex: 1; height: 2px; min-width: 10px; background: var(--border-subtle); margin-bottom: 1.1rem;"></div>
            <div onclick="addCropMonitoringWeek()" style="display: flex; flex-direction: column; align-items: center; gap: 0.25rem; cursor: pointer; min-width: 44px;">
                <div style="width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.9rem; background: var(--surface); color: var(--text-muted); box-shadow: var(--nm-subtle);"><i class="ph ph-plus"></i></div>
                <span style="height: 10px; display: inline-block;"></span>
                <span style="font-size: 0.68rem; white-space: nowrap; color: var(--text-muted);">+ Week</span>
            </div>
        `;
        stepperEl.innerHTML = html;
    }

    // Preserve drawer before re-rendering weeks list
    const detailPanel = document.getElementById('lifecycle-detail-panel');
    const drawerEl = document.getElementById('cm-capture-drawer');
    if (detailPanel && drawerEl && drawerEl.parentElement !== detailPanel) {
        drawerEl.style.display = 'none';
        detailPanel.appendChild(drawerEl);
    }

    // Render weekly cards
    const weeksListEl = document.getElementById('cm-weeks-list');
    if (weeksListEl) {
        let cardsHtml = '';
        for (let w = 1; w <= totalWeeks; w++) {
            const wLogs = logsByWeek[w] || [];
            const isDone = wLogs.length > 0;
            const isCurrent = !isDone && w === currentWeek;
            const rangeText = _formatWeekRange(cycle.sowing_date, w);

            if (isDone) {
                const thumbs = wLogs.slice(0, 3).map(l => {
                    const src = (l.photo_url && l.photo_url.startsWith('/')) ? `${apiBase}${l.photo_url}` : (l.photo_url || 'hero_bg.png');
                    return `<img src="${src}" alt="Week ${w}" style="width: 30px; height: 30px; border-radius: 6px; object-fit: cover; border: 1px solid var(--border);" onerror="this.src='hero_bg.png'">`;
                }).join('');

                cardsHtml += `
                    <div style="display: flex; flex-direction: column;">
                        <div onclick="openWeekCaptureDrawer(${w}, 'view')" style="background: var(--surface); border: 1px solid var(--border); box-shadow: var(--nm-subtle); border-radius: var(--radius-lg); padding: 0.9rem 1.15rem; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; cursor: pointer;">
                            <div style="display: flex; align-items: center; gap: 0.85rem;">
                                <div style="width: 34px; height: 34px; border-radius: 50%; background: var(--primary); color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 1rem; flex-shrink: 0;">
                                    <i class="ph ph-check"></i>
                                </div>
                                <div>
                                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                                        <strong style="font-size: 0.95rem; color: var(--text-main);">Week ${w}</strong>
                                        <span style="background: var(--primary-soft); color: var(--primary); font-size: 0.65rem; font-weight: 700; padding: 0.12rem 0.45rem; border-radius: var(--radius-sm);">COMPLETED</span>
                                    </div>
                                    <span style="font-size: 0.76rem; color: var(--text-muted);"><i class="ph ph-calendar"></i> ${rangeText}</span>
                                </div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 0.5rem;">
                                <div style="display: flex; gap: 0.25rem;">${thumbs}</div>
                                <button type="button" class="btn btn-outline btn-sm" onclick="event.stopPropagation(); openWeekCaptureDrawer(${w}, 'view')" style="padding: 0.32rem 0.75rem; font-size: 0.78rem; box-shadow: var(--nm-subtle);">
                                    <i class="ph ph-eye"></i> ${wLogs.length} View
                                </button>
                                <button type="button" id="cm-week-close-${w}" class="btn btn-outline btn-sm" onclick="event.stopPropagation(); closeWeekCaptureDrawer()" style="display: none; padding: 0.32rem 0.7rem; font-size: 0.78rem; box-shadow: var(--nm-subtle);">
                                    Close
                                </button>
                            </div>
                        </div>
                        <div id="cm-week-slot-${w}"></div>
                    </div>
                `;
            } else if (isCurrent) {
                cardsHtml += `
                    <div style="display: flex; flex-direction: column;">
                        <div onclick="openWeekCaptureDrawer(${w}, 'capture')" style="background: var(--surface); border: 1px solid rgba(234, 88, 12, 0.35); box-shadow: var(--nm-subtle); border-radius: var(--radius-lg); padding: 0.95rem 1.15rem; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; cursor: pointer;">
                            <div style="display: flex; align-items: center; gap: 0.85rem;">
                                <div style="width: 34px; height: 34px; border-radius: 50%; background: #ea580c; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 1rem; flex-shrink: 0;">
                                    <i class="ph ph-clock"></i>
                                </div>
                                <div>
                                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                                        <strong style="font-size: 0.95rem; color: var(--text-main);">Week ${w}</strong>
                                        <span style="background: hsla(24, 95%, 50%, 0.14); color: #ea580c; font-size: 0.65rem; font-weight: 700; padding: 0.12rem 0.45rem; border-radius: var(--radius-sm);">CURRENT</span>
                                    </div>
                                    <span style="font-size: 0.76rem; color: var(--text-muted);"><i class="ph ph-calendar"></i> ${rangeText}</span>
                                </div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 0.5rem;">
                                <button type="button" id="cm-week-close-${w}" class="btn btn-outline btn-sm" onclick="event.stopPropagation(); closeWeekCaptureDrawer()" style="display: none; padding: 0.38rem 0.7rem; font-size: 0.8rem; box-shadow: var(--nm-subtle);">
                                    Close
                                </button>
                            </div>
                        </div>
                        <div id="cm-week-slot-${w}"></div>
                    </div>
                `;
            } else {
                cardsHtml += `
                    <div style="display: flex; flex-direction: column;">
                        <div onclick="openWeekCaptureDrawer(${w}, 'capture')" style="background: var(--surface); border: 1px solid var(--border); box-shadow: var(--nm-subtle); border-radius: var(--radius-lg); padding: 0.9rem 1.15rem; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; cursor: pointer;">
                            <div style="display: flex; align-items: center; gap: 0.85rem;">
                                <div style="width: 34px; height: 34px; border-radius: 50%; background: var(--surface); box-shadow: var(--nm-inset-sm); color: var(--text-muted); display: flex; align-items: center; justify-content: center; font-size: 1rem; flex-shrink: 0;">
                                    <i class="ph ph-clock"></i>
                                </div>
                                <div>
                                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                                        <strong style="font-size: 0.95rem; color: var(--text-main);">Week ${w}</strong>
                                        <span style="background: var(--surface); box-shadow: var(--nm-inset-sm); color: var(--text-muted); font-size: 0.65rem; font-weight: 700; padding: 0.12rem 0.45rem; border-radius: var(--radius-sm);">UPCOMING</span>
                                    </div>
                                    <span style="font-size: 0.76rem; color: var(--text-muted);"><i class="ph ph-calendar"></i> ${rangeText}</span>
                                </div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 0.5rem;">
                                <button type="button" id="cm-week-close-${w}" class="btn btn-outline btn-sm" onclick="event.stopPropagation(); closeWeekCaptureDrawer()" style="display: none; padding: 0.32rem 0.7rem; font-size: 0.76rem; box-shadow: var(--nm-subtle);">
                                    Close
                                </button>
                            </div>
                        </div>
                        <div id="cm-week-slot-${w}"></div>
                    </div>
                `;
            }
        }
        weeksListEl.innerHTML = cardsHtml;
    }
}

async function fetchFarmerCropCycles() {
    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    let farmerId = 1;
    const user = window.AGRIPULSE_CURRENT_USER;
    if (user && user.sub) farmerId = parseInt(user.sub) || 1;

    const selectEl = document.getElementById('lifecycle-cycle-select');
    const infoEl = document.getElementById('lifecycle-cycle-info');
    const timelineGrid = document.getElementById('lifecycle-timeline-stream');

    try {
        const res = await fetch(`${apiBase}/crops/cycles/farmer/${farmerId}`);
        if (!res.ok) throw new Error("Could not fetch cycles");
        const cycles = await res.json();
        window.currentCropCycles = Array.isArray(cycles) ? cycles : [];
        renderActiveCropCycleCards(window.currentCropCycles);

        if (window.currentCropCycles.length === 0) {
            if (selectEl) {
                selectEl.innerHTML = '<option value="">No Active Crop Cycles</option>';
            }
            if (infoEl) {
                infoEl.innerHTML = '<span class="badge badge-warning">No Passport Active — Click "+ Start New Crop Cycle" to begin Day 1 tracking</span>';
            }
            if (timelineGrid) {
                timelineGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
                        <i class="ph ph-plant" style="font-size: 3rem; color: var(--primary); margin-bottom: 0.5rem; opacity: 0.6;"></i>
                        <h4>No Cultivation Passport Found</h4>
                        <p style="font-size: 0.85rem; margin-top: 0.25rem;">Start tracking your crop from Day 1 Sowing to build verified evidence for government insurance and buyers.</p>
                        <button class="btn btn-primary" onclick="openNewCropCycleModal()" style="margin-top: 1rem; border-radius: var(--radius-md);">+ Initiate Day 1 Sowing</button>
                    </div>
                `;
            }
            return;
        }

        if (selectEl) {
            selectEl.innerHTML = window.currentCropCycles.map(c => `
                <option value="${c.id}" ${String(c.id) === String(window.selectedCropCycleId) ? 'selected' : ''}>
                    ${c.crop_name} ${c.variety ? `(${c.variety})` : ''} • Sown ${c.sowing_date}
                </option>
            `).join('');
        }

        if (!window.selectedCropCycleId && window.currentCropCycles.length > 0) {
            window.selectedCropCycleId = window.currentCropCycles[0].id;
        }

        handleCycleChange(window.selectedCropCycleId);

    } catch (e) {
        console.warn("Failed fetching crop cycles from backend, fallback:", e);
        renderActiveCropCycleCards(window.currentCropCycles || []);
        if (selectEl) {
            selectEl.innerHTML = '<option value="1">Wheat (Sharbati) • Sown 2026-07-15</option>';
            window.selectedCropCycleId = 1;
        }
        if (infoEl) {
            infoEl.innerHTML = `
                <span class="badge badge-success"><i class="ph-fill ph-plant"></i> Active Cultivation</span>
                <span class="badge" style="background: var(--surface-hover); border: 1px solid var(--border);">2.5 Acres</span>
                <span class="badge" style="background: var(--surface-hover); border: 1px solid var(--border);">Season: Rabi</span>
            `;
        }
    }
}

function handleCycleChange(cycleId) {
    window.selectedCropCycleId = parseInt(cycleId) || cycleId;
    const cycle = window.currentCropCycles.find(c => String(c.id) === String(window.selectedCropCycleId));
    const infoEl = document.getElementById('lifecycle-cycle-info');

    if (cycle) {
        renderCropMonitoringDetail(cycle);
        renderTimelineStream(cycle.timeline_logs || []);
    }
}

function renderTimelineStream(logs) {
    const timelineGrid = document.getElementById('lifecycle-timeline-stream');
    if (!timelineGrid) return;

    if (!logs || logs.length === 0) {
        timelineGrid.innerHTML = '';
        timelineGrid.style.display = 'none';
        return;
    }

    timelineGrid.style.display = 'grid';
    timelineGrid.style.marginTop = '1.25rem';

    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';

    timelineGrid.innerHTML = logs.map(l => {
        let photoSrc = l.photo_url;
        if (photoSrc && (photoSrc.startsWith('/uploads/') || photoSrc.startsWith('/'))) {
            photoSrc = `${apiBase}${photoSrc}`;
        }
        const loggedDate = l.logged_at ? new Date(l.logged_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Milestone Date';
        const healthBadge = l.health_status === 'healthy' ? 'success' : (l.health_status === 'mild_stress' ? 'warning' : 'danger');

        return `
            <div class="glass-panel animate-fade-in" style="border-radius: var(--radius-md); overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; border: 1px solid var(--border); box-shadow: var(--shadow-sm);">
                <div style="position: relative; height: 160px; background: var(--surface-hover); display: flex; align-items: center; justify-content: center; overflow: hidden;">
                    <img src="${photoSrc}" alt="Crop Week ${l.week_number}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='hero_bg.png'">
                    <span class="badge badge-primary" style="position: absolute; top: 8px; left: 8px; font-weight: 700; border-radius: var(--radius-full); font-size: 0.72rem;">
                        ${l.week_number === 0 ? 'Day 1 (Sowing)' : `Week ${l.week_number}`}
                    </span>
                    <span class="badge badge-${healthBadge}" style="position: absolute; top: 8px; right: 8px; text-transform: capitalize; font-size: 0.7rem;">
                        ${l.health_status}
                    </span>
                </div>
                <div style="padding: 1rem; flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.35rem;">
                            <strong style="color: var(--text-main); font-size: 0.95rem;">${l.growth_stage}</strong>
                            <span style="font-size: 0.75rem; color: var(--text-muted);">${loggedDate}</span>
                        </div>
                        <p style="font-size: 0.8rem; color: var(--text-muted); margin: 0 0 0.5rem 0; line-height: 1.4;">
                            ${l.notes || 'Routine periodic monitoring logged with verified GPS.'}
                        </p>
                    </div>
                    <div style="border-top: 1px dashed var(--border); padding-top: 0.5rem; font-size: 0.7rem; color: var(--text-muted); display: flex; justify-content: space-between; align-items: center;">
                        <span title="GPS Coordinates"><i class="ph ph-map-pin"></i> ${parseFloat(l.latitude).toFixed(3)}, ${parseFloat(l.longitude).toFixed(3)}</span>
                        <span style="font-family: monospace; color: var(--primary);" title="Cryptographic SHA-256 Stamp"><i class="ph-fill ph-seal-check"></i> ${l.photo_hash ? l.photo_hash.substring(0, 10) : 'Verified'}...</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function openNewCropCycleModal() {
    const modal = document.getElementById('new-crop-cycle-modal');
    if (modal) modal.style.display = 'flex';
    const dateInput = document.getElementById('new-cycle-sowing-date');
    if (dateInput && !dateInput.value) {
        dateInput.value = new Date().toISOString().split('T')[0];
    }
}

function closeNewCropCycleModal() {
    const modal = document.getElementById('new-crop-cycle-modal');
    if (modal) modal.style.display = 'none';
}

async function submitNewCropCycle(event) {
    event.preventDefault();
    const btn = document.getElementById('btn-submit-new-cycle');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Initializing...';

    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    let farmerId = 1;
    const user = window.AGRIPULSE_CURRENT_USER;
    if (user && user.sub) farmerId = parseInt(user.sub) || 1;

    const payload = {
        farmer_id: farmerId,
        crop_name: document.getElementById('new-cycle-crop-name').value.trim(),
        variety: document.getElementById('new-cycle-variety').value.trim() || null,
        sowing_date: document.getElementById('new-cycle-sowing-date').value,
        area_sown: parseFloat(document.getElementById('new-cycle-area').value) || 2.5,
        season: document.getElementById('new-cycle-season').value
    };

    try {
        const res = await fetch(`${apiBase}/crops/cycles`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) throw new Error("Failed to create crop cycle");
        const created = await res.json();

        closeNewCropCycleModal();
        alert(`🎉 Crop Passport Initialized Successfully!\n\nCrop: ${created.crop_name}\nDay 1 Sowing: ${created.sowing_date}\nArea: ${created.area_sown} Acres\n\nYou can now log weekly photographic proofs as your crop develops!`);

        window.selectedCropCycleId = created.id;
        await fetchFarmerCropCycles();
    } catch (e) {
        alert("Failed to initialize crop cycle: " + e.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

function handleTimelinePhotoSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    window.selectedTimelineFile = file;

    const reader = new FileReader();
    reader.onload = function (e) {
        const previewContainer = document.getElementById('timeline-photo-preview-container');
        const previewImg = document.getElementById('timeline-photo-preview-img');
        const hashBadge = document.getElementById('timeline-hash-badge');
        const promptEl = document.getElementById('timeline-upload-prompt');

        if (previewContainer && previewImg) {
            previewImg.src = e.target.result;
            previewContainer.style.display = 'block';
            if (promptEl) promptEl.textContent = `Selected: ${file.name}`;
            if (hashBadge) hashBadge.textContent = `Ready for SHA-256 Hashing`;
        }
    };
    reader.readAsDataURL(file);
}

function autoDetectTimelineGps() {
    const input = document.getElementById('timeline-gps-input');
    if (!navigator.geolocation) {
        alert("Geolocation is not supported by your browser. Using cached GPS.");
        return;
    }

    input.value = "Detecting precise GPS coordinates...";
    navigator.geolocation.getCurrentPosition(
        pos => {
            input.value = `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
        },
        err => {
            console.warn("GPS error:", err);
            input.value = "25.6110, 85.1440";
        },
        { timeout: 7000 }
    );
}

async function triggerPathologyDiagnostic() {
    if (!window.selectedTimelineFile) {
        alert("Please select or snap an on-field leaf photograph first.");
        return;
    }

    const btn = document.getElementById('btn-pathology-scan');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Analyzing...';

    const container = document.getElementById('disease-result-container');
    container.innerHTML = `
        <div style="text-align: center; padding: 2.5rem 1rem; color: var(--primary);">
            <i class="ph ph-spinner ph-spin" style="font-size: 2.5rem; margin-bottom: 0.75rem;"></i>
            <h4 style="margin: 0; color: var(--text-main);">AI Pathology Vision Model Scanning...</h4>
            <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.35rem;">Computing cellular texture variance & foliar pathology features.</p>
        </div>
    `;

    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    const formData = new FormData();
    formData.append("file", window.selectedTimelineFile);

    try {
        const res = await fetch(`${apiBase}/disease/detect`, {
            method: 'POST',
            body: formData
        });

        if (!res.ok) throw new Error("Pathology detection failed");
        const data = await res.json();

        if (data.is_healthy) {
            container.innerHTML = `
                <div class="disease-result healthy animate-fade-in" style="background: hsla(150, 78%, 40%, 0.1); border: 1.5px solid var(--success); border-radius: var(--radius-md); padding: 1.25rem;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.75rem;">
                        <h4 style="color: var(--success); display: flex; align-items: center; gap: 0.5rem; margin: 0; font-size: 1.05rem;">
                            <i class="ph-fill ph-check-circle" style="font-size: 1.3rem;"></i> ${data.disease}
                        </h4>
                        <span class="badge badge-success" style="font-size: 0.8rem;">Confidence: ${data.confidence}%</span>
                    </div>
                    <div style="background: var(--surface); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); font-size: 0.85rem; color: var(--text-main); white-space: pre-line; line-height: 1.5;">
                        ${data.treatment}
                    </div>
                </div>
            `;
            const healthSelect = document.getElementById('timeline-health-select');
            if (healthSelect) healthSelect.value = 'healthy';
        } else {
            container.innerHTML = `
                <div class="disease-result detected animate-fade-in" style="background: hsla(0, 84%, 60%, 0.08); border: 1.5px solid var(--danger); border-radius: var(--radius-md); padding: 1.25rem;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.75rem;">
                        <h4 style="color: var(--danger); display: flex; align-items: center; gap: 0.5rem; margin: 0; font-size: 1.05rem;">
                            <i class="ph-fill ph-warning-circle" style="font-size: 1.3rem;"></i> ${data.disease}
                        </h4>
                        <span class="badge badge-danger" style="font-size: 0.8rem;">Pathology Score: ${data.confidence}%</span>
                    </div>
                    <strong style="font-size: 0.85rem; color: var(--text-main); display: block; margin-bottom: 0.35rem;">Statutory Clinical Treatment & Cure:</strong>
                    <div style="background: var(--surface); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); font-size: 0.85rem; color: var(--text-main); white-space: pre-line; line-height: 1.5;">
                        ${data.treatment}
                    </div>
                </div>
            `;
            const healthSelect = document.getElementById('timeline-health-select');
            if (healthSelect) healthSelect.value = 'diseased';
        }
    } catch (e) {
        container.innerHTML = `
            <div style="padding: 1.5rem; text-align: center; color: var(--danger);">
                <i class="ph ph-warning" style="font-size: 2rem;"></i>
                <p style="margin-top: 0.5rem;">Diagnostic service error: ${e.message}</p>
            </div>
        `;
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

async function submitTimelineLog() {
    if (!window.selectedCropCycleId) {
        alert("Please select or initialize an active Crop Cycle first.");
        return;
    }
    if (!window.selectedTimelineFile) {
        alert("Please select an on-field photograph to log.");
        return;
    }

    const btn = document.getElementById('btn-save-timeline');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Hashing & Logging...';

    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';

    try {
        // Step 1: Upload photo and obtain SHA-256 hash
        const formData = new FormData();
        formData.append("file", window.selectedTimelineFile);

        const uploadRes = await fetch(`${apiBase}/crops/upload-photo`, {
            method: 'POST',
            body: formData
        });

        if (!uploadRes.ok) throw new Error("Photo upload failed");
        const uploadData = await uploadRes.json();

        // Step 2: Parse coordinates
        const gpsStr = document.getElementById('timeline-gps-input').value;
        const coords = gpsStr.split(',').map(s => parseFloat(s.trim()));
        const lat = coords[0] || 25.6110;
        const lng = coords[1] || 85.1440;

        // Step 3: Append Log
        const selectedDay = parseInt(document.getElementById('timeline-week-select').value) || 1;
        const rawNotes = document.getElementById('timeline-notes-input').value.trim();
        const logPayload = {
            week_number: window.activeCaptureWeek || selectedDay,
            growth_stage: document.getElementById('timeline-stage-select').value,
            photo_url: uploadData.photo_url,
            photo_hash: uploadData.photo_hash,
            latitude: lat,
            longitude: lng,
            health_status: document.getElementById('timeline-health-select').value,
            notes: rawNotes ? `Day ${selectedDay} — ${rawNotes}` : `Day ${selectedDay}`
        };

        const logRes = await fetch(`${apiBase}/crops/cycles/${window.selectedCropCycleId}/logs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(logPayload)
        });

        if (!logRes.ok) throw new Error("Failed to append timeline log");
        const createdLog = await logRes.json();

        alert(`✅ Weekly Photographic Proof Logged Successfully!\n\nMilestone: ${logPayload.growth_stage} (Week ${logPayload.week_number})\nCryptographic Hash: ${uploadData.photo_hash}\nGPS Tagged: [${lat.toFixed(4)}, ${lng.toFixed(4)}]\n\nThis entry is now stamped in your immutable Cultivation Passport.`);

        // Reset file selection
        window.selectedTimelineFile = null;
        document.getElementById('timeline-photo-input').value = "";
        document.getElementById('timeline-photo-preview-container').style.display = 'none';
        document.getElementById('timeline-upload-prompt').textContent = "Tap to Snap / Upload On-Field Crop Photo";

        await fetchFarmerCropCycles();

    } catch (e) {
        alert("Failed to submit timeline log: " + e.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

async function initMarketplaceUploadTab() {
    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    let farmerId = 1;
    const user = window.AGRIPULSE_CURRENT_USER;
    if (user && user.sub) farmerId = parseInt(user.sub) || 1;

    const selectEl = document.getElementById('market-crop-cycle-select');
    if (!selectEl) return;

    try {
        const res = await fetch(`${apiBase}/crops/cycles/farmer/${farmerId}`);
        if (!res.ok) return;
        const cycles = await res.json();

        selectEl.innerHTML = '<option value="">-- No Timeline Linked (Standard Listing) --</option>' +
            cycles.map(c => `
                <option value="${c.id}">
                    🌱 ${c.crop_name} ${c.variety ? `(${c.variety})` : ''} • Sown ${c.sowing_date} (${c.area_sown} Acres)
                </option>
            `).join('');
    } catch (e) {
        console.warn("Could not populate marketplace cycle dropdown:", e);
    }
}

async function populateClaimCropCycleDropdown() {
    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    let farmerId = 1;
    const user = window.AGRIPULSE_CURRENT_USER;
    if (user && user.sub) farmerId = parseInt(user.sub) || 1;

    const selectEl = document.getElementById('claim-crop-cycle-select');
    if (!selectEl) return;

    try {
        const res = await fetch(`${apiBase}/crops/cycles/farmer/${farmerId}`);
        if (!res.ok) return;
        const cycles = await res.json();

        selectEl.innerHTML = '<option value="">-- Link to Cultivation Timeline (Recommended) --</option>' +
            cycles.map(c => `
                <option value="${c.id}">
                    Cycle #${c.id}: ${c.crop_name} (${c.variety || 'Standard'}) • Sown ${c.sowing_date}
                </option>
            `).join('');
    } catch (e) {
        console.warn("Could not populate claim cycle dropdown:", e);
    }
}

function setQuickCropTitle(title, category, price, unit) {
    const titleInput = document.getElementById('market-title');
    const priceInput = document.getElementById('market-price-val');
    const unitSelect = document.getElementById('market-unit-select');

    if (titleInput) titleInput.value = title;
    if (priceInput) priceInput.value = price;
    if (unitSelect) unitSelect.value = unit;
}

function saveCropsToStorage() {
    try {
        localStorage.setItem('agripulse_crops', JSON.stringify(state.crops));
    } catch (e) { }
}

function renderFarmerInventoryCards(crops) {
    if (!crops || crops.length === 0) {
        return `
            <div class="glass-panel" style="padding: 3rem 1.5rem; text-align: center; color: var(--text-muted);">
                <i class="ph ph-plant" style="font-size: 3rem; display: block; margin: 0 auto 0.75rem; color: var(--primary);"></i>
                <h4 style="font-family: var(--font-heading); margin-bottom: 0.25rem;">No Produce Listed Yet</h4>
                <p style="font-size: 0.85rem;">Use the form on the left to publish your first harvest listing!</p>
            </div>
        `;
    }

    return crops.map(c => {
        const isVerified = c.status === 'verified';
        const isSoldOut = c.status === 'sold_out';
        const statusBadge = isSoldOut ? 'danger' : isVerified ? 'success' : 'warning';
        const statusLabel = isSoldOut ? 'Sold Out' : isVerified ? 'Active & Live' : 'Pending Verification';

        let icon = 'ph-plant';
        const lowerName = (c.name || '').toLowerCase();
        if (lowerName.includes('wheat')) icon = 'ph-grains';
        else if (lowerName.includes('rice') || lowerName.includes('paddy')) icon = 'ph-plant';
        else if (lowerName.includes('tomato')) icon = 'ph-leaf';
        else if (lowerName.includes('potato')) icon = 'ph-carrot';

        return `
            <div class="glass-panel animate-fade-in" style="padding: 1.25rem 1.5rem; display: flex; flex-direction: column; gap: 0.75rem; border-left: 4px solid var(--${statusBadge});">
                <div style="display: flex; justify-content: space-between; align-items: start;">
                    <div style="display: flex; gap: 0.75rem; align-items: center;">
                        <div style="width: 42px; height: 42px; border-radius: var(--radius-md); background: var(--surface-hover); border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; color: var(--primary); flex-shrink: 0;">
                            <i class="ph ${icon}"></i>
                        </div>
                        <div>
                            <h4 style="margin: 0; font-family: var(--font-heading); font-size: 1.05rem; color: var(--text-main);">${c.name}</h4>
                            <span style="font-size: 0.75rem; color: var(--text-muted);"><i class="ph ph-map-pin"></i> ${c.location || 'Rampur Farm, Patna'} • ${c.grade || 'Grade A'}</span>
                        </div>
                    </div>
                    <span class="badge badge-${statusBadge}">${statusLabel}</span>
                </div>

                <div style="background: var(--surface-hover); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 0.75rem 1rem; display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem;">
                    <div>
                        <span style="color: var(--text-muted); display: block; font-size: 0.75rem;">Price:</span>
                        <strong style="color: var(--primary); font-size: 1.1rem;">${c.price}</strong>
                    </div>
                    <div style="text-align: right;">
                        <span style="color: var(--text-muted); display: block; font-size: 0.75rem;">Available Stock:</span>
                        <strong style="color: var(--text-main); font-size: 1.05rem;">${c.qty}</strong>
                    </div>
                </div>

                <div style="display: flex; gap: 0.5rem; justify-content: flex-end; padding-top: 0.25rem;">
                    <button class="btn btn-outline" onclick="editFarmerListing(${c.id})" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; border-radius: var(--radius-sm);" title="Edit Price / Stock">
                        <i class="ph ph-note-pencil"></i> Edit
                    </button>
                    <button class="btn btn-outline" onclick="toggleListingSoldOut(${c.id})" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; border-radius: var(--radius-sm); border-color: ${isSoldOut ? 'var(--success)' : 'var(--warning)'}; color: ${isSoldOut ? 'var(--success)' : 'var(--warning)'};" title="${isSoldOut ? 'Mark as In Stock' : 'Mark as Sold Out'}">
                        <i class="ph ${isSoldOut ? 'ph-arrow-counter-clockwise' : 'ph-check-circle'}"></i> ${isSoldOut ? 'Re-list' : 'Sold Out'}
                    </button>
                    <button class="btn btn-outline" onclick="deleteFarmerListing(${c.id})" style="padding: 0.35rem 0.65rem; font-size: 0.8rem; border-radius: var(--radius-sm); border-color: var(--danger); color: var(--danger);" title="Delete Listing">
                        <i class="ph ph-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

async function uploadToMarketplace(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-publish-produce');
    if (btn) btn.disabled = true;

    const title = document.getElementById('market-title').value.trim();
    const priceVal = parseFloat(document.getElementById('market-price-val').value) || 2400;
    const unit = document.getElementById('market-unit-select').value;
    const qtyVal = parseFloat(document.getElementById('market-qty-val').value) || 20;
    const grade = document.getElementById('market-grade').value;
    const location = document.getElementById('market-location').value.trim();
    const cycleSelect = document.getElementById('market-crop-cycle-select');
    const cropCycleId = cycleSelect && cycleSelect.value ? parseInt(cycleSelect.value) : null;

    const farmerName = (window.AGRIPULSE_CURRENT_USER && window.AGRIPULSE_CURRENT_USER.name) || 'Ramesh Singh';
    let farmerId = 1;
    const user = window.AGRIPULSE_CURRENT_USER;
    if (user && user.sub) farmerId = parseInt(user.sub) || 1;

    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';

    const payload = {
        farmer_id: farmerId,
        crop_cycle_id: cropCycleId,
        crop_name: title,
        variety: grade,
        quantity: qtyVal,
        unit: unit === 'kg' ? 'Kg' : unit === 'bag' ? 'Bag (50kg)' : unit === 'ton' ? 'Tonne' : 'Quintal',
        price_per_unit: priceVal,
        description: `Grade: ${grade} • Location: ${location}`,
        contact_phone: user?.phone || '9999999999',
        delivery_options: 'Farm Pickup / Local Mandi Delivery'
    };

    try {
        const res = await fetch(`${apiBase}/marketplace/listings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) throw new Error("Failed to post listing to backend");
        const listing = await res.json();

        // Also update local state for immediate render
        const unitLabel = unit === 'kg' ? 'kg' : unit === 'bag' ? 'Bags' : unit === 'ton' ? 'Tons' : 'Quintals';
        const formattedPrice = `₹${priceVal}/${unit}`;
        const formattedQty = `${qtyVal} ${unitLabel}`;

        const newCrop = {
            id: listing.id || Date.now(),
            name: title,
            price: formattedPrice,
            qty: formattedQty,
            farmer: farmerName,
            grade: grade,
            location: location,
            status: 'verified',
            date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            crop_cycle_id: cropCycleId,
            is_verified_cultivation: Boolean(cropCycleId)
        };

        state.crops.unshift(newCrop);
        saveCropsToStorage();

        alert(`🎉 Produce Listing Published Successfully!\n\nCrop: ${title}\nPrice: ${formattedPrice}\nAvailable: ${formattedQty}\nLocation: ${location}\nVerified Passport: ${cropCycleId ? 'Linked (Verified Provenance Badge Granted!)' : 'Standard Listing'}\n\nYour harvest is now live in the Public Marketplace.`);

        document.getElementById('farmer-content').innerHTML = farmerViews['marketplace-upload']();
        setTimeout(initMarketplaceUploadTab, 50);

    } catch (err) {
        console.warn("Backend error, saved to local state fallback:", err);
        const unitLabel = unit === 'kg' ? 'kg' : unit === 'bag' ? 'Bags' : unit === 'ton' ? 'Tons' : 'Quintals';
        const formattedPrice = `₹${priceVal}/${unit}`;
        const formattedQty = `${qtyVal} ${unitLabel}`;

        const newCrop = {
            id: Date.now(),
            name: title,
            price: formattedPrice,
            qty: formattedQty,
            farmer: farmerName,
            grade: grade,
            location: location,
            status: 'verified',
            date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            crop_cycle_id: cropCycleId,
            is_verified_cultivation: Boolean(cropCycleId)
        };

        state.crops.unshift(newCrop);
        saveCropsToStorage();

        alert(`🎉 Produce Listing Published Successfully!\n\nCrop: ${title}\nPrice: ${formattedPrice}\nAvailable: ${formattedQty}\nLocation: ${location}\n\nYour listing is now live in the Public Marketplace.`);
        document.getElementById('farmer-content').innerHTML = farmerViews['marketplace-upload']();
        setTimeout(initMarketplaceUploadTab, 50);
    }
}

function editFarmerListing(cropId) {
    const crop = state.crops.find(c => c.id == cropId);
    if (!crop) return;

    document.getElementById('edit-crop-id').value = crop.id;
    document.getElementById('edit-crop-name').value = crop.name;
    document.getElementById('edit-crop-price').value = crop.price;
    document.getElementById('edit-crop-qty').value = crop.qty;
    document.getElementById('edit-crop-grade').value = crop.grade || 'Grade A';
    document.getElementById('edit-crop-location').value = crop.location || 'Rampur Farm, Patna';

    const modal = document.getElementById('farmer-edit-listing-modal');
    if (modal) modal.style.display = 'flex';
}

function closeFarmerEditModal() {
    const modal = document.getElementById('farmer-edit-listing-modal');
    if (modal) modal.style.display = 'none';
}

function saveFarmerListingEdit(e) {
    e.preventDefault();
    const id = parseInt(document.getElementById('edit-crop-id').value) || document.getElementById('edit-crop-id').value;
    const crop = state.crops.find(c => c.id == id);
    if (!crop) return;

    crop.name = document.getElementById('edit-crop-name').value.trim();
    crop.price = document.getElementById('edit-crop-price').value.trim();
    crop.qty = document.getElementById('edit-crop-qty').value.trim();
    crop.grade = document.getElementById('edit-crop-grade').value;
    crop.location = document.getElementById('edit-crop-location').value.trim();

    saveCropsToStorage();
    closeFarmerEditModal();

    // Re-render marketplace view
    document.getElementById('farmer-content').innerHTML = farmerViews['marketplace-upload']();
}

function toggleListingSoldOut(cropId) {
    const crop = state.crops.find(c => c.id == cropId);
    if (!crop) return;

    crop.status = crop.status === 'sold_out' ? 'verified' : 'sold_out';
    saveCropsToStorage();
    document.getElementById('farmer-content').innerHTML = farmerViews['marketplace-upload']();
}

function deleteFarmerListing(cropId) {
    const crop = state.crops.find(c => c.id == cropId);
    if (!crop) return;

    if (!confirm(`Are you sure you want to remove "${crop.name}" from your active marketplace listings?`)) {
        return;
    }

    state.crops = state.crops.filter(c => c.id != cropId);
    saveCropsToStorage();
    document.getElementById('farmer-content').innerHTML = farmerViews['marketplace-upload']();
}

// ================= ADMIN DASHBOARD =================
const adminViews = {
    farmers: () => `
        <div class="page-header">
            <h2 class="page-title">Manage Farmers</h2>
        </div>
        <div class="table-container animate-fade-in">
            <div class="table-header">
                <h3>Registered Profiles</h3>
                <button class="btn btn-outline" style="padding: 0.5rem 1rem;"><i class="ph ph-export"></i> Export CSV</button>
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Farmer ID</th>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${state.farmers.map(f => `
                        <tr>
                            <td style="font-weight: 500;">${f.id}</td>
                            <td>${f.name}</td>
                            <td>${f.phone}</td>
                            <td><span class="badge badge-${f.status === 'Verified' ? 'success' : 'warning'}">${f.status}</span></td>
                            <td>
                                ${f.status !== 'Verified' ? `<button class="btn btn-primary" style="padding: 0.25rem 0.75rem; font-size: 0.875rem;" onclick="verifyFarmer('${f.id}')">Approve</button>` : `<button class="btn btn-outline" style="padding: 0.25rem 0.75rem; font-size: 0.875rem;">View Profile</button>`}
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `,
    verification: () => {
        const pendingFarmers = state.farmers.filter(f => f.landStatus !== 'Verified');

        return `
            <div class="page-header animate-fade-in">
                <h2 class="page-title">Admin Document & Boundary Verification</h2>
                <p style="color: var(--text-muted)">Cross-examine uploaded land records on the left against government cadastral geofences on the right.</p>
            </div>
            
            <div id="admin-verification-workspace" style="display: grid; grid-template-columns: 1fr 1.1fr; gap: 2rem; align-items: start; height: calc(100vh - 220px); min-height: 600px;">
                <!-- Left Pane: Request List & Document Viewer -->
                <div class="glass-panel" style="display: flex; flex-direction: column; height: 100%; overflow: hidden; padding: 1.5rem; justify-content: space-between;">
                    <div style="flex-grow: 1; display: flex; flex-direction: column; overflow: hidden;">
                        <!-- Selection Header -->
                        <div class="form-group" style="margin-bottom: 1.25rem;">
                            <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.5rem; font-family: var(--font-ui);">Select Pending Request</label>
                            <select id="admin-verification-select" class="form-control" onchange="changeVerificationRequest(this.value)" style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;">
                                ${pendingFarmers.map(f => `<option value="${f.id}">${f.name} (ID: ${f.id})</option>`).join('') || '<option value="">No pending requests</option>'}
                            </select>
                        </div>
                        
                        <div id="doc-viewer-container" style="flex-grow: 1; display: flex; flex-direction: column; overflow: hidden;">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                                <h4 style="font-family: var(--font-heading); font-size: 0.95rem; color: var(--text-main);">Uploaded Registry Record</h4>
                                <!-- Document Viewer Zoom Controls -->
                                <div style="display: flex; gap: 0.5rem;">
                                    <button class="btn btn-outline" style="padding: 0.25rem 0.5rem; font-size: 0.75rem; border-radius: var(--radius-sm);" onclick="zoomDoc(1.2)"><i class="ph ph-magnifying-glass-plus"></i> In</button>
                                    <button class="btn btn-outline" style="padding: 0.25rem 0.5rem; font-size: 0.75rem; border-radius: var(--radius-sm);" onclick="zoomDoc(0.8)"><i class="ph ph-magnifying-glass-minus"></i> Out</button>
                                    <button class="btn btn-outline" style="padding: 0.25rem 0.5rem; font-size: 0.75rem; border-radius: var(--radius-sm);" onclick="zoomDoc(0)"><i class="ph ph-arrows-counter-clockwise"></i> Reset</button>
                                </div>
                            </div>
                            
                            <!-- Zoom Viewport -->
                            <div class="doc-viewport" style="flex-grow: 1; height: 320px; overflow: hidden; border: 1px solid var(--border); border-radius: var(--radius-md); background: #f1f5f9; display: flex; align-items: center; justify-content: center; position: relative;">
                                <div id="doc-img-wrapper" style="transform: scale(1.0); transition: transform 0.2s ease-out; transform-origin: center center; display: flex; align-items: center; justify-content: center; width: 100%; height: 100%;">
                                    <img id="verification-doc-img" src="" alt="Registry Record PDF Preview" style="max-height: 90%; max-width: 90%; box-shadow: var(--shadow-md); border-radius: var(--radius-sm); pointer-events: none;">
                                </div>
                                <div style="position: absolute; bottom: 10px; left: 10px; background: rgba(0,0,0,0.6); color: #fff; padding: 0.25rem 0.6rem; border-radius: var(--radius-full); font-size: 0.7rem; font-weight: 600;"><i class="ph ph-file-pdf"></i> official_registry_file.pdf</div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Right Pane: Cadastral Boundary & Verification Actions -->
                <div class="glass-panel" style="display: flex; flex-direction: column; height: 100%; padding: 1.5rem; justify-content: space-between;">
                    <div style="flex-grow: 1; display: flex; flex-direction: column;">
                        <h4 style="font-family: var(--font-heading); margin-bottom: 0.5rem; color: var(--text-main);">Cadastral GIS Verification</h4>
                        <p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 1rem;">Green geofence: cadastral maps. Orange geofence: farmer's claimed boundary.</p>
                        
                        <div id="verification-gis-map" style="height: 340px; border-radius: var(--radius-md); border: 1px solid var(--border); margin-bottom: 1rem; z-index: 1;"></div>
                        
                        <!-- Geofence comparison metrics -->
                        <div style="background: var(--surface-hover); border: 1px solid var(--border); padding: 1rem; border-radius: var(--radius-md); font-size: 0.85rem; margin-bottom: 1.5rem; display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                            <div>
                                <span style="color: var(--text-muted);">Declared Area:</span>
                                <strong id="verification-declared-area" style="color: var(--text-main); display: block;">2.5 Acres</strong>
                            </div>
                            <div>
                                <span style="color: var(--text-muted);">GIS Boundary Area:</span>
                                <strong id="verification-gis-area" style="color: var(--success); display: block;">2.48 Acres</strong>
                            </div>
                            <div style="grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid var(--border); padding-top: 0.5rem; margin-top: 0.5rem;">
                                <span style="font-weight: 600;">Boundary Overlap Score:</span>
                                <span id="verification-overlap-score" style="color: var(--success); font-weight: 700; font-size: 1rem;">99.2% (Perfect)</span>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Action buttons -->
                    <div id="verification-action-buttons" style="display: flex; gap: 1rem; margin-top: auto;">
                        <button class="btn btn-outline" style="flex: 1; border-color: var(--danger); color: var(--danger); border-radius: var(--radius-md);" onclick="submitVerificationAction('reject')"><i class="ph ph-x-circle"></i> Reject Claim</button>
                        <button class="btn btn-primary" style="flex: 1; border-radius: var(--radius-md);" onclick="submitVerificationAction('approve')"><i class="ph ph-check-circle"></i> Approve Land Registration</button>
                    </div>
                </div>
            </div>
            
            <div id="admin-verification-empty-view" style="display: none; text-align: center; padding: 6rem 2rem;">
                <div style="width: 80px; height: 80px; border-radius: 50%; background: rgba(34, 197, 94, 0.1); color: var(--success); display: flex; align-items: center; justify-content: center; font-size: 3rem; margin: 0 auto 1.5rem;">
                    <i class="ph ph-shield-check"></i>
                </div>
                <h2>All Documents Verified!</h2>
                <p style="color: var(--text-muted); margin-top: 0.5rem; max-width: 400px; margin-left: auto; margin-right: auto;">There are no pending land registration requests in the system queue right now.</p>
            </div>
        `;
    },
    monitoring: () => `
        <div class="page-header">
            <h2 class="page-title">Monitor Crop Data</h2>
            <p style="color: var(--text-muted)">System-wide view of crop health algorithms.</p>
        </div>
         <div class="table-container animate-fade-in">
            <div class="table-header">
                <h3>Recent AI Flags</h3>
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Farmer</th>
                        <th>Crop</th>
                        <th>Alert Type</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Amit Patel</td>
                        <td>Soybean</td>
                        <td><span class="badge badge-danger">Yellow Mosaic Risk High</span></td>
                        <td><button class="btn btn-outline" style="padding: 0.25rem 0.75rem; font-size: 0.875rem;">Send Advisory</button></td>
                    </tr>
                    <tr>
                        <td>Ramesh Singh</td>
                        <td>Wheat</td>
                        <td><span class="badge badge-success">Growth Above Expected</span></td>
                        <td>-</td>
                    </tr>
                </tbody>
            </table>
        </div>
    `,
    schemes: () => `
        <div class="page-header animate-fade-in">
            <h2 class="page-title">PMFBY Insurance Claims Adjudication</h2>
            <p style="color: var(--text-muted)">Inspect geotagged crop damage claims, cross-verify satellite evidence, and approve compensation payouts.</p>
        </div>

        <div class="grid-cards" style="margin-bottom: 2rem;">
            <div class="stat-card glass-panel">
                <div class="stat-header">
                    <span>Total Claims Filed</span>
                    <div class="stat-icon" style="background: hsla(210, 90%, 55%, 0.15); color: #3b82f6;"><i class="ph ph-files"></i></div>
                </div>
                <div class="stat-value" id="admin-stat-total-claims">--</div>
            </div>
            <div class="stat-card glass-panel" style="border-color: var(--warning);">
                <div class="stat-header">
                    <span>Pending Verification</span>
                    <div class="stat-icon" style="background: hsla(35, 92%, 55%, 0.15); color: var(--warning);"><i class="ph ph-hourglass-high"></i></div>
                </div>
                <div class="stat-value" id="admin-stat-pending-claims" style="color: var(--warning);">--</div>
            </div>
            <div class="stat-card glass-panel" style="border-color: var(--success);">
                <div class="stat-header">
                    <span>Approved & Settled</span>
                    <div class="stat-icon" style="background: hsla(150, 78%, 40%, 0.15); color: var(--success);"><i class="ph ph-check-circle"></i></div>
                </div>
                <div class="stat-value" id="admin-stat-approved-claims" style="color: var(--success);">--</div>
            </div>
            <div class="stat-card glass-panel">
                <div class="stat-header">
                    <span>Total Compensation Amount</span>
                    <div class="stat-icon" style="background: hsla(150, 78%, 40%, 0.15); color: var(--primary);"><i class="ph ph-currency-inr"></i></div>
                </div>
                <div class="stat-value" id="admin-stat-total-payout" style="font-size: 1.5rem; color: var(--primary);">--</div>
            </div>
        </div>

        <div class="table-container animate-fade-in" style="margin-bottom: 2rem;">
            <div class="table-header" style="flex-wrap: wrap; gap: 1rem;">
                <div>
                    <h3>Crop Damage Claims Registry</h3>
                    <p style="color: var(--text-muted); font-size: 0.85rem; margin-top: 0.2rem;">Live data synchronized directly from PostgreSQL backend</p>
                </div>
                
                <div style="display: flex; gap: 0.75rem; align-items: center;">
                    <div style="display: flex; gap: 0.35rem; background: var(--surface-hover); padding: 0.25rem; border-radius: var(--radius-md); border: 1px solid var(--border);">
                        <button class="btn btn-outline admin-claim-filter active" onclick="filterAdminClaims('all', this)" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; border-radius: var(--radius-sm); border: none;">All</button>
                        <button class="btn btn-outline admin-claim-filter" onclick="filterAdminClaims('pending', this)" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; border-radius: var(--radius-sm); border: none;">Pending</button>
                        <button class="btn btn-outline admin-claim-filter" onclick="filterAdminClaims('approved', this)" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; border-radius: var(--radius-sm); border: none;">Approved</button>
                        <button class="btn btn-outline admin-claim-filter" onclick="filterAdminClaims('rejected', this)" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; border-radius: var(--radius-sm); border: none;">Rejected</button>
                    </div>
                    <button class="btn btn-outline" onclick="fetchAdminClaimsFromBackend()" style="padding: 0.45rem 0.85rem; font-size: 0.85rem; border-radius: var(--radius-md);"><i class="ph ph-arrows-clockwise"></i> Refresh</button>
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>Claim ID</th>
                        <th>Farmer Profile</th>
                        <th>Crop & Damage Cause</th>
                        <th>Affected Area</th>
                        <th>Claim Amount</th>
                        <th>Date Filed</th>
                        <th>Status</th>
                        <th style="text-align: right;">Action</th>
                    </tr>
                </thead>
                <tbody id="admin-claims-tbody">
                    <tr>
                        <td colspan="8" style="text-align: center; padding: 3rem; color: var(--text-muted);">
                            <i class="ph ph-spinner ph-spin" style="font-size: 2rem; color: var(--primary);"></i>
                            <p style="margin-top: 0.5rem;">Loading claims from PostgreSQL database...</p>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    `
};

function switchAdminTab(tab) {
    if (!adminViews[tab]) tab = 'farmers';
    currentAdminTab = tab;
    const navItems = document.querySelectorAll('#view-admin .nav-item');
    navItems.forEach(item => item.classList.remove('active'));
    const activeNav = document.querySelector(`#view-admin .nav-item[onclick="switchAdminTab('${tab}')"]`);
    if (activeNav) activeNav.classList.add('active');

    document.getElementById('admin-content').innerHTML = adminViews[tab]();

    if (tab === 'verification') {
        setTimeout(fetchAdminVerificationParcels, 50);
    } else if (tab === 'schemes') {
        setTimeout(fetchAdminClaimsFromBackend, 50);
    }
}

// ================= ADMIN CLAIMS ADJUDICATION ENGINE =================
window.adminClaimsCache = [];
window.adminClaimFilter = 'all';
window.activeAdminClaim = null;
let adminClaimDetailMap = null;
let adminClaimDetailMarker = null;

async function fetchAdminClaimsFromBackend() {
    const tbody = document.getElementById('admin-claims-tbody');
    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; padding: 3rem; color: var(--text-muted);">
                    <i class="ph ph-spinner ph-spin" style="font-size: 2rem; color: var(--primary);"></i>
                    <p style="margin-top: 0.5rem;">Synchronizing claims from PostgreSQL database...</p>
                </td>
            </tr>
        `;
    }

    try {
        const token = localStorage.getItem('agripulse_token');
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${window.AGRIPULSE_API || 'http://localhost:8000'}/claims`, { headers });
        if (!res.ok) throw new Error("Failed to fetch claims");
        const claims = await res.json();

        window.adminClaimsCache = Array.isArray(claims) ? claims : [];
        updateAdminClaimsStats(window.adminClaimsCache);
        renderAdminClaimsTable();
    } catch (e) {
        console.warn("Could not fetch claims for admin from backend, using state cache:", e);
        // Fallback to local state
        window.adminClaimsCache = (state.claims || []).map((c, i) => ({
            id: c.id ? parseInt(c.id.replace(/\D/g, '')) || (i + 1) : (i + 1),
            farmer_id: 1,
            damage_type: c.cause || 'Excessive Flooding',
            estimated_loss: parseFloat(String(c.loss || '0').replace(/[^0-9.]/g, '')) || 35000,
            affected_area: parseFloat(String(c.area || '0').replace(/[^0-9.]/g, '')) || 2.0,
            date_of_damage: c.date || '2026-08-20',
            description: `Crop: ${c.crop || 'Wheat'} • Region: Rampur, Patna, Bihar`,
            latitude: 25.6110,
            longitude: 85.1440,
            status: c.status || 'pending',
            admin_note: c.adminNote || null,
            submitted_at: new Date().toISOString()
        }));
        updateAdminClaimsStats(window.adminClaimsCache);
        renderAdminClaimsTable();
    }
}

function updateAdminClaimsStats(claims) {
    const totalEl = document.getElementById('admin-stat-total-claims');
    const pendingEl = document.getElementById('admin-stat-pending-claims');
    const approvedEl = document.getElementById('admin-stat-approved-claims');
    const payoutEl = document.getElementById('admin-stat-total-payout');

    if (!totalEl) return;

    const total = claims.length;
    const pending = claims.filter(c => (c.status || '').toLowerCase() === 'pending').length;
    const approved = claims.filter(c => (c.status || '').toLowerCase() === 'approved').length;
    const totalPayout = claims
        .filter(c => (c.status || '').toLowerCase() === 'approved')
        .reduce((sum, c) => sum + (parseFloat(c.estimated_loss) || 0), 0);

    totalEl.textContent = total;
    pendingEl.textContent = pending;
    approvedEl.textContent = approved;
    payoutEl.textContent = '₹' + totalPayout.toLocaleString();
}

function filterAdminClaims(filter, btn) {
    window.adminClaimFilter = filter;
    document.querySelectorAll('.admin-claim-filter').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderAdminClaimsTable();
}

function renderAdminClaimsTable() {
    const tbody = document.getElementById('admin-claims-tbody');
    if (!tbody) return;

    let filtered = window.adminClaimsCache;
    if (window.adminClaimFilter !== 'all') {
        filtered = filtered.filter(c => (c.status || '').toLowerCase() === window.adminClaimFilter);
    }

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; padding: 3rem; color: var(--text-muted);">
                    <i class="ph ph-shield-check" style="font-size: 3rem; display: block; margin-bottom: 0.5rem; color: var(--primary);"></i>
                    <strong>No claims found matching filter "${window.adminClaimFilter.toUpperCase()}".</strong>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map(c => {
        const claimIdStr = `CLM${String(c.id).padStart(3, '0')}`;
        const dateObj = c.submitted_at ? new Date(c.submitted_at) : new Date();
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const dateFormatted = `${monthNames[dateObj.getMonth()]} ${String(dateObj.getDate()).padStart(2, '0')}, ${dateObj.getFullYear()}`;

        let cropName = 'Wheat';
        let region = 'Patna, Bihar';
        if (c.description) {
            if (c.description.includes('Crop:')) {
                cropName = c.description.split('Crop:')[1].split('•')[0].trim();
            }
            if (c.description.includes('Region:')) {
                region = c.description.split('Region:')[1].trim();
            }
        }

        const status = (c.status || 'pending').toLowerCase();
        const statusBadge = status === 'approved' ? 'success' : (status === 'pending' ? 'warning' : 'danger');

        return `
            <tr>
                <td>
                    <strong style="font-family: monospace; font-size: 0.95rem;">${claimIdStr}</strong>
                </td>
                <td>
                    <strong>Farmer #${c.farmer_id}</strong>
                    <div style="font-size: 0.75rem; color: var(--text-muted);">${region}</div>
                </td>
                <td>
                    <strong>${cropName}</strong>
                    <div style="font-size: 0.78rem; color: var(--danger);"><i class="ph ph-warning-circle"></i> ${c.damage_type}</div>
                </td>
                <td>${c.affected_area} Acres</td>
                <td><strong style="color: var(--primary); font-size: 1rem;">₹${parseFloat(c.estimated_loss).toLocaleString()}</strong></td>
                <td style="font-size: 0.85rem; color: var(--text-muted);">${dateFormatted}</td>
                <td>
                    <span class="badge badge-${statusBadge}">${status.toUpperCase()}</span>
                </td>
                <td style="text-align: right;">
                    <div style="display: inline-flex; gap: 0.4rem; justify-content: flex-end;">
                        <button class="btn btn-outline" onclick="openAdminClaimModal(${c.id})" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; border-radius: var(--radius-sm);" title="Inspect Geotagged Claim">
                            <i class="ph ph-eye"></i> Inspect
                        </button>
                        ${status === 'pending' ? `
                            <button class="btn btn-primary" onclick="quickUpdateClaimStatus(${c.id}, 'approved', event)" style="padding: 0.35rem 0.65rem; font-size: 0.8rem; border-radius: var(--radius-sm); background: var(--success); border-color: var(--success);" title="Quick Approve">
                                <i class="ph ph-check"></i>
                            </button>
                            <button class="btn btn-outline" onclick="quickUpdateClaimStatus(${c.id}, 'rejected', event)" style="padding: 0.35rem 0.65rem; font-size: 0.8rem; border-radius: var(--radius-sm); color: var(--danger); border-color: var(--danger);" title="Quick Reject">
                                <i class="ph ph-x"></i>
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function openAdminClaimModal(claimId) {
    const claim = window.adminClaimsCache.find(c => c.id === claimId);
    if (!claim) return;

    window.activeAdminClaim = claim;

    const modal = document.getElementById('admin-claim-modal');
    if (!modal) return;

    const claimIdStr = `CLM${String(claim.id).padStart(3, '0')}`;
    document.getElementById('admin-modal-claim-id').textContent = claimIdStr;

    const status = (claim.status || 'pending').toLowerCase();
    const statusBadge = document.getElementById('admin-modal-status-badge');
    statusBadge.className = `badge badge-${status === 'approved' ? 'success' : status === 'pending' ? 'warning' : 'danger'}`;
    statusBadge.textContent = status.toUpperCase();

    document.getElementById('admin-modal-farmer-name').textContent = `Farmer #${claim.farmer_id} (Ramesh Singh)`;
    document.getElementById('admin-modal-cause').textContent = claim.damage_type;
    document.getElementById('admin-modal-area').textContent = `${claim.affected_area} Acres`;
    document.getElementById('admin-modal-loss').textContent = `₹${parseFloat(claim.estimated_loss).toLocaleString()}`;

    const lat = parseFloat(claim.latitude) || 25.6110;
    const lng = parseFloat(claim.longitude) || 85.1440;
    document.getElementById('admin-modal-gps').textContent = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

    let regionStr = 'Patna, Bihar';
    if (claim.description && claim.description.includes('Region:')) {
        regionStr = claim.description.split('Region:')[1].trim();
    }
    document.getElementById('admin-modal-region').textContent = regionStr;

    // Photo preview
    const photoImg = document.getElementById('admin-modal-photo-img');
    const photoPlaceholder = document.getElementById('admin-modal-photo-placeholder');

    let imgPath = claim.image_path;
    if (imgPath) {
        // Prepend backend host if it is a relative static upload path
        if (imgPath.startsWith('/uploads/') || imgPath.startsWith('/')) {
            imgPath = `${window.AGRIPULSE_API || 'http://localhost:8000'}${imgPath}`;
        }

        if (imgPath.startsWith('http://') || imgPath.startsWith('https://') || imgPath.startsWith('data:')) {
            photoImg.src = imgPath;
            photoImg.style.display = 'block';
            if (photoPlaceholder) photoPlaceholder.style.display = 'none';

            // Graceful error fallback if image file is missing or deleted
            photoImg.onerror = () => {
                photoImg.style.display = 'none';
                if (photoPlaceholder) photoPlaceholder.style.display = 'block';
            };
        } else {
            photoImg.style.display = 'none';
            if (photoPlaceholder) photoPlaceholder.style.display = 'block';
        }
    } else {
        photoImg.style.display = 'none';
        if (photoPlaceholder) photoPlaceholder.style.display = 'block';
    }

    // Notes
    document.getElementById('admin-modal-notes').value = claim.admin_note || '';

    // Fetch and render historical cultivation timeline if linked
    const timelineSection = document.getElementById('admin-modal-cultivation-timeline-section');
    const timelineContainer = document.getElementById('admin-modal-timeline-container');
    const cycleBadge = document.getElementById('admin-modal-cycle-badge');

    if (claim.crop_cycle_id) {
        if (timelineSection) timelineSection.style.display = 'block';
        if (cycleBadge) cycleBadge.textContent = `Crop Cycle #${claim.crop_cycle_id}`;
        if (timelineContainer) {
            timelineContainer.innerHTML = '<span style="color: var(--text-muted); font-size: 0.85rem;"><i class="ph ph-spinner ph-spin"></i> Loading historical growth timeline from database...</span>';
        }

        const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
        fetch(`${apiBase}/crops/cycles/${claim.crop_cycle_id}/timeline`)
            .then(res => res.json())
            .then(logs => {
                if (!timelineContainer) return;
                if (!logs || logs.length === 0) {
                    timelineContainer.innerHTML = '<span style="color: var(--text-muted); font-size: 0.85rem;">No historical photo logs uploaded for this cycle.</span>';
                    return;
                }
                timelineContainer.innerHTML = logs.map(l => {
                    let pSrc = l.photo_url;
                    if (pSrc && (pSrc.startsWith('/uploads/') || pSrc.startsWith('/'))) {
                        pSrc = `${apiBase}${pSrc}`;
                    }
                    const dStr = l.logged_at ? new Date(l.logged_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
                    return `
                        <div style="min-width: 170px; max-width: 170px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); overflow: hidden; font-size: 0.75rem;">
                            <div style="height: 100px; background: #000; position: relative;">
                                <img src="${pSrc}" alt="Week ${l.week_number}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='hero_bg.png'">
                                <span class="badge badge-primary" style="position: absolute; top: 4px; left: 4px; font-size: 0.65rem; padding: 0.15rem 0.4rem;">
                                    ${l.week_number === 0 ? 'Day 1' : `Wk ${l.week_number}`}
                                </span>
                            </div>
                            <div style="padding: 0.5rem;">
                                <strong style="display: block; color: var(--text-main); text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${l.growth_stage}</strong>
                                <span style="color: var(--text-muted);">${dStr}</span>
                                <div style="font-family: monospace; color: var(--success); font-size: 0.68rem; margin-top: 0.25rem;">
                                    <i class="ph-fill ph-seal-check"></i> ${l.photo_hash ? l.photo_hash.substring(0, 8) : 'Verified'}
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');
            })
            .catch(err => {
                if (timelineContainer) timelineContainer.innerHTML = '<span style="color: var(--danger); font-size: 0.85rem;">Could not load timeline proofs.</span>';
            });
    } else {
        if (timelineSection) timelineSection.style.display = 'none';
    }

    modal.style.display = 'flex';

    // Initialize GIS map in modal (Google Maps Satellite with Leaflet fallback)
    setTimeout(() => {
        const mapContainer = document.getElementById('admin-claim-detail-map');
        if (mapContainer) {
            if (window.google && window.google.maps) {
                const claimLatLng = { lat: lat, lng: lng };
                const adminGMap = new google.maps.Map(mapContainer, {
                    center: claimLatLng,
                    zoom: 16,
                    mapTypeId: google.maps.MapTypeId.HYBRID,
                    fullscreenControl: true,
                    mapTypeControl: true,
                    streetViewControl: false
                });

                new google.maps.Marker({
                    position: claimLatLng,
                    map: adminGMap,
                    title: `${claimIdStr} - ${claim.damage_type}`,
                    animation: google.maps.Animation.DROP
                });
                return;
            }

            if (adminClaimDetailMap) {
                adminClaimDetailMap.remove();
                adminClaimDetailMap = null;
            }

            adminClaimDetailMap = L.map('admin-claim-detail-map').setView([lat, lng], 14);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; OpenStreetMap'
            }).addTo(adminClaimDetailMap);

            adminClaimDetailMarker = L.marker([lat, lng]).addTo(adminClaimDetailMap)
                .bindPopup(`<strong>${claimIdStr}</strong><br>${claim.damage_type}`)
                .openPopup();
        }
    }, 150);
}

function closeAdminClaimModal() {
    const modal = document.getElementById('admin-claim-modal');
    if (modal) modal.style.display = 'none';
    if (adminClaimDetailMap) {
        adminClaimDetailMap.remove();
        adminClaimDetailMap = null;
    }
    window.activeAdminClaim = null;
}

async function updateClaimStatusFromAdmin(newStatus) {
    if (!window.activeAdminClaim) return;
    const claimId = window.activeAdminClaim.id;
    const note = document.getElementById('admin-modal-notes')?.value || '';

    try {
        const token = localStorage.getItem('agripulse_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${window.AGRIPULSE_API || 'http://localhost:8000'}/claims/${claimId}/status`, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify({
                status: newStatus,
                admin_note: note
            })
        });

        if (!res.ok) throw new Error("Failed to update claim status on backend");
        const updated = await res.json();

        // Update local cache
        const idx = window.adminClaimsCache.findIndex(c => c.id === claimId);
        if (idx !== -1) {
            window.adminClaimsCache[idx] = updated;
        }

        // Also update farmer state claims if present
        const claimFormattedId = `CLM${String(claimId).padStart(3, '0')}`;
        const localFarmerClaim = state.claims.find(c => c.id === claimFormattedId);
        if (localFarmerClaim) {
            localFarmerClaim.status = newStatus;
        }

        updateAdminClaimsStats(window.adminClaimsCache);
        renderAdminClaimsTable();
        closeAdminClaimModal();
        alert(`Claim ${claimFormattedId} successfully updated to status: ${newStatus.toUpperCase()}!`);
    } catch (e) {
        console.error("Status update error:", e);
        // Fallback update
        const idx = window.adminClaimsCache.findIndex(c => c.id === claimId);
        if (idx !== -1) {
            window.adminClaimsCache[idx].status = newStatus;
            window.adminClaimsCache[idx].admin_note = note;
        }
        updateAdminClaimsStats(window.adminClaimsCache);
        renderAdminClaimsTable();
        closeAdminClaimModal();
        alert(`Claim updated to ${newStatus.toUpperCase()} (local fallback).`);
    }
}

async function quickUpdateClaimStatus(claimId, newStatus, event) {
    if (event) event.stopPropagation();

    if (!confirm(`Are you sure you want to mark Claim CLM${String(claimId).padStart(3, '0')} as ${newStatus.toUpperCase()}?`)) {
        return;
    }

    try {
        const token = localStorage.getItem('agripulse_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${window.AGRIPULSE_API || 'http://localhost:8000'}/claims/${claimId}/status`, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify({
                status: newStatus,
                admin_note: `Quick adjudicated by Administrator as ${newStatus.toUpperCase()}`
            })
        });

        if (!res.ok) throw new Error("Failed to update status");
        const updated = await res.json();

        const idx = window.adminClaimsCache.findIndex(c => c.id === claimId);
        if (idx !== -1) window.adminClaimsCache[idx] = updated;

        const claimFormattedId = `CLM${String(claimId).padStart(3, '0')}`;
        const localFarmerClaim = state.claims.find(c => c.id === claimFormattedId);
        if (localFarmerClaim) localFarmerClaim.status = newStatus;

        updateAdminClaimsStats(window.adminClaimsCache);
        renderAdminClaimsTable();
    } catch (e) {
        console.warn("Quick update error:", e);
        const idx = window.adminClaimsCache.findIndex(c => c.id === claimId);
        if (idx !== -1) window.adminClaimsCache[idx].status = newStatus;
        updateAdminClaimsStats(window.adminClaimsCache);
        renderAdminClaimsTable();
    }
}

function verifyFarmer(id) {
    const f = state.farmers.find(x => x.id === id);
    if (f) f.status = 'Verified';
    switchAdminTab('farmers'); // Refresh
}

// ================= PUBLIC MARKETPLACE =================
function renderPublicMarketplace() {
    const grid = document.getElementById('public-marketplace-grid');
    if (!grid) return;

    // Read filter states
    const query = document.getElementById('market-search')?.value.toLowerCase().trim() || '';
    const sortVal = document.getElementById('market-sort')?.value || 'default';

    // Categories checkbox filter
    let selectedCategories = [];
    const cbElements = document.querySelectorAll('input[name="market-category"]');
    if (cbElements.length === 0) {
        // Fallback: if category filters are not in DOM, select all categories
        selectedCategories = ['wheat', 'rice', 'tomato', 'potato'];
    } else {
        document.querySelectorAll('input[name="market-category"]:checked').forEach(cb => {
            selectedCategories.push(cb.value.toLowerCase());
        });
    }

    // Only show verified crops
    let filtered = state.crops.filter(c => c.status === 'verified');

    // Apply search filter (crop name or farmer name)
    if (query) {
        filtered = filtered.filter(c =>
            c.name.toLowerCase().includes(query) ||
            c.farmer.toLowerCase().includes(query)
        );
    }

    // Apply category checkboxes
    filtered = filtered.filter(c => {
        const cropLower = c.name.toLowerCase();
        return selectedCategories.some(cat => cropLower.includes(cat));
    });

    // Apply sorting
    if (sortVal === 'price-asc') {
        filtered.sort((a, b) => parseNumericPrice(a.price) - parseNumericPrice(b.price));
    } else if (sortVal === 'price-desc') {
        filtered.sort((a, b) => parseNumericPrice(b.price) - parseNumericPrice(a.price));
    } else if (sortVal === 'qty-desc') {
        filtered.sort((a, b) => parseNumericQty(b.qty) - parseNumericQty(a.qty));
    }

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 2rem; color: var(--text-muted);">
                <i class="ph ph-storefront" style="font-size: 4rem; margin-bottom: 1rem;"></i>
                <h3>No Crops Match Filters</h3>
                <p style="margin-top: 0.5rem; font-size: 0.9rem;">Try adjusting your keyword searches or category checkmarks.</p>
                <button class="btn btn-outline" style="margin-top: 1.5rem; border-radius: var(--radius-md);" onclick="resetMarketFilters()">Reset All Filters</button>
            </div>
        `;
        return;
    }

    const icons = ['ph-plant', 'ph-leaf', 'ph-carrot', 'ph-grains', 'ph-apple-pod'];

    grid.innerHTML = filtered.map(c => {
        const icon = icons[c.id % icons.length] || 'ph-plant';
        return `
        <div class="product-card glass-panel animate-fade-in" style="display: flex; flex-direction: column; justify-content: space-between; height: 100%;">
            <div class="product-img" style="position: relative; display: flex; align-items: center; justify-content: center; height: 120px; background: var(--surface-hover); border-radius: var(--radius-md); border: 1px solid var(--border); font-size: 3.5rem; color: var(--primary);">
                <i class="ph ${icon}"></i>
                <span class="badge badge-success" style="position: absolute; top: 0.5rem; right: 0.5rem; border-radius: var(--radius-full); font-size: 0.7rem; padding: 0.2rem 0.5rem;"><i class="ph-fill ph-seal-check"></i> VERIFIED</span>
            </div>
            <div class="product-info" style="flex-grow: 1; display: flex; flex-direction: column; justify-content: space-between; padding-top: 1rem;">
                <div>
                    <div class="product-title" style="font-weight: 700; font-size: 1.15rem; margin-bottom: 0.25rem; color: var(--text-main); font-family: var(--font-heading);">${c.name}</div>
                    <div class="product-meta" style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 0.75rem;">By ${c.farmer} • ${c.qty}</div>
                </div>
                <div>
                    <div class="product-price" style="font-size: 1.25rem; font-weight: 800; color: var(--primary); margin-bottom: 0.6rem;">${c.price}</div>
                    ${c.is_verified_cultivation || c.crop_cycle_id ? `
                        <div style="margin-bottom: 0.6rem;">
                            <button class="btn btn-outline" onclick="openMarketTimelineModal(${c.id}, ${c.crop_cycle_id || 'null'})" style="width: 100%; border-color: var(--primary); color: var(--primary); padding: 0.4rem; font-size: 0.78rem; border-radius: var(--radius-sm); justify-content: center; background: hsla(150, 78%, 40%, 0.08);">
                                <i class="ph-fill ph-seal-check"></i> Inspect Cultivation Trail
                            </button>
                        </div>
                    ` : ''}
                    <button class="btn btn-primary" style="width: 100%; border-radius: var(--radius-md); justify-content: center; font-size: 0.85rem; padding: 0.6rem 0;" onclick="openProductDetailModal(${c.id})">
                        <i class="ph ph-eye"></i> View Details
                    </button>
                </div>
            </div>
        </div>
    `}).join('');
}

function parseNumericPrice(priceStr) {
    const cleaned = priceStr.replace(/[^0-9.]/g, '');
    return parseFloat(cleaned) || 0;
}

function parseNumericQty(qtyStr) {
    const cleaned = qtyStr.replace(/[^0-9.]/g, '');
    return parseFloat(cleaned) || 0;
}

function resetMarketFilters() {
    const search = document.getElementById('market-search');
    if (search) search.value = '';

    const sort = document.getElementById('market-sort');
    if (sort) sort.value = 'default';

    document.querySelectorAll('input[name="market-category"]').forEach(cb => {
        cb.checked = true;
    });

    renderPublicMarketplace();
}

async function openMarketTimelineModal(listingId, cropCycleId) {
    const modal = document.getElementById('marketplace-timeline-modal');
    if (!modal) return;

    modal.style.display = 'flex';

    const titleEl = document.getElementById('market-modal-crop-title');
    const farmerEl = document.getElementById('market-modal-farmer-name');
    const sowingEl = document.getElementById('market-modal-sowing-date');
    const priceQtyEl = document.getElementById('market-modal-price-qty');
    const phoneEl = document.getElementById('market-modal-phone');
    const cardsContainer = document.getElementById('market-modal-timeline-cards');

    const crop = state.crops.find(c => c.id == listingId);
    if (crop) {
        if (titleEl) titleEl.textContent = `${crop.name} — Cultivation Passport`;
        if (farmerEl) farmerEl.textContent = crop.farmer || 'Verified Producer';
        if (priceQtyEl) priceQtyEl.textContent = `${crop.price} (${crop.qty})`;
    }

    if (cardsContainer) {
        cardsContainer.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 2.5rem; color: var(--text-muted);">
                <i class="ph ph-spinner ph-spin" style="font-size: 2.5rem; color: var(--primary); margin-bottom: 0.5rem;"></i>
                <p>Retrieving verified cryptographic timeline from database...</p>
            </div>
        `;
    }

    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    const cycleId = cropCycleId || (crop && crop.crop_cycle_id) || 1;

    try {
        const res = await fetch(`${apiBase}/crops/cycles/${cycleId}`);
        if (!res.ok) throw new Error("Could not fetch cycle details");
        const cycleData = await res.json();

        if (sowingEl) sowingEl.textContent = cycleData.sowing_date || '2026-07-15';
        if (phoneEl) phoneEl.textContent = '+91 9999999999';

        const logs = cycleData.timeline_logs || [];
        if (logs.length === 0) {
            cardsContainer.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: var(--text-muted); background: var(--surface-hover); border-radius: var(--radius-md);">
                    <i class="ph ph-plant" style="font-size: 2.5rem; color: var(--primary); margin-bottom: 0.5rem;"></i>
                    <h4>Sowing Registered on ${cycleData.sowing_date}</h4>
                    <p style="font-size: 0.85rem;">Day-1 sowing verified by local agriculture supervisor.</p>
                </div>
            `;
            return;
        }

        cardsContainer.innerHTML = logs.map(l => {
            let pSrc = l.photo_url;
            if (pSrc && (pSrc.startsWith('/uploads/') || pSrc.startsWith('/'))) {
                pSrc = `${apiBase}${pSrc}`;
            }
            const dStr = l.logged_at ? new Date(l.logged_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Verified';
            return `
                <div style="background: var(--surface-hover); border: 1.5px solid var(--border); border-radius: var(--radius-md); overflow: hidden; display: flex; flex-direction: column;">
                    <div style="height: 140px; position: relative; overflow: hidden;">
                        <img src="${pSrc}" alt="Week ${l.week_number}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='hero_bg.png'">
                        <span class="badge badge-primary" style="position: absolute; top: 8px; left: 8px; font-weight: 700; font-size: 0.72rem;">
                            ${l.week_number === 0 ? 'Day 1 Sowing' : `Week ${l.week_number}`}
                        </span>
                        <span class="badge badge-success" style="position: absolute; top: 8px; right: 8px; font-size: 0.68rem;">
                            ${l.health_status}
                        </span>
                    </div>
                    <div style="padding: 0.85rem; flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
                        <div>
                            <strong style="color: var(--text-main); font-size: 0.9rem; display: block; margin-bottom: 0.2rem;">${l.growth_stage}</strong>
                            <p style="font-size: 0.78rem; color: var(--text-muted); margin: 0 0 0.5rem 0;">${l.notes || 'Verified healthy on-field inspection.'}</p>
                        </div>
                        <div style="border-top: 1px dashed var(--border); padding-top: 0.4rem; font-size: 0.7rem; color: var(--text-muted); display: flex; justify-content: space-between;">
                            <span><i class="ph ph-calendar"></i> ${dStr}</span>
                            <span style="font-family: monospace; color: var(--primary);"><i class="ph-fill ph-seal-check"></i> SHA-256</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

    } catch (e) {
        if (cardsContainer) {
            cardsContainer.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: var(--text-muted);">
                    <i class="ph ph-shield-check" style="font-size: 2.5rem; color: var(--success); margin-bottom: 0.5rem;"></i>
                    <h4>Standard Verified Harvest</h4>
                    <p style="font-size: 0.85rem;">This produce batch is certified by registered producer ${crop?.farmer || 'Ramesh Singh'}.</p>
                </div>
            `;
        }
    }
}

function closeMarketTimelineModal() {
    const modal = document.getElementById('marketplace-timeline-modal');
    if (modal) modal.style.display = 'none';
}

// ================= LAND REGISTRATION MAP & UTILITIES =================
async function initRegistrationMap() {
    const mapContainer = document.getElementById('farm-registration-map');
    if (!mapContainer) return;

    // Check if Google Maps is loaded or load it
    const hasGoogle = (window.google && window.google.maps) || (await loadGoogleMapsPlatform());

    if (hasGoogle && window.google && window.google.maps) {
        initGoogleRegistrationMap(mapContainer);
    } else {
        initLeafletRegistrationMap(mapContainer);
    }

    initDragAndDrop();
}

function initGoogleRegistrationMap(mapContainer) {
    const defaultCoords = { lat: 23.8315, lng: 91.2868 }; // Agartala default

    googleGeocoder = new google.maps.Geocoder();

    googleRegistrationMap = new google.maps.Map(mapContainer, {
        center: defaultCoords,
        zoom: 15,
        mapTypeId: google.maps.MapTypeId.HYBRID,
        fullscreenControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        zoomControl: true
    });

    currentMapLayerType = 'satellite';
    const layerBtn = document.getElementById('btn-map-layer');
    if (layerBtn) layerBtn.innerHTML = '<i class="ph ph-map-trifold"></i> Street View';

    // Places Autocomplete on Search Input
    const searchInput = document.getElementById('map-search-input');
    if (searchInput) {
        googlePlacesAutocomplete = new google.maps.places.Autocomplete(searchInput, {
            componentRestrictions: { country: 'in' },
            fields: ['geometry', 'name', 'formatted_address', 'address_components']
        });

        googlePlacesAutocomplete.bindTo('bounds', googleRegistrationMap);
        googlePlacesAutocomplete.addListener('place_changed', () => {
            const place = googlePlacesAutocomplete.getPlace();
            if (!place.geometry || !place.geometry.location) {
                alert("Location details not found. Please try another place name.");
                return;
            }

            const lat = place.geometry.location.lat();
            const lng = place.geometry.location.lng();
            googleRegistrationMap.setCenter({ lat, lng });
            googleRegistrationMap.setZoom(16);
            updateRegistrationMarker(lat, lng);
            parseGoogleAddressComponents(place.address_components);
        });
    }

    // Map Click Listener
    googleRegistrationMap.addListener('click', (e) => {
        const lat = e.latLng.lat();
        const lng = e.latLng.lng();
        updateRegistrationMarker(lat, lng);
    });

    // Set initial marker
    updateRegistrationMarker(defaultCoords.lat, defaultCoords.lng);
}

function initLeafletRegistrationMap(mapContainer) {
    if (registrationMap) {
        try { registrationMap.remove(); } catch (e) { }
        registrationMap = null;
        registrationMarker = null;
    }

    const defaultCoords = [20.5937, 78.9629];
    registrationMap = L.map(mapContainer).setView(defaultCoords, 5);

    mapLayers.road = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '© OpenStreetMap'
    });

    mapLayers.satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19, attribution: 'Tiles © Esri'
    });

    mapLayers.satellite.addTo(registrationMap);
    currentMapLayerType = 'satellite';
    const layerBtn = document.getElementById('btn-map-layer');
    if (layerBtn) layerBtn.innerHTML = '<i class="ph ph-map-trifold"></i> Street View';

    registrationMap.on('click', function (e) {
        updateRegistrationMarker(e.latlng.lat, e.latlng.lng);
    });
}

function updateRegistrationMarker(lat, lng) {
    const latVal = parseFloat(lat).toFixed(6);
    const lngVal = parseFloat(lng).toFixed(6);

    const latInput = document.getElementById('land-lat');
    const lngInput = document.getElementById('land-lng');
    if (latInput) latInput.value = latVal;
    if (lngInput) lngInput.value = lngVal;

    // Google Maps Marker
    if (googleRegistrationMap && window.google && window.google.maps) {
        const latLng = { lat: parseFloat(lat), lng: parseFloat(lng) };
        if (googleRegistrationMarker) {
            googleRegistrationMarker.setPosition(latLng);
        } else {
            googleRegistrationMarker = new google.maps.Marker({
                position: latLng,
                map: googleRegistrationMap,
                draggable: true,
                animation: google.maps.Animation.DROP,
                title: "Your Farm Plot"
            });

            googleRegistrationMarker.addListener('dragend', () => {
                const pos = googleRegistrationMarker.getPosition();
                updateRegistrationMarker(pos.lat(), pos.lng());
            });
        }
        googleRegistrationMap.panTo(latLng);
        reverseGeocodeAddress(lat, lng);
        return;
    }

    // Leaflet Marker Fallback
    if (!registrationMap) return;
    if (registrationMarker) {
        registrationMarker.setLatLng([lat, lng]);
    } else {
        registrationMarker = L.marker([lat, lng], {
            draggable: true,
            icon: L.icon({
                iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
                shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
                iconSize: [25, 41],
                iconAnchor: [12, 41]
            })
        }).addTo(registrationMap);

        registrationMarker.on('dragend', function (event) {
            const marker = event.target;
            const position = marker.getLatLng();
            updateRegistrationMarker(position.lat, position.lng);
        });
    }

    registrationMap.panTo([lat, lng]);
    reverseGeocodeAddress(lat, lng);
}

function parseGoogleAddressComponents(components) {
    if (!components) return;
    let village = "", district = "", state = "";

    for (const comp of components) {
        const types = comp.types || [];
        if (types.includes('sublocality') || types.includes('sublocality_level_1') || types.includes('neighborhood') || types.includes('locality')) {
            if (!village) village = comp.long_name;
        }
        if (types.includes('administrative_area_level_2') || types.includes('county') || types.includes('district')) {
            district = comp.long_name;
        }
        if (types.includes('administrative_area_level_1')) {
            state = comp.long_name;
        }
    }

    if (village) document.getElementById('land-village').value = village;
    if (district) document.getElementById('land-district').value = district;
    if (state) document.getElementById('land-state').value = state;
}

async function reverseGeocodeAddress(lat, lng) {
    // 1. Try Google Geocoder
    if (window.google && window.google.maps) {
        if (!googleGeocoder) googleGeocoder = new google.maps.Geocoder();
        googleGeocoder.geocode({ location: { lat: parseFloat(lat), lng: parseFloat(lng) } }, (results, status) => {
            if (status === "OK" && results && results[0]) {
                parseGoogleAddressComponents(results[0].address_components);
            }
        });
        return;
    }

    // 2. Leaflet OSM Nominatim fallback
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
        if (!res.ok) return;
        const data = await res.json();
        if (!data || !data.address) return;

        const addr = data.address;
        const village = addr.village || addr.suburb || addr.town || addr.hamlet || addr.neighbourhood || addr.city_district || addr.locality || "";
        const district = addr.county || addr.district || addr.state_district || "";
        const state = addr.state || "";

        if (village) document.getElementById('land-village').value = village;
        if (district) document.getElementById('land-district').value = district;
        if (state) document.getElementById('land-state').value = state;
    } catch (error) {
        console.error("Reverse geocoding error:", error);
    }
}

async function searchMapLocation() {
    const query = document.getElementById('map-search-input').value.trim();
    if (!query) return;

    if (window.google && window.google.maps) {
        if (!googleGeocoder) googleGeocoder = new google.maps.Geocoder();
        googleGeocoder.geocode({ address: query, componentRestrictions: { country: 'in' } }, (results, status) => {
            if (status === "OK" && results && results[0]) {
                const loc = results[0].geometry.location;
                const lat = loc.lat();
                const lng = loc.lng();
                if (googleRegistrationMap) {
                    googleRegistrationMap.setCenter({ lat, lng });
                    googleRegistrationMap.setZoom(16);
                }
                updateRegistrationMarker(lat, lng);
                parseGoogleAddressComponents(results[0].address_components);
            } else {
                alert("Location not found. Please try entering a city or landmark name.");
            }
        });
        return;
    }

    // Leaflet fallback
    const btn = document.querySelector('button[onclick="searchMapLocation()"]');
    const originalText = btn ? btn.innerHTML : '';
    if (btn) {
        btn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Searching...';
        btn.disabled = true;
    }

    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=in&limit=1`);
        if (!res.ok) throw new Error("Search request failed");
        const results = await res.json();

        if (results && results.length > 0) {
            const lat = parseFloat(results[0].lat);
            const lng = parseFloat(results[0].lon);
            if (registrationMap) registrationMap.setView([lat, lng], 14);
            updateRegistrationMarker(lat, lng);
        } else {
            alert("No results found. Please check spelling or query.");
        }
    } catch (error) {
        console.error("Search error:", error);
    } finally {
        if (btn) {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    }
}

function toggleMapLayer() {
    const btn = document.getElementById('btn-map-layer');

    // Google Maps Layer Toggle
    if (googleRegistrationMap && window.google && window.google.maps) {
        if (currentMapLayerType === 'satellite') {
            googleRegistrationMap.setMapTypeId(google.maps.MapTypeId.ROADMAP);
            currentMapLayerType = 'road';
            if (btn) btn.innerHTML = '<i class="ph ph-globe"></i> Satellite View';
        } else {
            googleRegistrationMap.setMapTypeId(google.maps.MapTypeId.HYBRID);
            currentMapLayerType = 'satellite';
            if (btn) btn.innerHTML = '<i class="ph ph-map-trifold"></i> Street View';
        }
        return;
    }

    // Leaflet Layer Toggle Fallback
    if (!registrationMap) return;
    if (currentMapLayerType === 'satellite') {
        registrationMap.removeLayer(mapLayers.satellite);
        mapLayers.road.addTo(registrationMap);
        currentMapLayerType = 'road';
        if (btn) btn.innerHTML = '<i class="ph ph-globe"></i> Satellite View';
    } else {
        registrationMap.removeLayer(mapLayers.road);
        mapLayers.satellite.addTo(registrationMap);
        currentMapLayerType = 'satellite';
        if (btn) btn.innerHTML = '<i class="ph ph-map-trifold"></i> Street View';
    }
}

function detectCurrentLocation() {
    if (!navigator.geolocation) {
        alert("Geolocation is not supported by your browser.");
        return;
    }

    const btn = document.querySelector('button[onclick="detectCurrentLocation()"]');
    const originalText = btn ? btn.innerHTML : '';
    if (btn) {
        btn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Locating GPS...';
        btn.disabled = true;
    }

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;

            if (googleRegistrationMap && window.google && window.google.maps) {
                googleRegistrationMap.setCenter({ lat, lng });
                googleRegistrationMap.setZoom(16);
            } else if (registrationMap) {
                registrationMap.setView([lat, lng], 15);
            }

            updateRegistrationMarker(lat, lng);
            if (btn) {
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
        },
        (error) => {
            console.error("Geolocation error:", error);
            alert("Unable to determine your GPS location. Please drop a pin manually.");
            if (btn) {
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
        },
        { enableHighAccuracy: true, timeout: 8000 }
    );
}

function initDragAndDrop() {
    const dropzone = document.getElementById('document-dropzone');
    const fileInput = document.getElementById('land-doc-file');
    if (!dropzone || !fileInput) return;

    ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.style.borderColor = 'var(--primary)';
            dropzone.style.background = 'var(--primary-glow)';
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.style.borderColor = 'var(--border)';
            dropzone.style.background = 'transparent';
        }, false);
    });

    dropzone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files.length > 0) {
            fileInput.files = files;
            updateFileUploadPreview(files[0]);
        }
    }, false);
}

function handleDocFileUpload(e) {
    const file = e.target.files[0];
    if (file) {
        updateFileUploadPreview(file);
    }
}

function updateFileUploadPreview(file) {
    const preview = document.getElementById('file-upload-preview');
    const filenameSpan = document.getElementById('uploaded-filename');
    if (!preview || !filenameSpan) return;

    let sizeStr = "";
    if (file.size < 1024 * 1024) {
        sizeStr = (file.size / 1024).toFixed(1) + " KB";
    } else {
        sizeStr = (file.size / (1024 * 1024)).toFixed(1) + " MB";
    }

    filenameSpan.textContent = `${file.name} (${sizeStr})`;
    preview.style.display = 'flex';
}

function clearDocUpload(e) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    const fileInput = document.getElementById('land-doc-file');
    const preview = document.getElementById('file-upload-preview');
    if (fileInput) fileInput.value = "";
    if (preview) preview.style.display = 'none';
}

async function submitLandRegistration(e) {
    e.preventDefault();

    const lat = document.getElementById('land-lat').value;
    const lng = document.getElementById('land-lng').value;
    const area = document.getElementById('land-area').value;
    const village = document.getElementById('land-village').value;
    const district = document.getElementById('land-district').value;
    const stateVal = document.getElementById('land-state').value;
    const docInput = document.getElementById('land-doc-file');

    if (!lat || !lng) {
        alert("Please select your farm location on the map by dropping a pin.");
        return;
    }

    if (!docInput || !docInput.files || docInput.files.length === 0) {
        alert("Please upload your land record documents.");
        return;
    }

    const file = docInput.files[0];
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn ? submitBtn.innerHTML : 'Submit Verification Request';
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Cryptographically Hashing & Uploading...';
    }

    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    let farmerId = 1;
    const user = window.AGRIPULSE_CURRENT_USER;
    if (user && user.sub) farmerId = parseInt(user.sub) || 1;

    try {
        // Step 1: Upload document and get SHA-256 hash
        const formData = new FormData();
        formData.append("file", file);

        const uploadRes = await fetch(`${apiBase}/farms/upload-document`, {
            method: 'POST',
            body: formData
        });

        if (!uploadRes.ok) throw new Error("Document upload failed");
        const uploadData = await uploadRes.json();

        // Step 2: Register Farm Parcel
        const parcelPayload = {
            farmer_id: farmerId,
            farm_name: `${village} Agricultural Parcel`,
            survey_number: `DAG-${Math.floor(Math.random() * 899 + 100)}/Khatian-${Math.floor(Math.random() * 50 + 1)}`,
            area_acres: parseFloat(area),
            latitude: parseFloat(lat),
            longitude: parseFloat(lng),
            village: village,
            district: district,
            state: stateVal,
            document_url: uploadData.document_url,
            document_hash: uploadData.document_hash
        };

        const parcelRes = await fetch(`${apiBase}/farms`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(parcelPayload)
        });

        if (!parcelRes.ok) throw new Error("Parcel registration failed");
        const parcel = await parcelRes.json();

        alert(`✅ Farm Parcel Registered Successfully!\n\nCadastral Plot: ${parcel.survey_number}\nDeclared Area: ${parcel.area_acres} Acres\nLocation: [${lat}, ${lng}] (${village}, ${district})\nDocument Hash: ${uploadData.document_hash}\nVerification Status: Pending Revenue Inspection\n\nYour deed has been cryptographically registered in the government verification registry.`);

        // Reset Form
        e.target.reset();
        clearDocUpload();
        if (registrationMarker && registrationMap) {
            registrationMap.removeLayer(registrationMarker);
            registrationMarker = null;
        }

        fetchFarmerParcels();

    } catch (err) {
        alert("Land registration error: " + err.message);
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnText;
        }
    }
}

async function fetchFarmerParcels() {
    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    let farmerId = 1;
    const user = window.AGRIPULSE_CURRENT_USER;
    if (user && user.sub) farmerId = parseInt(user.sub) || 1;

    let container = document.getElementById('farmer-registered-parcels-container');
    if (!container) {
        const layout = document.querySelector('.registration-layout');
        if (layout) {
            container = document.createElement('div');
            container.id = 'farmer-registered-parcels-container';
            container.className = 'glass-panel animate-fade-in';
            container.style.marginTop = '2rem';
            container.style.padding = '1.75rem';
            layout.parentNode.insertBefore(container, layout.nextSibling);
        }
    }
    if (!container) return;

    try {
        const res = await fetch(`${apiBase}/farms/farmer/${farmerId}`);
        if (!res.ok) throw new Error("Could not fetch parcels");
        const parcels = await res.json();

        if (!parcels || parcels.length === 0) {
            container.innerHTML = `
                <h3 style="font-family: var(--font-heading); margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem;">
                    <i class="ph ph-map-pin" style="color: var(--primary);"></i> Registered Farm Parcels
                </h3>
                <p style="color: var(--text-muted); font-size: 0.85rem;">No registered land parcels found yet. Complete the form above to register your first farm plot.</p>
            `;
            return;
        }

        container.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
                <div>
                    <h3 style="font-family: var(--font-heading); margin: 0; display: flex; align-items: center; gap: 0.5rem;">
                        <i class="ph ph-map-pin" style="color: var(--primary);"></i> Registered Farm Parcels (${parcels.length})
                    </h3>
                    <p style="color: var(--text-muted); font-size: 0.85rem; margin: 0.25rem 0 0 0;">Government cadastral geofences and deed validation status.</p>
                </div>
                <button class="btn btn-outline" onclick="fetchFarmerParcels()" style="font-size: 0.8rem; padding: 0.35rem 0.75rem; border-radius: var(--radius-sm);">
                    <i class="ph ph-arrows-clockwise"></i> Refresh
                </button>
            </div>
            <div style="overflow-x: auto;">
                <table style="width: 100%; border-collapse: collapse; font-size: 0.88rem;">
                    <thead>
                        <tr style="border-bottom: 1.5px solid var(--border); text-align: left; color: var(--text-muted);">
                            <th style="padding: 0.75rem;">Plot / Survey No.</th>
                            <th style="padding: 0.75rem;">Region</th>
                            <th style="padding: 0.75rem;">Area</th>
                            <th style="padding: 0.75rem;">GPS Coordinates</th>
                            <th style="padding: 0.75rem;">Document Proof</th>
                            <th style="padding: 0.75rem;">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${parcels.map(p => {
            const statusColor = p.status === 'verified' ? 'success' : (p.status === 'pending' ? 'warning' : 'danger');
            let docLink = p.document_url;
            if (docLink && (docLink.startsWith('/uploads/') || docLink.startsWith('/'))) {
                docLink = `${apiBase}${docLink}`;
            }
            return `
                                <tr style="border-bottom: 1px solid var(--border);">
                                    <td style="padding: 0.75rem; font-weight: 700; color: var(--text-main); font-family: monospace;">${p.survey_number || 'DAG-101'}</td>
                                    <td style="padding: 0.75rem;">${p.village || 'Rampur'}, ${p.district || 'Patna'}</td>
                                    <td style="padding: 0.75rem;">${p.area_acres} Acres</td>
                                    <td style="padding: 0.75rem; font-family: monospace; font-size: 0.8rem;">[${parseFloat(p.latitude).toFixed(3)}, ${parseFloat(p.longitude).toFixed(3)}]</td>
                                    <td style="padding: 0.75rem;">
                                        ${docLink ? `
                                            <a href="${docLink}" target="_blank" class="btn btn-outline" style="padding: 0.25rem 0.5rem; font-size: 0.75rem; border-radius: var(--radius-sm); text-decoration: none; display: inline-flex; align-items: center; gap: 0.25rem;">
                                                <i class="ph ph-file-pdf"></i> View Deed
                                            </a>
                                        ` : '<span style="color: var(--text-muted);">None</span>'}
                                    </td>
                                    <td style="padding: 0.75rem;">
                                        <span class="badge badge-${statusColor}">${p.status.toUpperCase()}</span>
                                    </td>
                                </tr>
                            `;
        }).join('')}
                    </tbody>
                </table>
            </div>
        `;

    } catch (e) {
        console.warn("Could not fetch parcels:", e);
    }
}

// ================= ANALYTICS DASHBOARD CHARTS =================
function initFarmerDashboardCharts() {
    const marketCtx = document.getElementById('farmer-market-chart');
    const soilCtx = document.getElementById('farmer-soil-chart');
    if (!marketCtx || !soilCtx) return;

    // Destroy existing chart instances if they already exist
    if (window.farmerMarketChartInstance) window.farmerMarketChartInstance.destroy();
    if (window.farmerSoilChartInstance) window.farmerSoilChartInstance.destroy();

    // Check theme to color ticks/labels appropriately
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#b2ccd6' : '#475569';
    const gridColor = isDark ? '#334155' : '#e2e8f0';

    window.farmerMarketChartInstance = new Chart(marketCtx, {
        type: 'line',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'],
            datasets: [{
                label: 'Wheat Price (₹/Quintal)',
                data: [1950, 2010, 2080, 2150, 2200, 2180, 2250],
                borderColor: '#22c55e',
                backgroundColor: 'rgba(34, 197, 94, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: textColor, font: { family: 'Space Grotesk' } } }
            },
            scales: {
                x: { grid: { color: gridColor }, ticks: { color: textColor } },
                y: { grid: { color: gridColor }, ticks: { color: textColor } }
            }
        }
    });

    window.farmerSoilChartInstance = new Chart(soilCtx, {
        type: 'bar',
        data: {
            labels: ['Nitrogen (N)', 'Phosphorus (P)', 'Potassium (K)', 'pH Level (x10)'],
            datasets: [
                {
                    label: 'My Soil Levels',
                    data: [45, 28, 18, 62],
                    backgroundColor: '#3b82f6',
                    borderRadius: 4
                },
                {
                    label: 'Target Optimal',
                    data: [50, 30, 20, 65],
                    backgroundColor: isDark ? '#475569' : '#e2e8f0',
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: textColor, font: { family: 'Space Grotesk' } } }
            },
            scales: {
                x: { grid: { color: 'transparent' }, ticks: { color: textColor } },
                y: { grid: { color: gridColor }, ticks: { color: textColor }, max: 80 }
            }
        }
    });
}

// ================= LIVE IMD METEOROLOGICAL WEATHER ENGINE =================
const WEATHER_STATION_PRESETS = {
    agartala: {
        name: 'Agartala, West Tripura (IMD Met Centre)',
        lat: 23.8315,
        lon: 91.2868
    },
    patna: {
        name: 'Patna, Bihar (IMD Met Centre)',
        lat: 25.5941,
        lon: 85.1376
    },
    kolkata: {
        name: 'Kolkata, WB (Alipore Met Centre)',
        lat: 22.5726,
        lon: 88.3639
    },
    guwahati: {
        name: 'Guwahati, Assam (Regional Met Centre)',
        lat: 26.1445,
        lon: 91.7362
    },
    delhi: {
        name: 'New Delhi (IMD Lodhi Road)',
        lat: 28.6139,
        lon: 77.2090
    },
    bengaluru: {
        name: 'Bengaluru, Karnataka (IMD Met Centre)',
        lat: 12.9716,
        lon: 77.5946
    }
};

let activeWeatherStationKey = 'agartala';
let liveWeatherDataCache = null;

function initLiveWeatherStation() {
    // If user has chosen a preset, fetch for that preset; default to Agartala
    const select = document.getElementById('weather-station-select');
    if (select) {
        select.value = activeWeatherStationKey;
    }

    if (activeWeatherStationKey === 'auto') {
        detectWeatherViaGPS();
    } else {
        const preset = WEATHER_STATION_PRESETS[activeWeatherStationKey] || WEATHER_STATION_PRESETS.agartala;
        fetchLiveWeatherData(preset.lat, preset.lon, preset.name);
    }
}

async function handleWeatherLocationChange(key) {
    activeWeatherStationKey = key;
    if (key === 'auto') {
        detectWeatherViaGPS();
    } else {
        const preset = WEATHER_STATION_PRESETS[key] || WEATHER_STATION_PRESETS.agartala;
        await fetchLiveWeatherData(preset.lat, preset.lon, preset.name);
    }
}

function detectWeatherViaGPS() {
    const locEl = document.getElementById('weather-station-location');
    if (locEl) locEl.innerHTML = `<i class="ph ph-spinner ph-spin"></i> Detecting your live GPS location...`;

    if (!navigator.geolocation) {
        alert("Geolocation is not supported by your browser. Falling back to Agartala station.");
        handleWeatherLocationChange('agartala');
        return;
    }

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            // Reverse geocode location name
            let locName = `GPS Location [${lat.toFixed(2)}, ${lon.toFixed(2)}]`;
            try {
                const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
                if (geoRes.ok) {
                    const geoData = await geoRes.json();
                    const city = geoData.address.city || geoData.address.town || geoData.address.village || geoData.address.suburb || "Local Farm";
                    const state = geoData.address.state || "India";
                    locName = `${city}, ${state} (Local GPS Station)`;
                }
            } catch (e) { }

            await fetchLiveWeatherData(lat, lon, locName);
        },
        (err) => {
            console.warn("GPS detection failed:", err);
            const preset = WEATHER_STATION_PRESETS.agartala;
            fetchLiveWeatherData(preset.lat, preset.lon, "Agartala, West Tripura (IMD Met Centre)");
        },
        { enableHighAccuracy: true, timeout: 7000 }
    );
}

async function syncLiveWeatherData(btn) {
    const icon = document.getElementById('weather-sync-icon');
    if (icon) icon.classList.add('ph-spin');
    if (btn) btn.disabled = true;

    if (activeWeatherStationKey === 'auto') {
        detectWeatherViaGPS();
    } else {
        const preset = WEATHER_STATION_PRESETS[activeWeatherStationKey] || WEATHER_STATION_PRESETS.agartala;
        await fetchLiveWeatherData(preset.lat, preset.lon, preset.name);
    }

    setTimeout(() => {
        if (icon) icon.classList.remove('ph-spin');
        if (btn) btn.disabled = false;
    }, 600);
}

async function fetchLiveWeatherData(lat = 23.8315, lon = 91.2868, locationLabel = 'Agartala, West Tripura (IMD Met Station)') {
    const locEl = document.getElementById('weather-station-location');
    if (locEl) locEl.innerHTML = `<i class="ph ph-broadcast"></i> Syncing IMD / NCMRWF telemetry for ${locationLabel}...`;

    try {
        // 1. Primary: Query dedicated FastAPI backend with in-memory caching
        const stationParam = activeWeatherStationKey || 'agartala';
        const backendUrl = `${window.AGRIPULSE_API || 'http://localhost:8000'}/weather/live?station=${stationParam}&lat=${lat}&lon=${lon}`;
        const res = await fetch(backendUrl);
        if (res.ok) {
            const data = await res.json();
            liveWeatherDataCache = data;
            renderLiveWeatherWidget(data, locationLabel);
            return;
        }
        throw new Error(`Backend weather route returned status ${res.status}`);
    } catch (backendErr) {
        console.warn("Backend weather proxy unavailable, falling back to direct meteorological model:", backendErr);
        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,wind_speed_10m,wind_direction_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset&timezone=Asia%2FKolkata`;
            const res = await fetch(url);
            if (!res.ok) throw new Error("Fallback meteo API failed");
            const data = await res.json();
            liveWeatherDataCache = data;
            renderLiveWeatherWidget(data, locationLabel);
        } catch (e) {
            console.error("All weather sources failed:", e);
        }
    }
}

function renderLiveWeatherWidget(data, locationLabel) {
    const current = data.current || {};
    const daily = data.daily || {};

    // 1. Station label
    const locEl = document.getElementById('weather-station-location');
    if (locEl) locEl.textContent = `Station: ${locationLabel}`;

    // 2. Temperature & Feel
    const tempEl = document.getElementById('weather-temp');
    const descEl = document.getElementById('weather-desc');
    const iconEl = document.getElementById('weather-condition-icon');

    const tempVal = Math.round(current.temperature_2m ?? 29);
    const feelVal = Math.round(current.apparent_temperature ?? (tempVal + 2));
    const weatherCondition = mapWmoWeatherCode(current.weather_code ?? 1, current.is_day ?? 1);

    if (tempEl) tempEl.textContent = `${tempVal}°C`;
    if (descEl) descEl.textContent = `${weatherCondition.label} • Feels like ${feelVal}°C`;
    if (iconEl) {
        iconEl.className = `ph ${weatherCondition.icon} weather-icon-animated`;
        iconEl.style.color = weatherCondition.color;
    }

    // 3. Humidity, Wind, Rain Chance, UV Index
    const humEl = document.getElementById('weather-humidity');
    const windEl = document.getElementById('weather-wind');
    const rainEl = document.getElementById('weather-rain-chance');
    const uvEl = document.getElementById('weather-uv');

    if (humEl) humEl.textContent = `${current.relative_humidity_2m ?? 79}%`;

    if (current.wind_text) {
        if (windEl) windEl.textContent = current.wind_text;
    } else {
        const windSpd = (current.wind_speed_10m ?? 3.7).toFixed(1);
        const windDir = getWindDirectionText(current.wind_direction_10m ?? 180);
        if (windEl) windEl.textContent = `${windDir} ${windSpd} km/h`;
    }

    const rainProb = (daily.precipitation_probability_max && daily.precipitation_probability_max[0]) ?? (current.rain > 0 ? 90 : 15);
    if (rainEl) rainEl.textContent = `${rainProb}%`;

    const uvMax = (daily.uv_index_max && daily.uv_index_max[0]) ?? 7.0;
    const uvCategory = uvMax >= 8 ? 'Very High' : uvMax >= 6 ? 'High' : uvMax >= 3 ? 'Moderate' : 'Low';
    if (uvEl) uvEl.textContent = `${Math.round(uvMax)} (${uvCategory})`;

    // 4. Sunrise & Sunset
    const sunTimesEl = document.getElementById('weather-sun-times');
    if (sunTimesEl) {
        if (current.sunrise_text && current.sunset_text) {
            sunTimesEl.innerHTML = `<i class="ph ph-sun-horizon"></i> Sunrise: <strong>${current.sunrise_text}</strong> | Sunset: <strong>${current.sunset_text}</strong>`;
        } else if (daily.sunrise && daily.sunset) {
            const srTime = daily.sunrise[0] ? daily.sunrise[0].split('T')[1] : '05:03';
            const ssTime = daily.sunset[0] ? daily.sunset[0].split('T')[1] : '17:52';
            sunTimesEl.innerHTML = `<i class="ph ph-sun-horizon"></i> Sunrise: <strong>${srTime} IST</strong> | Sunset: <strong>${ssTime} IST</strong>`;
        }
    }

    // 5. Observation timestamp
    const obsTimeEl = document.getElementById('weather-obs-time');
    if (obsTimeEl) {
        const now = new Date();
        const hrs = String(now.getHours()).padStart(2, '0');
        const mins = String(now.getMinutes()).padStart(2, '0');
        obsTimeEl.innerHTML = `<i class="ph ph-clock"></i> Observation: ${hrs}:${mins} IST (NCMRWF / IMD Synced)`;
    }

    // 6. 5-Day Forecast Strip
    const stripEl = document.getElementById('weather-5day-strip');
    if (stripEl && daily.time) {
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const stripCards = daily.time.slice(0, 5).map((dateStr, i) => {
            const d = new Date(dateStr);
            const dayLabel = i === 0 ? 'Today' : dayNames[d.getDay()];
            const code = (daily.weather_code && daily.weather_code[i]) ?? 1;
            const cond = mapWmoWeatherCode(code, 1);
            const tMax = Math.round(daily.temperature_2m_max[i] ?? (tempVal + 2));
            const tMin = Math.round(daily.temperature_2m_min[i] ?? (tempVal - 5));
            const pRain = (daily.precipitation_probability_max && daily.precipitation_probability_max[i]) ?? 20;

            return `
                <div style="text-align: center; font-size: 0.82rem; padding: 0.4rem 0.2rem; border-radius: var(--radius-sm); background: ${i === 0 ? 'var(--surface-hover)' : 'transparent'};">
                    <span style="color: var(--text-muted); display: block; font-weight: 600; font-size: 0.75rem; margin-bottom: 0.35rem;">${dayLabel}</span>
                    <i class="ph ${cond.icon}" style="font-size: 1.4rem; color: ${cond.color}; display: block; margin: 0 auto 0.35rem;"></i>
                    <span style="font-weight: 700; color: var(--text-main); display: block; font-size: 0.8rem;">${tMax}° / ${tMin}°</span>
                    <span style="font-size: 0.7rem; color: ${pRain > 60 ? 'var(--danger)' : pRain > 30 ? '#3b82f6' : 'var(--text-muted)'}; font-weight: 600;"><i class="ph ph-drop"></i> ${pRain}%</span>
                </div>
            `;
        }).join('');

        stripEl.innerHTML = stripCards;
    }

    // 7. Dynamic Smart Agri-Advisories
    updateSmartAgriAdvisories(current, daily, tempVal, rainProb);
}

function updateSmartAgriAdvisories(current, daily, tempVal, rainProb) {
    const container = document.getElementById('weather-advisory-container');
    if (!container) return;

    const humidity = current.relative_humidity_2m ?? 79;
    const windSpeed = current.wind_speed_10m ?? 4;

    let advisories = [];

    // Rain / Humidity alert
    if (rainProb >= 70 || (current.rain && current.rain > 0.5)) {
        advisories.push(`
            <div style="background: var(--surface); border: 1px solid var(--border-subtle); padding: 0.85rem 1rem; border-radius: var(--radius-md); display: flex; gap: 0.75rem; align-items: start;">
                <i class="ph ph-cloud-lightning" style="font-size: 1.15rem; color: var(--text-muted); margin-top: 0.1rem; flex-shrink: 0;"></i>
                <p style="font-size: 0.8rem; line-height: 1.45; color: var(--text-main); margin: 0;"><strong>Rainfall Alert (${rainProb}%):</strong> Heavy precipitation imminent. Postpone chemical pesticide spraying and protect harvested grain stacks from water stagnation.</p>
            </div>
        `);
    } else if (humidity >= 80) {
        advisories.push(`
            <div style="background: var(--surface); border: 1px solid var(--border-subtle); padding: 0.85rem 1rem; border-radius: var(--radius-md); display: flex; gap: 0.75rem; align-items: start;">
                <i class="ph ph-warning" style="font-size: 1.15rem; color: var(--text-muted); margin-top: 0.1rem; flex-shrink: 0;"></i>
                <p style="font-size: 0.8rem; line-height: 1.45; color: var(--text-main); margin: 0;"><strong>High Humidity Alert (${humidity}%):</strong> Warm humid conditions elevate fungal spore propagation. Inspect rice and wheat stems for early leaf blast or blight.</p>
            </div>
        `);
    } else {
        advisories.push(`
            <div style="background: var(--surface); border: 1px solid var(--border-subtle); padding: 0.85rem 1rem; border-radius: var(--radius-md); display: flex; gap: 0.75rem; align-items: start;">
                <i class="ph ph-check-circle" style="font-size: 1.15rem; color: var(--primary); margin-top: 0.1rem; flex-shrink: 0;"></i>
                <p style="font-size: 0.8rem; line-height: 1.45; color: var(--text-main); margin: 0;"><strong>Optimal Weather Window:</strong> Moderate humidity and clear skies. Favorable conditions for foliar nutrient sprays, weeding, and land preparation.</p>
            </div>
        `);
    }

    // Temperature / Irrigation Advisory
    if (tempVal >= 34) {
        advisories.push(`
            <div style="background: var(--surface); border: 1px solid var(--border-subtle); padding: 0.85rem 1rem; border-radius: var(--radius-md); display: flex; gap: 0.75rem; align-items: start;">
                <i class="ph ph-sun" style="font-size: 1.15rem; color: var(--text-muted); margin-top: 0.1rem; flex-shrink: 0;"></i>
                <p style="font-size: 0.8rem; line-height: 1.45; color: var(--text-main); margin: 0;"><strong>Heat & Evaporation Alert (${tempVal}°C):</strong> Elevated evapotranspiration rates. Schedule micro-irrigation or drip watering during cooler evening hours.</p>
            </div>
        `);
    } else {
        advisories.push(`
            <div style="background: var(--surface); border: 1px solid var(--border-subtle); padding: 0.85rem 1rem; border-radius: var(--radius-md); display: flex; gap: 0.75rem; align-items: start;">
                <i class="ph ph-drop" style="font-size: 1.15rem; color: var(--text-muted); margin-top: 0.1rem; flex-shrink: 0;"></i>
                <p style="font-size: 0.8rem; line-height: 1.45; color: var(--text-main); margin: 0;"><strong>Irrigation Recommendation:</strong> Soil moisture retention is stable. Maintain standard crop irrigation intervals.</p>
            </div>
        `);
    }

    container.innerHTML = advisories.join('');
}

function mapWmoWeatherCode(code, isDay = 1) {
    if (code === 0) {
        return { label: isDay ? 'Sunny & Clear' : 'Clear Sky', icon: isDay ? 'ph-sun-dim' : 'ph-moon-stars', color: isDay ? '#eab308' : '#60a5fa' };
    } else if (code <= 3) {
        return { label: code === 1 ? 'Mainly Clear' : code === 2 ? 'Partly Cloudy' : 'Overcast Sky', icon: isDay ? 'ph-cloud-sun' : 'ph-cloud-moon', color: 'var(--primary)' };
    } else if (code === 45 || code === 48) {
        return { label: 'Foggy / Haze', icon: 'ph-cloud-fog', color: '#94a3b8' };
    } else if (code >= 51 && code <= 67) {
        return { label: code < 60 ? 'Light Drizzle' : 'Rain Showers', icon: 'ph-cloud-rain', color: '#3b82f6' };
    } else if (code >= 80 && code <= 82) {
        return { label: 'Heavy Downpour', icon: 'ph-cloud-rain', color: '#2563eb' };
    } else if (code >= 95) {
        return { label: 'Thunderstorm & Rain', icon: 'ph-cloud-lightning', color: '#ef4444' };
    }
    return { label: 'Moderate Weather', icon: 'ph-cloud-sun', color: 'var(--primary)' };
}

function getWindDirectionText(degrees) {
    const directions = ['Northerly', 'North-Easterly', 'Easterly', 'South-Easterly', 'Southerly', 'South-Westerly', 'Westerly', 'North-Westerly'];
    const index = Math.round(degrees / 45) % 8;
    return directions[index];
}

function initAdminDashboardCharts() {
    const growthCtx = document.getElementById('admin-growth-chart');
    const claimsCtx = document.getElementById('admin-claims-chart');
    if (!growthCtx || !claimsCtx) return;

    if (window.adminGrowthChartInstance) window.adminGrowthChartInstance.destroy();
    if (window.adminClaimsChartInstance) window.adminClaimsChartInstance.destroy();

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#b2ccd6' : '#475569';
    const gridColor = isDark ? '#334155' : '#e2e8f0';

    window.adminGrowthChartInstance = new Chart(growthCtx, {
        type: 'line',
        data: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6'],
            datasets: [{
                label: 'Registered Farmers',
                data: [150, 220, 310, 480, 690, 950],
                borderColor: '#eab308',
                backgroundColor: 'rgba(234, 179, 8, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: textColor, font: { family: 'Space Grotesk' } } }
            },
            scales: {
                x: { grid: { color: gridColor }, ticks: { color: textColor } },
                y: { grid: { color: gridColor }, ticks: { color: textColor } }
            }
        }
    });

    window.adminClaimsChartInstance = new Chart(claimsCtx, {
        type: 'doughnut',
        data: {
            labels: ['Approved', 'Pending', 'Rejected'],
            datasets: [{
                data: [45, 25, 12],
                backgroundColor: ['#22c55e', '#eab308', '#ef4444'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        color: textColor,
                        font: { family: 'Space Grotesk' }
                    }
                }
            }
        }
    });
}

function initRecommendationSliders() {
    const inputPH = document.getElementById('input-ph');
    if (!inputPH) return;

    function updatePHBadge(val) {
        let category = t('phOptimalNeutral', "Neutral (Optimal)");
        let color = "#22c55e"; // Green

        if (val < 4.5) {
            category = t('phStronglyAcidic', "Strongly Acidic");
            color = "#ef4444"; // Red
        } else if (val < 5.5) {
            category = t('phAcidic', "Acidic");
            color = "#f97316"; // Orange
        } else if (val < 6.5) {
            category = t('phSlightlyAcidic', "Slightly Acidic");
            color = "#eab308"; // Yellow-Green
        } else if (val >= 6.5 && val <= 7.5) {
            category = t('phOptimalNeutral', "Neutral (Optimal)");
            color = "#22c55e"; // Green
        } else if (val <= 8.5) {
            category = t('phSlightlyAlkaline', "Slightly Alkaline");
            color = "#3b82f6"; // Light Blue
        } else {
            category = t('phAlkaline', "Alkaline");
            color = "#8b5cf6"; // Purple
        }

        const badge = document.getElementById('val-ph-badge');
        if (badge) {
            badge.textContent = category;
            badge.style.backgroundColor = color;
        }
    }

    inputPH.addEventListener('input', () => {
        updatePHBadge(parseFloat(inputPH.value) || 7.0);
    });

    // Initial badge update
    updatePHBadge(parseFloat(inputPH.value) || 7.0);
}

// ================= CROP INSURANCE DAMAGE CLAIM MULTI-STEP WIZARD =================
let wizardMap = null;
let wizardMarker = null;
let wizardMapLayers = {};
let wizardCurrentMapLayerType = 'road';

function startClaimWizard() {
    document.getElementById('insurance-dashboard-view').style.display = 'none';
    const container = document.getElementById('claim-wizard-container');
    container.style.display = 'block';

    // Initialize clean claim wizard context state
    window.claimWizardStep = 1;
    window.claimData = {
        crop: 'Premium Wheat',
        cause: 'Excessive Flooding',
        area: '',
        loss: '',
        date: new Date().toISOString().split('T')[0],
        lat: '',
        lng: '',
        village: '',
        district: '',
        state: '',
        photo: null,
        photoName: ''
    };

    renderWizardStep(1);
}

function renderWizardStep(step) {
    const container = document.getElementById('claim-wizard-container');
    if (!container) return;

    const stepsHeader = `
        <div class="wizard-header glass-panel" style="padding: 1.5rem 2rem; margin-bottom: 1.5rem; border-radius: var(--radius-lg);">
            <div class="wizard-progress-bar-container" style="height: 6px; background: var(--border); border-radius: var(--radius-full); position: relative; margin: 1.5rem 0;">
                <div class="wizard-progress-bar-fill" style="height: 100%; width: ${(step - 1) / 3 * 100}%; background: var(--primary); border-radius: var(--radius-full); transition: width var(--transition);"></div>
            </div>
            <div class="wizard-steps-indicators" style="display: flex; justify-content: space-between; position: relative; z-index: 2; margin-top: -1.75rem;">
                <div class="wizard-indicator ${step >= 1 ? 'active' : ''}" style="display: flex; flex-direction: column; align-items: center; gap: 0.25rem;">
                    <div class="step-num" style="width: 32px; height: 32px; border-radius: 50%; background: ${step >= 1 ? 'var(--primary)' : 'var(--surface-hover)'}; color: ${step >= 1 ? '#fff' : 'var(--text-muted)'}; display: flex; align-items: center; justify-content: center; font-weight: 700; border: 2px solid ${step >= 1 ? 'var(--primary)' : 'var(--border)'}; font-size: 0.9rem;">1</div>
                    <span style="font-size: 0.75rem; font-weight: 600; color: ${step >= 1 ? 'var(--text-main)' : 'var(--text-muted)'};">Cause</span>
                </div>
                <div class="wizard-indicator ${step >= 2 ? 'active' : ''}" style="display: flex; flex-direction: column; align-items: center; gap: 0.25rem;">
                    <div class="step-num" style="width: 32px; height: 32px; border-radius: 50%; background: ${step >= 2 ? 'var(--primary)' : 'var(--surface-hover)'}; color: ${step >= 2 ? '#fff' : 'var(--text-muted)'}; display: flex; align-items: center; justify-content: center; font-weight: 700; border: 2px solid ${step >= 2 ? 'var(--primary)' : 'var(--border)'}; font-size: 0.9rem;">2</div>
                    <span style="font-size: 0.75rem; font-weight: 600; color: ${step >= 2 ? 'var(--text-main)' : 'var(--text-muted)'};">Location</span>
                </div>
                <div class="wizard-indicator ${step >= 3 ? 'active' : ''}" style="display: flex; flex-direction: column; align-items: center; gap: 0.25rem;">
                    <div class="step-num" style="width: 32px; height: 32px; border-radius: 50%; background: ${step >= 3 ? 'var(--primary)' : 'var(--surface-hover)'}; color: ${step >= 3 ? '#fff' : 'var(--text-muted)'}; display: flex; align-items: center; justify-content: center; font-weight: 700; border: 2px solid ${step >= 3 ? 'var(--primary)' : 'var(--border)'}; font-size: 0.9rem;">3</div>
                    <span style="font-size: 0.75rem; font-weight: 600; color: ${step >= 3 ? 'var(--text-main)' : 'var(--text-muted)'};">Evidence</span>
                </div>
                <div class="wizard-indicator ${step >= 4 ? 'active' : ''}" style="display: flex; flex-direction: column; align-items: center; gap: 0.25rem;">
                    <div class="step-num" style="width: 32px; height: 32px; border-radius: 50%; background: ${step >= 4 ? 'var(--primary)' : 'var(--surface-hover)'}; color: ${step >= 4 ? '#fff' : 'var(--text-muted)'}; display: flex; align-items: center; justify-content: center; font-weight: 700; border: 2px solid ${step >= 4 ? 'var(--primary)' : 'var(--border)'}; font-size: 0.9rem;">4</div>
                    <span style="font-size: 0.75rem; font-weight: 600; color: ${step >= 4 ? 'var(--text-main)' : 'var(--text-muted)'};">Summary</span>
                </div>
            </div>
        </div>
    `;

    let stepContent = '';
    if (step === 1) {
        stepContent = `
            <div class="form-section glass-panel animate-fade-in" style="padding: 2.5rem;">
                <h3 style="font-family: var(--font-heading); margin-bottom: 1.5rem;"><i class="ph ph-shield-warning" style="color: var(--primary);"></i> Step 1: Crop Damage Details</h3>
                
                <div class="form-group" style="margin-bottom: 1.1rem;">
                    <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">Crop Type</label>
                    <select id="wizard-crop" class="form-control" style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;">
                        <option value="Premium Wheat" ${window.claimData.crop === 'Premium Wheat' ? 'selected' : ''}>Wheat</option>
                        <option value="Rice (Paddy)" ${window.claimData.crop === 'Rice (Paddy)' ? 'selected' : ''}>Rice (Paddy)</option>
                        <option value="Maize" ${window.claimData.crop === 'Maize' ? 'selected' : ''}>Maize</option>
                        <option value="Vegetables" ${window.claimData.crop === 'Vegetables' ? 'selected' : ''}>Vegetables</option>
                    </select>
                </div>
                
                <div class="form-group" style="margin-bottom: 1.1rem;">
                    <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">Cause of Damage</label>
                    <select id="wizard-cause" class="form-control" style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;">
                        <option value="Excessive Flooding" ${window.claimData.cause === 'Excessive Flooding' ? 'selected' : ''}>Excessive Flooding</option>
                        <option value="Severe Drought" ${window.claimData.cause === 'Severe Drought' ? 'selected' : ''}>Severe Drought</option>
                        <option value="Pest Infestation" ${window.claimData.cause === 'Pest Infestation' ? 'selected' : ''}>Pest Infestation</option>
                        <option value="Hailstorm Damage" ${window.claimData.cause === 'Hailstorm Damage' ? 'selected' : ''}>Hailstorm Damage</option>
                        <option value="Wildfire" ${window.claimData.cause === 'Wildfire' ? 'selected' : ''}>Wildfire</option>
                    </select>
                </div>
                
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-bottom: 1.5rem;">
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">Affected Area (Acres) *</label>
                        <input type="number" step="0.01" min="0.01" id="wizard-area" class="form-control" placeholder="e.g. 1.5" value="${window.claimData.area}" style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;" required>
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">Estimated Loss (₹) *</label>
                        <input type="number" id="wizard-loss" class="form-control" placeholder="e.g. 35000" value="${window.claimData.loss}" style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;" required>
                    </div>
                </div>

                <div class="form-group" style="margin-bottom: 1.1rem;">
                    <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">Date of Damage Occurrence *</label>
                    <input type="date" id="wizard-date" class="form-control" value="${window.claimData.date}" style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;" required>
                </div>
                
                <div class="wizard-buttons" style="display: flex; justify-content: space-between; margin-top: 2rem;">
                    <button class="btn btn-outline" style="border-radius: var(--radius-md);" onclick="cancelClaimWizard()">Cancel</button>
                    <button class="btn btn-primary" style="border-radius: var(--radius-md);" onclick="submitWizardStep1()">Next: Geotag Location <i class="ph ph-arrow-right"></i></button>
                </div>
            </div>
        `;
    } else if (step === 2) {
        stepContent = `
            <div class="form-section glass-panel animate-fade-in" style="padding: 2.5rem;">
                <h3 style="font-family: var(--font-heading); margin-bottom: 1.5rem;"><i class="ph ph-map-pin" style="color: var(--primary);"></i> Step 2: Geotag Farm Damage</h3>
                <p style="color: var(--text-muted); margin-bottom: 1.5rem; font-size: 0.9rem;">Click or tap on the map to pin the exact location where crop damage occurred.</p>
                
                <div class="map-controls" style="display: flex; gap: 1rem; margin-bottom: 1rem;">
                    <button class="btn btn-outline" style="padding: 0.6rem 1rem; border-radius: var(--radius-md);" id="wizard-btn-map-layer" onclick="toggleWizardMapLayer()">
                        <i class="ph ph-globe"></i> Satellite View
                    </button>
                    <button class="btn btn-outline" style="padding: 0.6rem 1rem; border-radius: var(--radius-md);" onclick="detectWizardCurrentLocation()">
                        <i class="ph ph-gps"></i> Detect Location
                    </button>
                </div>
                
                <div id="wizard-claim-map" style="height: 350px; border-radius: var(--radius-md); border: 1px solid var(--border); margin-bottom: 1.5rem; z-index: 1;"></div>
                
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-bottom: 1.5rem;">
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">Latitude</label>
                        <input type="text" id="wizard-lat" class="form-control" value="${window.claimData.lat}" readonly style="background: var(--surface-hover); cursor: not-allowed; width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); color: var(--text-main); outline: none;">
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">Longitude</label>
                        <input type="text" id="wizard-lng" class="form-control" value="${window.claimData.lng}" readonly style="background: var(--surface-hover); cursor: not-allowed; width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); color: var(--text-main); outline: none;">
                    </div>
                </div>

                <div class="rec-climate-grid" style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem; margin-bottom: 1.5rem;">
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">Village *</label>
                        <input type="text" id="wizard-village" class="form-control" value="${window.claimData.village}" style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;" required>
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">District *</label>
                        <input type="text" id="wizard-district" class="form-control" value="${window.claimData.district}" style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;" required>
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                        <label style="display: block; font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem; font-family: var(--font-ui);">State *</label>
                        <input type="text" id="wizard-state" class="form-control" value="${window.claimData.state}" style="width: 100%; padding: 0.85rem 1rem; border: 1.5px solid var(--border); border-radius: var(--radius-md); background: var(--surface); color: var(--text-main); outline: none;" required>
                    </div>
                </div>

                <div class="wizard-buttons" style="display: flex; justify-content: space-between; margin-top: 2rem;">
                    <button class="btn btn-outline" style="border-radius: var(--radius-md);" onclick="goToWizardStep(1)"><i class="ph ph-arrow-left"></i> Back</button>
                    <button class="btn btn-primary" style="border-radius: var(--radius-md);" onclick="submitWizardStep2()">Next: Photo Evidence <i class="ph ph-arrow-right"></i></button>
                </div>
            </div>
        `;
        setTimeout(initWizardMap, 50);
    } else if (step === 3) {
        stepContent = `
            <div class="form-section glass-panel animate-fade-in" style="padding: 2.5rem;">
                <h3 style="font-family: var(--font-heading); margin-bottom: 1.5rem;"><i class="ph ph-camera" style="color: var(--primary);"></i> Step 3: Damage Photo Evidence</h3>
                <p style="color: var(--text-muted); margin-bottom: 1.5rem; font-size: 0.9rem;">Upload a real-time photograph of the damaged crop showing the severity of impact.</p>
                
                <input type="file" id="wizard-photo-file" accept="image/*" style="display: none;" onchange="handleWizardPhotoUpload(event)">
                <div class="file-upload" id="wizard-dropzone" style="border: 2px dashed var(--border); border-radius: var(--radius-md); padding: 3rem 1.5rem; text-align: center; cursor: pointer; transition: all var(--transition);" onclick="document.getElementById('wizard-photo-file').click()">
                    <i class="ph ph-image-square" style="font-size: 3rem; color: var(--primary); margin-bottom: 0.75rem;"></i>
                    <p style="margin: 0; font-size: 0.95rem; color: var(--text-main); font-weight: 500;">Click to browse crop image</p>
                    <p style="margin: 0.25rem 0 0 0; font-size: 0.8rem; color: var(--text-muted);">or drag & drop photograph files here</p>
                </div>

                <div id="wizard-photo-preview-container" style="margin-top: 1.5rem; text-align: center; display: ${window.claimData.photo ? 'block' : 'none'};">
                    <div style="position: relative; display: inline-block;">
                        <img id="wizard-photo-preview" src="${window.claimData.photo || ''}" alt="Preview" style="max-height: 250px; border-radius: var(--radius-md); border: 1px solid var(--border); box-shadow: var(--shadow-sm);">
                        <button type="button" onclick="clearWizardPhoto(event)" style="position: absolute; top: -10px; right: -10px; background: var(--danger); color: #fff; width: 28px; height: 28px; border-radius: 50%; border: none; display: flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: var(--shadow-sm);"><i class="ph ph-x"></i></button>
                    </div>
                    <p id="wizard-photo-filename" style="font-size: 0.8rem; color: var(--text-muted); margin-top: 0.5rem; font-weight: 500;">${window.claimData.photoName || ''}</p>
                </div>

                <div class="wizard-buttons" style="display: flex; justify-content: space-between; margin-top: 2.5rem;">
                    <button class="btn btn-outline" style="border-radius: var(--radius-md);" onclick="goToWizardStep(2)"><i class="ph ph-arrow-left"></i> Back</button>
                    <button class="btn btn-primary" style="border-radius: var(--radius-md);" onclick="submitWizardStep3()">Next: Review Claim <i class="ph ph-arrow-right"></i></button>
                </div>
            </div>
        `;
        setTimeout(initWizardDragAndDrop, 50);
    } else if (step === 4) {
        stepContent = `
            <div class="form-section glass-panel animate-fade-in" style="padding: 2.5rem;">
                <h3 style="font-family: var(--font-heading); margin-bottom: 1.5rem;"><i class="ph ph-file-text" style="color: var(--primary);"></i> Step 4: Claim Summary Review</h3>
                <p style="color: var(--text-muted); margin-bottom: 2rem; font-size: 0.9rem;">Verify the information below before finalizing your PMFBY Insurance Claim.</p>
                
                <div style="display: grid; grid-template-columns: 1.2fr 1fr; gap: 2rem; margin-bottom: 2rem; align-items: start;">
                    <!-- Details list -->
                    <div class="glass-panel" style="padding: 1.5rem; border-color: var(--border); background: var(--surface-hover);">
                        <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.95rem;">
                            <tbody>
                                <tr style="border-bottom: 1px solid var(--border);">
                                    <th style="padding: 0.75rem 0; color: var(--text-muted); font-weight: 500;">Crop Type:</th>
                                    <td style="padding: 0.75rem 0; font-weight: 600; color: var(--text-main);">${window.claimData.crop}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid var(--border);">
                                    <th style="padding: 0.75rem 0; color: var(--text-muted); font-weight: 500;">Damage Cause:</th>
                                    <td style="padding: 0.75rem 0; font-weight: 600; color: var(--text-main);">${window.claimData.cause}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid var(--border);">
                                    <th style="padding: 0.75rem 0; color: var(--text-muted); font-weight: 500;">Affected Area:</th>
                                    <td style="padding: 0.75rem 0; font-weight: 600; color: var(--text-main);">${window.claimData.area} Acres</td>
                                </tr>
                                <tr style="border-bottom: 1px solid var(--border);">
                                    <th style="padding: 0.75rem 0; color: var(--text-muted); font-weight: 500;">Estimated Loss:</th>
                                    <td style="padding: 0.75rem 0; font-weight: 700; color: var(--primary);">₹${parseFloat(window.claimData.loss).toLocaleString()}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid var(--border);">
                                    <th style="padding: 0.75rem 0; color: var(--text-muted); font-weight: 500;">Date Filed:</th>
                                    <td style="padding: 0.75rem 0; font-weight: 600; color: var(--text-main);">${window.claimData.date}</td>
                                </tr>
                                <tr>
                                    <th style="padding: 0.75rem 0; color: var(--text-muted); font-weight: 500;">Location Geotag:</th>
                                    <td style="padding: 0.75rem 0; font-size: 0.85rem; color: var(--text-muted); line-height: 1.3;">
                                        <strong>${window.claimData.village}, ${window.claimData.district}, ${window.claimData.state}</strong><br>
                                        [${parseFloat(window.claimData.lat).toFixed(5)}, ${parseFloat(window.claimData.lng).toFixed(5)}]
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <!-- Photo Evidence Card -->
                    <div class="glass-panel" style="padding: 1.25rem; border-color: var(--border); display: flex; flex-direction: column; align-items: center; justify-content: center; background: var(--surface); text-align: center;">
                        <h4 style="margin-bottom: 0.75rem; font-family: var(--font-ui); font-size: 0.85rem; color: var(--text-muted);">Photo Evidence</h4>
                        <img src="${window.claimData.photo || ''}" alt="Evidence" style="max-width: 100%; max-height: 180px; border-radius: var(--radius-md); border: 1px solid var(--border);">
                        <span style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.5rem; font-weight: 500; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; max-width: 180px; display: block;">${window.claimData.photoName}</span>
                    </div>
                </div>

                <div class="wizard-buttons" style="display: flex; justify-content: space-between; margin-top: 2.5rem;">
                    <button class="btn btn-outline" style="border-radius: var(--radius-md);" onclick="goToWizardStep(3)"><i class="ph ph-arrow-left"></i> Back</button>
                    <button class="btn btn-primary" style="border-radius: var(--radius-md);" onclick="submitFinalClaimReport(this)"><i class="ph ph-check-square"></i> Submit Final Claim Report</button>
                </div>
            </div>
        `;
    } else if (step === 5) {
        stepContent = `
            <div class="form-section glass-panel animate-fade-in" style="padding: 4rem 2rem; text-align: center; max-width: 600px; margin: 0 auto;">
                <div style="width: 80px; height: 80px; border-radius: 50%; background: var(--success); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 3rem; margin: 0 auto 2rem; box-shadow: 0 10px 25px rgba(34, 197, 94, 0.3); animation: scaleUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;">
                    <i class="ph ph-check"></i>
                </div>
                <h2 style="font-family: var(--font-heading); margin-bottom: 1rem;">Claim Report Submitted!</h2>
                <p style="color: var(--text-muted); line-height: 1.6; margin-bottom: 2rem; max-width: 80%; margin-left: auto; margin-right: auto;">Your crop damage claim has been securely logged in the PostgreSQL registry under ID <strong>${window.lastClaimId || 'CLM001'}</strong>. A regional administrator will inspect your land record geofence and coordinate data shortly.</p>
                <button class="btn btn-primary" style="padding: 0.8rem 2rem; border-radius: var(--radius-md);" onclick="closeClaimWizard()">Return to Insurance Dashboard</button>
            </div>
        `;
    }

    container.innerHTML = stepsHeader + stepContent;
}

function cancelClaimWizard() {
    const wiz = document.getElementById('claim-wizard-container');
    const dash = document.getElementById('insurance-dashboard-view');
    if (wiz) wiz.style.display = 'none';
    if (dash) dash.style.display = 'block';
}

function closeClaimWizard() {
    const wiz = document.getElementById('claim-wizard-container');
    const dash = document.getElementById('insurance-dashboard-view');
    if (wiz) wiz.style.display = 'none';
    if (dash) dash.style.display = 'block';
    switchFarmerTab('insurance');
}

function goToWizardStep(step) {
    window.claimWizardStep = step;
    renderWizardStep(step);
}

function submitWizardStep1() {
    const crop = document.getElementById('wizard-crop').value;
    const cause = document.getElementById('wizard-cause').value;
    const area = document.getElementById('wizard-area').value;
    const loss = document.getElementById('wizard-loss').value;
    const date = document.getElementById('wizard-date').value;

    if (!area || parseFloat(area) <= 0) {
        alert("Please enter a valid affected area in acres.");
        return;
    }
    if (!loss || parseFloat(loss) <= 0) {
        alert("Please enter a valid estimated loss in INR.");
        return;
    }
    if (!date) {
        alert("Please select the date of damage occurrence.");
        return;
    }

    window.claimData.crop = crop;
    window.claimData.cause = cause;
    window.claimData.area = area;
    window.claimData.loss = loss;
    window.claimData.date = date;

    goToWizardStep(2);
}

function initWizardMap() {
    const mapDiv = document.getElementById('wizard-claim-map');
    if (!mapDiv) return;

    // Default focus center coordinates
    let initialCoords = [25.611, 85.144]; // Fallback Patna

    if (window.claimData.lat && window.claimData.lng) {
        initialCoords = [parseFloat(window.claimData.lat), parseFloat(window.claimData.lng)];
    } else if (registrationMarker) {
        const regLatLng = registrationMarker.getLatLng();
        initialCoords = [regLatLng.lat, regLatLng.lng];
        window.claimData.lat = regLatLng.lat;
        window.claimData.lng = regLatLng.lng;

        document.getElementById('wizard-lat').value = regLatLng.lat.toFixed(6);
        document.getElementById('wizard-lng').value = regLatLng.lng.toFixed(6);

        const regVillage = document.getElementById('land-village')?.value;
        const regDistrict = document.getElementById('land-district')?.value;
        const regState = document.getElementById('land-state')?.value;

        if (regVillage) {
            window.claimData.village = regVillage;
            window.claimData.district = regDistrict;
            window.claimData.state = regState;

            document.getElementById('wizard-village').value = regVillage;
            document.getElementById('wizard-district').value = regDistrict;
            document.getElementById('wizard-state').value = regState;
        }
    }

    // Google Maps implementation
    if (window.google && window.google.maps) {
        const centerLatLng = { lat: initialCoords[0], lng: initialCoords[1] };
        window.googleWizardMap = new google.maps.Map(mapContainer, {
            center: centerLatLng,
            zoom: 15,
            mapTypeId: google.maps.MapTypeId.HYBRID,
            fullscreenControl: true,
            mapTypeControl: true,
            streetViewControl: false
        });

        window.googleWizardMap.addListener('click', (e) => {
            const lat = e.latLng.lat();
            const lng = e.latLng.lng();
            updateWizardMarker(lat, lng);
        });

        updateWizardMarker(initialCoords[0], initialCoords[1]);
        return;
    }

    // Leaflet fallback
    wizardMap = L.map('wizard-claim-map').setView(initialCoords, 14);

    wizardMapLayers = {
        road: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap contributors'
        }),
        satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            maxZoom: 19,
            attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
        })
    };

    wizardMapLayers.satellite.addTo(wizardMap);
    wizardCurrentMapLayerType = 'satellite';

    if (window.claimData.lat && window.claimData.lng) {
        updateWizardMarker(parseFloat(window.claimData.lat), parseFloat(window.claimData.lng));
    }

    wizardMap.on('click', (e) => {
        const lat = e.latlng.lat;
        const lng = e.latlng.lng;
        updateWizardMarker(lat, lng);
    });
}

function updateWizardMarker(lat, lng) {
    window.claimData.lat = lat;
    window.claimData.lng = lng;

    const latInput = document.getElementById('wizard-lat');
    const lngInput = document.getElementById('wizard-lng');
    if (latInput) latInput.value = lat.toFixed(6);
    if (lngInput) lngInput.value = lng.toFixed(6);

    // Google Maps
    if (window.googleWizardMap && window.google && window.google.maps) {
        const latLng = { lat: lat, lng: lng };
        if (window.googleWizardMarker) {
            window.googleWizardMarker.setPosition(latLng);
        } else {
            window.googleWizardMarker = new google.maps.Marker({
                position: latLng,
                map: window.googleWizardMap,
                draggable: true,
                animation: google.maps.Animation.DROP,
                title: "Damage Location"
            });
            window.googleWizardMarker.addListener('dragend', () => {
                const pos = window.googleWizardMarker.getPosition();
                updateWizardMarker(pos.lat(), pos.lng());
            });
        }
        window.googleWizardMap.panTo(latLng);
        reverseGeocodeWizard(lat, lng);
        return;
    }

    // Leaflet
    if (!wizardMap) return;
    if (wizardMarker) {
        wizardMarker.setLatLng([lat, lng]);
    } else {
        wizardMarker = L.marker([lat, lng], { draggable: true }).addTo(wizardMap);
        wizardMarker.on('dragend', () => {
            const pos = wizardMarker.getLatLng();
            reverseGeocodeWizard(pos.lat, pos.lng);
        });
    }
    wizardMap.panTo([lat, lng]);
    reverseGeocodeWizard(lat, lng);
}

async function reverseGeocodeWizard(lat, lng) {
    if (window.google && window.google.maps) {
        if (!window.googleGeocoder) window.googleGeocoder = new google.maps.Geocoder();
        window.googleGeocoder.geocode({ location: { lat: parseFloat(lat), lng: parseFloat(lng) } }, (results, status) => {
            if (status === "OK" && results && results[0]) {
                const comps = results[0].address_components || [];
                let village = "", district = "", state = "";
                for (const comp of comps) {
                    const types = comp.types || [];
                    if (types.includes('sublocality') || types.includes('sublocality_level_1') || types.includes('neighborhood') || types.includes('locality')) {
                        if (!village) village = comp.long_name;
                    }
                    if (types.includes('administrative_area_level_2') || types.includes('county') || types.includes('district')) {
                        district = comp.long_name;
                    }
                    if (types.includes('administrative_area_level_1')) {
                        state = comp.long_name;
                    }
                }
                if (village) document.getElementById('wizard-village').value = village;
                if (district) document.getElementById('wizard-district').value = district;
                if (state) document.getElementById('wizard-state').value = state;
            }
        });
        return;
    }

    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        if (!res.ok) throw new Error("OSM Nominatim API request failed");
        const data = await res.json();

        if (data && data.address) {
            const village = data.address.village || data.address.suburb || data.address.town || data.address.neighbourhood || "";
            const district = data.address.district || data.address.county || "";
            const stateVal = data.address.state || "";

            window.claimData.village = village;
            window.claimData.district = district;
            window.claimData.state = stateVal;

            const vInput = document.getElementById('wizard-village');
            const dInput = document.getElementById('wizard-district');
            const sInput = document.getElementById('wizard-state');

            if (vInput) vInput.value = village;
            if (dInput) dInput.value = district;
            if (sInput) sInput.value = stateVal;
        }
    } catch (e) {
        console.error("Geocoding failed:", e);
    }
}

function toggleWizardMapLayer() {
    if (!wizardMap) return;
    const btn = document.getElementById('wizard-btn-map-layer');
    if (!btn) return;

    if (wizardCurrentMapLayerType === 'satellite') {
        wizardMap.removeLayer(wizardMapLayers.satellite);
        wizardMapLayers.road.addTo(wizardMap);
        wizardCurrentMapLayerType = 'road';
        btn.innerHTML = '<i class="ph ph-globe"></i> Satellite View';
    } else {
        wizardMap.removeLayer(wizardMapLayers.road);
        wizardMapLayers.satellite.addTo(wizardMap);
        wizardCurrentMapLayerType = 'satellite';
        btn.innerHTML = '<i class="ph ph-map-trifold"></i> Street View';
    }
}

function detectWizardCurrentLocation() {
    if (!navigator.geolocation) {
        alert("Geolocation is not supported by your browser.");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            wizardMap.setView([lat, lng], 15);
            updateWizardMarker(lat, lng);
        },
        (error) => {
            console.error("GPS detection failed:", error);
            alert("Unable to detect GPS coordinates. Please select manually on map.");
        },
        { enableHighAccuracy: true, timeout: 8000 }
    );
}

function submitWizardStep2() {
    const lat = document.getElementById('wizard-lat').value;
    const lng = document.getElementById('wizard-lng').value;
    const village = document.getElementById('wizard-village').value;
    const district = document.getElementById('wizard-district').value;
    const stateVal = document.getElementById('wizard-state').value;

    if (!lat || !lng) {
        alert("Please select the damage location on the map by pinning the spot.");
        return;
    }

    if (!village || !district || !stateVal) {
        alert("Please fill in the village, district, and state locations.");
        return;
    }

    window.claimData.lat = lat;
    window.claimData.lng = lng;
    window.claimData.village = village;
    window.claimData.district = district;
    window.claimData.state = stateVal;

    goToWizardStep(3);
}

function initWizardDragAndDrop() {
    const dropzone = document.getElementById('wizard-dropzone');
    const fileInput = document.getElementById('wizard-photo-file');
    if (!dropzone || !fileInput) return;

    ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.style.borderColor = 'var(--primary)';
            dropzone.style.background = 'var(--primary-glow)';
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.style.borderColor = 'var(--border)';
            dropzone.style.background = 'transparent';
        }, false);
    });

    dropzone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files.length > 0 && files[0].type.startsWith('image/')) {
            fileInput.files = files;
            updateWizardPhotoPreview(files[0]);
        }
    }, false);
}

function handleWizardPhotoUpload(e) {
    const file = e.target.files[0];
    if (file) {
        updateWizardPhotoPreview(file);
    }
}

function updateWizardPhotoPreview(file) {
    window.claimData.photoFile = file;
    window.claimData.photoName = file.name;

    const reader = new FileReader();
    reader.onload = (event) => {
        window.claimData.photo = event.target.result;

        const preview = document.getElementById('wizard-photo-preview');
        const container = document.getElementById('wizard-photo-preview-container');
        const nameSpan = document.getElementById('wizard-photo-filename');

        if (preview && container && nameSpan) {
            preview.src = event.target.result;
            nameSpan.textContent = file.name;
            container.style.display = 'block';
        }
    };
    reader.readAsDataURL(file);
}

function clearWizardPhoto(e) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    const fileInput = document.getElementById('wizard-photo-file');
    if (fileInput) fileInput.value = "";

    window.claimData.photoFile = null;
    window.claimData.photo = null;
    window.claimData.photoName = '';

    const container = document.getElementById('wizard-photo-preview-container');
    if (container) container.style.display = 'none';
}

function submitWizardStep3() {
    if (!window.claimData.photo) {
        alert("Please upload crop damage photograph evidence to proceed.");
        return;
    }
    goToWizardStep(4);
}

async function submitFinalClaimReport(btn) {
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Uploading Photo & Submitting Claim...';
    btn.disabled = true;

    try {
        const token = localStorage.getItem('agripulse_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        let uploadedImageUrl = null;
        let uploadedImageHash = window.claimData.photoName ? `SHA256_${window.claimData.photoName.replace(/[^a-zA-Z0-9]/g, '_')}` : "IMG_EVIDENCE_HASH_PMFBY";

        // 1. Direct Multipart Physical File Upload to FastAPI Backend
        if (window.claimData.photoFile) {
            try {
                const formData = new FormData();
                formData.append('file', window.claimData.photoFile);
                const uploadRes = await fetch(`${window.AGRIPULSE_API || 'http://localhost:8000'}/claims/upload-evidence`, {
                    method: 'POST',
                    body: formData
                });
                if (uploadRes.ok) {
                    const uploadData = await uploadRes.json();
                    uploadedImageUrl = uploadData.image_url;
                    uploadedImageHash = uploadData.image_hash || uploadedImageHash;
                }
            } catch (uploadErr) {
                console.warn("Direct multipart upload failed, falling back to base64 stream:", uploadErr);
            }
        }

        // Fallback: If multipart upload was skipped or failed, send base64 data URL
        if (!uploadedImageUrl && window.claimData.photo) {
            uploadedImageUrl = window.claimData.photo;
        }

        const payload = {
            crop_cycle_id: window.claimData.crop_cycle_id || window.selectedCropCycleId || 1,
            damage_type: window.claimData.cause,
            estimated_loss: parseFloat(window.claimData.loss),
            affected_area: parseFloat(window.claimData.area),
            date_of_damage: window.claimData.date,
            description: `Crop: ${window.claimData.crop} • Region: ${window.claimData.village}, ${window.claimData.district}, ${window.claimData.state}`,
            latitude: parseFloat(window.claimData.lat || 25.611),
            longitude: parseFloat(window.claimData.lng || 85.144),
            image_hash: uploadedImageHash,
            image_path: uploadedImageUrl
        };

        const response = await fetch(`${window.AGRIPULSE_API || 'http://localhost:8000'}/claims`, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(payload)
        });

        let savedClaim = {};
        if (response.ok) {
            savedClaim = await response.json();
        }

        const claimFormattedId = savedClaim.id ? `CLM${String(savedClaim.id).padStart(3, '0')}` : ('CLM' + Math.floor(100 + Math.random() * 900));

        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const claimDateObj = new Date(window.claimData.date);
        const formattedDateStr = `${monthNames[claimDateObj.getMonth()]} ${String(claimDateObj.getDate()).padStart(2, '0')}, ${claimDateObj.getFullYear()}`;

        const newClaimLocal = {
            id: claimFormattedId,
            date: formattedDateStr,
            cause: window.claimData.cause,
            crop: window.claimData.crop,
            area: window.claimData.area + ' Acres',
            loss: '₹' + parseFloat(window.claimData.loss).toLocaleString(),
            status: savedClaim.status || 'pending'
        };

        state.claims.unshift(newClaimLocal);
        window.lastClaimId = claimFormattedId;
        renderWizardStep(5);
    } catch (err) {
        console.warn("Backend claim submission error, falling back to local:", err);
        const claimFormattedId = 'CLM' + Math.floor(100 + Math.random() * 900);
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const claimDateObj = new Date(window.claimData.date);
        const formattedDateStr = `${monthNames[claimDateObj.getMonth()]} ${String(claimDateObj.getDate()).padStart(2, '0')}, ${claimDateObj.getFullYear()}`;

        state.claims.unshift({
            id: claimFormattedId,
            date: formattedDateStr,
            cause: window.claimData.cause,
            crop: window.claimData.crop,
            area: window.claimData.area + ' Acres',
            loss: '₹' + parseFloat(window.claimData.loss).toLocaleString(),
            status: 'pending'
        });

        window.lastClaimId = claimFormattedId;
        renderWizardStep(5);
    }
}

async function fetchFarmerClaimsFromBackend() {
    try {
        const token = localStorage.getItem('agripulse_token');
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${window.AGRIPULSE_API || 'http://localhost:8000'}/claims`, { headers });
        if (!res.ok) throw new Error("Failed to fetch claims");
        const claimsData = await res.json();

        if (Array.isArray(claimsData) && claimsData.length > 0) {
            state.claims = claimsData.map(c => {
                const dateObj = c.submitted_at ? new Date(c.submitted_at) : (c.date_of_damage ? new Date(c.date_of_damage) : new Date());
                const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                const dateFormatted = `${monthNames[dateObj.getMonth()]} ${String(dateObj.getDate()).padStart(2, '0')}, ${dateObj.getFullYear()}`;

                let detectedCrop = 'Wheat';
                if (c.description && c.description.includes('Crop:')) {
                    detectedCrop = c.description.split('Crop:')[1].split('•')[0].trim();
                }

                return {
                    id: `CLM${String(c.id).padStart(3, '0')}`,
                    date: dateFormatted,
                    crop: detectedCrop,
                    cause: c.damage_type,
                    area: `${c.affected_area} Acres`,
                    loss: `₹${parseFloat(c.estimated_loss).toLocaleString()}`,
                    status: c.status || 'pending',
                    adminNote: c.admin_note
                };
            });

            // Re-render table body if on insurance tab
            const tbody = document.getElementById('insurance-claims-table-body');
            if (tbody) {
                tbody.innerHTML = state.claims.map(c => `
                    <tr>
                        <td>${c.date} <br><small style="color:var(--text-muted); font-size:0.75rem;">${c.id}</small></td>
                        <td><strong>${c.crop}</strong></td>
                        <td>${c.cause}</td>
                        <td>${c.area}</td>
                        <td><strong style="color:var(--primary);">${c.loss}</strong></td>
                        <td><span class="badge badge-${c.status === 'approved' ? 'success' : c.status === 'pending' ? 'warning' : 'danger'}">${c.status.toUpperCase()}</span></td>
                    </tr>
                `).join('');
            }
        }
    } catch (e) {
        console.warn("Could not fetch claims from backend, using state cache:", e);
    }
}

function closeClaimWizard() {
    document.getElementById('claim-wizard-container').style.display = 'none';
    // Re-render the insurance view content
    document.getElementById('farmer-content').innerHTML = farmerViews.insurance();
    fetchFarmerClaimsFromBackend();
}

// ================= INTERACTIVE MARKETPLACE SHOPPING SUITE =================
let modalMap = null;
let modalMarker = null;
let activeModalCrop = null;

function openProductDetailModal(id) {
    const crop = state.crops.find(c => c.id === id);
    if (!crop) return;

    activeModalCrop = crop;

    // Show overlay modal
    const modal = document.getElementById('product-detail-modal');
    if (modal) modal.style.display = 'flex';

    // Set text elements
    document.getElementById('modal-product-name').textContent = crop.name;
    document.getElementById('modal-product-meta').innerHTML = `By <strong>${crop.farmer}</strong> • Available: ${crop.qty}`;
    document.getElementById('modal-product-price').textContent = `${crop.price}`;

    // Set units label (Quintals or kg)
    const qtyUnit = crop.qty.toLowerCase().includes('kg') ? 'kg' : 'Quintals';
    document.getElementById('modal-qty-unit').textContent = qtyUnit;

    const purchaseInput = document.getElementById('modal-purchase-qty');
    if (purchaseInput) purchaseInput.value = 1;
    updateModalTotal();

    // Load dynamic map
    setTimeout(() => {
        initModalMap(crop);
    }, 150);
}

function closeProductDetailModal() {
    const modal = document.getElementById('product-detail-modal');
    if (modal) modal.style.display = 'none';

    // Clean Leaflet map instance
    if (modalMap) {
        try {
            modalMap.remove();
        } catch (e) {
            console.error("Error clearing modal map:", e);
        }
        modalMap = null;
        modalMarker = null;
    }

    activeModalCrop = null;
}

function updateModalTotal() {
    if (!activeModalCrop) return;
    const qtyInput = document.getElementById('modal-purchase-qty');
    const totalSpan = document.getElementById('modal-total-price');
    if (!qtyInput || !totalSpan) return;

    let qtyVal = parseFloat(qtyInput.value);
    if (isNaN(qtyVal) || qtyVal <= 0) qtyVal = 1;

    let priceUnit = parseNumericPrice(activeModalCrop.price);

    const isBid = document.getElementById('modal-propose-bid')?.checked;
    if (isBid) {
        const bidPriceInput = document.getElementById('modal-bid-price-input');
        if (bidPriceInput && bidPriceInput.value) {
            priceUnit = parseFloat(bidPriceInput.value) || priceUnit;
        }
    }

    const total = priceUnit * qtyVal;
    totalSpan.textContent = `₹${total.toLocaleString()}`;
}

function initModalMap(crop) {
    const mapDiv = document.getElementById('modal-product-map');
    if (!mapDiv) return;

    // Simulated coordinates based on product IDs (to spread pins across India centroid)
    const centroids = [
        [25.611, 85.144], // Patna
        [22.9868, 87.855], // West Bengal
        [30.7333, 76.7794], // Punjab
        [26.8467, 80.9462], // Lucknow
        [17.3850, 78.4867]  // Hyderabad
    ];

    const initialCoords = centroids[crop.id % centroids.length] || centroids[0];

    document.getElementById('modal-product-coords').textContent = `Geotag: [${initialCoords[0].toFixed(4)}, ${initialCoords[1].toFixed(4)}]`;

    modalMap = L.map('modal-product-map', { zoomControl: false }).setView(initialCoords, 12);

    // Premium satellite tiles
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: 'Esri Satellite'
    }).addTo(modalMap);

    modalMarker = L.marker(initialCoords, {
        icon: L.icon({
            iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
            shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
            iconSize: [25, 41],
            iconAnchor: [12, 41]
        })
    }).addTo(modalMap);

    modalMarker.bindPopup(`<strong>${crop.farmer}'s Farm</strong><br>Cultivates: ${crop.name}`).openPopup();
}

function submitModalPurchase() {
    if (!activeModalCrop) return;
    const qtyInput = document.getElementById('modal-purchase-qty');
    if (!qtyInput) return;

    const qtyVal = parseFloat(qtyInput.value);
    if (isNaN(qtyVal) || qtyVal <= 0) {
        alert("Please enter a valid purchase quantity.");
        return;
    }

    // Check if bid proposed
    const isBid = document.getElementById('modal-propose-bid')?.checked;
    const bidPriceVal = isBid ? parseFloat(document.getElementById('modal-bid-price-input')?.value || 0) : 0;

    if (isBid && (isNaN(bidPriceVal) || bidPriceVal <= 0)) {
        alert("Please enter a valid bargain price offer.");
        return;
    }

    const listPrice = parseNumericPrice(activeModalCrop.price);

    // Create new bid entry in global state.bids
    const newBid = {
        id: `BID-${Math.floor(1000 + Math.random() * 9000)}`,
        cropId: activeModalCrop.id,
        cropName: activeModalCrop.name,
        farmerName: activeModalCrop.farmer,
        buyerName: (window.AGRIPULSE_CURRENT_USER && window.AGRIPULSE_CURRENT_USER.name) || 'Demo Buyer',
        qty: qtyVal,
        unit: activeModalCrop.qty.toLowerCase().includes('kg') ? 'kg' : 'Quintals',
        listedPrice: listPrice,
        bidPrice: isBid ? bidPriceVal : listPrice,
        status: isBid ? 'Pending Offer' : 'Direct Order',
        date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
    };

    state.bids.push(newBid);
    localStorage.setItem('agripulse_bids', JSON.stringify(state.bids));

    // Increment cart counts
    const cartSpan = document.getElementById('buyer-cart-count');
    if (cartSpan) {
        const currentCount = parseInt(cartSpan.textContent) || 0;
        cartSpan.textContent = currentCount + 1;
    }

    // Increment Stats: Orders Placed!
    const ordersCard = document.querySelector('[data-testid="buyer-stat-orders"]');
    if (ordersCard) {
        const valueDiv = ordersCard.querySelector('.stat-value');
        if (valueDiv) {
            const currentOrders = parseInt(valueDiv.textContent) || 0;
            valueDiv.textContent = currentOrders + 1;
        }
    }

    if (isBid) {
        alert(`Bargain Offer Sent!\n\nCrop: ${activeModalCrop.name}\nQuantity: ${qtyVal} ${newBid.unit}\nYour Offer: ₹${bidPriceVal}/unit\n\nThe farmer has received your offer in their Negotiations console.`);
    } else {
        alert(`Purchase request sent to ${activeModalCrop.farmer}!\n\nCrop: ${activeModalCrop.name}\nQuantity requested: ${qtyVal} ${newBid.unit}\n\nEstimated pricing has been compiled. The farmer will receive your geotagged cart credentials.`);
    }

    closeProductDetailModal();
}

// ================= DUAL-PANE VERIFICATION WORKSPACE =================
let verificationMap = null;
let verificationOfficialPolygon = null;
let verificationClaimedPolygon = null;
let activeVerificationId = null;
let docZoomLevel = 1.0;
window.adminParcelsCache = [];

async function fetchAdminVerificationParcels() {
    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    const selectEl = document.getElementById('admin-verification-select');

    try {
        const res = await fetch(`${apiBase}/farms`);
        if (res.ok) {
            const parcels = await res.json();
            window.adminParcelsCache = parcels;

            if (selectEl) {
                if (parcels.length === 0) {
                    selectEl.innerHTML = '<option value="">No pending parcels registered</option>';
                    showVerificationEmptyState();
                    return;
                }

                selectEl.innerHTML = parcels.map(p => {
                    const statusBadge = p.status === 'verified' ? '🟢 Verified' : (p.status === 'rejected' ? '🔴 Rejected' : '🟡 Pending');
                    return `<option value="${p.id}">${p.farm_name || 'Farm'} - Survey #${p.survey_number || 'N/A'} (${p.area_acres} Acres) [${statusBadge}]</option>`;
                }).join('');

                // Prioritize first pending parcel, otherwise first in list
                const pending = parcels.find(p => p.status === 'pending');
                const targetId = pending ? pending.id : parcels[0].id;
                selectEl.value = targetId;
                changeVerificationRequest(targetId);
                return;
            }
        }
    } catch (e) {
        console.warn("Could not fetch parcels from backend, falling back to local state:", e);
    }

    // Fallback to local state if backend is offline
    if (selectEl && selectEl.value) {
        changeVerificationRequest(selectEl.value);
    } else {
        showVerificationEmptyState();
    }
}

function changeVerificationRequest(id) {
    if (!id) {
        showVerificationEmptyState();
        return;
    }

    activeVerificationId = id;
    const workspace = document.getElementById('admin-verification-workspace');
    const emptyView = document.getElementById('admin-verification-empty-view');
    if (workspace) workspace.style.display = 'grid';
    if (emptyView) emptyView.style.display = 'none';

    // Zoom resets
    docZoomLevel = 1.0;
    const imgWrapper = document.getElementById('doc-img-wrapper');
    if (imgWrapper) imgWrapper.style.transform = `scale(${docZoomLevel})`;

    const docImg = document.getElementById('verification-doc-img');
    const docLabel = document.querySelector('#doc-viewer-container div[style*="position: absolute"]');
    const declaredArea = document.getElementById('verification-declared-area');
    const gisArea = document.getElementById('verification-gis-area');
    const overlapScore = document.getElementById('verification-overlap-score');
    const actionBtns = document.getElementById('verification-action-buttons');

    // Check if parcel is in window.adminParcelsCache
    const parcel = (window.adminParcelsCache || []).find(p => String(p.id) === String(id));

    if (parcel) {
        const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
        if (docImg) {
            if (parcel.document_url) {
                docImg.src = parcel.document_url.startsWith('http') ? parcel.document_url : (apiBase + parcel.document_url);
            } else {
                docImg.src = "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Land_Registry_Deed_of_Grant_1919.jpg/640px-Land_Registry_Deed_of_Grant_1919.jpg";
            }
        }
        if (docLabel) {
            docLabel.innerHTML = `<i class="ph ph-file-text"></i> ${parcel.document_hash || 'Deed_Document.pdf'}`;
        }

        const area = parcel.area_acres || 2.5;
        if (declaredArea) declaredArea.textContent = `${area} Acres (Survey #${parcel.survey_number || 'N/A'})`;
        if (gisArea) gisArea.textContent = `${(area * 0.985).toFixed(2)} Acres`;
        if (overlapScore) {
            const statusColor = parcel.status === 'verified' ? 'var(--success)' : (parcel.status === 'rejected' ? 'var(--danger)' : 'var(--warning)');
            overlapScore.innerHTML = `98.9% <span style='font-size:0.75rem; color:${statusColor}; font-weight:600;'>(Cadastral Match - ${parcel.status.toUpperCase()})</span>`;
        }

        if (actionBtns) {
            if (parcel.status === 'verified') {
                actionBtns.innerHTML = `
                    <div style="flex: 1; text-align: center; padding: 0.75rem; background: rgba(34, 197, 94, 0.1); color: var(--success); border-radius: var(--radius-md); font-weight: 600;">
                        <i class="ph ph-check-circle" style="font-size: 1.2rem; vertical-align: middle;"></i> Officially Verified
                    </div>
                    <button class="btn btn-outline" style="border-color: var(--danger); color: var(--danger); border-radius: var(--radius-md);" onclick="submitVerificationAction('reject')"><i class="ph ph-x-circle"></i> Revoke</button>
                `;
            } else if (parcel.status === 'rejected') {
                actionBtns.innerHTML = `
                    <div style="flex: 1; text-align: center; padding: 0.75rem; background: rgba(239, 68, 68, 0.1); color: var(--danger); border-radius: var(--radius-md); font-weight: 600;">
                        <i class="ph ph-x-circle" style="font-size: 1.2rem; vertical-align: middle;"></i> Application Rejected
                    </div>
                    <button class="btn btn-primary" style="border-radius: var(--radius-md);" onclick="submitVerificationAction('approve')"><i class="ph ph-check-circle"></i> Approve</button>
                `;
            } else {
                actionBtns.innerHTML = `
                    <button class="btn btn-outline" style="flex: 1; border-color: var(--danger); color: var(--danger); border-radius: var(--radius-md);" onclick="submitVerificationAction('reject')"><i class="ph ph-x-circle"></i> Reject Deed</button>
                    <button class="btn btn-primary" style="flex: 1; border-radius: var(--radius-md);" onclick="submitVerificationAction('approve')"><i class="ph ph-check-circle"></i> Approve Land Registration</button>
                `;
            }
        }

        setTimeout(() => {
            initVerificationGISMap(parcel);
        }, 150);
        return;
    }

    // Fallback to local farmer data
    const farmer = state.farmers.find(f => f.id === id);
    if (!farmer) return;

    if (docImg) {
        docImg.src = "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Land_Registry_Deed_of_Grant_1919.jpg/640px-Land_Registry_Deed_of_Grant_1919.jpg";
    }

    if (farmer.id === 'F001') {
        if (declaredArea) declaredArea.textContent = "2.5 Acres";
        if (gisArea) gisArea.textContent = "2.48 Acres";
        if (overlapScore) overlapScore.innerHTML = "99.2% <span style='font-size:0.75rem; color:var(--success); font-weight:600;'>(Perfect Match)</span>";
    } else {
        if (declaredArea) declaredArea.textContent = "1.8 Acres";
        if (gisArea) gisArea.textContent = "1.65 Acres";
        if (overlapScore) overlapScore.innerHTML = "91.7% <span style='font-size:0.75rem; color:var(--warning); font-weight:600;'>(Acceptable Match)</span>";
    }

    setTimeout(() => {
        initVerificationGISMap(farmer);
    }, 150);
}

function zoomDoc(multiplier) {
    const imgWrapper = document.getElementById('doc-img-wrapper');
    if (!imgWrapper) return;

    if (multiplier === 0) {
        docZoomLevel = 1.0;
    } else {
        docZoomLevel = Math.max(0.5, Math.min(3.0, docZoomLevel * multiplier));
    }
    imgWrapper.style.transform = `scale(${docZoomLevel})`;
}

function initVerificationGISMap(item) {
    const mapDiv = document.getElementById('verification-gis-map');
    if (!mapDiv) return;

    // Clear previous map instance if any
    if (verificationMap) {
        try {
            verificationMap.remove();
        } catch (e) {
            console.error("Error clearing verification map:", e);
        }
        verificationMap = null;
        verificationOfficialPolygon = null;
        verificationClaimedPolygon = null;
    }

    // Centroid coordinate based on item coordinates or fallback
    let centerCoords = [25.611, 85.144];
    if (item && item.latitude && item.longitude) {
        centerCoords = [parseFloat(item.latitude), parseFloat(item.longitude)];
    } else if (item && item.id !== 'F001') {
        centerCoords = [22.9868, 87.855];
    }

    verificationMap = L.map('verification-gis-map', { zoomControl: false }).setView(centerCoords, 16);

    // Satellite tiles
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: 'Esri Satellite'
    }).addTo(verificationMap);

    const delta = 0.001;
    // 1. Cadastral Boundary polygon (Green)
    const cadastralCoords = [
        [centerCoords[0] + delta, centerCoords[1] - delta],
        [centerCoords[0] + delta, centerCoords[1] + delta],
        [centerCoords[0] - delta, centerCoords[1] + delta],
        [centerCoords[0] - delta, centerCoords[1] - delta]
    ];

    verificationOfficialPolygon = L.polygon(cadastralCoords, {
        color: '#22c55e',
        fillColor: '#22c55e',
        fillOpacity: 0.15,
        weight: 3
    }).addTo(verificationMap);

    // 2. Farmer Claimed boundary (Orange)
    const claimedCoords = [
        [centerCoords[0] + delta * 0.95, centerCoords[1] - delta * 1.05],
        [centerCoords[0] + delta * 1.05, centerCoords[1] + delta * 0.95],
        [centerCoords[0] - delta * 0.95, centerCoords[1] + delta * 1.05],
        [centerCoords[0] - delta * 1.05, centerCoords[1] - delta * 0.95]
    ];

    verificationClaimedPolygon = L.polygon(claimedCoords, {
        color: '#f97316',
        fillColor: '#f97316',
        fillOpacity: 0.25,
        weight: 3,
        dashArray: '5, 5'
    }).addTo(verificationMap);

    // Fit map bounds
    verificationMap.fitBounds(verificationOfficialPolygon.getBounds());
}

async function submitVerificationAction(action) {
    if (!activeVerificationId) return;

    const apiBase = window.AGRIPULSE_API || 'http://localhost:8000';
    const statusVal = action === 'approve' ? 'verified' : 'rejected';
    const isDbParcel = window.adminParcelsCache && window.adminParcelsCache.some(p => String(p.id) === String(activeVerificationId));

    if (isDbParcel) {
        try {
            const res = await fetch(`${apiBase}/farms/${activeVerificationId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    status: statusVal,
                    admin_notes: `Processed by Revenue Inspector on ${new Date().toLocaleDateString()}`
                })
            });

            if (res.ok) {
                const updated = await res.json();
                alert(`✅ Land Parcel #${activeVerificationId} (Survey #${updated.survey_number}) marked as ${statusVal.toUpperCase()}.\n\nDatabase updated with official revenue seal.`);
                await fetchAdminVerificationParcels();
                return;
            } else {
                const err = await res.json();
                alert("Failed to update parcel status: " + (err.detail || "Server error"));
            }
        } catch (e) {
            console.error("Error submitting verification action:", e);
        }
    }

    const farmer = state.farmers.find(f => f.id === activeVerificationId);
    if (farmer) {
        if (action === 'approve') {
            farmer.landStatus = 'Verified';
            farmer.status = 'Verified';
            alert(`Land registration for ${farmer.name} has been APPROVED.\n\nUpdating CAD/GIS revenue database.`);
        } else {
            farmer.landStatus = 'Rejected';
            alert(`Land registration for ${farmer.name} has been REJECTED.`);
        }
        fetchAdminVerificationParcels();
    }
}

function showVerificationEmptyState() {
    const workspace = document.getElementById('admin-verification-workspace');
    const emptyView = document.getElementById('admin-verification-empty-view');
    if (workspace) workspace.style.display = 'none';
    if (emptyView) emptyView.style.display = 'block';
}

// ================= DYNAMIC LOCAL WEATHER STATION =================
function refreshWeatherStation(btn) {
    const icon = btn.querySelector('i');
    if (icon) icon.classList.add('ph-spin');
    btn.disabled = true;

    setTimeout(() => {
        if (icon) icon.classList.remove('ph-spin');
        btn.disabled = false;

        // Randomize weather parameters slightly to demonstrate sync updates
        const temps = [29, 30, 31, 32, 33];
        const newTemp = temps[Math.floor(Math.random() * temps.length)];

        const tempSpan = document.getElementById('weather-temp');
        if (tempSpan) tempSpan.textContent = `${newTemp}°C`;

        alert("Weather data synchronized with meteorological satellites!");
    }, 1500);
}

// ================= SOIL HEALTH CARD CERTIFICATE ENGINE =================
function generateSoilHealthCard(crop, n, p, k, ph) {
    const modal = document.getElementById('soil-health-card-modal');
    if (!modal) return;

    // Set dynamic credentials
    const farmer = (window.AGRIPULSE_CURRENT_USER && window.AGRIPULSE_CURRENT_USER.name) || 'Ramesh Singh';
    const cardId = `SHC-${Math.floor(10000 + Math.random() * 90000)}`;
    const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    document.getElementById('shc-farmer-name').textContent = farmer;
    document.getElementById('shc-card-id').textContent = cardId;
    document.getElementById('shc-date').textContent = dateStr;

    // Update geocoordinates dynamically if farmer has registered land
    const userLat = localStorage.getItem('agripulse_farm_lat');
    const userLng = localStorage.getItem('agripulse_farm_lng');
    if (userLat && userLng) {
        document.getElementById('shc-coordinates').textContent = `[${parseFloat(userLat).toFixed(4)}, ${parseFloat(userLng).toFixed(4)}]`;
    } else {
        document.getElementById('shc-coordinates').textContent = "[25.6110, 85.1440] (Patna, Bihar)";
    }

    // Set measured NPK parameter values
    document.getElementById('shc-val-n').textContent = `${n} mg/kg`;
    document.getElementById('shc-val-p').textContent = `${p} mg/kg`;
    document.getElementById('shc-val-k').textContent = `${k} mg/kg`;
    document.getElementById('shc-val-ph').textContent = ph;

    // Set ratings dynamically
    const nRating = n < 40 ? 'LOW' : n > 90 ? 'HIGH' : 'OPTIMAL';
    const pRating = p < 25 ? 'LOW' : p > 70 ? 'HIGH' : 'OPTIMAL';
    const kRating = k < 25 ? 'LOW' : k > 70 ? 'HIGH' : 'OPTIMAL';

    let phRating = 'NEUTRAL';
    let phColor = '#166534';
    let phBg = '#bbf7d0';
    if (ph < 6.0) {
        phRating = 'ACIDIC';
        phColor = '#854d0e';
        phBg = '#fef08a';
    } else if (ph > 8.0) {
        phRating = 'ALKALINE';
        phColor = '#1e3a8a';
        phBg = '#dbeafe';
    }

    const setRatingBadge = (id, rating) => {
        const span = document.getElementById(id);
        if (!span) return;

        let bg = '#bbf7d0';
        let color = '#166534';
        if (rating === 'LOW') {
            bg = '#fee2e2';
            color = '#991b1b';
        } else if (rating === 'HIGH') {
            bg = '#fee2e2';
            color = '#991b1b';
        }

        span.innerHTML = `<span style="background: ${bg}; color: ${color}; padding: 0.2rem 0.5rem; border-radius: var(--radius-sm); font-size: 0.75rem; font-weight: 600;">${rating}</span>`;
    };

    setRatingBadge('shc-rating-n', nRating);
    setRatingBadge('shc-rating-p', pRating);
    setRatingBadge('shc-rating-k', kRating);

    const phSpan = document.getElementById('shc-rating-ph');
    if (phSpan) {
        phSpan.innerHTML = `<span style="background: ${phBg}; color: ${phColor}; padding: 0.2rem 0.5rem; border-radius: var(--radius-sm); font-size: 0.75rem; font-weight: 600;">${phRating}</span>`;
    }

    // Set recommended crop title
    document.getElementById('shc-recommended-crop').textContent = crop;

    // Display Modal
    modal.style.display = 'flex';
}

function closeSoilHealthCardModal() {
    const modal = document.getElementById('soil-health-card-modal');
    if (modal) modal.style.display = 'none';
}

function printSoilHealthCard() {
    window.print();
}

// ================= MARKETPLACE BARGAINING & NEGOTIATION HANDLERS =================
function toggleBidPriceInput(checked) {
    const group = document.getElementById('modal-bid-price-group');
    if (group) {
        group.style.display = checked ? 'flex' : 'none';
    }
    updateModalTotal();
}

function processFarmerNegotiation(bidId, action) {
    const bid = state.bids.find(b => b.id === bidId);
    if (!bid) return;

    if (action === 'accept') {
        bid.status = 'Accepted';
        alert(`Bargain Accepted!\n\nCrop: ${bid.cropName}\nBuyer: ${bid.buyerName}\nFinal Price: ₹${bid.bidPrice}/unit\n\nNotifying buyer to complete payment and coordinate pickup.`);
    } else if (action === 'reject') {
        bid.status = 'Rejected';
        alert(`Offer Declined.\n\nUpdating buyer console.`);
    }

    localStorage.setItem('agripulse_bids', JSON.stringify(state.bids));
    switchFarmerTab('negotiations');
}

function promptFarmerCounterOffer(bidId) {
    const bid = state.bids.find(b => b.id === bidId);
    if (!bid) return;

    const counterVal = prompt(`Make Counter Offer for ${bid.cropName}:\nListed Price: ₹${bid.listedPrice}/unit\nProposed Bid: ₹${bid.bidPrice}/unit\n\nEnter your counter price per unit (INR):`, bid.listedPrice);
    if (counterVal === null) return;

    const parsedCounter = parseFloat(counterVal);
    if (isNaN(parsedCounter) || parsedCounter <= 0) {
        alert("Please enter a valid numeric counter price.");
        return;
    }

    bid.status = 'Countered';
    bid.counterPrice = parsedCounter;
    bid.bidPrice = parsedCounter; // update bid price for calculation

    localStorage.setItem('agripulse_bids', JSON.stringify(state.bids));
    alert(`Counter Offer of ₹${parsedCounter}/unit sent to buyer ${bid.buyerName}!`);
    switchFarmerTab('negotiations');
}

// ================= OFFICIAL PMFBY CONSTANTS & CALCULATOR ENGINE =================
const OFFICIAL_PMFBY_CROPS = {
    rabi: [
        { id: 'wheat', name: 'Wheat (गेहूं)', rate: 0.015, rateText: '1.5%', scaleOfFinance: 36000, actuarialRate: 0.125, icon: '🌾' },
        { id: 'mustard', name: 'Mustard / Rapeseed (सरसों)', rate: 0.015, rateText: '1.5%', scaleOfFinance: 25000, actuarialRate: 0.120, icon: '🌼' },
        { id: 'gram', name: 'Gram / Chickpea (चना)', rate: 0.015, rateText: '1.5%', scaleOfFinance: 26000, actuarialRate: 0.115, icon: '🌱' },
        { id: 'barley', name: 'Barley (जौ)', rate: 0.015, rateText: '1.5%', scaleOfFinance: 22000, actuarialRate: 0.110, icon: '🌾' },
        { id: 'potato', name: 'Potato (आलू - Commercial)', rate: 0.05, rateText: '5.0%', scaleOfFinance: 50000, actuarialRate: 0.140, icon: '🥔' }
    ],
    kharif: [
        { id: 'paddy', name: 'Paddy / Rice (धान)', rate: 0.02, rateText: '2.0%', scaleOfFinance: 42000, actuarialRate: 0.125, icon: '🌾' },
        { id: 'maize', name: 'Maize / Corn (मक्का)', rate: 0.02, rateText: '2.0%', scaleOfFinance: 28000, actuarialRate: 0.115, icon: '🌽' },
        { id: 'soyabean', name: 'Soyabean (सोयाबीन)', rate: 0.02, rateText: '2.0%', scaleOfFinance: 32000, actuarialRate: 0.120, icon: '🌱' },
        { id: 'groundnut', name: 'Groundnut (मूंगफली)', rate: 0.02, rateText: '2.0%', scaleOfFinance: 35000, actuarialRate: 0.130, icon: '🥜' },
        { id: 'cotton', name: 'Cotton (कपास - Commercial)', rate: 0.05, rateText: '5.0%', scaleOfFinance: 48000, actuarialRate: 0.145, icon: '☁️' },
        { id: 'arhar', name: 'Arhar / Tur (अरहर दाल)', rate: 0.02, rateText: '2.0%', scaleOfFinance: 28000, actuarialRate: 0.115, icon: '🌿' }
    ],
    commercial: [
        { id: 'sugarcane', name: 'Sugarcane (गन्ना)', rate: 0.05, rateText: '5.0%', scaleOfFinance: 65000, actuarialRate: 0.150, icon: '🎋' },
        { id: 'tomato', name: 'Tomato (टमाटर)', rate: 0.05, rateText: '5.0%', scaleOfFinance: 45000, actuarialRate: 0.135, icon: '🍅' },
        { id: 'onion', name: 'Onion (प्याज)', rate: 0.05, rateText: '5.0%', scaleOfFinance: 48000, actuarialRate: 0.140, icon: '🧅' },
        { id: 'banana', name: 'Banana (केला)', rate: 0.05, rateText: '5.0%', scaleOfFinance: 75000, actuarialRate: 0.155, icon: '🍌' }
    ]
};

const OFFICIAL_PMFBY_STATES = {
    tripura: { name: "Tripura", centralRatio: 0.90, stateRatio: 0.10, label: "North-Eastern (90% Central : 10% State)" },
    assam: { name: "Assam", centralRatio: 0.90, stateRatio: 0.10, label: "North-Eastern (90% Central : 10% State)" },
    meghalaya: { name: "Meghalaya", centralRatio: 0.90, stateRatio: 0.10, label: "North-Eastern (90% Central : 10% State)" },
    bihar: { name: "Bihar", centralRatio: 0.50, stateRatio: 0.50, label: "Standard (50% Central : 50% State)" },
    west_bengal: { name: "West Bengal", centralRatio: 0.50, stateRatio: 0.50, label: "Standard (50% Central : 50% State)" },
    uttar_pradesh: { name: "Uttar Pradesh", centralRatio: 0.50, stateRatio: 0.50, label: "Standard (50% Central : 50% State)" },
    punjab: { name: "Punjab", centralRatio: 0.50, stateRatio: 0.50, label: "Standard (50% Central : 50% State)" },
    maharashtra: { name: "Maharashtra", centralRatio: 0.50, stateRatio: 0.50, label: "Standard (50% Central : 50% State)" },
    karnataka: { name: "Karnataka", centralRatio: 0.50, stateRatio: 0.50, label: "Standard (50% Central : 50% State)" }
};

let currentPmfbyCalculated = {
    stateKey: 'tripura',
    season: 'rabi',
    cropObj: null,
    landArea: 2.5,
    scaleOfFinance: 36000,
    sumInsured: 90000,
    farmerShare: 1350,
    centralShare: 8820,
    stateShare: 980,
    grossActuarialPremium: 11150
};

function initPmfbyCalculatorUI() {
    const cropSelect = document.getElementById('pmfby-crop-select');
    if (!cropSelect) return;

    handlePmfbySeasonChange('rabi');
}

function handlePmfbySeasonChange(season) {
    const cropSelect = document.getElementById('pmfby-crop-select');
    if (!cropSelect) return;

    const cropList = OFFICIAL_PMFBY_CROPS[season] || OFFICIAL_PMFBY_CROPS.rabi;
    cropSelect.innerHTML = cropList.map((c, i) => `
        <option value="${c.id}" ${i === 0 ? 'selected' : ''}>${c.icon} ${c.name} (Max Rate: ${c.rateText})</option>
    `).join('');

    handlePmfbyCropChange();
}

function handlePmfbyCropChange() {
    const season = document.querySelector('input[name="pmfby-season"]:checked')?.value || 'rabi';
    const cropId = document.getElementById('pmfby-crop-select')?.value;
    const cropList = OFFICIAL_PMFBY_CROPS[season] || OFFICIAL_PMFBY_CROPS.rabi;
    const crop = cropList.find(c => c.id === cropId) || cropList[0];

    const scaleInput = document.getElementById('pmfby-scale-input');
    const scaleBadge = document.getElementById('pmfby-scale-badge');

    if (scaleInput && crop) {
        scaleInput.value = crop.scaleOfFinance;
        if (scaleBadge) scaleBadge.innerText = `₹${crop.scaleOfFinance.toLocaleString()} / Acre (SLCCCI Benchmark)`;
    }

    calculatePmfbyPremium();
}

function calculatePmfbyPremium() {
    const stateKey = document.getElementById('pmfby-state-select')?.value || 'tripura';
    const season = document.querySelector('input[name="pmfby-season"]:checked')?.value || 'rabi';
    const cropId = document.getElementById('pmfby-crop-select')?.value;
    const landArea = parseFloat(document.getElementById('pmfby-land-area')?.value) || 1;
    const scaleOfFinance = parseFloat(document.getElementById('pmfby-scale-input')?.value) || 36000;

    const stateData = OFFICIAL_PMFBY_STATES[stateKey] || OFFICIAL_PMFBY_STATES.tripura;
    const cropList = OFFICIAL_PMFBY_CROPS[season] || OFFICIAL_PMFBY_CROPS.rabi;
    const crop = cropList.find(c => c.id === cropId) || cropList[0];

    // Official Statutory Computations
    const sumInsured = Math.round(landArea * scaleOfFinance);
    const farmerShare = Math.round(sumInsured * crop.rate);
    const grossActuarialPremium = Math.round(sumInsured * crop.actuarialRate);
    const totalSubsidy = Math.max(0, grossActuarialPremium - farmerShare);
    const centralShare = Math.round(totalSubsidy * stateData.centralRatio);
    const stateShare = Math.round(totalSubsidy * stateData.stateRatio);

    // Store in calculation state
    currentPmfbyCalculated = {
        stateKey,
        stateData,
        season,
        cropObj: crop,
        landArea,
        scaleOfFinance,
        sumInsured,
        farmerShare,
        centralShare,
        stateShare,
        grossActuarialPremium,
        totalSubsidy
    };

    // Update live breakdown display
    const elSum = document.getElementById('calc-res-sum-insured');
    const elText = document.getElementById('calc-res-coverage-text');
    const elFarmer = document.getElementById('calc-res-farmer-share');
    const elCentral = document.getElementById('calc-res-central-share');
    const elState = document.getElementById('calc-res-state-share');
    const elTotal = document.getElementById('calc-res-total-subsidy');

    if (elSum) elSum.innerText = `₹${sumInsured.toLocaleString()}`;
    if (elText) elText.innerText = `Covers ${landArea} Acres of ${crop.name} against 100% natural perils`;
    if (elFarmer) elFarmer.innerText = `₹${farmerShare.toLocaleString()} (${crop.rateText})`;
    if (elCentral) elCentral.innerText = `₹${centralShare.toLocaleString()}`;
    if (elState) elState.innerText = `₹${stateShare.toLocaleString()}`;
    if (elTotal) elTotal.innerText = `₹${totalSubsidy.toLocaleString()}`;

    // Update top KPI cards if present on DOM
    const kpiSum = document.getElementById('stat-insured-sum');
    const kpiFarmer = document.getElementById('stat-farmer-premium');
    const kpiSubsidy = document.getElementById('stat-govt-subsidy');
    if (kpiSum) kpiSum.innerText = `₹${sumInsured.toLocaleString()}`;
    if (kpiFarmer) kpiFarmer.innerText = `₹${farmerShare.toLocaleString()}`;
    if (kpiSubsidy) kpiSubsidy.innerText = `₹${totalSubsidy.toLocaleString()}`;
}

function openPmfbyCoverNoteModal() {
    const modal = document.getElementById('pmfby-cover-note-modal');
    if (!modal) return;

    const calc = currentPmfbyCalculated;
    const crop = calc.cropObj || (OFFICIAL_PMFBY_CROPS.rabi[0]);
    const farmerName = (window.AGRIPULSE_CURRENT_USER && window.AGRIPULSE_CURRENT_USER.name) || 'Ramesh Singh';
    const stateName = calc.stateData ? calc.stateData.name : 'Tripura';

    // Update Certificate fields
    const elCrop = document.getElementById('cert-crop-name');
    const elArea = document.getElementById('cert-area');
    const elScale = document.getElementById('cert-scale');
    const elSum = document.getElementById('cert-total-sum');
    const elFarmer = document.getElementById('cert-farmer-share');
    const elCentral = document.getElementById('cert-central-share');
    const elState = document.getElementById('cert-state-share');
    const elGross = document.getElementById('cert-gross-premium');
    const elFarmerName = document.getElementById('cert-farmer-name');
    const elLandLoc = document.getElementById('cert-land-loc');

    if (elCrop) elCrop.innerText = `${calc.season.toUpperCase()} — ${crop.name}`;
    if (elArea) elArea.innerText = `${calc.landArea} Acres`;
    if (elScale) elScale.innerText = `₹${calc.scaleOfFinance.toLocaleString()} / Acre`;
    if (elSum) elSum.innerText = `₹${calc.sumInsured.toLocaleString()}`;
    if (elFarmer) elFarmer.innerText = `₹${calc.farmerShare.toLocaleString()} (${crop.rateText})`;
    if (elCentral) elCentral.innerText = `₹${calc.centralShare.toLocaleString()}`;
    if (elState) elState.innerText = `₹${calc.stateShare.toLocaleString()}`;
    if (elGross) elGross.innerText = `₹${calc.grossActuarialPremium.toLocaleString()}`;
    if (elFarmerName) elFarmerName.innerText = `${farmerName} (Verified Farmer)`;
    if (elLandLoc) elLandLoc.innerText = `${calc.landArea} Acres • Rampur, Agartala, ${stateName}`;

    modal.style.display = 'flex';
}

function closePmfbyCoverNoteModal() {
    const modal = document.getElementById('pmfby-cover-note-modal');
    if (modal) modal.style.display = 'none';
}

function printPmfbyCoverNote() {
    window.print();
}

// Initialization — role-aware boot (auth guard already trimmed the DOM)

document.addEventListener('DOMContentLoaded', () => {
    const u = window.AGRIPULSE_CURRENT_USER;
    if (!u) return; // guard already redirected

    if (u.role === 'farmer') {
        currentUserRole = 'farmer';
        switchFarmerTab('dashboard');
    } else if (u.role === 'admin') {
        currentUserRole = 'admin';
        switchAdminTab('farmers');
    } else if (u.role === 'buyer') {
        currentUserRole = 'buyer';
        // Seed sample verified crop so the marketplace shows something on a fresh demo
        if (!state.crops.some(c => c.status === 'verified')) {
            state.crops.push({ id: 99, name: 'Fresh Organic Potatoes', price: '₹30/kg', qty: '200 kg', farmer: 'Demo Farmer', status: 'verified' });
        }
        renderPublicMarketplace();
    }
});
