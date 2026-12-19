/*
 * Baller Belt Co. demo storefront: routing, looks, simulated cart, team orders, sharing, analytics.
 * Simulated pieces are labeled. In Shopify, cart calls go to /cart/add.js etc. (see shopify/).
 */
(() => {
  const C = window.BBC_CONFIG;
  // Storage can be unavailable (private mode, sandboxed frames): never let it break the page.
  const store = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) { } } };
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const studio = $('#studio');
  const titles = { tip: 'Belt tip', opposite: 'Opposite front', backLeft: 'Back left hip', back: 'Center back', backRight: 'Back right hip', inside: 'Inside text' };
  const KEYS = Object.keys(titles);
  const usd = c => '$' + (c / 100).toFixed(c % 100 ? 2 : 0);
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
  const download = (name, blob) => { const u = URL.createObjectURL(blob), a = el('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); };

  // ---------- Phase 1: write config into the studio markup BEFORE the element upgrades ----------
  const pal = $('.bbs-palette', studio);
  for (const l of C.leathers) {
    const b = el('button', { type: 'button', className: 'bbs-swatch', title: l.name });
    b.style.setProperty('--dye', l.hex);
    b.dataset.key = l.key; if (l.src) b.dataset.src = l.src;
    b.dataset.dark = String(['carolina', 'white'].includes(l.key));
    b.setAttribute('aria-label', l.name); b.setAttribute('aria-pressed', 'false');
    pal.append(b);
  }
  pal.dataset.teams = C.teamLeathers; pal.dataset.source = C.teamSource || '';
  $('.bbs-thread-palette', studio).dataset.inks = C.threads;
  $('.bbs-sizes', studio).dataset.sizes = C.sizes.join('|');
  studio.dataset.unitCents = C.embroideryUnitCents;
  studio.dataset.basePriceCents = C.basePriceCents == null ? '' : C.basePriceCents;
  if (!C.goldSource) { $('.bbs-gold', studio)?.remove(); $('[data-metal="gold"]', studio)?.remove(); }
  else $('.bbs-gold', studio).dataset.src = C.goldSource;
  if (new URLSearchParams(location.search).has('nowebgl')) studio.setAttribute('data-no-webgl', '');
  const leadText = C.shipWindow || 'Production estimate: to be confirmed';
  $$('[data-ship-window]').forEach(n => n.textContent = C.shipWindow || 'To be confirmed by the maker (demo)');
  $$('[data-lead-time]').forEach(n => n.textContent = leadText);
  $$('[data-start-price]').forEach(n => n.textContent = C.basePriceCents == null ? 'Base price set in store' : 'From ' + usd(C.basePriceCents));
  $$('[data-policy]').forEach(n => n.textContent = C.customOrderPolicy);
  $$('[data-size-method]').forEach(n => n.textContent = C.sizeMethod);
  $('[data-size-rows]').append(...C.sizes.map(s => el('tr', {}, el('td', { textContent: s }), el('td', { textContent: 'To be confirmed' }))));

  // ---------- Analytics: consent-gated, allowlisted, no personal text ----------
  let consent = store.get('bbc-consent') === 'yes';
  const sent = new Set();
  const ALLOWED_PROPS = ['step', 'count', 'leather', 'finish', 'quantity', 'rows', 'method'];
  const track = (event, props = {}, once) => {
    if (!C.analytics.enabled || (C.analytics.requireConsent && !consent)) return;
    if (once && sent.has(event)) return; sent.add(event);
    const safe = Object.fromEntries(Object.entries(props).filter(([k]) => ALLOWED_PROPS.includes(k)));
    (window.bbcEvents = window.bbcEvents || []).push({ event, ...safe });
    console.info('[analytics demo]', event, safe);
  };
  const consentBtn = $('[data-consent]');
  const showConsent = () => $('[data-consent-state]').textContent = consent ? 'on' : 'off';
  consentBtn.addEventListener('click', () => { consent = !consent; store.set('bbc-consent', consent ? 'yes' : 'no'); showConsent(); });
  showConsent();

  // ---------- Header / routing ----------
  const navToggle = $('.nav-toggle'), nav = $('#site-nav');
  navToggle.addEventListener('click', () => { const o = navToggle.getAttribute('aria-expanded') !== 'true'; navToggle.setAttribute('aria-expanded', String(o)); nav.classList.toggle('open', o); });
  const route = () => {
    const h = location.hash;
    let r = h.slice(1);
    if (!['home', 'shop', 'team', 'size-guide'].includes(r)) r = 'home';
    $$('[data-route]').forEach(s => s.hidden = s.dataset.route !== r);
    $$('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === r));
    nav.classList.remove('open'); navToggle.setAttribute('aria-expanded', 'false');
    if (r === 'team') renderTeam();
    if (h === '#build') { studio.setMode?.('build'); setTimeout(() => $('#build').scrollIntoView({ block: 'start' }), 0); }
    else if (['#shop', '#team', '#size-guide', '#home'].includes(h)) window.scrollTo(0, 0);
  };
  window.addEventListener('hashchange', route);

  // ---------- Dialogs ----------
  const dialogs = { send: $('dialog.send'), 'demo-notes': $('dialog.demo-notes'), quick: $('dialog.quick') };
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (!o) return;
    if (o.dataset.open === 'cart') openCart(); else dialogs[o.dataset.open]?.showModal();
  });

  // ---------- Cart (SIMULATED: localStorage). Shopify version: /cart/add.js + line item properties. ----------
  const CART_KEY = 'bbc-cart-v1';
  let cart = []; try { cart = JSON.parse(store.get(CART_KEY) || '[]'); } catch (_) { cart = []; }
  const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { throw Error('Your browser storage is full.'); } };
  const drawer = $('aside.cart'), scrim = $('.drawer-scrim');
  let lastFocus = null;
  function openCart() { lastFocus = document.activeElement; renderCart(); drawer.hidden = scrim.hidden = false; drawer.focus(); }
  function closeCart() { drawer.hidden = scrim.hidden = true; lastFocus?.focus?.(); }
  $$('[data-close-cart]').forEach(b => b.addEventListener('click', closeCart));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !drawer.hidden) closeCart(); });

  // Trusted validation layer (MOCK). In production this runs server-side / in a Shopify cart validation Function.
  const tierFor = n => C.shopify.embroideryTiers.find(t => t.spots === n);
  const LIMITS = { tip: 2, opposite: 6, backLeft: 6, back: 12, backRight: 6, inside: 14 };
  const allLeathers = [...C.leathers.map(l => l.key), ...C.teamLeathers.split('\n').map(x => x.split('|')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-'))];
  function validateLine(d, claimedTier) {
    const errs = [];
    if (!d || d.schema !== C.version) errs.push('Unknown design version.');
    if (!C.sizes.includes(d.size)) errs.push('Choose a valid size.');
    if (!allLeathers.includes(d.leatherKey) || C.shopify.unavailableLeathers.includes(d.leatherKey)) errs.push('That leather is unavailable.');
    if (!['silver', 'gold'].includes(d.finish)) errs.push('Invalid buckle finish.');
    let n = 0;
    for (const k of KEYS) {
      const t = d.spotTypes?.[k], v = (d.spots?.[k] || '').replace(/\s+/g, ' ').trim();
      if (t === 'logo') { if (!d.logoRef) errs.push('Logo artwork missing.'); n++; continue; }
      if (k === 'tip' && v && !/^\d{1,2}$/.test(v)) errs.push('Tip must be one or two digits.');
      if (v.length > LIMITS[k]) errs.push(titles[k] + ' is too long.');
      if (v) n++;
    }
    const tier = tierFor(n);
    if (!tier) errs.push('No price for that embroidery count.');
    if (claimedTier != null && claimedTier !== n) errs.push('Price tier mismatch: expected ' + n + ' spots, got ' + claimedTier + '.');
    if (d.count !== n || d.customizationCents !== n * C.embroideryUnitCents) errs.push('Embroidery total does not match the design.');
    return { ok: !errs.length, errors: errs, tier, count: n };
  }
  window.bbcValidateLine = validateLine; // exposed for the acceptance tests

  // Readable line item properties (no hidden text; private inside text is underscore-prefixed so it's hidden on storefront but visible to the merchant).
  function lineProperties(d) {
    const p = { 'Leather': d.leather, 'Buckle': d.finish === 'gold' ? 'Gold-tone' : 'Silver-tone', 'Size': d.size };
    for (const k of KEYS) {
      if (d.spotTypes[k] === 'text') p[titles[k]] = d.spots[k] + ' — ' + d.threads[k] + ' thread' + (C.threadCodes[d.threads[k]] ? ' (' + C.threadCodes[d.threads[k]] + ')' : ' (code TBC)');
      if (d.spotTypes[k] === 'logo') p[titles[k]] = 'Team logo';
    }
    p['_design_revision'] = d.schema + '#' + d.revision;
    if (d.logoRef) p['_artwork_ref'] = d.logoRef;
    return p;
  }

  let failNext = false; // test hook: simulate a failed add
  window.bbcFailNextAdd = () => { failNext = true; };
  studio.onAddToCart = async ({ design, state, editingKey, thumb, claimedTier }) => {
    await new Promise(r => setTimeout(r, 250)); // network-ish
    if (failNext) { failNext = false; return { ok: false, message: 'The cart could not be updated (simulated network error).' }; }
    const v = validateLine(design, claimedTier ?? design.count);
    if (!v.ok) return { ok: false, message: v.errors.join(' ') };
    const line = {
      key: editingKey || ('line-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      kind: 'custom', variantId: v.tier.variantId, quantity: 1,
      design, state: { ...state, mode: 'build' }, thumb, properties: lineProperties(design),
      surchargeCents: v.tier.surchargeCents, addedAt: Date.now()
    };
    if (editingKey) {
      const i = cart.findIndex(l => l.key === editingKey);
      if (i < 0) return { ok: false, message: 'That cart line no longer exists.' };
      line.quantity = cart[i].quantity; line.key = editingKey + '-r' + design.revision; // Shopify keys change on edit
      cart[i] = line;
    } else cart.push(line);
    saveCart(); renderCart(); openCart();
    track('add_to_cart', { count: design.count, leather: design.leatherKey, finish: design.finish, quantity: 1 });
    return { ok: true, message: editingKey ? 'Cart updated.' : 'Added to cart.' };
  };

  function renderCart() {
    const box = $('[data-cart-lines]'); box.replaceChildren();
    const qty = cart.reduce((a, l) => a + l.quantity, 0);
    $('[data-cart-count]').textContent = qty; $('.cart-btn').setAttribute('aria-label', 'Cart, ' + qty + ' items');
    if (!cart.length) box.append(el('p', { className: 'cart-empty', textContent: 'Your cart is empty.' }));
    for (const l of cart) {
      const d = l.design;
      const props = el('dl', { className: 'cart-props' });
      for (const [k, v] of Object.entries(l.properties)) if (!k.startsWith('_')) props.append(el('dt', { textContent: k }), el('dd', { textContent: v }));
      const img = l.thumb ? el('img', { src: l.thumb, width: 160, height: 107, alt: d.leather + ' belt design preview' }) : el('div', { className: 'cart-thumb-fallback' });
      if (!l.thumb) img.style.background = d.leatherHex;
      const qtyIn = el('input', { type: 'number', min: 1, max: 99, value: l.quantity, className: 'qty' });
      qtyIn.setAttribute('aria-label', 'Quantity');
      qtyIn.addEventListener('change', () => { l.quantity = Math.max(1, Math.min(99, parseInt(qtyIn.value, 10) || 1)); saveCart(); renderCart(); });
      const editBtn = el('button', { type: 'button', className: 'link', textContent: 'Edit' });
      editBtn.addEventListener('click', () => editLine(l.key));
      const rm = el('button', { type: 'button', className: 'link', textContent: 'Remove' });
      rm.addEventListener('click', () => { cart = cart.filter(x => x.key !== l.key); saveCart(); renderCart(); });
      const title = l.kind === 'custom' ? 'Custom Baller Belt' : 'Standard Baller Belt';
      box.append(el('article', { className: 'cart-line' }, img,
        el('div', {}, el('h3', { textContent: title }), props,
          el('p', { className: 'cart-price', textContent: (l.kind === 'custom' ? 'Embroidery ' + usd(l.surchargeCents) + ' · ' : '') + 'Base price set in Shopify' }),
          el('div', { className: 'cart-ctrl' }, qtyIn, l.kind === 'custom' ? editBtn : null, rm))));
    }
    $('[data-cart-sub]').textContent = usd(cart.reduce((a, l) => a + (l.surchargeCents || 0) * l.quantity, 0));
  }
  async function editLine(key) {
    const l = cart.find(x => x.key === key); if (!l) return;
    closeCart(); location.hash = '#build';
    await studio.loadForEdit(l.state, key);
  }
  // Maker's work order per belt (independent of later edits: built from the stored line snapshot).
  function workOrders() {
    const out = ['BALLER BELT CO. — WORK ORDERS (DEMO: simulated order, codes unconfirmed)', ''];
    cart.forEach((l, i) => {
      const d = l.design;
      out.push('== Line ' + (i + 1) + ' · ref ' + l.key + ' · qty ' + l.quantity, 'Design revision: ' + d.schema + '#' + d.revision + (l.kind === 'standard' ? ' (standard belt)' : ''), 'Variant: ' + l.variantId,
        'Size: ' + d.size, 'Leather: ' + d.leather + ' ' + d.leatherHex + ' · code ' + (C.leatherCodes[d.leather] || 'TBC'), 'Buckle: ' + (d.finish === 'gold' ? 'Gold-tone' : 'Silver-tone'), 'Font: Athletic block (preview font — confirm)');
      for (const k of KEYS || []) {
        const t = d.spotTypes?.[k] || 'empty';
        if (t === 'text') out.push('  ' + titles[k].padEnd(15) + ' "' + d.spots[k] + '"  thread ' + d.threads[k] + ' ' + d.threadHexes[k] + ' · code ' + (C.threadCodes[d.threads[k]] || 'TBC'));
        else if (t === 'logo') out.push('  ' + titles[k].padEnd(15) + ' TEAM LOGO · artwork ref ' + d.logoRef + ' (' + (d.logo?.name || 'file') + ', ' + (d.logo?.width || '?') + '×' + (d.logo?.height || '?') + ') · needs embroidery approval');
        else out.push('  ' + titles[k].padEnd(15) + ' —');
      }
      out.push('Embroidery spots: ' + (d.count || 0) + ' · surcharge ' + usd(l.surchargeCents || 0), '');
    });
    return out.join('\n');
  }
  $('[data-workorders]').addEventListener('click', () => download('Baller-Belt-work-orders.txt', new Blob([workOrders()], { type: 'text/plain' })));
  window.bbcWorkOrders = workOrders;
  window.bbcCart = () => JSON.parse(JSON.stringify(cart));

  // ---------- Looks ----------
  const looksBox = $('[data-looks]');
  const leatherByKey = Object.fromEntries(C.leathers.map(l => [l.key, l]));
  const threadHex = name => (C.threads.split('\n').find(x => x.startsWith(name + '|')) || '|#000000').split('|')[1];
  for (const look of C.looks) {
    const L = leatherByKey[look.leather]; if (!L) continue;
    const media = el('div', { className: 'look-media' });
    media.innerHTML = '<svg viewBox="0 0 1536 1024" role="img"><title></title><defs><clipPath id="look-' + look.id + '"><path d="M530 483 Q537 440 493 440 L286 440 Q243 440 232 486 Q207 588 231 713 Q240 759 288 760 L492 760 Q528 759 531 729 L289 716 Q271 715 265 687 Q247 586 265 509 Q269 484 288 482 L530 483Z"/><path d="M242 599 L254 613 L303 610 Q320 599 304 590 L264 586 Q246 580 242 599 Z"/></clipPath></defs><image width="1536" height="1024"/></svg>';
    $('title', media).textContent = look.name + ': ' + look.blurb;
    $('image', media).setAttribute('href', L.thumb || L.src);
    if (look.finish === 'gold' && C.goldSource) {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      g.setAttribute('width', 1536); g.setAttribute('height', 1024); g.setAttribute('href', C.goldSource.replace('.webp', '-600.webp')); g.setAttribute('clip-path', 'url(#look-' + look.id + ')');
      $('svg', media).append(g);
    }
    const chip = el('span', { className: 'thread-chip' }); chip.style.background = threadHex(look.thread);
    const btn = el('button', { type: 'button', className: 'btn', textContent: 'Make It Mine' });
    btn.setAttribute('aria-label', 'Make It Mine: ' + look.name);
    btn.addEventListener('click', async () => {
      location.hash = '#build';
      await studio.applyLook(look); studio.setMode('build'); studio.goStep(2);
    });
    looksBox.append(el('article', { className: 'look' }, media, el('h3', { textContent: look.name }), el('p', {}, chip, look.blurb), btn));
  }

  // ---------- Shop (standard belts — short path, size required) ----------
  const shopBox = $('[data-shop]'), quick = dialogs.quick;
  let qLeather = null, qMetal = 'silver', qSize = '';
  for (const L of C.leathers) {
    const b = el('button', { type: 'button', className: 'shop-card' },
      el('img', { src: L.thumb, width: 600, height: 400, loading: 'lazy', decoding: 'async', alt: L.name + ' leather belt' }),
      el('span', { className: 'shop-name', textContent: L.name }), el('span', { className: 'shop-meta', textContent: 'Standard belt · choose size' }));
    b.addEventListener('click', () => openQuick(L));
    shopBox.append(b);
  }
  const qSizes = $('.quick-sizes');
  C.sizes.forEach(s => { const b = el('button', { type: 'button', textContent: s }); b.dataset.qsize = s; b.setAttribute('aria-pressed', 'false'); qSizes.append(b); });
  function openQuick(L) {
    qLeather = L; qSize = ''; qMetal = 'silver';
    $('[data-quick-img]').src = L.thumb; $('[data-quick-img]').alt = L.name + ' leather belt';
    $('[data-quick-name]').textContent = L.name + ' standard belt';
    $('.quick-error').hidden = true; syncQuick(); quick.showModal();
  }
  function syncQuick() {
    $$('[data-qsize]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.qsize === qSize)));
    $$('[data-qmetal]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.qmetal === qMetal)));
  }
  quick.addEventListener('click', e => {
    const s = e.target.closest('[data-qsize]'), m = e.target.closest('[data-qmetal]');
    if (s) { qSize = s.dataset.qsize; $('.quick-error').hidden = true; syncQuick(); }
    if (m) { qMetal = m.dataset.qmetal; syncQuick(); }
  });
  $('[data-quick-add]').addEventListener('click', () => {
    if (!qSize) { $('.quick-error').hidden = false; return; } // quick-add can't bypass size
    const d = { schema: C.version, revision: 0, leather: qLeather.name, leatherKey: qLeather.key, leatherHex: qLeather.hex, finish: qMetal, size: qSize, spots: {}, spotTypes: Object.fromEntries(KEYS.map(k => [k, 'empty'])), count: 0, customizationCents: 0 };
    cart.push({ key: 'line-' + Date.now().toString(36), kind: 'standard', variantId: 'DEMO-STANDARD-' + qLeather.key + '-' + qMetal + '-' + qSize, quantity: 1, design: d, thumb: null, properties: { Leather: d.leather, Buckle: qMetal === 'gold' ? 'Gold-tone' : 'Silver-tone', Size: qSize }, surchargeCents: 0 });
    saveCart(); quick.close(); openCart();
  });
  $('[data-quick-custom]').addEventListener('click', async () => {
    quick.close(); location.hash = '#build';
    await studio.applyLook({ leather: qLeather.key, finish: qMetal, thread: null }); studio.setMode('build');
  });

  // ---------- Team orders ----------
  let roster = []; try { roster = JSON.parse(store.get('bbc-roster-v1') || '[]'); } catch (_) { }
  let useNames = store.get('bbc-roster-names') === 'yes';
  const saveRoster = () => { store.set('bbc-roster-v1', JSON.stringify(roster)); store.set('bbc-roster-names', useNames ? 'yes' : 'no'); };
  const tbody = $('[data-roster]');
  const normSize = s => { const v = String(s || '').trim().replace(/[^0-9]/g, ''); return v; };
  function rowIssues() {
    const counts = {};
    roster.forEach(r => { if (r.number) counts[r.number] = (counts[r.number] || 0) + 1; });
    return roster.map(r => {
      const e = [];
      if (!r.number) e.push('Missing number'); else if (!/^\d{1,2}$/.test(r.number)) e.push('Number must be 1–2 digits');
      else if (counts[r.number] > 1) e.push('Duplicate number');
      if (!r.size) e.push('Missing size'); else if (!C.sizes.includes(r.size)) e.push('Size ' + r.size + ' not offered');
      if (useNames) { if (!r.name) e.push('Missing name'); else if (r.name.length > 12) e.push('Name over 12 characters'); }
      return e;
    });
  }
  function renderTeam() {
    const d = studio.getDesign?.(); const box = $('[data-team-design]'); box.replaceChildren();
    if (d) {
      const shared = KEYS.filter(k => k !== 'tip' && !(useNames && k === 'back') && d.spotTypes[k] !== 'empty');
      box.append(el('div', { className: 'team-design-card' },
        el('span', { className: 'team-swatch' }),
        el('div', {}, el('b', { textContent: d.leather + ' · ' + (d.finish === 'gold' ? 'Gold-tone' : 'Silver-tone') }),
          el('p', { className: 'bbs-small', textContent: 'Shared on every belt: ' + (shared.length ? shared.map(k => titles[k] + (d.spotTypes[k] === 'logo' ? ' (logo)' : ' "' + d.spots[k] + '"')).join(', ') : 'no other marks') + '. Per player: number on the tip' + (useNames ? ' and name on center back' : '') + '.' }),
          el('a', { href: '#build', textContent: 'Edit team design' }))));
      $('.team-swatch', box).style.background = d.leatherHex;
    }
    $('[data-team-names]').checked = useNames;
    $('[data-name-col]').hidden = !useNames;
    tbody.replaceChildren();
    const issues = rowIssues();
    roster.forEach((r, i) => {
      const num = el('input', { value: r.number, inputMode: 'numeric', maxLength: 2, placeholder: '07' }); num.setAttribute('aria-label', 'Player ' + (i + 1) + ' number');
      num.addEventListener('change', () => { r.number = num.value.replace(/[^0-9]/g, '').slice(0, 2); saveRoster(); renderTeam(); });
      const sz = el('select'); sz.setAttribute('aria-label', 'Player ' + (i + 1) + ' size');
      sz.append(el('option', { value: '', textContent: 'Size' }), ...C.sizes.map(s => el('option', { value: s, textContent: s, selected: s === r.size })));
      if (r.size && !C.sizes.includes(r.size)) sz.append(el('option', { value: r.size, textContent: r.size + ' (not offered)', selected: true }));
      sz.addEventListener('change', () => { r.size = sz.value; saveRoster(); renderTeam(); });
      const nm = el('input', { value: r.name || '', maxLength: 12, placeholder: 'NAME' }); nm.setAttribute('aria-label', 'Player ' + (i + 1) + ' center back name');
      nm.addEventListener('change', () => { r.name = nm.value.replace(/\s+/g, ' ').trim(); saveRoster(); renderTeam(); });
      const rm = el('button', { type: 'button', className: 'link', textContent: 'Remove' }); rm.setAttribute('aria-label', 'Remove player ' + (i + 1));
      rm.addEventListener('click', () => { roster.splice(i, 1); saveRoster(); renderTeam(); });
      const tr = el('tr', { className: issues[i].length ? 'has-issue' : '' },
        el('td', { textContent: i + 1 }), el('td', {}, num), el('td', {}, sz), useNames ? el('td', {}, nm) : null, el('td', {}, rm));
      tbody.append(tr);
      if (issues[i].length) tbody.append(el('tr', { className: 'issue-row' }, el('td', { colSpan: useNames ? 5 : 4, textContent: '⚠ Player ' + (i + 1) + ': ' + issues[i].join(' · ') })));
    });
    const bad = issues.filter(x => x.length).length;
    const sizeCounts = {}; roster.forEach(r => { if (r.size) sizeCounts[r.size] = (sizeCounts[r.size] || 0) + 1; });
    $('[data-team-summary]').textContent = roster.length ? roster.length + ' belts · ' + Object.entries(sizeCounts).sort((a, b) => a[0] - b[0]).map(([s, n]) => n + '× size ' + s).join(', ') + (bad ? ' · ' + bad + ' row' + (bad > 1 ? 's' : '') + ' need attention' : ' · ready for quote') : 'Add players to see quantities.';
    // Per-player proof (embroidery per belt computed from the shared design + player marks)
    const proofs = $('[data-team-proofs]'); proofs.replaceChildren();
    if (d && roster.length) {
      const sharedCount = KEYS.filter(k => k !== 'tip' && !(useNames && k === 'back') && d.spotTypes[k] !== 'empty').length;
      roster.forEach((r, i) => {
        const n = sharedCount + (d.spotTypes.tip === 'logo' ? 1 : r.number ? 1 : 0) + (useNames ? (d.spotTypes.back === 'logo' ? 1 : r.name ? 1 : 0) : 0);
        const card = el('div', { className: 'team-proof' + (issues[i].length ? ' has-issue' : '') },
          el('span', { className: 'tp-num', textContent: d.spotTypes.tip === 'logo' ? 'LOGO' : r.number || '—' }),
          el('span', { textContent: (useNames ? (r.name || '—') + ' · ' : '') + 'Size ' + (r.size || '—') }),
          el('span', { className: 'tp-cost', textContent: '+' + usd(n * C.embroideryUnitCents) + ' embroidery' }));
        $('.tp-num', card).style.cssText = 'background:' + d.leatherHex + ';color:' + d.threadHexes.tip;
        proofs.append(card);
      });
    }
    track('team_view', { rows: roster.length }, true);
  }
  $('[data-team-add]').addEventListener('click', () => { roster.push({ number: '', size: '', name: '' }); saveRoster(); renderTeam(); $$('[data-roster] input')[Math.max(0, $$('[data-roster] tr:not(.issue-row)').length - 1) * (useNames ? 2 : 1)]?.focus(); });
  $('[data-team-names]').addEventListener('change', e => { useNames = e.target.checked; saveRoster(); renderTeam(); });
  const pasteToggle = $('[data-team-paste-toggle]');
  pasteToggle.addEventListener('click', () => { const p = $('.team-paste'); p.hidden = !p.hidden; pasteToggle.setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) $('#team-paste').focus(); });
  // Spreadsheet paste: keep cells as strings so 0, 00 and 07 stay distinct.
  function parseRows(text) {
    return text.split(/\r?\n/).map(l => l.replace(/\s+$/, '')).filter(l => l.trim()).map(l => l.split(/\t|,/).map(c => c.trim().replace(/^"|"$/g, '')))
      .filter(c => !/^(number|no\.?|#)$/i.test(c[0] || ''))
      .map(c => ({ number: (c[0] || '').replace(/[^0-9]/g, '').slice(0, 2) || (c[0] || '').slice(0, 3), size: normSize(c[1]), name: (c[2] || '').replace(/\s+/g, ' ').trim().slice(0, 14) }));
  }
  window.bbcParseRoster = parseRows;
  $('[data-team-import]').addEventListener('click', () => {
    const rows = parseRows($('#team-paste').value);
    if (rows.some(r => r.name)) useNames = true;
    roster.push(...rows); $('#team-paste').value = ''; saveRoster(); renderTeam();
  });
  tbody.addEventListener('paste', e => {
    const t = e.clipboardData?.getData('text') || '';
    if (!/\t|\n/.test(t)) return; e.preventDefault();
    const rows = parseRows(t); if (rows.some(r => r.name)) useNames = true; roster.push(...rows); saveRoster(); renderTeam();
  });
  $('[data-team-quote]').addEventListener('click', () => {
    const issues = rowIssues(), note = $('[data-team-quote-note]');
    if (!roster.length || issues.some(x => x.length)) { note.hidden = false; note.textContent = 'Fix the highlighted rows first.'; return; }
    const d = studio.getDesign();
    const head = ['player', 'number', 'size', ...(useNames ? ['center_back'] : []), 'leather', 'leather_hex', 'buckle', 'tip_thread', 'shared_marks', 'logo_file'];
    const shared = KEYS.filter(k => k !== 'tip' && !(useNames && k === 'back') && d.spotTypes[k] !== 'empty').map(k => titles[k] + '=' + (d.spotTypes[k] === 'logo' ? 'LOGO' : d.spots[k] + ' (' + d.threads[k] + ')')).join('; ');
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const lines = [head.join(','), ...roster.map((r, i) => [i + 1, q(r.number), q(r.size), ...(useNames ? [q(r.name)] : []), q(d.leather), d.leatherHex, d.finish, q(d.threads.tip), q(shared), q(d.logo?.name || '')].join(','))];
    download('Baller-Belt-team-quote-request.csv', new Blob([lines.join('\n')], { type: 'text/csv' }));
    note.hidden = false; note.textContent = 'Downloaded. Nothing was sent — attach this file (and your original logo, if any) to your quote request. In the live store this becomes a real quote form.';
    track('team_inquiry', { rows: roster.length });
  });

  // ---------- Send My Build (no backend: build file + redacted card; nothing in URLs) ----------
  $('[data-send-file]').addEventListener('click', () => {
    const s = studio.getState(), d = studio.getDesign(), priv = $('[data-send-private]').checked;
    const values = { ...s.values }; if (!priv) values.inside = '';
    // Hidden (suspended) text under logos is dropped from shared files.
    for (const k of d.logoSpots) values[k] = '';
    const file = { kind: 'baller-belt-build', schema: C.version, savedAt: new Date().toISOString(), state: { ...s, values, logoRef: null, logoSpots: [], step: 1, maxStep: 1, mode: 'build', size: '' }, note: d.logoSpots.length ? 'Logo placements: ' + d.logoSpots.join(', ') + ' — upload the original artwork after opening.' : '' };
    download('Baller-Belt-build.json', new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
    $('[data-send-status]').textContent = 'Build file downloaded. The recipient opens it here with "Open a build file", then picks a size. Size is not included.';
    track('share', { method: 'file' });
  });
  $('[data-send-card]').addEventListener('click', async () => {
    const priv = $('[data-send-private]').checked;
    const url = await studio.snapshot(1200, priv);
    if (!url) { $('[data-send-status]').textContent = 'Card unavailable here.'; return; }
    const blob = await (await fetch(url)).blob();
    download('Baller-Belt-design-card.jpg', blob);
    $('[data-send-status]').textContent = 'Design card downloaded. It is a picture only — it cannot reopen the design.';
    track('share', { method: 'card' });
  });
  $('[data-open-build]').addEventListener('change', async e => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.kind !== 'baller-belt-build' || j.schema !== C.version) throw Error('bad');
      const r = await studio.setState({ ...j.state, size: '', step: 1, maxStep: 1, mode: 'build', revision: 0 });
      // Revalidate on reopen: current availability and price come from config/Shopify, not the file.
      $('[data-send-status]').textContent = 'Build opened. Prices are rechecked from the current store. Choose a size to continue.' + (r.notices?.length ? ' ' + r.notices.join(' ') : '');
      dialogs.send.close(); location.hash = '#build';
    } catch (_) { $('[data-send-status]').textContent = 'That file is not a Baller Belt build.'; }
  });

  // ---------- Studio wiring (Phase 2) ----------
  customElements.whenDefined('baller-belt-studio').then(() => {
    $('.bbs-start', studio).addEventListener('click', () => {
      studio.setMode('build'); studio.goStep(1);
      track('builder_start', {}, true);
    });
    studio.addEventListener('bbs:step', e => track('step_complete', { step: e.detail.step }));
    studio.addEventListener('bbs:change', e => { if (e.detail.reason === 'text' || e.detail.reason === 'material') track('builder_start', {}, true); });
    renderCart(); route();
  });
})();
