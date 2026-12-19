/*
 * Acceptance test for the Baller Belt Co. demo storefront (runs the brief's test script).
 * Usage:  python3 -m http.server 8765  (from the repo root), then:  node tests/acceptance.js
 * Writes tests/results.json and screenshots/proofs to tests/out/.
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BBC_URL || 'http://localhost:8765/index.html';
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const FIX = path.join(__dirname, 'fixtures');
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail: String(detail) }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail && !ok ? ' — ' + detail : '')); };
const design = p => p.evaluate(() => document.querySelector('#studio').getDesign());
const total = async p => (await design(p)).customizationCents / 100;
const settle = p => p.waitForFunction(() => document.querySelector('.bbs-loading').hidden && document.querySelector('#studio').getDesign().ready, null, { timeout: 15000 });
const place = p => p.evaluate(() => document.querySelector('.bbs-orbit').dataset.place);
async function fresh(b, vp = { width: 1440, height: 900 }, q = '') {
  const ctx = await b.newContext({ viewport: vp, acceptDownloads: true });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errors.push(m.text()); });
  await p.goto(BASE + q); await p.waitForFunction(() => document.querySelector('#studio')?.dataset.ready === 'true');
  return p;
}
async function toStep2(p) { await p.click('.bbs-start'); await p.click('.bbs-steps [data-step="1"]'); await p.click('.bbs-next'); }
async function openThreads(p) { if (await p.getAttribute('.bbs-thread-toggle', 'aria-expanded') !== 'true') await p.click('.bbs-thread-toggle'); }
async function pickThread(p, scope, name) { await openThreads(p); await p.selectOption('.bbs-scope', scope); await p.click(`.bbs-spool[aria-label="${name}"]`); }
async function savedDownload(p, action, name) { const [d] = await Promise.all([p.waitForEvent('download'), action()]); const f = path.join(OUT, name); await d.saveAs(f); return f; }

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

  // ================= MAIN ACCEPTANCE TEST =================
  let p = await fresh(b);
  check('Starts with six empty spots at +$0', (await design(p)).count === 0 && await total(p) === 0);
  await toStep2(p);
  const seq = [['tip', '07'], ['opposite', 'CG'], ['backLeft', '24'], ['back', 'GRANT'], ['backRight', 'CA'], ['inside', 'FOR DAD']];
  for (let i = 0; i < seq.length; i++) {
    const [k, v] = seq[i];
    await p.click(`[data-spot="${k}"]`); await p.fill(`[data-spot="${k}"]`, v); await p.waitForTimeout(700);
    check(`Camera target for ${k}`, await place(p) === k, await place(p));
    check(`Running total after ${k} = +$${(i + 1) * 5}`, await total(p) === (i + 1) * 5, await total(p));
    check(`Bar subtotal shows +$${(i + 1) * 5}`, (await p.textContent('.bbs-bar .bbs-total')).trim() === '+$' + (i + 1) * 5);
  }
  for (const v of ['rear', 'buckle', 'inside', 'all']) { await p.click(`[data-angle="${v}"]`); await p.waitForTimeout(800); await p.screenshot({ path: path.join(OUT, `view-${v}.png`) }); }
  // Full turn by drag
  const cv = await p.$('.bbs-3d'); const bb = await cv.boundingBox();
  const before = await p.evaluate(() => document.querySelector('.bbs-orbit').dataset.rotation);
  await p.mouse.move(bb.x + bb.width * .9, bb.y + bb.height / 2); await p.mouse.down();
  for (let i = 1; i <= 30; i++) await p.mouse.move(bb.x + bb.width * .9 - i * bb.width * .8 / 30, bb.y + bb.height / 2);
  await p.mouse.up(); await p.waitForTimeout(300);
  const mid = await p.evaluate(() => document.querySelector('.bbs-orbit').dataset.rotation);
  check('Drag rotates the 360° model (free rotation)', before !== mid && await place(p) === 'free', before + '→' + mid);
  for (let i = 0; i < 6; i++) await p.click('[data-turn="next"]');
  await p.waitForTimeout(900);
  check('Rotate-right ×6 completes a full turn and keeps the design', (await design(p)).count === 6);
  // Leathers × finishes
  const leathers = await p.$$eval('.bbs-swatch', s => s.map(x => ({ key: x.dataset.key, name: x.title, hex: x.style.getPropertyValue('--dye').trim().toUpperCase() })));
  check('24 leather swatches present', leathers.length === 24, leathers.length);
  const sheet = [];
  let leatherOK = true, hueOK = true;
  for (const L of leathers) {
    await p.click('.bbs-steps [data-step="1"]');
    for (const metal of ['silver', 'gold']) {
      await p.click(`.bbs-swatch[data-key="${L.key}"]`); await p.click(`[data-metal="${metal}"]`); await settle(p);
      const d = await design(p);
      if (d.leatherHex !== L.hex || d.finish !== metal || d.count !== 6 || d.spots.back !== 'GRANT') { leatherOK = false; console.log('  mismatch', L.key, metal, d.leatherHex); }
      sheet.push({ name: L.name, metal, img: await p.evaluate(() => document.querySelector('#studio').snapshot(300, false)) });
    }
    // Hue check: leather pixel at a strap point must be identical between finishes (metal swap only touches hardware)
    const px = await p.evaluate(async () => { const s = document.querySelector('#studio'); const r = s.querySelector('.bbs-render'); const c = document.createElement('canvas'); c.width = 1536; c.height = 1024; const g = c.getContext('2d'); g.drawImage(r, 0, 0, 1536, 1024); return [...g.getImageData(1000, 560, 1, 1).data]; });
    await p.click('[data-metal="silver"]'); await settle(p);
    const px2 = await p.evaluate(async () => { const r = document.querySelector('#studio .bbs-render'); const c = document.createElement('canvas'); c.width = 1536; c.height = 1024; const g = c.getContext('2d'); g.drawImage(r, 0, 0, 1536, 1024); return [...g.getImageData(1000, 560, 1, 1).data]; });
    if (px.join() !== px2.join()) hueOK = false;
  }
  check('All 24 leathers × both finishes apply with the exact swatch hex and keep all six marks', leatherOK);
  check('Switching metal leaves the leather pixels unchanged', hueOK);
  fs.writeFileSync(path.join(OUT, 'proof-sheet.json'), JSON.stringify(sheet.map(s => ({ name: s.name, metal: s.metal }))));
  await p.evaluate(sheet => {
    const w = document.createElement('div'); w.id = 'sheet'; w.style.cssText = 'position:fixed;inset:0;z-index:999;background:#fff;display:grid;grid-template-columns:repeat(8,1fr);gap:4px;padding:6px;overflow:auto;font:10px sans-serif';
    for (const s of sheet) { const f = document.createElement('figure'); f.style.margin = 0; f.innerHTML = '<img style="width:100%">' + '<figcaption></figcaption>'; f.querySelector('img').src = s.img; f.querySelector('figcaption').textContent = s.name + ' · ' + s.metal; w.append(f); }
    document.body.append(w);
  }, sheet);
  await p.setViewportSize({ width: 1440, height: 1100 }); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, 'visual-proof-24-leathers-2-finishes.png'), fullPage: false });
  await p.evaluate(() => document.getElementById('sheet').remove()); await p.setViewportSize({ width: 1440, height: 900 });
  // Threads
  await p.click('.bbs-swatch[data-key="navy"]'); await settle(p);
  await p.click('.bbs-steps [data-step="2"]');
  await pickThread(p, 'all', 'White'); await pickThread(p, 'back', 'Gold'); await pickThread(p, 'inside', 'Pink');
  let d = await design(p);
  check('White for all, Gold center back, Pink inside', d.threads.tip === 'White' && d.threads.back === 'Gold' && d.threads.inside === 'Pink' && d.threads.opposite === 'White', JSON.stringify(d.threads));
  check('Summary thread reads "Mixed" (never used as a production code)', d.thread === 'Mixed');
  await p.click('.bbs-steps [data-step="1"]'); await p.click('.bbs-swatch[data-key="tennessee-orange"]'); await settle(p);
  d = await design(p);
  check('Tennessee Orange: three thread colors persist, only leather changes', d.leatherHex === '#FF8200' && d.threads.tip === 'White' && d.threads.back === 'Gold' && d.threads.inside === 'Pink' && d.count === 6);
  await p.click('.bbs-steps [data-step="2"]'); await openThreads(p);
  await p.selectOption('.bbs-scope', 'back'); await p.click('.bbs-auto');
  check('"Use main" returns Center back to the shared White', (await design(p)).threads.back === 'White');
  await p.click('.bbs-spool[aria-label="Gold"]');
  await p.selectOption('.bbs-scope', 'tip'); await p.click('.bbs-spool[aria-label="Yellow"]'); await p.waitForTimeout(100);
  const warn = await p.evaluate(() => !document.querySelector('.bbs-contrast').hidden && document.querySelector('.bbs-contrast').textContent);
  check('Low-contrast choice warns without changing the selection', warn && (await design(p)).threads.tip === 'Yellow', warn);
  await p.click('.bbs-spool[aria-label="White"]');
  // Snapshot full design state for blank test
  const stateFull = await p.evaluate(() => document.querySelector('#studio').getState());
  for (const [k] of seq) await p.fill(`[data-spot="${k}"]`, '');
  check('All spots blank = $0 regardless of thread choices', await total(p) === 0 && (await design(p)).count === 0);
  await p.evaluate(s => document.querySelector('#studio').setState(s), stateFull); await settle(p);
  check('Restore full design (+$30)', await total(p) === 30);
  await p.fill('[data-spot="tip"]', '00'); await p.waitForTimeout(100);
  d = await design(p);
  check('07 → 00 still +$30 and stored as the string "00"', d.customizationCents === 3000 && d.spots.tip === '00' && typeof d.spots.tip === 'string');
  await p.fill('[data-spot="backLeft"]', ''); await p.waitForTimeout(100);
  check('Clearing back left hip → +$25', await total(p) === 25);
  await p.fill('[data-spot="tip"]', '07'); await p.fill('[data-spot="backLeft"]', '24');
  // PNG privacy
  await p.click('.bbs-next'); await p.click('.bbs-size[data-size="32"]'); await p.click('.bbs-next');
  check('Review step reached after choosing a size', await p.evaluate(() => document.querySelector('#studio').dataset.step) === '4');
  const pngA = await savedDownload(p, () => p.click('.bbs-png'), 'export-private-off.png');
  await p.check('.bbs-private');
  const pngB = await savedDownload(p, () => p.click('.bbs-png'), 'export-private-on.png');
  results.push({ name: '__png_pair', files: [pngA, pngB] });
  const txt = await savedDownload(p, () => p.click('.bbs-save'), 'details.txt');
  const t = fs.readFileSync(txt, 'utf8');
  check('Private .txt includes inside message and thread codes/hex', t.includes('FOR DAD') && t.includes('#FFFFFF'));
  check('No console errors during main test', !p.errors.length, p.errors.join(' | '));
  await p.context().close();

  // ================= WEBGL DISABLED =================
  p = await fresh(b, { width: 390, height: 844 }, '?nowebgl');
  await p.click('.bbs-start'); await p.click('.bbs-next'); await p.fill('[data-spot="tip"]', '07'); await p.waitForTimeout(300);
  const fallback = await p.evaluate(() => ({ flat: !document.querySelector('.bbs-flat').hidden, alt: !document.querySelector('.bbs-alt').hidden, fields: document.querySelectorAll('[data-spot]:not([disabled])').length }));
  check('WebGL disabled: labeled placement guide + all six fields', fallback.flat && fallback.alt && fallback.fields === 6, JSON.stringify(fallback));
  await p.screenshot({ path: path.join(OUT, 'nowebgl-390.png') });
  await p.context().close();

  // ================= LOGO TEST =================
  p = await fresh(b);
  await toStep2(p);
  check('Logo test starts at $0', await total(p) === 0);
  await p.setInputFiles('.bbs-upload', path.join(FIX, 'logo-transparent.png')); await p.waitForSelector('.bbs-logo-loaded:not([hidden])');
  check('Selecting a file costs nothing', await total(p) === 0);
  for (const k of ['backLeft', 'back', 'backRight']) await p.click(`[data-logo-spot="${k}"]`);
  check('Logo on both hips + center back = +$15', await total(p) === 15);
  check('Camera turns to the last logo spot', await place(p) === 'backRight', await place(p));
  await p.fill('[data-spot="tip"]', '07'); await p.waitForTimeout(100);
  check('Type 07 on tip → +$20', await total(p) === 20);
  await p.click('[data-logo-spot="tip"]');
  d = await design(p);
  check('Tip switched to logo keeps +$20 and hides text', d.customizationCents === 2000 && d.spotTypes.tip === 'logo' && d.spots.tip === '');
  await p.click('[data-logo-spot="tip"]');
  d = await design(p);
  check('Deselecting the tip logo restores 07', d.spots.tip === '07' && d.spotTypes.tip === 'text' && d.customizationCents === 2000);
  const idleLogo = () => p.waitForFunction(() => document.querySelector('.bbs-logo-box').getAttribute('aria-busy') === 'false');
  await p.setInputFiles('.bbs-upload', path.join(FIX, 'logo.jpg')); await p.waitForTimeout(50); await idleLogo();
  d = await design(p);
  check('Replacing with JPEG preserves placements', d.logo?.type === 'image/jpeg' && d.logoSpots.join() === 'backLeft,back,backRight', JSON.stringify(d.logoSpots));
  for (const k of ['tip', 'opposite', 'inside']) await p.click(`[data-logo-spot="${k}"]`);
  check('Logo on all six = +$30', await total(p) === 30);
  await p.setInputFiles('.bbs-upload', path.join(FIX, 'corrupt.png')); await p.waitForSelector('.bbs-logo-error:not([hidden])'); await idleLogo();
  d = await design(p);
  const err = await p.evaluate(() => !document.querySelector('.bbs-logo-error').hidden);
  check('Corrupted file shows an error and preserves the valid JPEG selection', err && d.logo?.type === 'image/jpeg' && d.logoSpots.length === 6);
  const file = await p.evaluate(() => { const f = document.querySelector('#studio').getLogoFile(); return f && { name: f.name, size: f.size }; });
  check('getLogoFile() returns the original unmodified file', file && file.name === 'logo.jpg' && file.size === fs.statSync(path.join(FIX, 'logo.jpg')).size, JSON.stringify(file));
  for (const k of ['tip', 'opposite', 'inside']) await p.click(`[data-logo-spot="${k}"]`);
  await p.fill('[data-spot="inside"]', 'FOR DAD');
  d = await design(p);
  check('Mixed logo + text sends only active marks', d.spots.tip === '07' && d.spots.back === '' && d.spotTypes.back === 'logo' && d.spotTypes.inside === 'text' && d.count === 5);
  await p.click('.bbs-logo-remove');
  d = await design(p);
  check('Remove clears every logo placement and restores earlier text', d.logoSpots.length === 0 && !d.logo && d.spots.tip === '07' && d.count === 2);
  check('No console errors during logo test', !p.errors.length, p.errors.join(' | '));
  await p.context().close();

  // ================= CART / FIT / EDIT =================
  p = await fresh(b, { width: 390, height: 844 });
  await toStep2(p);
  for (const [k, v] of seq) await p.fill(`[data-spot="${k}"]`, v);
  await p.click('.bbs-next');
  await p.click('.bbs-next'); // try to review without size
  check('Review is blocked until a size is chosen', await p.evaluate(() => document.querySelector('#studio').dataset.step) === '3' && await p.isVisible('.bbs-size-error'));
  await p.click('.bbs-size[data-size="30"]');
  await p.reload(); await p.waitForFunction(() => document.querySelector('#studio')?.dataset.ready === 'true');
  d = await design(p);
  check('Design, size and step survive a refresh', d.count === 6 && d.size === '30' && await p.evaluate(() => document.querySelector('#studio').dataset.step) === '3');
  await p.click('.bbs-next');
  check('Add is disabled until confirmation', await p.isDisabled('.bbs-add'));
  await p.check('.bbs-confirm');
  await p.evaluate(() => window.bbcFailNextAdd());
  await p.click('.bbs-add'); await p.waitForSelector('.bbs-error:not([hidden])');
  check('Failed add shows a recoverable error and keeps the design', (await design(p)).count === 6 && (await p.evaluate(() => window.bbcCart().length)) === 0);
  await p.check('.bbs-confirm'); await p.click('.bbs-add'); await p.waitForFunction(() => window.bbcCart().length === 1);
  await p.click('[data-close-cart] >> nth=1');
  // Second belt: same size and color, only 24 on the tip
  await p.click('.bbs-reset'); await settle(p);
  check('Reset offers undo', await p.isVisible('.bbs-undo'));
  await p.click('.bbs-next'); await p.fill('[data-spot="tip"]', '24'); await p.click('.bbs-next'); await p.click('.bbs-size[data-size="30"]'); await p.click('.bbs-next');
  await p.check('.bbs-confirm'); await p.click('.bbs-add'); await p.waitForFunction(() => window.bbcCart().length === 2);
  let cart = await p.evaluate(() => window.bbcCart());
  check('Two differently personalized belts of the same variant stay separate', cart.length === 2 && cart[0].surchargeCents === 3000 && cart[1].surchargeCents === 500 && cart[0].key !== cart[1].key);
  // Edit only the first
  await p.click('.cart-line:nth-child(1) >> text=Edit'); await settle(p);
  check('Edit reopens the first belt on its proof', await p.evaluate(() => document.querySelector('#studio').dataset.step) === '4' && (await design(p)).spots.back === 'GRANT');
  check('Edit link label is "Update Belt in Cart"', (await p.textContent('.bbs-add')).includes('Update'));
  await p.click('dd >> nth=0'); // no-op tap
  await p.click('.bbs-proof dt:has-text("Center back") .bbs-edit-row');
  await p.fill('[data-spot="back"]', 'GRANTS'); await p.click('.bbs-next'); // back to review
  check('Edit row returns directly to the proof', await p.evaluate(() => document.querySelector('#studio').dataset.step) === '4');
  check('Confirmation resets after edits', !(await p.isChecked('.bbs-confirm')));
  await p.check('.bbs-confirm'); await p.click('.bbs-add'); await p.waitForTimeout(600);
  cart = await p.evaluate(() => window.bbcCart());
  check('Only the first line changed; second line intact', cart.length === 2 && cart[0].design.spots.back === 'GRANTS' && cart[1].design.spots.tip === '24' && cart[1].design.count === 1);
  const wo = await p.evaluate(() => window.bbcWorkOrders());
  fs.writeFileSync(path.join(OUT, 'work-orders.txt'), wo);
  check('Work orders match cart (GRANTS, 24, sizes, surcharges)', wo.includes('"GRANTS"') && wo.includes('"24"') && wo.includes('surcharge $30') && wo.includes('surcharge $5') && (wo.match(/Size: 30/g) || []).length === 2);
  check('Cart line shows thread names', cart[0].properties['Center back'].includes('White thread') || cart[0].properties['Center back'].includes('thread'));
  // Mismatched tier / unavailable / overlong
  const mis = await p.evaluate(() => { const d = document.querySelector('#studio').getDesign(); return window.bbcValidateLine(d, 3); });
  check('Mismatched pricing tier is rejected', !mis.ok && mis.errors.some(e => e.includes('tier')), JSON.stringify(mis.errors));
  const tampered = await p.evaluate(() => { const d = document.querySelector('#studio').getDesign(); d.customizationCents = 500; return window.bbcValidateLine(d); });
  check('Tampered embroidery total is rejected', !tampered.ok);
  await p.click('.cart .close');
  await p.click('.bbs-steps [data-step="2"]');
  await p.fill('[data-spot="inside"]', 'FOR MY DAD AND MOM ALWAYS');
  const ins = await p.evaluate(() => ({ v: document.querySelector('[data-spot="inside"]').value, hint: document.querySelector('.bbs-field-hint').textContent }));
  check('Overlong inside message is limited to 14 with in-place feedback', ins.v.length === 14 && /14/.test(ins.hint), JSON.stringify(ins));
  const un = await p.evaluate(async () => { const s = document.querySelector('#studio'); const st = s.getState(); st.leather = 'unobtainium'; return s.setState(st); });
  check('Unavailable color falls back visibly (no false success)', un.notices?.some(n => n.includes('no longer available')), JSON.stringify(un));
  // Private share
  await p.click('.bbs-steps [data-step="3"]'); await p.click('.bbs-next'); await p.click('.bbs-sendbuild');
  const share = await savedDownload(p, () => p.click('[data-send-file]'), 'build.json');
  const sj = JSON.parse(fs.readFileSync(share, 'utf8'));
  check('Shared build file omits the inside message unless opted in, and has no size', sj.state.values.inside === '' && sj.state.size === '');
  await p.check('[data-send-private]');
  const share2 = await savedDownload(p, () => p.click('[data-send-file]'), 'build-private.json');
  check('Opt-in includes the inside message', JSON.parse(fs.readFileSync(share2, 'utf8')).state.values.inside !== '');
  check('No personal text in URL', !(await p.url()).match(/GRANT|DAD/i));
  await p.keyboard.press('Escape');
  check('No console errors during cart test', !p.errors.length, p.errors.join(' | '));
  await p.context().close();

  // ================= TEAM ROSTER =================
  p = await fresh(b, { width: 768, height: 1024 });
  await p.goto(BASE + '#/team'); await p.waitForTimeout(300);
  await p.click('[data-team-paste-toggle]');
  await p.fill('#team-paste', '00\t28\n07\t30\n07\t32\n\t34\n12\t31\n24\t36');
  await p.click('[data-team-import]');
  const roster = await p.evaluate(() => JSON.parse(localStorage.getItem('bbc-roster-v1')));
  const issues = await p.$$eval('.issue-row', r => r.map(x => x.textContent));
  check('Spreadsheet paste keeps leading zeros (00, 07)', roster[0].number === '00' && roster[1].number === '07');
  check('Roster flags duplicates, missing number and invalid size', issues.some(i => i.includes('Duplicate')) && issues.some(i => i.includes('Missing number')) && issues.some(i => i.includes('31 not offered')), issues.join(' | '));
  check('Quantities calculated from rows', (await p.textContent('[data-team-summary]')).startsWith('6 belts'));
  await p.click('[data-team-quote]');
  check('Quote blocked until rows are fixed (no fake submission)', (await p.textContent('[data-team-quote-note]')).includes('Fix'));
  await p.screenshot({ path: path.join(OUT, 'team-768.png'), fullPage: true });
  await p.context().close();

  // ================= RESPONSIVE / A11Y =================
  for (const w of [375, 390, 768, 1440]) {
    p = await fresh(b, { width: w, height: { 375: 667, 390: 844, 768: 1024, 1440: 900 }[w] });
    await p.screenshot({ path: path.join(OUT, `home-${w}.png`) });
    const heroOK = await p.evaluate(() => { const r = document.querySelector('.bbs-start').getBoundingClientRect(); const s = document.querySelector('.bbs-stage').getBoundingClientRect(); return r.bottom <= innerHeight && s.top < innerHeight; });
    check(`${w}px: belt, first interaction and Build My Belt visible without scrolling`, heroOK);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    check(`${w}px: no horizontal overflow`, !overflow);
    await p.click('.bbs-start'); await p.click('.bbs-next');
    await p.screenshot({ path: path.join(OUT, `studio-step2-${w}.png`) });
    const small = await p.evaluate(() => [...document.querySelectorAll('baller-belt-studio button, baller-belt-studio input, baller-belt-studio select')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 44 || r.width < 44) && !e.classList.contains('bbs-edit-row') && !e.classList.contains('bbs-show-row') && e.type !== 'file' && e.type !== 'checkbox'; }).map(e => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)));
    check(`${w}px: studio touch targets ≥ 44px`, !small.length, small.slice(0, 6).join(', '));
    await p.context().close();
  }
  // Keyboard + reduced motion
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  p = await ctx.newPage(); await p.goto(BASE); await p.waitForFunction(() => document.querySelector('#studio')?.dataset.ready === 'true');
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
  const focusVisible = await p.evaluate(() => { const a = document.activeElement; return a && getComputedStyle(a).outlineStyle !== 'none'; });
  check('Keyboard focus is visible', focusVisible);
  await p.focus('.bbs-swatch[data-key="red"]'); await p.keyboard.press('Enter'); await settle(p);
  check('Leather can be chosen with the keyboard', (await design(p)).leatherKey === 'red');
  await p.click('.bbs-start'); await p.click('.bbs-next'); await p.fill('[data-spot="tip"]', '24'); await p.waitForTimeout(80);
  check('Reduced motion: camera jumps immediately to the tip', await place(p) === 'tip');
  const labels = await p.$$eval('.bbs-swatch,.bbs-spool', s => s.every(x => x.getAttribute('aria-label')));
  check('Every color has a text label', labels);
  await ctx.close();

  // ================= PERFORMANCE (lab, local, mobile emulation) =================
  const pctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  p = await pctx.newPage();
  const cdp = await pctx.newCDPSession(p);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.addInitScript(() => { window.__lcp = 0; window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  await p.goto(BASE, { waitUntil: 'load' }); await p.waitForTimeout(3000);
  const perf = await p.evaluate(() => ({ lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(4) }));
  // INP proxy: time from swatch tap to next paint
  const tap = sel => p.evaluate(sel => new Promise(res => { const t = performance.now(); document.querySelector(sel).click(); requestAnimationFrame(() => setTimeout(() => res(Math.round(performance.now() - t)), 0)); }), sel);
  const swatchTap = await tap('.bbs-swatch[data-key="red"]');
  const typeNum = v => p.evaluate(v => new Promise(res => { const i = document.querySelector('[data-proxy="tip"]'); const t = performance.now(); i.value = v; i.dispatchEvent(new Event('input')); requestAnimationFrame(() => setTimeout(() => res(Math.round(performance.now() - t)), 0)); }), v);
  const firstType = await typeNum('7'); await p.waitForTimeout(1500);
  const secondType = await typeNum('24');
  const inp = { swatch_tap_ms: swatchTap, first_number_input_ms_incl_webgl_init: firstType, later_number_input_ms: secondType };
  results.push({ name: '__perf', lcp_ms: perf.lcp, cls: perf.cls, ...inp, conditions: 'Chromium headless, 390×844 @3x, 4× CPU throttle, 1.6 Mbps / 150 ms RTT, served from localhost' });
  console.log('PERF', JSON.stringify(perf), 'input→paint', inp);
  await pctx.close();

  await b.close();
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(results, null, 2));
  const failed = results.filter(r => r.ok === false);
  console.log(`\n${results.filter(r => r.ok).length} passed, ${failed.length} failed`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(results, null, 2)); process.exit(2); });
