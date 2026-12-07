/**
 * content.js — CleanCart core content script.
 *
 * Execution order: sites.js is injected first (provides CLEANCART_SITES),
 * then this file runs at document_idle.
 *
 * Flow:
 *  1. Detect which site we're on from the hostname.
 *  2. Check urlPattern to confirm we're on a listing page (not cart/PDP).
 *  3. Load settings from chrome.storage.sync.
 *  4. Run an initial scan of the DOM.
 *  5. Set up a debounced MutationObserver for infinite-scroll / dynamic content.
 *  6. Listen for storage changes so settings update live without reload.
 */

(function () {
  "use strict";

  /* ── Debug flag ─────────────────────────────────────────────────────────
   * Set DEBUG = true to print detection details to the console.
   * Flip to false before a production release.
   * ────────────────────────────────────────────────────────────────────── */
  const DEBUG = false;
  function log(...args) {
    if (DEBUG) console.log("[CleanCart]", ...args);
  }

  /* ── 1. Identify site ───────────────────────────────────────────────── */
  const hostname = location.hostname.replace(/^www\./, ""); // e.g. "amazon.in"
  const siteConfig = CLEANCART_SITES[hostname];

  if (!siteConfig) {
    log("No config for", hostname, "– exiting.");
    return;
  }

  /* ── 2. Check URL pattern (listing page guard) ──────────────────────── */
  if (!siteConfig.urlPattern.test(location.pathname)) {
    log("Not a listing page:", location.pathname, "– exiting.");
    return;
  }

  log("Active on", hostname, location.pathname);

  /* ── 3. Settings defaults ───────────────────────────────────────────── */
  /**
   * @typedef {Object} Settings
   * @property {"hide"|"dim"} mode        — Global display mode
   * @property {Object}       sites       — { [hostname]: boolean } per-site toggle
   * @property {boolean}      hideBanners — Whether to also hide banner/video ads
   */
  let settings = {
    mode: "hide",
    sites: {},
    hideBanners: true
  };

  /* ── CSS class names injected by CleanCart (never use hashed names) ── */
  const CLS_HIDDEN  = "cleancart-hidden";   // display: none
  const CLS_DIMMED  = "cleancart-dimmed";   // opacity + grayscale
  const CLS_BADGE   = "cleancart-badge";    // "Sponsored" label overlay
  const CLS_DONE    = "cleancart-done";     // already processed – skip next scan
  const ATTR_DONE   = "data-cleancart";     // data attribute version of CLS_DONE

  /* ── Inject stylesheet once ─────────────────────────────────────────── */
  function injectStyles() {
    if (document.getElementById("cleancart-styles")) return;
    const style = document.createElement("style");
    style.id = "cleancart-styles";
    style.textContent = `
      /* CleanCart – injected styles */

      /* Hide mode: remove from layout so grid reflows naturally */
      .${CLS_HIDDEN} {
        display: none !important;
      }

      /* Dim mode: visually muted but still takes up space */
      .${CLS_DIMMED} {
        opacity: 0.4 !important;
        filter: grayscale(100%) !important;
        position: relative !important;
        pointer-events: none !important;
        user-select: none !important;
      }

      /* Badge overlay shown in dim mode */
      .${CLS_DIMMED} .${CLS_BADGE} {
        display: block !important;
      }
      .${CLS_BADGE} {
        display: none;
        position: absolute !important;
        top: 6px !important;
        left: 6px !important;
        z-index: 9999 !important;
        background: rgba(0,0,0,0.65) !important;
        color: #fff !important;
        font-size: 10px !important;
        font-family: sans-serif !important;
        font-weight: 600 !important;
        letter-spacing: 0.5px !important;
        padding: 2px 6px !important;
        border-radius: 3px !important;
        pointer-events: none !important;
        user-select: none !important;
      }
    `;
    document.head.appendChild(style);
    log("Styles injected.");
  }

  /* ── Apply / remove classes based on current mode ─────────────────── */
  function applyMode(el, isCard) {
    if (settings.mode === "hide") {
      el.classList.add(CLS_HIDDEN);
      el.classList.remove(CLS_DIMMED);
    } else {
      el.classList.add(CLS_DIMMED);
      el.classList.remove(CLS_HIDDEN);
      // Add badge if not already present
      if (isCard && !el.querySelector("." + CLS_BADGE)) {
        const badge = document.createElement("span");
        badge.className = CLS_BADGE;
        badge.textContent = "Sponsored";
        // Make sure the card has position so the badge can be absolute
        const pos = getComputedStyle(el).position;
        if (pos === "static") el.style.position = "relative";
        el.prepend(badge);
      }
    }
  }

  /* ── Undo any CleanCart styling (when site toggled off) ────────────── */
  function undoAll() {
    document.querySelectorAll(`.${CLS_HIDDEN}, .${CLS_DIMMED}`).forEach(el => {
      el.classList.remove(CLS_HIDDEN, CLS_DIMMED);
      // Remove injected badge
      el.querySelectorAll("." + CLS_BADGE).forEach(b => b.remove());
    });
    // Reset done markers so re-scan works
    document.querySelectorAll(`[${ATTR_DONE}]`).forEach(el => {
      el.removeAttribute(ATTR_DONE);
    });
    log("Undone all CleanCart changes.");
  }

  /* ── Check if a single element is a sponsored card ─────────────────── */
  /**
   * Checks element el (a product card) against all detection rules.
   * Returns true if any rule fires.
   */
  function isSponsoredCard(el) {
    for (const rule of siteConfig.detectionRules) {
      // Rule with attrSelector: the card is itself selected by that selector
      // (e.g. Amazon's data-component-type="sp-sponsored-result")
      if (rule.attrSelector) {
        if (el.matches(rule.attrSelector)) {
          log("Matched attrSelector:", rule.attrSelector, el);
          return true;
        }
      }
      // Rule with badgeSelector: look for a child badge element and check text
      if (rule.badgeSelector) {
        const badges = el.querySelectorAll(rule.badgeSelector);
        for (const badge of badges) {
          const text = (badge.textContent || "").trim().toLowerCase();
          // If textMatch is empty, presence of the badge element is enough
          if (rule.textMatch.length === 0) {
            log("Matched badgeSelector (no textMatch):", rule.badgeSelector, el);
            return true;
          }
          if (rule.textMatch.some(t => text.includes(t))) {
            log("Matched badgeSelector + textMatch:", badge, `"${text}"`, el);
            return true;
          }
        }
      }
    }
    return false;
  }

  /* ── Scan: process product cards ───────────────────────────────────── */
  function scanCards(root) {
    const cards = (root === document)
      ? document.querySelectorAll(siteConfig.cardSelector)
      : root.querySelectorAll
        ? root.querySelectorAll(siteConfig.cardSelector)
        : [];

    // Also check if root itself is a card (MutationObserver may deliver the
    // card node directly as an added node)
    const nodes = [...cards];
    if (root !== document && root.matches && root.matches(siteConfig.cardSelector)) {
      nodes.push(root);
    }

    for (const card of nodes) {
      // Skip already-processed nodes
      if (card.hasAttribute(ATTR_DONE)) continue;
      card.setAttribute(ATTR_DONE, "1");

      if (isSponsoredCard(card)) {
        applyMode(card, true);
        log("Card handled:", card);
      }
    }
  }

  /* ── Scan: process banners ──────────────────────────────────────────── */
  function scanBanners(root) {
    if (!settings.hideBanners) return;
    const scope = (root === document) ? document : root;
    for (const sel of siteConfig.bannerSelectors) {
      const banners = scope.querySelectorAll
        ? scope.querySelectorAll(sel)
        : [];
      for (const banner of banners) {
        if (banner.hasAttribute(ATTR_DONE)) continue;
        banner.setAttribute(ATTR_DONE, "1");
        applyMode(banner, false);
        log("Banner handled:", banner);
      }
    }
  }

  /* ── Full scan entry point ──────────────────────────────────────────── */
  function scan(root) {
    root = root || document;
    // Guard: only run if site is enabled in settings
    if (settings.sites[hostname] === false) return;
    scanCards(root);
    scanBanners(root);
  }

  /* ── Debounce helper ───────────────────────────────────────────────── */
  function debounce(fn, ms) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
  }

  /* ── MutationObserver for infinite scroll / dynamic content ─────────── */
  const debouncedScan = debounce(() => scan(document), 300);

  const observer = new MutationObserver(mutations => {
    let needsScan = false;
    for (const mutation of mutations) {
      if (mutation.addedNodes.length > 0) {
        needsScan = true;
        break;
      }
    }
    if (needsScan) debouncedScan();
  });

  function startObserver() {
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    log("MutationObserver started.");
  }

  /* ── Live settings update (no page reload needed) ─────────────────── */
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    let changed = false;

    if (changes.mode) {
      settings.mode = changes.mode.newValue;
      changed = true;
    }
    if (changes.sites) {
      settings.sites = changes.sites.newValue || {};
      changed = true;
    }
    if (changes.hideBanners !== undefined) {
      settings.hideBanners = changes.hideBanners.newValue;
      changed = true;
    }

    if (!changed) return;
    log("Settings changed:", settings);

    // Undo previous changes and rescan with new settings
    undoAll();
    if (settings.sites[hostname] !== false) {
      scan(document);
    }
  });

  /* ── Bootstrap ──────────────────────────────────────────────────────── */
  function init() {
    injectStyles();

    // Load settings then run initial scan
    chrome.storage.sync.get(["mode", "sites", "hideBanners"], stored => {
      if (stored.mode)         settings.mode         = stored.mode;
      if (stored.sites)        settings.sites        = stored.sites;
      if (stored.hideBanners !== undefined)
                               settings.hideBanners  = stored.hideBanners;
      log("Loaded settings:", settings);
      scan(document);
      startObserver();
    });
  }

  // Wait for body to be available (document_idle guarantees it, but be safe)
  if (document.body) {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init);
  }

})();
