/**
 * popup.js — CleanCart popup logic.
 *
 * Reads settings from chrome.storage.sync, renders the UI,
 * and writes back changes immediately on interaction.
 */

"use strict";

/* ── Site metadata for the UI ─────────────────────────────────────────── */
// CLEANCART_SITES is provided by sites.js (loaded before this script)
const SITE_DISPLAY = {
  "amazon.in":    { label: "Amazon India",   favicon: "https://www.amazon.in/favicon.ico" },
  "amazon.com":   { label: "Amazon US",      favicon: "https://www.amazon.com/favicon.ico" },
  "flipkart.com": { label: "Flipkart",        favicon: "https://www.flipkart.com/favicon.ico" },
  "myntra.com":   { label: "Myntra",          favicon: "https://www.myntra.com/favicon.ico" },
  "meesho.com":   { label: "Meesho",          favicon: "https://www.meesho.com/favicon.ico" },
  "ajio.com":     { label: "Ajio",            favicon: "https://www.ajio.com/favicon.ico" },
  "nykaa.com":    { label: "Nykaa",           favicon: "https://www.nykaa.com/favicon.ico" },
  "snapdeal.com": { label: "Snapdeal",        favicon: "https://www.snapdeal.com/favicon.ico" }
};

/* ── DOM references ───────────────────────────────────────────────────── */
const btnHide      = document.getElementById("btn-hide");
const btnDim       = document.getElementById("btn-dim");
const toggleBanners = document.getElementById("toggle-banners");
const siteListEl   = document.getElementById("site-list");
const statusBar    = document.getElementById("status-bar");

/* ── Current settings (in-memory) ────────────────────────────────────── */
let settings = {
  mode: "hide",
  sites: {},
  hideBanners: true
};

/* ── Detect the hostname of the currently active tab ─────────────────── */
let currentHostname = null; // set async below

/* ── Status bar helper ────────────────────────────────────────────────── */
let statusTimer = null;
function showStatus(msg = "Settings saved ✓") {
  statusBar.textContent = msg;
  statusBar.classList.add("visible");
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => statusBar.classList.remove("visible"), 2000);
}

/* ── Save settings to chrome.storage.sync ────────────────────────────── */
function saveSettings() {
  chrome.storage.sync.set({
    mode: settings.mode,
    sites: settings.sites,
    hideBanners: settings.hideBanners
  }, () => {
    showStatus();
  });
}

/* ── Render: mode buttons ─────────────────────────────────────────────── */
function renderModeButtons() {
  btnHide.classList.toggle("active", settings.mode === "hide");
  btnDim.classList.toggle("active",  settings.mode === "dim");
}

/* ── Render: site toggles ─────────────────────────────────────────────── */
function renderSiteList() {
  siteListEl.innerHTML = "";

  Object.keys(SITE_DISPLAY).forEach(hostname => {
    const { label, favicon } = SITE_DISPLAY[hostname];
    const isOn = settings.sites[hostname] !== false;
    const isCurrent = hostname === currentHostname;

    const li = document.createElement("li");
    li.className = "site-item";

    li.innerHTML = `
      <img class="site-favicon"
           src="${favicon}"
           alt=""
           onerror="this.style.display='none'"
           loading="lazy" />
      <span class="site-name">${label}</span>
      ${isCurrent ? '<span class="site-badge-current">current</span>' : ""}
      <label class="toggle-row" for="site-toggle-${hostname}" title="Toggle ${label}">
        <span class="toggle-wrap">
          <input type="checkbox"
                 id="site-toggle-${hostname}"
                 class="toggle-input site-toggle"
                 data-hostname="${hostname}"
                 ${isOn ? "checked" : ""} />
          <span class="toggle-track" aria-hidden="true"></span>
        </span>
      </label>
    `;
    siteListEl.appendChild(li);
  });

  // Attach change listeners to the newly created checkboxes
  siteListEl.querySelectorAll(".site-toggle").forEach(cb => {
    cb.addEventListener("change", () => {
      const hn = cb.dataset.hostname;
      settings.sites[hn] = cb.checked;
      saveSettings();
    });
  });
}

/* ── Event: mode buttons ──────────────────────────────────────────────── */
btnHide.addEventListener("click", () => {
  settings.mode = "hide";
  renderModeButtons();
  saveSettings();
});
btnDim.addEventListener("click", () => {
  settings.mode = "dim";
  renderModeButtons();
  saveSettings();
});

/* ── Event: banners toggle ────────────────────────────────────────────── */
toggleBanners.addEventListener("change", () => {
  settings.hideBanners = toggleBanners.checked;
  saveSettings();
});

/* ── Bootstrap ────────────────────────────────────────────────────────── */
async function init() {
  // Get current tab hostname (for the "current" badge)
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url) {
      const url = new URL(tab.url);
      currentHostname = url.hostname.replace(/^www\./, "");
    }
  } catch (_) {
    // tabs permission not available (shouldn't happen, but guard anyway)
  }

  // Load settings then paint UI
  chrome.storage.sync.get(["mode", "sites", "hideBanners"], stored => {
    if (stored.mode)                   settings.mode         = stored.mode;
    if (stored.sites)                  settings.sites        = stored.sites;
    if (stored.hideBanners !== undefined) settings.hideBanners = stored.hideBanners;

    // Ensure every supported site has an entry
    Object.keys(SITE_DISPLAY).forEach(hn => {
      if (settings.sites[hn] === undefined) settings.sites[hn] = true;
    });

    toggleBanners.checked = settings.hideBanners;
    renderModeButtons();
    renderSiteList();
  });
}

init();
