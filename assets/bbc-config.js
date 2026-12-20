/*
 * Baller Belt Co. — the ONE replaceable configuration for the demo storefront.
 *
 * EVERYTHING HERE MARKED `DEMO` IS SAMPLE DATA. Replace it with verified merchant
 * data (Shopify product, variants, metafields) before launch. In the Shopify theme
 * these values come from the product and section settings instead
 * (see theme/sections/baller-belt-studio.liquid).
 */
window.BBC_CONFIG = {
  demo: true,
  version: 'bbc-design-v1',
  currency: 'USD',

  // DEMO: base belt price is NOT known. Never invent it. null = "set in Shopify".
  basePriceCents: null,
  // Verified by the brief: $5 USD per filled spot, 0–6 spots.
  embroideryUnitCents: 500,

  // From the store's own FAQ (theme export, 19 Dec 2026): 10–14 business days, 14–21 overseas; no cancellations.
  shipWindow: 'Usually arrives in 10–14 business days (14–21 overseas)',
  customOrderPolicy:
    'Every belt is custom-made, so orders can\'t be canceled once placed. Please check the size and the exact spelling before you buy.',

  // Sizes 26–36 come from the store's team-belt page. The single-belt size range is still unconfirmed.
  sizes: ['26', '28', '30', '32', '34', '36'],
  sizeMethod:
    'DEMO guidance — measure around the waist over game pants, through the belt loops, with a soft tape. Confirm the maker\'s sizing rule before launch.',

  // Leathers with a matched AI render. Swatch hex = approved digital starting value.
  leathers: [
    { key: 'navy', name: 'Navy Blue', hex: '#152039', src: 'assets/renders/bbc-navy.webp', thumb: 'assets/renders/bbc-navy-600.webp' },
    { key: 'royal', name: 'Royal Blue', hex: '#1B45C6', src: 'assets/renders/bbc-royal.webp', thumb: 'assets/renders/bbc-royal-600.webp' },
    { key: 'carolina', name: 'Carolina Blue', hex: '#8FC4E6', src: 'assets/renders/bbc-carolina.webp', thumb: 'assets/renders/bbc-carolina-600.webp' },
    { key: 'red', name: 'Red', hex: '#C6161C', src: 'assets/renders/bbc-red.webp', thumb: 'assets/renders/bbc-red-600.webp' },
    { key: 'black', name: 'Black', hex: '#161719', src: 'assets/renders/bbc-black.webp', thumb: 'assets/renders/bbc-black-600.webp' },
    { key: 'white', name: 'White', hex: '#ECECEA', src: 'assets/renders/bbc-white.webp', thumb: 'assets/renders/bbc-white-600.webp' }
  ],
  // The 18 team leathers share the Carolina Blue material master (no duplicate masters uploaded).
  teamSource: 'assets/renders/bbc-carolina.webp',
  teamLeathers:
    'Aqua|#25C7CD\nTeal|#008385\nForest Green|#154734\nKelly Green|#009739\nNeon Green|#9BFA20\nPurple|#582C83\nPink|#F77EB7\nMaroon|#590F2B\nCardinal Red|#981C32\nBurnt Orange|#BF5700\nTennessee Orange|#FF8200\nYellow|#FFDD00\nCharcoal Gray|#4E5259\nSilver Gray|#B4BBC3\nCream|#F0E5CB\nVegas Gold|#C5B783\nAthletic Gold|#FFB81C\nBrown|#693D2B',
  // Gold-on-navy reference; only the exposed frame + prong are clipped over the selected leather.
  goldSource: 'assets/renders/bbc-gold.webp',

  // Thread palette. `code` = supplier thread code. DEMO: all codes unconfirmed (null).
  threads:
    'Navy|#14223D\nRoyal Blue|#1B45C6\nCarolina Blue|#8FC4E6\nAqua|#25C7CD\nTeal|#008385\nForest Green|#154734\nKelly Green|#009739\nNeon Green|#9BFA20\nPurple|#582C83\nPink|#F77EB7\nMaroon|#590F2B\nCardinal Red|#981C32\nRed|#C6161C\nBurnt Orange|#BF5700\nTennessee Orange|#FF8200\nYellow|#FFDD00\nBlack|#101114\nCharcoal Gray|#4E5259\nSilver|#C0C6CD\nWhite|#FFFFFF\nIvory|#FFF9E9\nVegas Gold|#C5B783\nGold|#E9AA26\nBrown|#693D2B',
  threadCodes: {}, // e.g. { 'Navy': 'MADEIRA-1043' } — DEMO: empty until the maker supplies codes
  leatherCodes: {}, // e.g. { 'Navy Blue': 'SUP-NAVY-08' } — DEMO: empty

  // DEMO Shopify mapping. One variant per embroidery tier (0–6 spots). IDs are placeholders.
  shopify: {
    productHandle: 'custom-baller-belt', // VERIFY which product actually receives orders
    embroideryTiers: [0, 1, 2, 3, 4, 5, 6].map(n => ({ spots: n, variantId: 'DEMO-TIER-' + n, surchargeCents: n * 500 })),
    // Unavailable demo example used by the "unavailable color" test.
    unavailableLeathers: []
  },

  // Editable looks. Each opens the exact pictured combination (no sample personalization).
  looks: [
    { id: 'sunday-whites', name: 'Sunday Whites', leather: 'white', finish: 'silver', thread: 'Navy', blurb: 'White leather, silver-tone hardware, navy thread.' },
    { id: 'midnight', name: 'Midnight', leather: 'black', finish: 'gold', thread: 'Vegas Gold', blurb: 'Black leather, gold-tone hardware, Vegas Gold thread.' },
    { id: 'throwback', name: 'The Throwback', leather: 'red', finish: 'silver', thread: 'White', blurb: 'Red leather, silver-tone hardware, white thread.' }
  ],

  // Analytics: only these event names, only these non-personal props. Requires consent.
  analytics: { enabled: true, requireConsent: true }
};
