/**
 * sites.js — Per-site configuration for CleanCart.
 *
 * HOW TO UPDATE SELECTORS WHEN A SITE CHANGES ITS MARKUP:
 * --------------------------------------------------------
 * 1. Open DevTools on the target site's search/listing page.
 * 2. Inspect a sponsored product card and find the nearest stable
 *    attribute or element that wraps the entire card.
 * 3. Update `cardSelector` to that wrapper.
 * 4. Find the badge element that shows "Sponsored" / "Ad" / "Promoted"
 *    text, and update `badgeSelector` inside `detectionRules`.
 * 5. If the site uses a data-attribute on the card itself (e.g. Amazon's
 *    `data-component-type="sp-sponsored-result"`), add a rule with
 *    `attrSelector` pointing directly to the card.
 * 6. For banners, inspect ad banner containers and update `bannerSelectors`.
 * 7. Keep the comments next to each selector so the next person knows
 *    what each one targets.
 *
 * FIELD REFERENCE:
 *  urlPattern    — RegExp tested against location.pathname; if it doesn't
 *                  match, the content script exits immediately (prevents
 *                  running on product/cart/checkout pages).
 *  cardSelector  — CSS selector for the product card wrapper element.
 *  detectionRules— Array of rule objects. A card is marked "sponsored" if
 *                  ANY rule matches.
 *    attrSelector  (optional) — If set, the CARD itself is selected via
 *                  this selector instead of cardSelector (used when the
 *                  sponsorship attribute is on the card root, e.g. Amazon).
 *    badgeSelector (optional) — Child element within the card that holds
 *                  the ad label text.
 *    textMatch     — Array of strings (case-insensitive) to look for in
 *                  badge text or card attributes.
 *  bannerSelectors— CSS selectors for full-width ad banners, carousels,
 *                  and video ad units that are NOT product cards.
 */

// Exposed as a global so content.js can import it without a module bundler.
var CLEANCART_SITES = {

  /* ════════════════════════════════════════════════════════════════════
     AMAZON (.in and .com share identical markup)
     ════════════════════════════════════════════════════════════════════ */
  "amazon.in": {
    urlPattern: /^\/(s\b|gp\/search)/,   // /s?... search, /gp/search?...
    cardSelector:
      // Standard search result card wrapper (Amazon sets a stable data attribute)
      '[data-component-type="s-search-result"]',
    detectionRules: [
      {
        // Amazon stamps sponsored cards with data-component-type="sp-sponsored-result"
        // This is the most reliable signal – no text scraping needed.
        attrSelector: '[data-component-type="sp-sponsored-result"]',
        textMatch: []
      },
      {
        // Fallback: "Sponsored" label rendered inside the card as a <span>
        // Class .s-label-popover-default is stable; inner text changes with locale
        badgeSelector: '.s-label-popover-default, .puis-sponsored-label-text',
        textMatch: ["sponsored", "ad"]
      }
    ],
    bannerSelectors: [
      // Top-of-page sponsored banner (above search results)
      '[data-component-type="s-ads-metrics"]',
      // Sponsored brand carousel / hero banner
      '[data-component-type="sp-sponsored-result"][data-cel-widget*="banner"]',
      // Sponsored video ad unit (appears mid-results)
      '[data-component-type="s-video-review"]',
      // Ad slot injected into result grid
      '.AdHolder',
      // Sponsored brands top bar
      '[data-component-type="s-ads-impression-counter"]'
    ]
  },

  "amazon.com": {
    // Amazon.com and amazon.in share identical markup; reuse same config.
    urlPattern: /^\/(s\b|gp\/search)/,
    cardSelector: '[data-component-type="s-search-result"]',
    detectionRules: [
      {
        attrSelector: '[data-component-type="sp-sponsored-result"]',
        textMatch: []
      },
      {
        badgeSelector: '.s-label-popover-default, .puis-sponsored-label-text',
        textMatch: ["sponsored", "ad"]
      }
    ],
    bannerSelectors: [
      '[data-component-type="s-ads-metrics"]',
      '[data-component-type="sp-sponsored-result"][data-cel-widget*="banner"]',
      '[data-component-type="s-video-review"]',
      '.AdHolder',
      '[data-component-type="s-ads-impression-counter"]'
    ]
  },

  /* ════════════════════════════════════════════════════════════════════
     FLIPKART
     ════════════════════════════════════════════════════════════════════ */
  "flipkart.com": {
    // Match /search? and /listing pages; skip /p/ (product detail)
    urlPattern: /^\/(search|[^/]+\/pr\/)/,
    cardSelector:
      // Each product tile in the grid; div with class that starts with "_1AtVbE"
      // Use a structural attribute: Flipkart wraps tiles in <div data-id="...">
      // combined with the parent grid class ._1YokD2._3Mn1Gg
      '._1AtVbE',
    detectionRules: [
      {
        // "Sponsored" badge – Flipkart renders it as a <span> with class ._3HqJxk
        // (relatively stable across redesigns, but check this first on updates)
        badgeSelector: '._3HqJxk, [class*="sponsored"], [class*="Sponsored"]',
        textMatch: ["sponsored", "ad", "promoted"]
      }
    ],
    bannerSelectors: [
      // Top banner ad slot (Flipkart uses _3fPySF for sponsored brand banners)
      '._3fPySF',
      // Inline sponsored brand carousel
      '._3iVSqP',
      // Footer-area banner ads
      '.GNDEQ-',
      // Generic ad iframe wrappers
      'iframe[src*="doubleclick"], iframe[src*="googlesyndication"]'
    ]
  },

  /* ════════════════════════════════════════════════════════════════════
     MYNTRA
     ════════════════════════════════════════════════════════════════════ */
  "myntra.com": {
    // /category-name/... listing pages; skip /p/ product pages
    urlPattern: /^\/(?!buy\/|account\/|checkout\/|cart\/|login\/)/,
    cardSelector:
      // Myntra product card: li inside the results list with class "product-base"
      '.product-base',
    detectionRules: [
      {
        // Myntra adds a <span class="sponsored-flag"> inside sponsored tiles
        badgeSelector: '.sponsored-flag, [class*="sponsored"]',
        textMatch: ["sponsored", "ad", "promoted"]
      }
    ],
    bannerSelectors: [
      // Top-of-page banner ads
      '.banner-wrapper.sponsored',
      // Inline ad placements
      '[data-slotid]',
      // Ad iframes
      'iframe[src*="googlesyndication"], iframe[src*="doubleclick"]'
    ]
  },

  /* ════════════════════════════════════════════════════════════════════
     MEESHO
     ════════════════════════════════════════════════════════════════════ */
  "meesho.com": {
    // Search and category pages; skip /p/ and /cart
    urlPattern: /^\/(search|[a-z-]+\/[0-9]+|collections\/)/,
    cardSelector:
      // Meesho product card: div with attribute data-testid="product-container"
      // or the outer wrapper with class "sc-..." – prefer data-testid for stability
      '[data-testid="product-container"], .sc-dkrFOg',
    detectionRules: [
      {
        // Meesho shows a "Sponsored" pill on the card image
        badgeSelector: '[class*="Sponsored"], [class*="sponsored"], [data-testid*="sponsored"]',
        textMatch: ["sponsored", "ad"]
      }
    ],
    bannerSelectors: [
      // Inline banner ads
      '[data-testid="banner-ad"]',
      // Ad iframe containers
      'iframe[src*="googlesyndication"]'
    ]
  },

  /* ════════════════════════════════════════════════════════════════════
     AJIO
     ════════════════════════════════════════════════════════════════════ */
  "ajio.com": {
    // Category listing pages; skip /p/ product details, /cart, /checkout
    urlPattern: /^\/(shop\/|[a-z-]+-[a-z0-9]+\/c\/)/,
    cardSelector:
      // Ajio wraps each product in a div.item.rilrtl-products-list__item
      '.item.rilrtl-products-list__item, .rilrtl-products-list__item',
    detectionRules: [
      {
        // Ajio adds a div.tag-block containing "Sponsored" text
        badgeSelector: '.tag-block, [class*="sponsored"], [class*="Sponsored"]',
        textMatch: ["sponsored", "ad", "promoted"]
      }
    ],
    bannerSelectors: [
      // Full-width ad banners inside the listing page
      '.slick-slider.ad-carousel',
      '.banner-ad',
      'iframe[src*="googlesyndication"], iframe[src*="doubleclick"]'
    ]
  },

  /* ════════════════════════════════════════════════════════════════════
     NYKAA
     ════════════════════════════════════════════════════════════════════ */
  "nykaa.com": {
    // Category and search pages; skip /p/ product, /cart, /checkout
    urlPattern: /^\/(beauty|skin|hair|makeup|fragrance|bath|nails|mens|fashion|search|[a-z-]+\/c\/)/,
    cardSelector:
      // Nykaa product card: div with class "product-container" or
      // the list item with data-id; prefer data-id for stability
      '[data-id], .product-container',
    detectionRules: [
      {
        // Nykaa adds a "Sponsored" badge span inside sponsored cards
        badgeSelector: '[class*="sponsored"], [class*="Sponsored"], .sponsored-text',
        textMatch: ["sponsored", "ad", "promoted"]
      }
    ],
    bannerSelectors: [
      // Top banner ads
      '.banner-container.sponsored',
      '.ad-banner',
      'iframe[src*="googlesyndication"], iframe[src*="doubleclick"]'
    ]
  },

  /* ════════════════════════════════════════════════════════════════════
     SNAPDEAL
     ════════════════════════════════════════════════════════════════════ */
  "snapdeal.com": {
    // Search pages; skip product detail (/product/...) and cart
    urlPattern: /^\/(search#?|catdisplay\/)/,
    cardSelector:
      // Snapdeal product card: div with class "product-tuple-listing"
      '.product-tuple-listing',
    detectionRules: [
      {
        // Snapdeal renders a "Sponsored" label with class "product-sponsored-tag"
        badgeSelector: '.product-sponsored-tag, [class*="sponsored"]',
        textMatch: ["sponsored", "ad", "promoted"]
      }
    ],
    bannerSelectors: [
      // Banner ad containers
      '.adslot, .google-auto-placed',
      'iframe[src*="googlesyndication"], iframe[src*="doubleclick"]'
    ]
  }
};
