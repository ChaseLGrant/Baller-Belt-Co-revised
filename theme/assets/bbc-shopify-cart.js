/*
 * Baller Belt Co. — Shopify cart adapter for <baller-belt-studio>, written for Prestige 8.3.0.
 * Uses Shopify's locale-aware AJAX Cart API and Prestige's own events (cart:prepare-bundled-sections → cart:change),
 * so the theme's cart drawer and count update exactly as they do for any other product. Kickflip is not touched.
 * - Picks the real variant for (Size, Embroidery spot count). Price comes from Shopify, never from the browser.
 * - Sends readable line item properties. The inside text is a normal (visible) property because the maker
 *   must see it; it is never sent to analytics or put in a URL.
 * - Edits the intended line by its CURRENT key and handles key changes.
 * - Blocks logo orders unless a private artwork endpoint is configured (see docs/HANDOFF.md).
 * A server-side cart validation (Shopify Function) must still recheck tier vs. properties — see shopify/functions/.
 */
(() => {
  const root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
  const titles = { tip: 'Belt tip', opposite: 'Opposite front', backLeft: 'Back left hip', back: 'Center back', backRight: 'Back right hip', inside: 'Inside text' };
  const parseCodes = raw => Object.fromEntries((raw || '').split(/\n/).map(l => l.split('|').map(x => x.trim())).filter(x => x[0] && x[1]));
  const cartJSON = async (path, body) => {
    const r = await fetch(root + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.description || j.message || 'The cart could not be updated.');
    return j;
  };
  const getCart = () => fetch(root + 'cart.js', { headers: { Accept: 'application/json' } }).then(r => r.json());
  // Ask Prestige which sections (cart drawer, etc.) to re-render, like its own product form does.
  const bundled = () => { const sections = []; document.documentElement.dispatchEvent(new CustomEvent('cart:prepare-bundled-sections', { bubbles: true, detail: { sections } })); return sections; };
  const announce = async (sections, payload) => {
    const cart = await getCart();
    cart.sections = payload && payload.sections;
    document.documentElement.dispatchEvent(new CustomEvent('cart:change', { bubbles: true, detail: { baseEvent: 'variant:add', cart } }));
  };

  function wire(studio) {
    const cfg = JSON.parse(document.getElementById('bbc-variants-' + studio.dataset.sectionId).textContent);
    const threadCodes = parseCodes(cfg.threadCodes), leatherCodes = parseCodes(cfg.leatherCodes);
    // Edit mode: /products/handle?bbc_edit=<line key> (key only — no personal data in the URL).
    const editKey = new URLSearchParams(location.search).get('bbc_edit');

    // Reopen a cart line for editing from its stored design record.
    if (editKey) studio.whenReady.then(async () => {
      const item = (await getCart()).items.find(i => i.key === editKey);
      const raw = item && item.properties && item.properties._design;
      if (!raw) return;
      const d = JSON.parse(raw);
      const overrides = {};
      for (const k of Object.keys(titles)) if (d.spotTypes[k] === 'text') overrides[k] = { name: d.threads[k], hex: d.threadHexes[k] };
      await studio.loadForEdit({ v: 1, leather: d.leatherKey, finish: d.finish, values: d.spots, globalInk: null, overrides,
        logoSpots: Object.keys(titles).filter(k => d.spotTypes[k] === 'logo'), logoRef: null, size: d.size, revision: d.revision }, editKey);
    });

    studio.onAddToCart = async ({ design: d, logoFile, editingKey }) => {
      const key = editingKey || editKey;
      if (!cfg.ready) return { ok: false, message: "This belt isn't set up for online checkout yet (it needs Size and Embroidery options). Your design is saved on this device." };
      // Recount from normalized strings + logo spots (the server repeats this check).
      const n = Object.keys(titles).filter(k => d.spotTypes[k] === 'logo' || (d.spots[k] || '').trim()).length;
      if (n !== d.count) return { ok: false, message: 'Embroidery count mismatch. Please review again.' };
      const variant = cfg.variants.find(v => v.size === d.size && String(v.spots) === String(n));
      if (!variant) return { ok: false, message: 'That size and embroidery combination is not available.' };
      if (!variant.available) return { ok: false, message: 'Size ' + d.size + ' is currently unavailable.' };
      // The studio shows base + $5 per spot. If the variant's real price differs, stop rather than surprise the customer.
      const base = cfg.variants.find(v => v.size === d.size && String(v.spots) === '0');
      if (!base || variant.price !== base.price + n * Number(studio.dataset.unitCents || 500)) return { ok: false, message: "This belt's prices are being updated. Please contact us to order." };
      const props = {
        'Leather': d.leather + (leatherCodes[d.leather] && leatherCodes[d.leather] !== d.leather ? ' (' + leatherCodes[d.leather] + ')' : ''),
        'Buckle': d.finish === 'gold' ? 'Gold-tone' : 'Silver-tone'
      };
      for (const k of Object.keys(titles)) {
        if (d.spotTypes[k] === 'text') {
          const code = threadCodes[d.threads[k]];
          if (!code) return { ok: false, message: 'Thread ' + d.threads[k] + ' has no supplier code yet. Please choose another color or contact us.' };
          props[titles[k]] = d.spots[k] + ' — ' + d.threads[k] + ' thread' + (code !== d.threads[k] ? ' (' + code + ')' : '');
        } else if (d.spotTypes[k] === 'logo') props[titles[k]] = 'Team logo';
      }
      if (d.logoSpots.length) {
        if (!cfg.artworkEndpoint) return { ok: false, message: 'Logo orders need one more step: our secure artwork upload is not connected yet. Your design is saved — contact us to finish this order.' };
        try {
          const form = new FormData(); form.append('file', logoFile, d.logo.name); form.append('placements', d.logoSpots.join(','));
          const up = await fetch(cfg.artworkEndpoint, { method: 'POST', body: form, credentials: 'omit' });
          if (!up.ok) throw Error();
          const { artworkId } = await up.json();
          props['_artwork_id'] = artworkId; // private, stable reference; the original lives in private storage
          props['Logo placements'] = d.logoSpots.map(k => titles[k]).join(', ') + ' — needs embroidery approval';
        } catch (_) { return { ok: false, message: 'Your logo could not be uploaded. Your design is saved — please try again.' }; }
      }
      props['_design'] = JSON.stringify({ schema: d.schema, revision: d.revision, leatherKey: d.leatherKey, finish: d.finish, size: d.size, leatherHex: d.leatherHex, spots: d.spots, spotTypes: d.spotTypes, threads: d.threads, threadHexes: d.threadHexes, font: 'athletic-block' });
      try {
        const sections = bundled();
        let last;
        if (key) {
          // Add the new version first, then remove the old line — a failure never loses the customer's belt.
          const cart = await getCart();
          const old = cart.items.find(i => i.key === key);
          if (!old) return { ok: false, message: 'That cart line changed. Please add this belt again.' };
          await cartJSON('cart/add.js', { items: [{ id: variant.id, quantity: old.quantity, properties: props }] });
          last = await cartJSON('cart/change.js', { id: key, quantity: 0, sections: sections.join(',') });
        } else {
          last = await cartJSON('cart/add.js', { items: [{ id: variant.id, quantity: 1, properties: props }], sections: sections.join(',') });
        }
        await announce(sections, last);
        if (key && editKey) { const q = new URLSearchParams(location.search); q.delete('bbc_edit'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '')); }
        return { ok: true, message: key ? 'Cart updated.' : 'Added to cart.' };
      } catch (e) { return { ok: false, message: e.message }; }
    };
  }
  const start = () => document.querySelectorAll('baller-belt-studio[data-section-id]').forEach(s => customElements.whenDefined('baller-belt-studio').then(() => wire(s)));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
