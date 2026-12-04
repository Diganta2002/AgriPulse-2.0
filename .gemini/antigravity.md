# AgriPulse — Project Memory & AI Agent Work Log

> **Purpose**: Persistent memory of AgriPulse architecture, design decisions, and all AI agent work completed previously. Future AI sessions should read this file before modifying `frontend/` or `backend/` files to preserve consistency and avoid re-introducing removed features.

---

## 1. Project Overview

**AgriPulse** is a smart agriculture management & B2B/farmer-to-buyer marketplace web application.

- **Backend**: Python FastAPI (`backend/main.py`, `backend/database.py`, `backend/db_models.py`, `backend/schemas.py`, `backend/seed.py`, `backend/routes/auth.py`). Default API base URL configured in `frontend/config.js` as `http://localhost:8000`.
- **Frontend**: Static HTML / CSS / Vanilla JS pages in `frontend/` using Phosphor Icons (`@phosphor-icons/web`), Google Fonts (`Fraunces`, `Plus Jakarta Sans`, `Space Grotesk`), and `localStorage` for client-side marketplace state.
- **Key Portals**:
  - `frontend/index.html` — Landing page
  - `frontend/market.html` — Farmer & Trader Marketplace Dashboard (**Orange Neumorphic theme**)
  - `frontend/buyer.html` — B2B Buyer Procurement Portal (**Blue Neumorphic theme**)
  - `frontend/download_pdf.html` — Architecture/PDF download page (`AgriPulse_Marketplace_Architecture_Lineup.pdf`)
- **Repository Note**: Workspace is **not** a git repository. Validate HTML/JS edits via Node.js script syntax & tag-balance checks (`new Function(code)` and open/close tag counts).

---

## 2. Design System & UI Standards

Both `frontend/buyer.html` and `frontend/market.html` follow a **Quiet, Zero-Glow Neumorphic** design:

1. **Neumorphism (Zero-Glow / Quiet Chrome)**:
   - Raised cards, inset inputs, subtle pressed states (`--nm-raised`, `--nm-inset`, `--nm-subtle`, `--nm-pressed`).
   - **No outer neon glows or distracting extra box shadows** on modals, cards, or inputs (explicitly removed per user feedback).
   - Clean, uncrowded top navigation bar (`<header class="topbar">`) with core tabs, quick theme toggle (light/dark), cart button, and user profile dropdown.
2. **Color Palettes**:
   - **`frontend/buyer.html` (Blue Theme)**:
     - Primary accent: `hsl(215, 84%, 48%)` (`--primary-hover: hsl(215, 84%, 40%)`)
     - Converted from green to blue for clear visual separation from the farmer/market portal.
   - **`frontend/market.html` (Orange Theme)**:
     - Primary accent: `hsl(24, 95%, 48%)` (`#ea580c`), secondary warm amber `hsl(38, 92%, 50%)`.
     - Light mode base: warm sand/alabaster (`#f6f3ee`) with warm neutral shadows (`rgba(190, 175, 160, 0.4)`).
     - Dark mode base: warm obsidian (`#171513`) with subtle dark shadows (`rgba(0, 0, 0, 0.7)`).
     - Topbar brand icon & user avatar use warm sunset orange gradients.

---

## 3. Shared `localStorage` State Keys

Both `market.html` and `buyer.html` share client-side state via `localStorage`:

| Key | Purpose |
| :--- | :--- |
| `agripulse_listings` | Active & seeded crop listings (`seedListings`) |
| `agripulse_cart` | Procurement / shopping cart items |
| `agripulse_orders` | Placed orders & commercial trade receipts |
| `agripulse_warehouses` | Mandis & storage warehouse directory (`seedWarehouses`) |
| `agripulse_rfqs` | Bulk Demand / RFQ entries (used in `buyer.html`) |
| `agripulse_user` | Buyer business profile & verification credentials (used in `buyer.html`) |

---

## 4. History of Completed AI Agent Work

### A. `frontend/buyer.html` Overhaul
1. **Removed Unneeded Analytics / Charts**:
   - Removed the "Procurement Intelligence & Spend" charts section from `buyer.html` (not needed in the buyer portal).
2. **Theme Conversion (Green → Blue)**:
   - Replaced all green primary tokens with the blue palette (`hsl(215, 84%, 48%)`).
3. **Neumorphism & Shadow Cleanup**:
   - Applied Neumorphic styling across cards, buttons, inputs, modals, and navigation.
   - Removed excessive outer glow shadows on modals (Procurement Cart, Commercial Trade Receipt) and container boxes per user feedback.
4. **Topbar Navigation Consolidation & Decluttering**:
   - Moved navigation links into the topbar and streamlined layout so the navbar is clear and uncrowded.
5. **Editable Buyer Profile & Credentials**:
   - Added/fixed `openEditProfileModal()` and `saveBuyerProfile()` so buyers can easily update business name, email, phone, GSTIN, FSSAI Trade License, Primary Delivery Hub, and Settlement Account.
   - Fixed `.modal-backdrop.open, .modal-backdrop.active { display: flex; }` CSS class mismatch so the Edit Details modal opens reliably.
   - Added direct click-to-edit handlers on all credential cards (GSTIN, FSSAI, Hub, Bank) and `width: 100%` form styling.

### B. `frontend/market.html` Overhaul
1. **Neumorphism & Topbar Navigation**:
   - Applied Neumorphic styling across `market.html` and moved navigation into the topbar with a dedicated **Buyer Portal** pill button (`buyer.html`) and user profile dropdown.
2. **Removed "Tools" Sections**:
   - Deleted **Seasonal Search** (`#panel-seasonal`) and **Travel & Costs** (`#panel-travel`) panels, their navigation items, and their Chart.js / filter scripts (`renderSeasonalCrops`, `filterSeason`, `travelDistChart`, `expenseDonutChart`).
3. **Removed "Selling Channels" Page**:
   - Deleted `#panel-channels`, `#profitCompareChart`, CSS rules (`.channels-grid`, `.channel-card`), and all navigation links (`#nav-channels`, `#top-nav-channels`, dropdown item, and `switchPanel` / `initCharts` references).
4. **Removed "Buyer Verification" Page**:
   - Deleted `#panel-buyer` (4-step Verification Pipeline and Registered Buyers table), `.verification-card` / `.verify-steps` / `.verify-step` CSS, and all navigation links (`#nav-buyer`, `#top-nav-buyer`, dropdown item).
   - **Current `market.html` Navigation Tabs**: `Sell` (`farmer-sell`), `Buy` (`buyer-shop`), `Orders` (`orders`), `Mandis` (`locations`), plus `Buyer Portal` (`buyer.html`).
5. **Theme Conversion (Green → Orange)**:
   - Converted `market.html` from green to a warm orange theme (`hsl(24, 95%, 48%)` / `#ea580c`) across CSS variables, light/dark backgrounds, gradients, badges, active states, and `getChartColors()`.

### C. `frontend/index.html` & `frontend/landing.css` (Neumorphism + Unslop)
1. **Unslop Audit & Direction**:
   - **World & Palette**: Warm cream (`#f6f2e9`) in light mode and deep forest-obsidian (`#151a15`) in dark mode, with one agricultural green accent (`hsl(150, 62%, 34%)`).
   - **Slop Removed**: Deleted `.hero-bg-shapes` blurred blobs, `.gradient-text` spans, `ph-sparkle` / sparkle elements, `.hero-status-dot` tiny dots, `.hero-badge` and `.section-badge` eyebrow labels, `ph-arrow-right` arrows inside buttons, fake `#testimonials` reviews section, looping `floatUp`/`floatDown`/`bounce`/`spinSlow` animations, uppercase tracked labels, exclamation marks, hype copy, and italic headings/quotes.
2. **Neumorphic Surfaces**:
   - Applied quiet, zero-glow Neumorphic depth (`--nm-raised`, `--nm-inset`, `--nm-subtle`, `--nm-pressed`) across navbar controls, hero telemetry bezel, trusted badges, feature cards, step cards, inset stats panel, portal cards, CTA card, and footer links.
   - Framed `hero_bg.png` inside a raised Neumorphic bezel with a static 3-column telemetry bar (`#float-card-1..3`) compatible with `frontend/landing.js`.

### D. Backend Integration (`backend/` ↔ `frontend/`)
1. **Database & Dependencies**:
   - Installed `backend/requirements.txt` into `venv/` and added automatic SQLite fallback (`backend/agripulse.db`) in `backend/database.py` when PostgreSQL is unavailable.
2. **Backend Endpoints**:
   - `backend/routes/market.py`: `/market/listings`, `/market/orders`, `/market/rfqs` (persisted via `Listing`, `Order`, `RFQ` in `backend/db_models.py`).
   - `backend/routes/recommend.py`: `POST /recommend/crop` and `POST /predict/disease`.
   - `backend/routes/claims.py`: `GET /admin/farmers`, `PATCH /admin/farmers/{id}/verify`, `GET /claims`, `POST /claims`.
   - All routers registered in `backend/main.py` alongside `auth.router`.
3. **Frontend Sync**:
   - `frontend/app.js`: Wired `runCropAI()`, `handleDiseaseImageUpload()`, `uploadToMarketplace()`, `loadAdminFarmers()`, and `verifyFarmer()` to `window.AGRIPULSE_API` (`http://localhost:8000`) with graceful offline fallback.
   - `frontend/market.html` & `frontend/buyer.html`: Added `config.js` and background sync (`syncMarketFromBackend()`, `syncBuyerFromBackend()`, plus `POST` on listing/order/RFQ creation).

---

## 5. Verification Status (Last Checked)
- `frontend/index.html` & `frontend/landing.js`: Validated with Node.js — `landing.js` syntax OK; HTML tags (`div`, `section`, `nav`, `footer`, `a`, `button`, `ul`, `li`) balanced with `diff: 0`.
- `frontend/market.html`: Validated with Node.js — all `<script>` blocks pass `new Function(code)` syntax check; HTML tags (`div`, `button`, `nav`, `aside`, `header`, `table`, `tbody`, `thead`, `tr`, `td`, `th`) are balanced with `diff: 0`.
- `frontend/buyer.html`: Validated with Node.js — all `<script>` blocks pass syntax check; HTML tags (`div`, `button`, `nav`, `aside`, `header`) are balanced with `diff: 0`.
