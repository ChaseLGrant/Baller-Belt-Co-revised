// Proposed Cart & Checkout Validation Function. Not deployed or tested — see README.md.
const KEYS = ['tip', 'opposite', 'backLeft', 'back', 'backRight', 'inside'];
const LIMITS = { tip: 2, opposite: 6, backLeft: 6, back: 12, backRight: 6, inside: 14 }; // VERIFY with the maker

export function run(input) {
  const errors = [];
  for (const line of input.cart.lines) {
    if (!line.design?.value) continue;
    let d;
    try { d = JSON.parse(line.design.value); } catch { errors.push(msg('This belt design could not be read. Please edit the belt.')); continue; }
    let count = 0, bad = false;
    for (const k of KEYS) {
      const type = d.spotTypes?.[k];
      const v = String(d.spots?.[k] || '').replace(/\s+/g, ' ').trim();
      if (type === 'logo') { count++; if (!line.artwork?.value) bad = true; continue; }
      if (k === 'tip' && v && !/^\d{1,2}$/.test(v)) bad = true;
      if (v.length > LIMITS[k]) bad = true;
      if (v) count++;
    }
    const tier = line.merchandise?.selectedOptions?.find(o => o.name === 'Embroidery')?.value;
    if (String(count) !== String(tier) || bad) errors.push(msg("Embroidery for this belt doesn't match its price. Please edit the belt."));
  }
  return { operations: errors.length ? [{ validationAdd: { errors } }] : [] };
}
const msg = localizedMessage => ({ localizedMessage, target: '$.cart' });
