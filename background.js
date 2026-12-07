/**
 * background.js — CleanCart Service Worker (MV3)
 *
 * Responsibilities:
 *  1. Set default settings on first install.
 *  2. Update the extension action icon (on/off) based on the active tab's
 *     hostname, so the toolbar icon reflects the per-site toggle state.
 */

"use strict";

/* ── Supported sites (must mirror manifest.json host_permissions) ──────── */
const SUPPORTED_SITES = [
  "amazon.in",
  "amazon.com",
  "flipkart.com",
  "myntra.com",
  "meesho.com",
  "ajio.com",
  "nykaa.com",
  "snapdeal.com"
];

/* ── Default settings ──────────────────────────────────────────────────── */
const DEFAULT_SETTINGS = {
  mode: "hide",           // "hide" | "dim"
  hideBanners: true,
  sites: Object.fromEntries(SUPPORTED_SITES.map(s => [s, true]))
};

/* ── On install: write defaults if not already set ─────────────────────── */
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(["mode", "sites", "hideBanners"], stored => {
    const toSet = {};
    if (!stored.mode)         toSet.mode         = DEFAULT_SETTINGS.mode;
    if (!stored.sites)        toSet.sites        = DEFAULT_SETTINGS.sites;
    if (stored.hideBanners === undefined)
                              toSet.hideBanners  = DEFAULT_SETTINGS.hideBanners;
    if (Object.keys(toSet).length) {
      chrome.storage.sync.set(toSet);
    }
  });
});

/* ── Icon state: update toolbar icon when tab changes ──────────────────── */
/**
 * Returns the hostname without "www." prefix, or null if not a supported site.
 */
function getSupportedHostname(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    return SUPPORTED_SITES.includes(host) ? host : null;
  } catch {
    return null;
  }
}

/**
 * Updates the action icon for the given tab to reflect on/off state.
 * Uses icon16/48/128 from icons/ directory – the "off" variants are
 * greyscale versions stored as icon16_off.png etc.
 */
function updateIcon(tabId, url) {
  const hostname = getSupportedHostname(url);
  if (!hostname) {
    // Not a supported site – show default (active) icon
    chrome.action.setIcon({
      tabId,
      path: {
        "16":  "icons/icon16.png",
        "48":  "icons/icon48.png",
        "128": "icons/icon128.png"
      }
    });
    return;
  }

  chrome.storage.sync.get("sites", ({ sites = {} }) => {
    const isOn = sites[hostname] !== false;
    chrome.action.setIcon({
      tabId,
      path: isOn
        ? { "16": "icons/icon16.png",     "48": "icons/icon48.png",     "128": "icons/icon128.png"     }
        : { "16": "icons/icon16_off.png", "48": "icons/icon48_off.png", "128": "icons/icon128_off.png" }
    });
  });
}

chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId, tab => {
    if (tab.url) updateIcon(tabId, tab.url);
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.url) {
    updateIcon(tabId, tab.url);
  }
});

// Also update icon when storage changes (user toggled site in popup)
chrome.storage.onChanged.addListener(() => {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    if (tabs[0]) updateIcon(tabs[0].id, tabs[0].url);
  });
});
