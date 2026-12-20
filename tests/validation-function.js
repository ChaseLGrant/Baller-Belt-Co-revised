/* Unit checks for shopify/functions/bbc-cart-validation/src/run.js (the proposed server-side price check).
 * Usage: node tests/validation-function.js */
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../shopify/functions/bbc-cart-validation/src/run.js'), 'utf8').replace('export function', 'function');
const run = new Function(src + '; return run;')();
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) failed++; };
const blocked = line => run({ cart: { lines: [line] } }).operations.length > 0;
const types = (t = {}) => Object.assign({ tip: 'empty', opposite: 'empty', backLeft: 'empty', back: 'empty', backRight: 'empty', inside: 'empty' }, t);
const spots = (s = {}) => Object.assign({ tip: '', opposite: '', backLeft: '', back: '', backRight: '', inside: '' }, s);
const variant = tier => ({ selectedOptions: [{ name: 'Size', value: '32' }, { name: 'Embroidery', value: String(tier) }] });
const design = (s, t) => ({ value: JSON.stringify({ spots: spots(s), spotTypes: types(t) }) });

check('Valid 1-spot belt passes', !blocked({ merchandise: variant(1), design: design({ tip: '24' }, { tip: 'text' }), tip: { value: '24 — Ivory thread (T1)' } }));
check('Valid 2-spot belt passes', !blocked({ merchandise: variant(2), design: design({ tip: '07', back: 'GRANT' }, { tip: 'text', back: 'text' }), tip: { value: '07 — White thread (T1)' }, back: { value: 'GRANT — White thread (T1)' } }));
check('Plain belt (0 spots, nothing visible) passes', !blocked({ merchandise: variant(0) }));
check('Non-studio product is ignored', !blocked({ merchandise: { selectedOptions: [{ name: 'Size', value: '32' }] }, tip: { value: 'anything' } }));
check('Paying for 1 spot but designing 2 is blocked', blocked({ merchandise: variant(1), design: design({ tip: '07', back: 'GRANT' }, { tip: 'text', back: 'text' }), tip: { value: '07 — x' }, back: { value: 'GRANT — x' } }));
check('0-spot variant with hand-added text is blocked', blocked({ merchandise: variant(0), back: { value: 'GRANT — White thread' } }));
check('Embroidered variant without a design is blocked', blocked({ merchandise: variant(2) }));
check('Visible text that differs from the priced design is blocked', blocked({ merchandise: variant(1), design: design({ tip: '24' }, { tip: 'text' }), tip: { value: '24 — x' }, back: { value: 'EXTRA — x' } }));
check('Changed spelling is blocked', blocked({ merchandise: variant(1), design: design({ tip: '24' }, { tip: 'text' }), tip: { value: '25 — x' } }));
check('Non-number tip is blocked', blocked({ merchandise: variant(1), design: design({ tip: 'AB' }, { tip: 'text' }), tip: { value: 'AB — x' } }));
check('Over-length text is blocked', blocked({ merchandise: variant(1), design: design({ back: 'ABCDEFGHIJKLM' }, { back: 'text' }), back: { value: 'ABCDEFGHIJKLM — x' } }));
check('Logo without stored artwork is blocked', blocked({ merchandise: variant(1), design: design({}, { back: 'logo' }), back: { value: 'Team logo' } }));
check('Logo with stored artwork passes', !blocked({ merchandise: variant(1), design: design({}, { back: 'logo' }), back: { value: 'Team logo' }, artwork: { value: 'art_123' } }));
check('Unreadable design is blocked', blocked({ merchandise: variant(1), design: { value: '{oops' } }));
console.log(failed ? failed + ' failed' : 'all passed');
process.exit(failed ? 1 : 0);
