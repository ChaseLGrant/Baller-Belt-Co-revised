// Generates a matched customer proof (PNG) + maker work order for one demo design into docs/samples/.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'docs', 'samples');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
  await p.goto((process.env.BBC_URL || 'http://localhost:8765/index.html')); await p.waitForFunction(() => document.querySelector('#studio').dataset.ready === 'true');
  await p.click('.bbs-start'); await p.click('.bbs-next');
  for (const [k, v] of [['tip', '07'], ['opposite', 'CG'], ['backLeft', '24'], ['back', 'GRANT'], ['backRight', 'CA'], ['inside', 'FOR DAD']]) await p.fill(`[data-spot="${k}"]`, v);
  await p.click('.bbs-thread-toggle');
  for (const [s, n] of [['all', 'White'], ['back', 'Gold'], ['inside', 'Pink']]) { await p.selectOption('.bbs-scope', s); await p.click(`.bbs-spool[aria-label="${n}"]`); }
  await p.click('.bbs-next'); await p.click('.bbs-size[data-size="32"]'); await p.click('.bbs-next');
  await p.check('.bbs-private');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.bbs-png')]); await dl.saveAs(path.join(OUT, 'customer-proof-sample.png'));
  await p.check('.bbs-confirm'); await p.click('.bbs-add'); await p.waitForFunction(() => window.bbcCart().length === 1);
  fs.writeFileSync(path.join(OUT, 'maker-work-order-sample.txt'), await p.evaluate(() => window.bbcWorkOrders()));
  await b.close();
})();
