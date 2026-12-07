# CleanCart — Chrome Extension

> **Removes or dims sponsored/ad products on Amazon, Flipkart, Myntra, Meesho, Ajio, Nykaa, and Snapdeal.**

---

## Table of Contents
1. [Features](#features)
2. [Loading Unpacked in Chrome](#loading-unpacked-in-chrome)
3. [Testing on Each Site](#testing-on-each-site)
4. [Test Checklist (per site)](#test-checklist-per-site)
5. [How to Update Selectors](#how-to-update-selectors-when-a-site-changes-its-markup)
6. [Architecture](#architecture)
7. [Packaging for Chrome Web Store](#packaging-for-chrome-web-store)
8. [Store Listing Pack](#chrome-web-store-listing-pack)
9. [Privacy Policy](#privacy-policy)

---

## Features

| Feature | Detail |
|---|---|
| **Sponsored product detection** | Detects and processes the entire card (not just the badge) |
| **Banner / video ad removal** | Targets sponsored banners, carousels, and video ad units |
| **Hide mode** | `display: none` — card is removed from layout, grid reflows cleanly |
| **Dim + label mode** | `opacity: 0.4` + `grayscale(100%)` + small "Sponsored" badge overlay |
| **Per-site toggle** | Enable/disable CleanCart on any of the 8 supported sites |
| **Live updates** | Changing settings takes effect immediately — no page reload needed |
| **Infinite scroll support** | Debounced `MutationObserver` handles dynamically loaded results |
| **No layout breakage** | `display: none` allows CSS grid/flex to reflow |
| **Debug logging** | Set `DEBUG = true` in `content.js` to see detections in console |

---

## Loading Unpacked in Chrome

1. **Clone / download** this repository so you have the folder on your machine.
2. Open **Google Chrome** and navigate to `chrome://extensions`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **"Load unpacked"**.
5. Select the `cleancart/` folder (the one containing `manifest.json`).
6. The CleanCart extension will appear in your extensions list.
7. Pin it to the toolbar via the puzzle-piece icon for easy access.

> **Note:** Whenever you edit a source file, click the **⟳ (refresh)** button on the extension card in `chrome://extensions` to reload it.

---

## Testing on Each Site

### Amazon India / Amazon US
1. Go to `https://www.amazon.in/s?k=laptop` (or `amazon.com`).
2. Open DevTools → Console. You should see `[CleanCart] Active on amazon.in …` (if `DEBUG = true`).
3. Sponsored cards (marked with `data-component-type="sp-sponsored-result"`) should be hidden/dimmed.
4. Scroll down — dynamically loaded sponsored cards should also be handled.
5. Navigate to a product detail page (`/dp/...`) — extension must **not** run (check Console for "Not a listing page").

### Flipkart
1. Go to `https://www.flipkart.com/search?q=phone`.
2. Sponsored cards show a "Sponsored" badge inside `._3HqJxk` — verify they are hidden/dimmed.
3. Scroll to load more — dynamically added cards are caught by the MutationObserver.

### Myntra
1. Go to `https://www.myntra.com/shoes`.
2. Check that sponsored tiles (`.sponsored-flag`) are handled.

### Meesho
1. Go to `https://www.meesho.com/search?q=dress`.
2. Sponsored cards use `[data-testid="product-container"]` with a sponsored pill.

### Ajio
1. Go to `https://www.ajio.com/shop/men` or search for any product.
2. Sponsored cards use `.tag-block` with "Sponsored" text.

### Nykaa
1. Go to `https://www.nykaa.com/skin-care/c/` or search page.
2. Verify that sponsored product containers are handled.

### Snapdeal
1. Go to `https://www.snapdeal.com/search?keyword=watch`.
2. Sponsored cards use `.product-sponsored-tag`.

### Popup UI test
1. Open the popup from the toolbar icon.
2. Switch between **Hide** and **Dim + label** — the active tab updates instantly.
3. Toggle a site off — sponsored items on that site reappear; toggle back on — they are hidden/dimmed again.
4. Toggle **"Also block banners & video ads"** — banner elements should show/hide live.

---

## Test Checklist (per site)

Use this checklist for QA before each release:

### ✅ All Sites

- [ ] Extension only runs on listing/search pages (not on `/dp/`, `/cart`, `/checkout`, `/account`)
- [ ] Sponsored product cards are hidden (Hide mode) or dimmed with badge (Dim mode)
- [ ] Banners and video ads hidden when "Also block banners" is ON
- [ ] Grid layout reflows correctly after hiding (no empty gaps)
- [ ] MutationObserver catches cards added by infinite scroll
- [ ] Already-processed cards are NOT processed twice (check `data-cleancart` attribute)
- [ ] Changing mode in popup applies live to the current page without reload
- [ ] Per-site toggle disable/re-enable works correctly
- [ ] Extension icon changes to greyed-out when site is disabled
- [ ] No JS errors in DevTools Console (even with `DEBUG = false`)

### 🏪 Per-site

| Site | Sponsored card detected | Banner detected | No layout break | PDP skipped |
|---|---|---|---|---|
| amazon.in | | | | |
| amazon.com | | | | |
| flipkart.com | | | | |
| myntra.com | | | | |
| meesho.com | | | | |
| ajio.com | | | | |
| nykaa.com | | | | |
| snapdeal.com | | | | |

---

## How to Update Selectors When a Site Changes Its Markup

Sites periodically redesign their pages or rename CSS classes. When CleanCart stops working on a site, follow these steps:

### Step 1 — Identify a sponsored card
1. Open the site's search results page in Chrome.
2. Right-click a product you know is sponsored (it will show a "Sponsored" label).
3. Click **Inspect**.

### Step 2 — Find a stable wrapper selector
4. In DevTools Elements panel, walk UP the DOM tree from the badge element until you reach the full card container (the element that wraps the image, price, and title).
5. Look for **data attributes** (e.g., `data-component-type`, `data-testid`, `data-id`) — these are more stable than class names.
6. Update `cardSelector` in `sites.js` with the new selector.
7. Add a comment explaining what it targets.

### Step 3 — Find the sponsored badge selector
8. Inside the card, find the element showing "Sponsored" / "Ad" / "Promoted" text.
9. Prefer **data attributes** or **semantic class names** over hashed classes like `._aB3k`.
10. Update `badgeSelector` inside the appropriate `detectionRules` entry.
11. Update `textMatch` if the label text has changed (e.g., now says "Ad" instead of "Sponsored").

### Step 4 — Update banner selectors (if needed)
12. Inspect full-width ad banners above or within the results grid.
13. Update `bannerSelectors` in the site's config.

### Step 5 — Test and reload
14. Save `sites.js`.
15. Go to `chrome://extensions` → click **⟳ Refresh** on CleanCart.
16. Reload the site's search page and verify detection works.

> **Tip:** Enable the debug flag (`DEBUG = true` in `content.js`) to see what elements are matched in the Console.

---

## Architecture

```
cleancart/
├── manifest.json       — MV3 manifest (permissions, content scripts, icons)
├── sites.js            — Per-site config (cardSelector, detectionRules, bannerSelectors)
├── content.js          — Core detection engine + MutationObserver
├── background.js       — Service worker (defaults, icon state)
├── popup.html          — Extension popup markup
├── popup.css           — Popup styles
├── popup.js            — Popup logic (reads/writes chrome.storage.sync)
├── icons/
│   ├── icon16.png      — 16×16 toolbar icon (on)
│   ├── icon48.png      — 48×48 extension card icon
│   ├── icon128.png     — 128×128 store listing icon
│   ├── icon16_off.png  — Greyscale variant (site disabled)
│   ├── icon48_off.png
│   └── icon128_off.png
└── README.md
```

### Data flow
```
User opens popup
  → popup.js reads chrome.storage.sync
  → User changes setting
  → popup.js writes chrome.storage.sync
  → content.js hears chrome.storage.onChanged
  → content.js calls undoAll() then re-scans with new settings
```

### Permissions used
| Permission | Why |
|---|---|
| `storage` | Save and sync user settings across devices |
| `host_permissions` (8 sites) | Allow content script to run on those origins |

No other permissions. No analytics. No remote code. No data leaves the browser.

---

## Packaging for Chrome Web Store

Run the following command from the **parent directory** (one level above `cleancart/`):

```powershell
# Windows PowerShell
Compress-Archive -Path cleancart\* `
  -ExcludePattern @("README.md","*.md","*.log","*.git","*.gitignore","scratch") `
  -DestinationPath cleancart.zip -Force
```

Or on **macOS / Linux**:

```bash
cd /path/to/parent
zip -r cleancart.zip cleancart \
  --exclude "cleancart/README.md" \
  --exclude "cleancart/*.md" \
  --exclude "cleancart/.git*" \
  --exclude "cleancart/scratch/*"
```

Upload `cleancart.zip` at [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/).

---

## Chrome Web Store Listing Pack

### Short description (≤132 chars)
```
Automatically hides or dims sponsored & ad products on Amazon, Flipkart, Myntra, Nykaa, Meesho, Ajio, Snapdeal.
```
*(111 chars)*

### Detailed description
```
CleanCart makes shopping online cleaner and faster by removing or visually muting sponsored (paid) product listings from search and category pages.

WHAT IT DOES
• Detects sponsored product cards on Amazon (.in and .com), Flipkart, Myntra, Meesho, Ajio, Nykaa, and Snapdeal.
• Also hides sponsored banners, brand carousels, and video ad units that clutter listing pages.
• Two display modes:
  – Hide: removes the card entirely so the grid reflows cleanly.
  – Dim + label: keeps the card visible but at 40% opacity with a greyscale filter and a small "Sponsored" badge — useful if you want to see what's being filtered.
• Per-site on/off toggles — disable CleanCart on any individual site without affecting others.
• Settings sync across your Chrome devices via your Google account.
• Works with infinite scroll: a smart observer catches newly loaded results automatically.
• Changes apply live — no page reload needed.

WHAT IT DOESN'T DO
• It does not collect, store, transmit, or share any personal data.
• It does not run on product detail pages, cart, or checkout — only on search and listing pages.
• It does not use any remote scripts or servers.
• It does not show ads.

PERMISSIONS USED
• Storage: to save your mode and per-site preferences.
• Host permissions for the 8 listed sites only.

Open source. Community-maintained selector database — easy to update when a site changes its markup.
```

### Single-purpose statement
```
CleanCart's single purpose is to detect and hide or dim sponsored (paid/ad) product listings and banners on supported e-commerce search and listing pages, so users can browse organic results without distraction.
```

### Permission justifications

| Permission | Justification |
|---|---|
| `storage` | Required to save the user's display mode (Hide/Dim), per-site on/off toggles, and banner-blocking preference using `chrome.storage.sync`, so settings persist and sync across devices. |
| `host_permissions: amazon.in, amazon.com, flipkart.com, myntra.com, meesho.com, ajio.com, nykaa.com, snapdeal.com` | The content script must read the DOM of these specific shopping sites to identify and process sponsored product elements. Access is limited to exactly these 8 domains — no `<all_urls>`. |

---

## Privacy Policy

**CleanCart Privacy Policy**
*Last updated: October 2026*

CleanCart ("the Extension") is committed to your privacy.

**Data collection:** The Extension does not collect, record, transmit, sell, or share any personal data, browsing history, search queries, or any other information about you or your device.

**Local storage only:** The Extension stores only your display preferences (Hide/Dim mode, per-site toggles, banner-blocking preference) using the browser's built-in `chrome.storage.sync` API. This data is stored locally in your browser profile and optionally synced by Google's Chrome sync infrastructure (the same sync that syncs your bookmarks and settings). The developer has no access to this data.

**No third-party services:** The Extension does not use any analytics, telemetry, crash-reporting, advertising, or remote configuration services. No data is sent to any server operated by the developer or any third party.

**Permissions:** The `storage` permission is used solely to save your settings. Host permissions for the 8 listed shopping sites are used solely to allow the content script to read and modify the visible DOM on those pages to hide or dim sponsored content.

**Changes:** If this policy changes, the updated policy will be included in the new version published to the Chrome Web Store.

**Contact:** For questions, please open an issue on the GitHub repository.
