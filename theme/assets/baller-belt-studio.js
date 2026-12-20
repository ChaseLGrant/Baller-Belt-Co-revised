/*
 * <baller-belt-studio> — Baller Belt Co. design studio.
 * Extended from the supplied Baller_Belt_Preview.html interaction reference:
 * same renders, same 1536×1024 coordinate system, same six spot keys and getDesign() contract,
 * plus: hero mode, four steps, fit, proof, local save/restore, reset with undo, cart hand-off.
 *
 * Public API on the element:
 *   getDesign()      → order-safe design (no hidden text). Wait for .ready === true.
 *   getLogoFile()    → original, unmodified File (only when assigned to ≥1 spot).
 *   getState()       → full local state for save/restore (device only — never send to analytics/URLs).
 *   setState(state)  → restore; returns a Promise.
 *   setMode('hero'|'build'), goStep(n), view(key)
 *   onAddToCart      → async (payload) => { ok, message } — set by the storefront / theme.
 * Events: 'bbs:change' (detail: {reason}), 'bbs:step' (detail: {step}).
 */
(() => {
  if (customElements.get('baller-belt-studio')) return;
  const figures = [
    'M10 0H46L56 10V70L46 80H10L0 70V10ZM16 14V66H40V14Z',
    'M6 10L22 0H36V66H50V80H6V66H20V19L6 25Z',
    'M0 10L10 0H46L56 10V38L46 48H16V66H40V58H56V80H0V44L10 34H40V14H16V22H0Z',
    'M0 10L10 0H46L56 10V33L49 40L56 47V70L46 80H10L0 70V58H16V66H40V47H19V33H40V14H16V22H0Z',
    'M24 0H49V46H56V60H49V80H33V60H0V44ZM14 46H33V12Z',
    'M0 0H56V14H16V32H46L56 42V70L46 80H10L0 70V58H16V66H40V46H0Z',
    'M0 10L10 0H46L56 10V22H40V14H16V32H46L56 42V70L46 80H10L0 70ZM16 46V66H40V46Z',
    'M0 0H56V15L29 80H11L39 14H16V24H0Z',
    'M10 0H46L56 10V33L49 40L56 47V70L46 80H10L0 70V47L7 40L0 33V10ZM16 14V33H40V14ZM16 47V66H40V47Z',
    'M0 10L10 0H46L56 10V70L46 80H10L0 70V58H16V66H40V48H10L0 38ZM16 14V34H40V14Z'
  ];
  const LIMITS = { tip: 2, opposite: 6, backLeft: 6, back: 12, backRight: 6, inside: 14 };
  // Preview character set. VERIFY against the maker's embroidery machine and fonts.
  const ALLOWED = /[^A-Za-z0-9 .'&#\-!]/g, HAS_BAD = /[^A-Za-z0-9 .'&#\-!]/;

  // ---- Private on-device artwork storage (IndexedDB). Never uploaded by this preview. ----
  const artDB = (() => {
    let dbp;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(Error('no-idb'));
      const r = indexedDB.open('bbc-art', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('art');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const tx = (mode, fn) => open().then(db => new Promise((res, rej) => {
      const t = db.transaction('art', mode), s = t.objectStore('art'), q = fn(s);
      t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error);
    }));
    return {
      put: (id, file) => tx('readwrite', s => s.put({ blob: file, name: file.name, type: file.type }, id)).catch(() => null),
      get: id => tx('readonly', s => s.get(id)).catch(() => null)
    };
  })();

  class BeltStudio extends HTMLElement {
    connectedCallback() {
      if (this.started) { this.reopen?.(); return; }
      if (!this.querySelector('.bbs-panel')) {
        document.addEventListener('DOMContentLoaded', () => this.connectedCallback(), { once: true });
        return;
      }
      this.started = true;
      const host = this;
      const get = s => this.querySelector(s), all = s => [...this.querySelectorAll(s)];
      const parsePalette = raw => (raw || '').split(/[;\n]/).map(line => line.split('|').map(x => x.trim()))
        .filter(([n, h]) => n && /^#[\da-f]{6}$/i.test(h)).map(([n, h]) => ({ name: n, hex: h.toUpperCase() }));
      const leatherList = get('.bbs-palette'), threadList = get('.bbs-thread-palette');
      const baseSwatches = all('.bbs-swatch'), dye = b => b.style.getPropertyValue('--dye').trim().toUpperCase();
      const templateURL = leatherList.dataset.source || baseSwatches.find(b => dye(b) === '#8FC4E6')?.dataset.src;
      const inkList = parsePalette(threadList.dataset.inks);
      const entries = parsePalette(leatherList.dataset.teams);
      const unitCents = Number(this.dataset.unitCents || 500);
      const basePrice = this.dataset.basePriceCents === '' || this.dataset.basePriceCents == null ? null : Number(this.dataset.basePriceCents);
      const sizes = (get('.bbs-sizes')?.dataset.sizes || '').split('|').filter(Boolean);
      const persistKey = this.dataset.persist || '';
      const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
      const lum = hex => channels(hex).reduce((total, v, i) => {
        const s = v / 255;
        return total + [.2126, .7152, .0722][i] * (s <= .04045 ? s / 12.92 : Math.pow((s + .055) / 1.055, 2.4));
      }, 0);
      const contrast = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
      const swatch = (n, h, cls) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = cls; b.style.setProperty('--dye', h); b.title = n;
        b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', 'false');
        return b;
      };
      const materialNames = new Set(baseSwatches.map(b => b.title.toLowerCase()));
      if (templateURL) {
        for (const { name: n, hex } of entries) {
          if (materialNames.has(n.toLowerCase())) continue;
          materialNames.add(n.toLowerCase());
          const b = swatch(n, hex, 'bbs-swatch');
          b.dataset.key = n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          b.dataset.team = 'true'; b.dataset.dark = String(contrast(hex, '#14223D') > contrast(hex, '#FFF9E9'));
          leatherList.append(b);
        }
      }
      // Missing source image → option disabled, never shown as a false success.
      for (const b of baseSwatches) if (!b.dataset.src) { b.disabled = true; b.title += ' (unavailable)'; b.setAttribute('aria-label', b.title); }
      const order = inkList.map(t => t.name);
      const paired = { 'Navy Blue': 'Navy', 'Silver Gray': 'Silver', 'Cream': 'Ivory', 'Athletic Gold': 'Gold' };
      const rank = b => { const i = order.indexOf(paired[b.title] || b.title); return i < 0 ? 1000 : i; };
      // Render-backed leathers first (they show in the hero), then the team set in thread order.
      const palette = all('.bbs-swatch').sort((a, b) => (a.dataset.team === 'true') - (b.dataset.team === 'true') || rank(a) - rank(b));
      for (const b of palette) leatherList.append(b);
      const threadButtons = inkList.map(({ name: n, hex }, i) => {
        const b = swatch(n, hex, 'bbs-spool'); b.dataset.ink = String(i); threadList.append(b); return b;
      });
      const scope = get('.bbs-scope'), auto = get('.bbs-auto'), toggle = get('.bbs-thread-toggle'), choices = get('.bbs-choices');
      let globalInk = null, overrides = {};
      // The Carolina master encodes material lighting separately from the warm set and neutral hardware.
      // A linear 1D lookup per dye keeps grain, the tonal stitching and highlights in the same frame.
      let matrixPromise;
      async function template() {
        if (!matrixPromise) matrixPromise = (async () => {
          const img = new Image(); img.crossOrigin = 'anonymous'; img.src = templateURL; await img.decode();
          const c = document.createElement('canvas'); c.width = 1536; c.height = 1024;
          const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, 1536, 1024);
          return ctx.getImageData(0, 0, 1536, 1024);
        })().catch(e => { matrixPromise = null; throw e; });
        return matrixPromise;
      }
      async function material(b) {
        if (b.dataset.team !== 'true') {
          const img = new Image(); img.src = b.dataset.src; await img.decode(); return img;
        }
        const src = await template(), c = document.createElement('canvas'); c.width = 1536; c.height = 1024;
        const g = c.getContext('2d'), frame = g.createImageData(1536, 1024), px = frame.data;
        px.set(src.data);
        const target = channels(dye(b)), table = new Uint8ClampedArray(768);
        for (let i = 0; i < 256; i++) {
          const t = i / 171;
          const highlight = Math.max(0, (i - 175) / 80);
          for (let j = 0; j < 3; j++) {
            const base = target[j], lit = base * Math.pow(Math.min(1, t), 1.32);
            const gloss = Math.min(.96, highlight * (.39 + .61 * highlight));
            table[3 * i + j] = lit + (255 - lit) * gloss;
          }
        }
        for (let i = 230 * 1536 * 4; i < 777 * 1536 * 4; i += 4) {
          const r = px[i], a = px[i + 1], z = px[i + 2], sat = z - r;
          if (sat < 1 || a < r - 3) continue;
          const m = Math.min(1, sat / 17, (a - r + 4) / 11);
          const ix = Math.round(.31 * r + .55 * a + .14 * z) * 3;
          for (let j = 0; j < 3; j++) px[i + j] += m * (table[ix + j] - px[i + j]);
        }
        g.putImageData(frame, 0, 0); c.setAttribute('role', 'img'); return c;
      }
      this.material = key => { const b = all('.bbs-swatch').find(s => s.dataset.key === key); return b ? material(b) : Promise.reject(Error('missing')); };
      const swatches = all('.bbs-swatch'), finishes = all('[data-metal]'), views = all('[data-angle]');
      const num = get('.bbs-num'), msg = get('.bbs-msg'), layer = get('.bbs-number');
      const gold = get('.bbs-gold'), error = get('.bbs-error'), loading = get('.bbs-loading');
      const proof = get('.bbs-proof');
      const firstSwatch = swatches.find(b => !b.disabled) || swatches[0];
      let current = firstSwatch, pending = current, finish = 'silver', seq = 0, chosen = 'silver';
      let size = '', step = 1, maxStep = 1, returnToReview = false, revision = 0, editingKey = null, restoring = false;
      const name = () => current.getAttribute('aria-label');
      function press(nodes, active) { nodes.forEach(n => n.setAttribute('aria-pressed', String(n === active))); }
      const marks = all('[data-spot]');
      const titles = { tip: 'Belt tip', opposite: 'Opposite front', backLeft: 'Back left hip', back: 'Center back', backRight: 'Back right hip', inside: 'Inside text' };
      const usd = cents => '+$' + (cents / 100);
      const money = cents => '$' + (cents / 100).toFixed(cents % 100 ? 2 : 0);
      const autoInk = () => current.dataset.dark === 'true' ? { name: 'Navy', hex: '#14223D' } : { name: 'Ivory', hex: '#FFF9E9' };
      const inkFor = k => overrides[k] || globalInk || autoInk();
      const keys = Object.keys(titles);
      // Locations the maker doesn't offer (section setting). Off spots never show, count or export.
      const off = new Set((this.dataset.disabledSpots || '').split(',').map(x => x.trim()).filter(k => k in titles));
      if (off.has('tip')) this.setAttribute('data-tip-off', '');
      // File contents remain in memory (and on-device IndexedDB). Only assigned artwork participates in a design.
      const fileControl = get('.bbs-upload'), uploadBox = get('.bbs-logo-box'), logoError = get('.bbs-logo-error');
      const picked = new Set(), artStage = get('.bbs-artwork'), thumb = get('.bbs-logo-thumb');
      let artwork = null, readId = 0, logoPending = false;
      const spotButtons = keys.map(k => {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.logoSpot = k; b.textContent = k === 'inside' ? 'Inside lining' : titles[k]; b.setAttribute('aria-pressed', 'false'); b.hidden = off.has(k);
        get('.bbs-logo-zones').append(b); return b;
      });
      const placeArt = (ctx, img, x, y, w, h, rotation = 0) => {
        if (!img) return;
        const scale = Math.min(w / img.width, h / img.height), width = img.width * scale, height = img.height * scale;
        ctx.save(); ctx.translate(x, y); ctx.rotate(rotation);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, -width / 2, -height / 2, width, height); ctx.restore();
      };
      // Embroidery relief is applied to a separate preview. The original file stays untouched.
      function stitchedPreview(pic) {
        const c = document.createElement('canvas'), scale = Math.min(1, 850 / Math.max(pic.width, pic.height));
        const w = c.width = Math.max(1, Math.round(pic.width * scale)), h = c.height = Math.max(1, Math.round(pic.height * scale));
        const g = c.getContext('2d'); g.drawImage(pic, 0, 0, w, h);
        g.globalCompositeOperation = 'source-atop';
        const step = Math.max(3, h / 48, w / 105); g.lineWidth = step * .34;
        for (let x = 0; x < w + h; x += step) {
          g.strokeStyle = 'rgba(0,0,0,.19)'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x - h * .48, h); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.19)'; g.beginPath(); g.moveTo(x + step * .45, 0); g.lineTo(x + step * .45 - h * .48, h); g.stroke();
        }
        return c;
      }
      function studioArt(ctx, d, privateOK) {
        ctx.save(); ctx.shadowColor = 'rgba(20,12,8,.4)'; ctx.shadowOffsetY = 1.6; ctx.shadowBlur = 1.4;
        if (d.logoSpots.includes('tip')) placeArt(ctx, d.stitched, 1228, 634, 220, 132, .035);
        if (privateOK && d.logoSpots.includes('inside')) placeArt(ctx, d.stitched, 880, 324, 400, 106, -.016);
        ctx.restore();
      }
      function renderArt() {
        const c = artStage.getContext('2d');
        c.clearRect(0, 0, 1536, 1024);
        artStage.hidden = !picked.has('tip') && !picked.has('inside');
        if (!artStage.hidden) studioArt(c, visualData(), true);
      }
      function updateArtControls() {
        const exists = !!artwork;
        get('.bbs-logo-loaded').hidden = !exists;
        get('.bbs-logo-choose span').textContent = logoPending ? 'Reading…' : exists ? 'Replace logo' : 'Upload logo';
        get('.bbs-logo-info').hidden = exists;
        const preview = thumb.getContext('2d'); preview.clearRect(0, 0, 128, 128);
        if (exists) placeArt(preview, artwork.preview, 64, 64, 111, 111);
        get('.bbs-logo-name').textContent = artwork?.meta.name || '';
        titles.inside = picked.has('inside') ? 'Inside lining' : 'Inside text';
        const n = picked.size;
        get('.bbs-logo-status').textContent = n ? 'Logo on ' + n + ' of 6 spots.' : 'Choose a spot to preview your logo.';
        spotButtons.forEach(b => b.setAttribute('aria-pressed', String(picked.has(b.dataset.logoSpot))));
        for (const m of marks) {
          const used = picked.has(m.dataset.spot);
          m.disabled = used || off.has(m.dataset.spot); m.closest('label').hidden = used || off.has(m.dataset.spot);
        }
        get('.bbs-locations').hidden = n === 6; get('.bbs-threads').hidden = n === 6;
        for (const opt of scope.options) { opt.disabled = picked.has(opt.value) || off.has(opt.value); opt.hidden = off.has(opt.value); }
        if (picked.has(scope.value)) scope.value = 'all';
        get('.bbs-thread-toggle > span').textContent = n ? 'Text thread' : 'Embroidery thread';
        get('.bbs-locations .bbs-label').firstChild.textContent = n ? 'Text & numbers ' : 'Embroidery ';
        renderArt();
      }
      function pendingArt(value) {
        logoPending = value; syncBusy();
        uploadBox.setAttribute('aria-busy', String(value));
        get('.bbs-logo-choose span').textContent = value ? 'Reading…' : artwork ? 'Replace logo' : 'Upload logo';
      }
      function clearArt() {
        ++readId; picked.clear(); artwork = null; fileControl.value = '';
        logoError.textContent = ''; logoError.hidden = true;
        pendingArt(false); updateArtControls();
      }
      async function loadLogo(file) {
        const sig = new Uint8Array(await file.slice(0, 8).arrayBuffer());
        const png = [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => v === sig[i]);
        const jpeg = sig[0] === 255 && sig[1] === 216 && sig[2] === 255;
        if (!png && !jpeg) throw Error('format');
        if (file.size > 20 * 1024 * 1024) throw Error('size');
        const type = png ? 'image/png' : 'image/jpeg';
        const url = URL.createObjectURL(file.slice(0, file.size, type));
        try {
          // createImageBitmap honours EXIF orientation; fall back to <img>.
          let img;
          try { img = await createImageBitmap(file.slice(0, file.size, type), { imageOrientation: 'from-image' }); }
          catch (_) { img = new Image(); img.src = url; await img.decode(); }
          const width = img.naturalWidth || img.width, height = img.naturalHeight || img.height;
          if (!width || !height) throw Error('empty');
          const scale = Math.min(1, 1536 / Math.max(width, height));
          let c = document.createElement('canvas');
          const w = c.width = Math.max(1, Math.round(width * scale)), h = c.height = Math.max(1, Math.round(height * scale));
          const ctx = c.getContext('2d', { willReadFrequently: png });
          ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, w, h);
          if (png) {
            // Ignore transparent padding so visible artwork gets the full embroidery area.
            const pix = ctx.getImageData(0, 0, w, h).data;
            let left = w, top = h, right = -1, bottom = -1;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
              if (pix[(y * w + x) * 4 + 3] === 0) continue;
              if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
            }
            if (right < 0) throw Error('blank');
            if (left || top || right !== w - 1 || bottom !== h - 1) {
              const crop = document.createElement('canvas');
              crop.width = right - left + 1; crop.height = bottom - top + 1;
              crop.getContext('2d').drawImage(c, -left, -top); c = crop;
            }
          }
          const name = (file.name || '').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ').trim() || 'Team logo';
          return { file, preview: c, stitched: stitchedPreview(c), meta: { name, type, bytes: file.size, width, height } };
        } finally { URL.revokeObjectURL(url); }
      }
      async function acceptLogo(file, ref) {
        const ticket = ++readId; pendingArt(true);
        logoError.hidden = true; logoError.textContent = '';
        try {
          const result = await loadLogo(file);
          if (ticket !== readId) return false;
          const id = ref || ('art-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8));
          if (!ref) artDB.put(id, file);
          artwork = { ...result, revision: ticket, ref: id };
          updateArtControls(); draw();
          return true;
        } catch (err) {
          if (ticket !== readId) return false;
          // An unsuccessful replacement leaves the previous design intact.
          logoError.textContent = err.message === 'blank' ? 'This PNG is fully transparent. Please choose a visible logo.' :
            err.message === 'size' ? 'This file is over 20 MB. Please choose a smaller PNG or JPEG.' :
              'Could not open this file. Choose a valid PNG, JPG or JPEG.';
          logoError.hidden = false;
          return false;
        } finally { if (ticket === readId) pendingArt(false); }
      }
      fileControl.addEventListener('change', async () => {
        const file = fileControl.files?.[0]; if (!file) return;
        fileControl.value = '';
        if (await acceptLogo(file)) {
          if (picked.size) view([...picked].pop());
          reveal(uploadBox); changed('logo');
        }
      });
      get('.bbs-logo-remove').addEventListener('click', () => {
        clearArt(); draw(); changed('logo'); fileControl.focus({ preventScroll: true });
      });
      spotButtons.forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.logoSpot;
        if (!artwork || off.has(k)) return;
        if (picked.has(k)) picked.delete(k); else picked.add(k);
        updateArtControls(); draw(); view(k); changed('logo');
      }));
      this.getLogoFile = () => picked.size && artwork && !logoPending ? artwork.file : null;
      const clean = (k, v) => k === 'tip' ? v.replace(/[^0-9]/g, '').slice(0, 2) : v.replace(/\s+/g, ' ').trim();
      const data = () => {
        const spots = Object.fromEntries(marks.map(i => [i.dataset.spot, picked.has(i.dataset.spot) || off.has(i.dataset.spot) ? '' : clean(i.dataset.spot, i.value)]));
        const active = keys.filter(k => spots[k]), logoSpots = keys.filter(k => picked.has(k));
        const count = active.length + logoSpots.length;
        const logo = logoSpots.length && artwork ? { ...artwork.meta } : null;
        const spotTypes = Object.fromEntries(keys.map(k => [k, picked.has(k) ? 'logo' : spots[k] ? 'text' : 'empty']));
        const threads = Object.fromEntries(keys.map(k => [k, inkFor(k).name]));
        const threadHexes = Object.fromEntries(keys.map(k => [k, inkFor(k).hex]));
        const threadNames = [...new Set(active.map(k => threads[k]))];
        return {
          leather: name(), leatherKey: current.dataset.key, leatherHex: dye(current), finish, number: spots.tip, inside: spots.inside, spots, logoSpots, logo, spotTypes,
          thread: !active.length && logoSpots.length ? 'None' : threadNames.length > 1 ? 'Mixed' : threadNames[0] || inkFor('all').name, threads, threadHexes,
          defaultThread: globalInk?.name || 'Auto', threadOverrides: Object.keys(overrides),
          count, unitCents, customizationCents: count * unitCents, currency: 'USD'
        };
      };
      const visualData = () => ({ ...data(), art: artwork?.preview, stitched: artwork?.stitched, artRevision: artwork?.revision, hex: dye(current), digits: figures, lightLeather: current.dataset.dark === 'true' });
      function showThreads() {
        const id = scope.value, allSpots = id === 'all', t = inkFor(id), d = data();
        const manual = allSpots ? globalInk : overrides[id];
        const mixed = Object.keys(overrides).some(k => !picked.has(k) && inkFor(k).hex !== inkFor('all').hex);
        const summary = get('[data-thread-label]'), sample = get('.bbs-sample');
        const displayMixed = mixed && (allSpots || choices.hidden);
        const headline = choices.hidden ? inkFor('all') : t;
        summary.textContent = displayMixed ? 'Mixed colors' : ((choices.hidden ? !globalInk : (!manual && allSpots)) ? 'Auto · ' : '') + headline.name;
        const dot = get('.bbs-summary .bbs-dot');
        dot.style.background = displayMixed ? 'linear-gradient(120deg,' + [...new Set([inkFor('all').hex, ...Object.values(d.threadHexes)])].join(',') + ')' : headline.hex;
        sample.style.background = d.leatherHex; sample.style.color = t.hex;
        sample.textContent = d.spots.tip || '07';
        auto.textContent = allSpots ? 'Auto' : 'Use main';
        auto.title = allSpots ? 'Choose contrasting thread automatically' : 'Use the main thread color';
        auto.setAttribute('aria-pressed', String(!manual && !(allSpots && mixed)));
        const match = manual && inkList.find(x => x.name === manual.name && x.hex === manual.hex);
        press(threadButtons, allSpots && mixed ? null : threadButtons[inkList.indexOf(match)]);
        get('.bbs-thread-help').textContent = allSpots ?
          (mixed ? 'Choosing a color here replaces individual spot colors.' : 'Choose a color for all spots, or pick one spot above. Picking for All spots replaces individual colors.') :
          (titles[id] + ' · ' + t.name + (manual ? '' : ' · Uses the main thread'));
        const low = keys.filter(k => !picked.has(k) && (d.spots[k] || overrides[k]) && contrast(d.leatherHex, d.threadHexes[k]) < 2.3);
        const message = get('.bbs-contrast');
        message.hidden = !low.length && !(globalInk && contrast(d.leatherHex, t.hex) < 2.3 && !d.count);
        message.textContent = message.hidden ? '' : ('Low contrast' + (low.length && low.length < 4 ? ' on ' + low.map(k => titles[k].toLowerCase()).join(', ') : '') + '. Try ' + autoInk().name + ' for clearer lettering.');
        for (const m of marks) {
          const k = m.dataset.spot;
          m.closest('label').style.setProperty('--mark', d.threadHexes[k]);
          m.closest('label').classList.toggle('bbs-marked', !!(overrides[k] || d.spots[k]));
          m.title = titles[k] + ' · ' + d.threads[k] + ' thread';
        }
        for (const k of ['tip', 'inside']) {
          const h = d.threadHexes[k];
          get('.bbs-pat-' + k + ' rect').setAttribute('fill', h);
          get(k === 'tip' ? '.bbs-number' : '.bbs-message').setAttribute('stroke', h);
        }
      }
      const spinPane = get('.bbs-orbit'), plane = get('.bbs-plane'), flat = get('.bbs-flat');
      let orbit = null, failed = this.hasAttribute('data-no-webgl');
      function plan(ctx, d, y = 0, privateOK = true) {
        const labels = [['opposite', 'tip'], ['backLeft', 'back', 'backRight'], ['inside']];
        ctx.save(); ctx.translate(0, y);
        ctx.fillStyle = '#fcfaf6'; ctx.fillRect(0, 0, 1536, 1024);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        labels.forEach((zone, row) => {
          const cy = 161 + row * 315;
          const xs = [[284, 1252], [277, 768, 1259], [768]][row];
          ctx.fillStyle = d.hex; ctx.beginPath(); ctx.roundRect(74, cy - 69, 1388, 138, 29); ctx.fill();
          const shine = ctx.createLinearGradient(0, cy - 68, 0, cy + 68);
          shine.addColorStop(0, 'rgba(255,255,255,.17)'); shine.addColorStop(.38, 'rgba(255,255,255,.01)'); shine.addColorStop(1, 'rgba(0,0,0,.18)');
          ctx.fillStyle = shine; ctx.fill();
          ctx.strokeStyle = d.lightLeather ? '#3336' : '#fff6'; ctx.lineWidth = 2; ctx.setLineDash([10, 5]); ctx.beginPath(); ctx.roundRect(86, cy - 57, 1364, 114, 20); ctx.stroke(); ctx.setLineDash([]);
          if (row === 0) {
            ctx.save();
            // Rounded tongue on top of the clamp. Only the bow and short prong are exposed.
            const metal = d.finish === 'gold' ? '#d8a852' : '#aeb3ba';
            const edge = d.lightLeather ? '#3336' : '#fff7';
            ctx.fillStyle = d.hex;
            ctx.beginPath(); ctx.roundRect(685, cy - 69, 762, 138, [0, 69, 69, 0]);
            ctx.shadowColor = '#0006'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4; ctx.fill();
            ctx.shadowColor = 'transparent'; ctx.fillStyle = shine; ctx.fill();
            ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.setLineDash([10, 5]);
            ctx.beginPath(); ctx.roundRect(689, cy - 57, 746, 114, [0, 57, 57, 0]); ctx.stroke(); ctx.setLineDash([]);
            ctx.strokeStyle = metal; ctx.lineWidth = 14; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(852, cy - 72); ctx.quadraticCurveTo(849, cy - 82, 829, cy - 82);
            ctx.lineTo(708, cy - 82); ctx.quadraticCurveTo(684, cy - 82, 684, cy - 57);
            ctx.lineTo(684, cy + 57); ctx.quadraticCurveTo(684, cy + 82, 708, cy + 82);
            ctx.lineTo(829, cy + 82); ctx.quadraticCurveTo(849, cy + 82, 852, cy + 72); ctx.stroke();
            ctx.fillStyle = '#12141a';
            for (let h = 0; h < 4; h++) { ctx.beginPath(); ctx.arc(724 + h * 58, cy, 7, 0, 2 * Math.PI); ctx.fill(); }
            ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(684, cy); ctx.lineTo(724, cy); ctx.stroke();
            ctx.fillStyle = d.hex; ctx.shadowColor = '#0007'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4;
            ctx.beginPath(); ctx.roundRect(944, cy - 77, 46, 154, 9); ctx.fill();
            ctx.shadowColor = 'transparent'; ctx.fillStyle = shine; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 2;
            ctx.setLineDash([9, 5]); ctx.beginPath(); ctx.roundRect(950, cy - 72, 34, 144, 6); ctx.stroke();
            ctx.restore();
          }
          zone.forEach((k, i) => {
            const x = xs[i], hide = !privateOK && k === 'inside';
            const v = hide ? '' : d.spots[k], withLogo = !hide && d.logoSpots.includes(k);
            if (withLogo) placeArt(ctx, d.art, x, cy, zone.length === 3 ? 372 : zone.length === 2 ? 272 : 470, 98);
            ctx.fillStyle = d.threadHexes[k];
            ctx.font = 'bold 68px Arial'; if (v) ctx.fillText(v, x, cy + 3, zone.length === 3 ? 425 : zone.length === 2 ? 314 : 1170);
            ctx.font = '600 34px Arial'; ctx.fillStyle = '#293448';
            ctx.fillText(hide && d.spotTypes[k] !== 'empty' ? 'Inside · private' : titles[k], x, cy + 111);
            if (v || withLogo) { ctx.font = '400 27px Arial'; ctx.fillText(withLogo ? 'Team logo' : d.threads[k] + ' thread', x, cy + 152, 420); }
          });
        });
        ctx.restore();
      }
      this.drawPlan = (ctx, privateOK = true, y = 0) => plan(ctx, visualData(), y, privateOK);
      const repaint = () => {
        if (orbit) orbit.update(visualData());
        if (!flat.hidden) plan(flat.querySelector('canvas').getContext('2d'), visualData());
      };
      const show = key => {
        const photo = key === 'full';
        this.dataset.view = key;
        press(views, views.find(b => b.dataset.angle === key) || views.find(b => b.dataset.angle === 'all'));
        plane.hidden = !photo; spinPane.hidden = photo; flat.hidden = true; get('.bbs-alt').hidden = true;
        if (photo) return;
        if (!window.BallerBeltOrbit && !failed) loadOrbit();
        if (!orbit && !failed && window.BallerBeltOrbit) {
          try {
            orbit = window.BallerBeltOrbit.start(this, visualData(), k => {
              // Tapping the belt jumps to that spot's field.
              if (off.has(k)) return;
              if (this.dataset.mode !== 'build') setMode('build');
              if (step !== 2) goStep(2);
              const m = marks.find(b => b.dataset.spot === k);
              if (!picked.has(k)) { m.focus({ preventScroll: true }); view(k); } else view(k);
            });
          } catch (_) { orbit = null; }
          failed = !orbit;
        }
        if (orbit) orbit.focus(key);
        else {
          spinPane.hidden = true; flat.hidden = false; get('.bbs-alt').hidden = false; repaint();
        }
      };
      // Keep the real belt photo on screen. Only an explicit tap on a view button opens the 360° view; once open, edits can move it to their spot.
      const view = key => show(key !== 'full' && plane.hidden ? key : 'full');
      this.view = show;
      // The 3D bundle (Three.js) loads on demand or when the browser is idle, so it never competes with the hero render.
      let orbitRequested = false;
      function loadOrbit() {
        const src = host.dataset.orbitSrc;
        if (orbitRequested || !src || window.BallerBeltOrbit) return;
        orbitRequested = true;
        const sc = document.createElement('script'); sc.src = src; sc.async = true;
        sc.onerror = () => { failed = true; if (host.dataset.view !== 'full') show(host.dataset.view); };
        document.head.append(sc);
      }
      const idle = window.requestIdleCallback || (f => setTimeout(f, 1500));
      if (document.readyState === 'complete') idle(loadOrbit); else window.addEventListener('load', () => idle(loadOrbit, { timeout: 4000 }), { once: true });
      const ready = () => { if (this.isConnected && this.dataset.view !== 'full') show(this.dataset.view); };
      if (!window.BallerBeltOrbit) document.addEventListener('baller-belt-ready', ready, { once: true });
      this.cleanup = () => { orbit?.dispose(); orbit = null; document.removeEventListener('baller-belt-ready', ready); };
      function labelImage() {
        const art = get('.bbs-render');
        art.alt = name() + ' leather baseball belt with ' + (finish === 'gold' ? 'gold-tone' : 'silver-tone') + ' buckle and one leather keeper';
        art.setAttribute('aria-label', art.alt);
      }
      const apply = () => {
        this.dataset.thread = current.dataset.dark === 'true' ? 'dark' : 'light';
        this.dataset.finish = finish;
        all('[data-leather]').forEach(n => n.textContent = name());
        press(swatches, current);
        press(finishes, finishes.find(b => b.dataset.metal === finish));
        labelImage(); this.style.setProperty('--logo-leather', dye(current)); showThreads(); repaint();
      };
      const syncBusy = () => {
        const busy = logoPending || !loading.hidden;
        all('.bbs-next,.bbs-add').forEach(b => b.toggleAttribute('data-busy', busy));
      };
      const select = async (color, metal, quiet) => {
        const id = ++seq;
        pending = color; chosen = metal;
        error.hidden = true;
        loading.hidden = false; syncBusy();
        try {
          const ready = [material(color)];
          if (metal === 'gold' && gold) {
            const surface = new Image();
            surface.src = gold.dataset.src;
            ready.push(surface.decode());
          }
          const [fresh] = await Promise.all(ready);
          if (id !== seq || !this.isConnected) return;
          fresh.className = 'bbs-render'; if (fresh.tagName === 'IMG') { fresh.width = 1536; fresh.height = 1024; }
          get('.bbs-render').replaceWith(fresh);
          if (gold && metal === 'gold') gold.setAttribute('href', gold.dataset.src);
          current = color; finish = metal;
          apply();
          if (!quiet) changed('material');
        } catch (_) {
          if (id !== seq) return;
          pending = current; chosen = finish;
          error.textContent = 'This finish could not load. Your previous color is still selected. Please try again.'; error.hidden = false;
        } finally { if (id === seq) { loading.hidden = true; syncBusy(); } }
      };
      const hint = get('.bbs-field-hint');
      function draw() {
        num.value = num.value.replace(/[^0-9]/g, '').slice(0, 2);
        layer.replaceChildren();
        [...(picked.has('tip') ? '' : num.value)].forEach((digit, i) => {
          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          const offset = (num.value.length === 2 ? i * 66 - 61 : -28);
          path.setAttribute('d', figures[Number(digit)]);
          path.setAttribute('transform', 'translate(' + offset + ' -40)');
          layer.append(path);
        });
        const arc = get('textPath');
        arc.textContent = picked.has('inside') ? '' : clean('inside', msg.value);
        get('.bbs-message').style.fontSize = '49px';
        const meter = document.createElement('canvas').getContext('2d');
        meter.font = '800 49px Arial, sans-serif';
        const len = meter.measureText(arc.textContent).width + 3 * arc.textContent.length;
        if (len > 594) get('.bbs-message').style.fontSize = Math.floor(49 * 570 / len) + 'px';
        const d = data();
        showThreads();
        marks.forEach(m => m.closest('label').classList.toggle('is-filled', !!d.spots[m.dataset.spot]));
        all('.bbs-count').forEach(n => n.textContent = d.count + ' of 6 spots');
        all('[data-sum],.bbs-total').forEach(n => n.textContent = usd(d.customizationCents));
        const proxy = get('[data-proxy="tip"]'); if (proxy && proxy !== document.activeElement) proxy.value = num.value;
        repaint();
      }
      // ---------- Steps ----------
      const stepNames = { 1: 'Leather', 2: 'Personalize', 3: 'Fit', 4: 'Review' };
      const stepButtons = all('.bbs-steps [data-step]'), stepPanes = all('.bbs-step');
      const nextBtn = get('.bbs-next'), backBtn = get('.bbs-back');
      const setMode = mode => {
        this.dataset.mode = mode;
        renderSteps();
        if (mode === 'build') goStep(step, true);
        changed('mode');
      };
      this.setMode = setMode;
      function renderSteps() {
        stepPanes.forEach(p => p.hidden = host.dataset.mode === 'hero' ? p.dataset.step !== '1' : Number(p.dataset.step) !== step);
        stepButtons.forEach(b => {
          const n = Number(b.dataset.step);
          b.setAttribute('aria-current', n === step ? 'step' : 'false');
          b.disabled = n > maxStep;
          b.classList.toggle('is-done', n !== step && n <= maxStep && (n !== 3 || !!size));
        });
        get('.bbs-step-title').textContent = String(step).padStart(2, '0') + ' / ' + stepNames[step];
        backBtn.hidden = step === 1 && !returnToReview;
        backBtn.textContent = '← Back';
        if (step === 4) { nextBtn.hidden = true; }
        else {
          nextBtn.hidden = false;
          nextBtn.firstChild.textContent = returnToReview ? 'Back to review ' : step === 3 ? 'Review design ' : 'Next: ' + stepNames[step + 1] + ' ';
        }
        host.dataset.step = String(step);
      }
      function goStep(n, silent) {
        n = Math.max(1, Math.min(4, n));
        if (n === 4 && !size) { n = 3; showSizeError(); }
        step = n; maxStep = Math.max(maxStep, n);
        if (n !== 4 && !returnToReview) { /* keep */ }
        renderSteps();
        if (n === 4) buildProof();
        if (n === 1) view('full');
        if (n === 3) view('all');
        if (!silent) {
          host.dispatchEvent(new CustomEvent('bbs:step', { detail: { step: n }, bubbles: true }));
          const pane = stepPanes.find(p => Number(p.dataset.step) === n);
          const focusable = n === 4 ? get('.bbs-proof .bbs-label') : get('.bbs-step-title');
          focusable?.focus({ preventScroll: true });
          if (pane) reveal(get('.bbs-steps') || pane);
          changed('step');
        }
      }
      this.goStep = n => goStep(n);
      stepButtons.forEach(b => b.addEventListener('click', () => { returnToReview = false; goStep(Number(b.dataset.step)); }));
      nextBtn.addEventListener('click', () => {
        if (nextBtn.hasAttribute('data-busy')) return;
        if (returnToReview) { returnToReview = false; goStep(4); return; }
        goStep(step + 1);
      });
      backBtn.addEventListener('click', () => {
        if (returnToReview) { returnToReview = false; goStep(4); return; }
        goStep(step - 1);
      });
      // ---------- Fit ----------
      const sizeBox = get('.bbs-sizes'), sizeError = get('.bbs-size-error');
      const sizeButtons = sizes.map(s => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'bbs-size'; b.textContent = s;
        b.dataset.size = s; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Size ' + s);
        b.addEventListener('click', () => { setSize(s); });
        sizeBox?.append(b); return b;
      });
      function setSize(s, quiet) {
        size = sizes.includes(s) ? s : '';
        sizeButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.size === size)));
        all('[data-size-label]').forEach(n => n.textContent = size ? 'Size ' + size : 'Not selected');
        if (sizeError) sizeError.hidden = !!size || sizeError.hidden;
        if (!quiet) changed('size');
      }
      function showSizeError() { if (sizeError) { sizeError.hidden = false; sizeError.textContent = 'Choose a size to review your belt.'; } }
      // ---------- Proof ----------
      const rows = () => {
        const d = data();
        return [['Leather', d.leather, null, '', 1], ['Buckle', d.finish === 'silver' ? 'Silver-tone' : 'Gold-tone', null, '', 1],
          ...Object.entries(titles).filter(([id]) => !off.has(id)).map(([id, label]) => [label, picked.has(id) ? 'Team logo' : d.spots[id] || '—', id, d.spotTypes[id] !== 'empty' ? usd(unitCents) : '', 2]),
          ['Size', size || 'Not selected', null, '', 3],
          ['Thread', d.count ? d.thread : 'None', null, '', 2], ['Embroidery', usd(d.customizationCents), null, '', 0]];
      };
      function buildProof() {
        const d = data(), list = get('.bbs-proof dl'); list.replaceChildren();
        get('.bbs-confirm').checked = false; syncAdd();
        get('.bbs-consent').hidden = d.spotTypes.inside === 'empty';
        get('.bbs-private').checked = false;
        for (const [k, v, id, extra, editStep] of rows()) {
          const term = document.createElement('dt'), val = document.createElement('dd');
          term.textContent = k;
          if (editStep) {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'bbs-edit-row'; b.textContent = 'Edit';
            b.setAttribute('aria-label', 'Edit ' + k);
            b.addEventListener('click', () => {
              returnToReview = true; goStep(editStep);
              if (id) { view(id); const m = marks.find(x => x.dataset.spot === id); if (m && !picked.has(id)) m.focus({ preventScroll: true }); }
              else if (editStep === 1) view(k === 'Buckle' ? 'buckle' : 'full');
            });
            term.append(' ', b);
            if (id) { const show = document.createElement('button'); show.type = 'button'; show.className = 'bbs-show-row'; show.textContent = 'Show'; show.setAttribute('aria-label', 'Show ' + k + ' on the belt'); show.addEventListener('click', () => host.view(id)); term.append(' ', show); }
          }
          val.textContent = v;
          if (extra) { const amount = document.createElement('span'); amount.textContent = extra; val.append(amount); }
          if (extra && picked.has(id)) {
            const miniature = document.createElement('canvas'); miniature.className = 'bbs-review-logo';
            miniature.width = 96; miniature.height = 96; miniature.setAttribute('aria-hidden', 'true');
            placeArt(miniature.getContext('2d'), artwork.preview, 48, 48, 84, 84);
            val.className = 'bbs-has-art'; val.prepend(miniature);
          } else if (extra) {
            const text = document.createElement('small'), dot = document.createElement('i');
            dot.className = 'bbs-dot'; dot.style.background = inkFor(id).hex;
            text.append(dot, inkFor(id).name + ' thread'); val.append(text);
          }
          list.append(term, val);
        }
        // Itemized charges
        const charges = get('.bbs-charges'); charges.replaceChildren();
        const add = (label, value, strong) => { const r = document.createElement('div'); if (strong) r.className = 'is-total'; const a = document.createElement('span'); a.textContent = label; const b = document.createElement('b'); b.textContent = value; r.append(a, b); charges.append(r); };
        add('Belt (base price)', basePrice == null ? 'Set in Shopify' : money(basePrice));
        keys.filter(k => d.spotTypes[k] !== 'empty').forEach(k => add('Embroidery · ' + titles[k], usd(unitCents)));
        add('Embroidery subtotal', usd(d.customizationCents));
        add(basePrice == null ? 'Total (before base price)' : 'Estimated total', basePrice == null ? usd(d.customizationCents) : money(basePrice + d.customizationCents), true);
        const planCanvas = get('.bbs-proof-plan');
        if (planCanvas) plan(planCanvas.getContext('2d'), visualData(), 0, true);
        view(d.count ? 'all' : 'full');
      }
      const confirmBox = get('.bbs-confirm'), addBtn = get('.bbs-add');
      const syncAdd = () => {
        addBtn.disabled = !confirmBox.checked || !size;
        addBtn.firstChild.textContent = editingKey ? 'Update Belt in Cart ' : 'Add My Belt to Cart ';
      };
      confirmBox.addEventListener('change', syncAdd);
      addBtn.addEventListener('click', async () => {
        if (addBtn.disabled || addBtn.hasAttribute('data-busy') || addBtn.dataset.sending) return;
        if (!this.onAddToCart) { error.textContent = 'Cart is unavailable in this preview.'; error.hidden = false; return; }
        addBtn.dataset.sending = '1'; addBtn.disabled = true; error.hidden = true;
        try {
          const payload = { design: this.getDesign(), state: this.getState(), logoFile: this.getLogoFile(), editingKey, thumb: await snapshot(480, false) };
          const res = await this.onAddToCart(payload);
          if (!res || !res.ok) throw Error(res?.message || 'Could not add to cart.');
          editingKey = null; confirmBox.checked = false;
          const s = get('.bbs-added'); s.hidden = false; s.textContent = res.message || 'Added to cart.';
          setTimeout(() => { s.hidden = true; }, 6000);
        } catch (e) {
          // Recoverable: the design is untouched.
          error.textContent = (e.message || 'Could not add to cart.') + ' Your design is saved — please try again.'; error.hidden = false;
        } finally { delete addBtn.dataset.sending; syncAdd(); }
      });
      // ---------- Scrolling helper (keeps field + part visible on phones) ----------
      const reveal = elem => {
        const vis = get('.bbs-visual'), sticky = getComputedStyle(vis).position === 'sticky';
        const reserved = sticky && window.innerWidth <= 600 ? vis.getBoundingClientRect().height : 0;
        const offset = reserved + 12, box = elem.getBoundingClientRect();
        if (box.top < offset || box.bottom > window.innerHeight - 8) {
          const diff = box.top - offset;
          if (sticky || window.innerWidth > 950) window.scrollBy({ top: diff, behavior: 'instant' });
          else elem.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
      };
      toggle.addEventListener('click', () => {
        choices.hidden = !choices.hidden;
        toggle.setAttribute('aria-expanded', String(!choices.hidden));
        if (!choices.hidden) scope.value = 'all';
        showThreads();
        if (!choices.hidden) reveal(get('.bbs-threads'));
      });
      scope.addEventListener('change', () => {
        if (scope.value !== 'all') view(scope.value);
        else if (data().count) view('all');
        showThreads();
      });
      const chooseThread = ink => {
        const key = scope.value;
        if (key === 'all') { globalInk = ink; overrides = {}; }
        else if (ink) overrides[key] = ink;
        else delete overrides[key];
        showThreads(); repaint(); changed('thread');
        if (key !== 'all' && (spinPane.hidden || spinPane.dataset.place !== key)) view(key);
        if (key === 'all' && data().count && (this.dataset.view === 'buckle' || this.dataset.view === 'full' && !data().spots.tip && !data().spots.inside)) {
          const first = keys.find(k => data().spots[k]); if (first) view(first);
        }
      };
      threadButtons.forEach((b, i) => b.addEventListener('click', () => chooseThread(inkList[i])));
      auto.addEventListener('click', () => chooseThread(null));
      swatches.forEach(b => b.addEventListener('click', () => { if (!b.disabled) select(b, chosen); }));
      finishes.forEach(b => b.addEventListener('click', () => { select(pending, b.dataset.metal); view('buckle'); }));
      views.forEach(b => b.addEventListener('click', () => show(b.dataset.angle)));
      get('.bbs-more-colors')?.addEventListener('click', e => {
        const open = this.toggleAttribute('data-all-colors');
        e.currentTarget.setAttribute('aria-expanded', String(open));
        e.currentTarget.textContent = open ? 'Fewer colors' : '+18 team colors';
      });
      const limitNote = (m, text) => { if (!hint) return; hint.hidden = !text; hint.textContent = text || ''; if (text) m.closest('label').after(hint); };
      marks.forEach(m => {
        m.autocomplete = 'off'; m.setAttribute('autocapitalize', m.dataset.spot === 'tip' ? 'off' : 'characters'); m.spellcheck = false;
        m.addEventListener('focus', () => {
          if (!choices.hidden && scope.value !== 'all') { scope.value = m.dataset.spot; showThreads(); }
          view(m.dataset.spot);
        });
        m.addEventListener('click', () => { if (spinPane.dataset.place !== m.dataset.spot) view(m.dataset.spot); });
        m.addEventListener('input', () => {
          const k = m.dataset.spot, max = LIMITS[k];
          let note = '';
          if (k !== 'tip' && HAS_BAD.test(m.value)) { m.value = m.value.replace(ALLOWED, ''); note = 'Letters, numbers, spaces and . \' & # - ! only in this preview.'; }
          if (k === 'tip' && /[^0-9]/.test(m.value)) note = 'The belt tip takes one or two digits, like 0, 00 or 07.';
          if (m.value.length > max) { m.value = m.value.slice(0, max); note = titles[k] + ' is limited to ' + max + ' characters in this preview (to be confirmed with the maker).'; }
          limitNote(m, note);
          draw(); changed('text');
          if (spinPane.dataset.place !== k || spinPane.hidden) view(k);
        });
        m.addEventListener('blur', () => limitNote(m, ''));
      });
      // Hero number field mirrors the Belt tip field (one source of truth: the tip input).
      const proxy = get('[data-proxy="tip"]');
      proxy?.addEventListener('input', () => {
        proxy.value = proxy.value.replace(/[^0-9]/g, '').slice(0, 2);
        num.value = proxy.value; draw(); changed('text'); view(proxy.value ? 'tip' : 'full');
      });
      proxy?.addEventListener('focus', () => { if (proxy.value) view('tip'); });
      // ---------- Reset with undo ----------
      let undoState = null, undoTimer = 0;
      const toast = get('.bbs-toast');
      function hardReset() {
        globalInk = null; overrides = {}; scope.value = 'all'; choices.hidden = true; toggle.setAttribute('aria-expanded', 'false');
        clearArt(); marks.forEach(m => m.value = ''); setSize('', true); returnToReview = false; editingKey = null;
        step = 1; maxStep = 1; renderSteps(); draw(); select(firstSwatch, 'silver'); view('full');
      }
      get('.bbs-reset').addEventListener('click', () => {
        undoState = { state: this.getState(), file: artwork?.file || null };
        hardReset(); changed('reset');
        toast.hidden = false; clearTimeout(undoTimer);
        undoTimer = setTimeout(() => { toast.hidden = true; undoState = null; }, 10000);
        get('.bbs-undo').focus({ preventScroll: true });
      });
      get('.bbs-undo').addEventListener('click', async () => {
        if (!undoState) return;
        const { state, file } = undoState; undoState = null; toast.hidden = true;
        await this.setState(state, file);
      });
      // ---------- Snapshot / PNG export ----------
      const imageReady = async src => {
        const img = new Image();
        img.crossOrigin = 'anonymous'; img.src = src;
        await img.decode();
        return img;
      };
      async function compose(ctx, allowMessage) {
        const pick = current, metal = finish, snap = visualData();
        const logo = get('.bbs-stitch').cloneNode(true);
        const tone = getComputedStyle(get('.bbs-stitch')).color;
        const sizePx = get('.bbs-message').style.fontSize || '49px';
        let temp;
        try {
          ctx.drawImage(pick.dataset.team === 'true' ? await material(pick) : await imageReady(pick.dataset.src), 0, 0, 1536, 1024);
          if (metal === 'gold' && gold) {
            const patch = await imageReady(gold.dataset.src);
            const outline = new Path2D();
            logo.querySelectorAll('clipPath path').forEach(path => outline.addPath(new Path2D(path.getAttribute('d'))));
            ctx.save(); ctx.clip(outline); ctx.drawImage(patch, 0, 0, 1536, 1024); ctx.restore();
          }
          logo.querySelector('.bbs-gold')?.remove();
          logo.setAttribute('width', '1536'); logo.setAttribute('height', '1024');
          logo.style.color = tone;
          const dedication = logo.querySelector('.bbs-message');
          dedication.style.font = '800 ' + sizePx + ' Arial, sans-serif';
          dedication.style.letterSpacing = '3px';
          dedication.style.filter = 'drop-shadow(0px 1px .6px rgba(0,0,0,.62))';
          logo.querySelector('.bbs-number').style.filter = dedication.style.filter;
          if (!allowMessage) dedication.remove();
          temp = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(logo)], { type: 'image/svg+xml;charset=utf-8' }));
          ctx.drawImage(await imageReady(temp), 0, 0);
          studioArt(ctx, snap, allowMessage);
        } finally { if (temp) URL.revokeObjectURL(temp); }
        return snap;
      }
      async function snapshot(width, allowMessage) {
        try {
          const big = document.createElement('canvas'); big.width = 1536; big.height = 1024;
          await compose(big.getContext('2d'), allowMessage);
          const c = document.createElement('canvas'); c.width = width; c.height = Math.round(width * 2 / 3);
          c.getContext('2d').drawImage(big, 0, 0, c.width, c.height);
          return c.toDataURL('image/jpeg', .82);
        } catch (_) { return null; }
      }
      this.snapshot = snapshot;
      const include = get('.bbs-private'), renderBtn = get('.bbs-png');
      renderBtn.addEventListener('click', async () => {
        renderBtn.disabled = true; error.hidden = true;
        const allowMessage = include.checked;
        try {
          const canvas = document.createElement('canvas');
          const count = data().count;
          canvas.width = 1536; canvas.height = count ? 2048 : 1024;
          const ctx = canvas.getContext('2d');
          const snap = await compose(ctx, allowMessage);
          if (count) plan(ctx, snap, 1024, allowMessage);
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
          if (!blob) throw Error('PNG unavailable');
          const url = URL.createObjectURL(blob), a = document.createElement('a');
          a.download = 'Baller-Belt-' + name().replace(/[^a-z0-9]+/gi, '-') + '-' + finish + '.png';
          a.href = url; this.append(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 30000);
        } catch (_) {
          error.textContent = 'Image download is unavailable here. You can still download the design details.'; error.hidden = false;
        } finally { renderBtn.disabled = false; }
      });
      get('.bbs-save').addEventListener('click', () => {
        const lines = ['Baller Belt Co. — private design details', 'Embroidery is USD 5 per filled spot. Belt price is separate.', '', ...rows().map(([k, v, id, extra]) => [k, v, extra, extra ? (picked.has(id) ? 'Logo file: ' + artwork.meta.name : inkFor(id).name + ' thread ' + inkFor(id).hex) : '', k === 'Leather' ? dye(current) : ''].filter(Boolean).join('  —  ')), '', ...(picked.size ? ['Logo placements: ' + [...picked].map(k => titles[k]).join(', '), 'Keep the original logo file with this design. This preview does not submit artwork.', ''] : []), 'Confirm size, options and placement before ordering.'];
        const file = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a'); a.href = file; a.download = 'Baller-Belt-Design.txt'; this.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(file), 30000);
      });
      this.addEventListener('shopify:block:select', e => {
        const b = swatches.find(b => b.dataset.key === e.detail.blockId);
        if (b) select(b, chosen);
      });
      // ---------- State, persistence, change events ----------
      const persist = () => { if (persistKey && !restoring) try { localStorage.setItem(persistKey, JSON.stringify(host.getState())); } catch (_) { } };
      window.addEventListener('pagehide', persist);
      function changed(reason) {
        if (restoring) return;
        if (!['step', 'mode'].includes(reason)) {
          revision++;
          if (confirmBox.checked) { confirmBox.checked = false; syncAdd(); }
        }
        persist();
        host.dispatchEvent(new CustomEvent('bbs:change', { detail: { reason }, bubbles: true }));
      }
      this.getState = () => ({
        v: 1, leather: pending.dataset.key, finish: chosen,
        values: Object.fromEntries(marks.map(m => [m.dataset.spot, m.value])),
        globalInk, overrides: { ...overrides }, logoSpots: [...picked], logoRef: artwork?.ref || null,
        size, step, maxStep, mode: this.dataset.mode, revision
      });
      this.setState = async (s, logoFile) => {
        if (!s || s.v !== 1) return { ok: false };
        restoring = true;
        const notices = [];
        try {
          let b = swatches.find(x => x.dataset.key === s.leather);
          if (!b || b.disabled) { if (s.leather) notices.push('That leather color is no longer available. Showing ' + firstSwatch.title + '.'); b = firstSwatch; }
          marks.forEach(m => { m.value = (s.values?.[m.dataset.spot] || '').slice(0, LIMITS[m.dataset.spot]); });
          const fix = ink => ink && /^#[\da-f]{6}$/i.test(ink.hex) ? (inkList.find(x => x.name === ink.name && x.hex === ink.hex) || { name: String(ink.name), hex: ink.hex.toUpperCase() }) : null;
          globalInk = fix(s.globalInk); overrides = {};
          for (const [k, ink] of Object.entries(s.overrides || {})) if (keys.includes(k) && fix(ink)) overrides[k] = fix(ink);
          setSize(s.size || '', true);
          step = Math.min(4, Math.max(1, s.step || 1)); maxStep = Math.max(step, s.maxStep || 1);
          if (step === 4 && !size) step = 3;
          revision = s.revision || 0;
          clearArt();
          if (s.logoSpots?.length) {
            let file = logoFile;
            if (!file && s.logoRef) { const rec = await artDB.get(s.logoRef); if (rec?.blob) file = new File([rec.blob], rec.name || 'Team logo', { type: rec.type }); }
            if (file && await acceptLogo(file, s.logoRef || undefined)) {
              s.logoSpots.filter(k => keys.includes(k) && !off.has(k)).forEach(k => picked.add(k));
              if (!s.logoRef) artDB.put(artwork.ref, file);
            } else notices.push('Your team logo is not on this device. Upload it again to place it.');
          }
          updateArtControls();
          if (s.mode) this.dataset.mode = s.mode;
          await select(b, s.finish === 'gold' && gold ? 'gold' : 'silver', true);
          draw(); renderSteps();
          if (step === 4) buildProof();
        } finally { restoring = false; }
        if (notices.length) { error.textContent = notices.join(' '); error.hidden = false; }
        changed('restore');
        return { ok: true, notices };
      };
      this.loadForEdit = async (state, key, file) => {
        await this.setState({ ...state, mode: 'build', step: 4, maxStep: 4 }, file);
        editingKey = key; syncAdd(); goStep(4);
      };
      this.applyLook = async look => {
        const b = swatches.find(x => x.dataset.key === look.leather) || firstSwatch;
        const ink = inkList.find(x => x.name === look.thread) || null;
        globalInk = ink; overrides = {};
        await select(b, look.finish === 'gold' && gold ? 'gold' : 'silver');
        showThreads(); changed('thread');
      };
      this.getDesign = () => ({
        ...data(), size, revision, schema: 'bbc-design-v1',
        logoRef: picked.size && artwork ? artwork.ref : null,
        basePriceCents: basePrice,
        ready: !logoPending && loading.hidden && this.dataset.ready === 'true'
      });
      this.reopen = ready;
      apply(); updateArtControls(); draw(); setSize('', true); renderSteps(); syncAdd();
      // Restore a saved draft (device only).
      let saved = null;
      if (persistKey) try { saved = JSON.parse(localStorage.getItem(persistKey) || 'null'); } catch (_) { }
      const restored = saved ? this.setState(saved) : Promise.resolve();
      this.whenReady = restored.then(() => { this.dataset.ready = 'true'; host.dispatchEvent(new CustomEvent('bbs:ready', { bubbles: true })); });
    }
    disconnectedCallback() { this.cleanup?.(); }
  }
  customElements.define('baller-belt-studio', BeltStudio);
})();
