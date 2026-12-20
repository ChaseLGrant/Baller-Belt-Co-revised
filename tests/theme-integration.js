/*
 * Checks the Prestige theme integration with a fake Shopify cart.
 * 1) node tests/render-theme-section.js ready && node tests/render-theme-section.js notready
 * 2) node tests/theme-integration.js
 * Serves tests/out/theme-*.html with theme/assets, and answers /cart*.js like Shopify's AJAX Cart API.
 */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail && !ok ? ' — ' + detail : '')); };

// ---- fake Shopify store ----
let cart, adds, changes;
const reset = () => { cart = { items: [], item_count: 0, currency: 'USD' }; adds = []; changes = []; };
const variantPrice = id => { const n = (id - 1000) % 7; return 4500 + 500 * n; };
const server = http.createServer((req, res) => {
  let body = ''; req.on('data', c => body += c); req.on('end', () => {
    const u = new URL(req.url, 'http://x');
    const json = (o, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (u.pathname === '/cart.js') return json(cart);
    if (u.pathname === '/cart/add.js') {
      const b = JSON.parse(body); adds.push(b);
      for (const it of b.items) cart.items.push({ key: it.id + ':' + Math.random().toString(16).slice(2), id: it.id, quantity: it.quantity, properties: it.properties, price: variantPrice(it.id) });
      cart.item_count = cart.items.length;
      return json({ items: b.items, sections: b.sections ? Object.fromEntries(b.sections.split(',').map(s => [s, '<div>drawer</div>'])) : undefined });
    }
    if (u.pathname === '/cart/change.js') {
      const b = JSON.parse(body); changes.push(b);
      cart.items = cart.items.filter(i => !(i.key === b.id && b.quantity === 0)); cart.item_count = cart.items.length;
      return json({ ...cart, sections: b.sections ? Object.fromEntries(b.sections.split(',').map(s => [s, '<div>drawer</div>'])) : undefined });
    }
    if (u.pathname === '/mockcart.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(`
      // Stand-ins for Prestige: the cart drawer asks to be re-rendered, and we record cart:change events.
      document.documentElement.addEventListener('cart:prepare-bundled-sections', e => e.detail.sections.push('cart-drawer'));
      window.cartEvents = []; document.documentElement.addEventListener('cart:change', e => window.cartEvents.push(e.detail));`); }
    let f = u.pathname.startsWith('/assets/') ? path.join(ROOT, 'theme', u.pathname) : path.join(ROOT, 'tests/out', u.pathname.replace('/products/custom-belt', '/theme-ready.html'));
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' }[path.extname(f)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type }); fs.createReadStream(f).pipe(res);
  });
});

(async () => {
  await new Promise(r => server.listen(8799, r));
  const B = 'http://localhost:8799';
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (url, vp = { width: 390, height: 844 }) => {
    const ctx = await b.newContext({ viewport: vp }); const p = await ctx.newPage(); p.errors = [];
    p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errors.push(m.text() + ' ' + (m.location().url || '')); if (process.env.DEBUG) console.log('  console:', m.text()); });
    if (process.env.DEBUG) p.on('request', r => console.log('  req:', r.method(), r.url()));
    await p.goto(url); await p.waitForFunction(() => document.querySelector('baller-belt-studio')?.dataset.ready === 'true', null, { timeout: 20000 });
    return p;
  };
  const build = async (p, tip, size) => {
    await p.click('.bbs-next'); await p.fill('[data-spot="tip"]', tip);
    await p.click('.bbs-next'); await p.click(`.bbs-size[data-size="${size}"]`); await p.click('.bbs-next');
    await p.check('.bbs-confirm'); await p.click('.bbs-add');
  };

  // ---- product with Size × Embroidery variants ----
  reset();
  let p = await open(B + '/theme-ready.html');
  check('Studio renders inside the theme section', await p.isVisible('baller-belt-studio .bbs-render'));
  check('Sizes come from the product\'s Size option', (await p.$$eval('.bbs-size', bs => bs.map(x => x.dataset.size))).join() === '26,28,30,32,34,36');
  check('Base price comes from the 0-spot variant', await p.getAttribute('baller-belt-studio', 'data-base-price-cents') === '4500');
  await build(p, '24', '32');
  await p.waitForFunction(() => window.cartEvents.length === 1, null, { timeout: 8000 }).catch(async e => {
    console.log(await p.evaluate(() => ({ step: document.querySelector('baller-belt-studio').dataset.step, err: document.querySelector('.bbs-error').textContent, errors: 0 })), p.errors, adds);
    throw e; });
  const add = adds[0], item = add.items[0];
  check('Adds the 32 / 1-spot variant (price from Shopify, not the browser)', item.id === 1000 + 3 * 7 + 1, item.id);
  check('Shows the player text and thread code to the maker', /^24 — .+ thread \(T.-0\d\)$/.test(item.properties['Belt tip'] || ''), item.properties['Belt tip']);
  check('Stores a hidden _design record for editing', JSON.parse(item.properties._design).spots.tip === '24');
  check('No price is sent from the browser', !JSON.stringify(add).match(/"(price|cents|unitCents)"/));
  check('Asks Prestige to re-render its cart drawer', add.sections === 'cart-drawer');
  const ev = await p.evaluate(() => window.cartEvents[0]);
  check('Opens the theme drawer (cart:change, variant:add, with sections)', ev.baseEvent === 'variant:add' && ev.cart.items.length === 1 && ev.cart.sections['cart-drawer']);
  check('No player text in the page URL', !p.url().includes('24'));

  // Edit from the cart: /products/handle?bbc_edit=<key>
  const key = cart.items[0].key;
  const p2 = await open(B + '/products/custom-belt?view=belt-studio&bbc_edit=' + encodeURIComponent(key));
  await p2.waitForFunction(() => { const s = document.querySelector('baller-belt-studio'); return s.getDesign().spots.tip === '24' && s.dataset.step === '4' && /Update/.test(document.querySelector('.bbs-add').textContent); }, null, { timeout: 8000 });
  check('Edit link reopens the saved design', true);
  await p2.click('.bbs-edit-row[aria-label*="tip" i]');
  await p2.fill('[data-spot="tip"]', '25');
  await p2.click('.bbs-next'); // back to review
  await p2.check('.bbs-confirm'); await p2.click('.bbs-add');
  await p2.waitForFunction(() => window.cartEvents.length === 1, null, { timeout: 8000 });
  check('Edit replaces the old line instead of adding a second belt', cart.items.length === 1 && cart.items[0].properties['Belt tip']?.startsWith('25 ') && cart.items[0].id === 1000 + 3 * 7 + 1, JSON.stringify(cart.items.map(i => i.id)));
  check('Edit removes the old line by its key', changes.length === 1 && changes[0].id === key && changes[0].quantity === 0);
  check('Edit URL is cleaned up after saving (keeps view=belt-studio)', !p2.url().includes('bbc_edit') && p2.url().includes('view=belt-studio'));

  // Sold-out size is refused before anything is sent
  reset();
  const p3 = await open(B + '/theme-ready.html');
  await p3.evaluate(() => localStorage.clear());
  await build(p3, '07', '36');
  await p3.waitForSelector('.bbs-error:not([hidden])', { timeout: 8000 });
  check('Unavailable size shows a message and adds nothing', adds.length === 0 && /unavailable/i.test(await p3.textContent('.bbs-error')));

  // ---- product not set up yet (no Size/Embroidery options) ----
  reset();
  const p4 = await open(B + '/theme-notready.html');
  await p4.evaluate(() => localStorage.clear()); await p4.reload(); await p4.waitForFunction(() => document.querySelector('baller-belt-studio')?.dataset.ready === 'true');
  check('Fallback sizes used when the product has no Size option', (await p4.$$eval('.bbs-size', bs => bs.length)) === 6);
  await build(p4, '07', '30');
  await p4.waitForSelector('.bbs-error:not([hidden])', { timeout: 8000 });
  check('Unready product explains the setup and adds nothing', adds.length === 0 && /isn't set up for online checkout/.test(await p4.textContent('.bbs-error')));

  // ---- merchant switches off spots (e.g. only 3 embroidery areas offered) ----
  const p5 = await open(B + '/theme-limited.html');
  await p5.click('.bbs-next');
  const vis = await p5.$$eval('[data-spot]', xs => xs.filter(x => x.offsetParent && x.tagName === 'INPUT').map(x => x.dataset.spot));
  check('Switched-off spots are hidden from customers', !vis.some(k => ['backLeft', 'backRight', 'opposite'].includes(k)) && vis.includes('back') && vis.includes('inside'), vis.join());
  await p5.evaluate(() => document.querySelector('baller-belt-studio').setState({ v: 1, leather: 'navy', values: { backLeft: 'X', back: 'GRANT' } }));
  const d5 = await p5.evaluate(() => document.querySelector('baller-belt-studio').getDesign());
  check('Switched-off spots never reach the design or price', !d5.spots.backLeft && d5.count === 1, JSON.stringify(d5.spots));

  for (const [n, pg] of [['ready', p], ['edit', p2], ['soldout', p3], ['unready', p4], ['limited', p5]]) check('No script errors (' + n + ')', pg.errors.length === 0, pg.errors.join(' | '));
  await p.screenshot({ path: path.join(ROOT, 'tests/out/theme-ready-390.png') });

  await b.close(); server.close();
  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
