# Baller Belt Co. — Handoff

**Status:** working demo storefront + proposed Shopify files. **Nothing was published, no live product, app or order was touched, no money spent.**
I had no Shopify theme, product export, store access or brand files — only `Baller_Belt_Preview.html` and the brief. So everything store-specific runs on clearly labeled **demo data** in one file: `assets/bbc-config.js`.

## 1. What is real, demo, or still needs integration

| Area | State |
|---|---|
| AI renders (6 leathers + gold reference), 360° model, studio interactions | **Real** — taken unchanged from the supplied preview |
| 24 leather and 24 thread swatches,  per spot (0–6 → $0–$30) | **Real** values from the brief |
| Hero-as-builder, 4 steps, fit, proof, reset with undo, refresh-safe draft | **Working** in the demo |
| Team logo (PNG/JPEG check, decode, transparent-padding trim, replace/remove, 6 placements) | **Working**; file stays on the device (IndexedDB) |
| Cart, checkout, team quote | **Simulated** (localStorage). Checkout is disabled |
| Sizes, sizing method, policy text, variant IDs, thread/leather supplier codes | **Demo placeholders** |
| Base belt price, ship window | **Unknown — not invented**. Shown as "Set in Shopify" / "To be confirmed" |
| Enforced tier pricing, private artwork storage, revocable share links | **Need Shopify + an app/backend** (files in `shopify/`) |

## 2. Files

```
index.html                      Demo storefront (home, studio, shop, team, size guide, cart drawer)
assets/bbc-config.js            THE replaceable demo configuration
assets/baller-belt-studio.js    <baller-belt-studio> element (extended from the supplied section script)
assets/baller-belt-studio.css   Studio styles
assets/bbc-orbit.js             Compiled 360° viewer — bundles Three.js (MIT licence header kept). Loaded on demand.
assets/bbc-store.js / .css      Storefront: routing, looks, simulated cart, team roster, sharing, analytics stub
assets/renders/                 bbc-{navy,royal,carolina,red,black,white,gold}.webp (1536×1024) + 600/768 px sizes
assets/fonts/                   Barlow Condensed 700/800 (SIL OFL), self-hosted
shopify/sections/baller-belt-studio.liquid   Proposed OS 2.0 section (blocks per rendered leather, palettes, image pickers)
shopify/templates/product.baller-belt.json   Proposed product template
shopify/assets/bbc-shopify-cart.js           Cart adapter: real /cart/add.js + /cart/change.js, variant per (Size, Embroidery tier)
shopify/snippets/bbc-cart-line-design.liquid Cart line: exact spelling + thread per spot + "Edit design" (key-only URL)
shopify/functions/bbc-cart-validation/       Proposed server-side tier check (Shopify Function) — not deployed or tested
tests/acceptance.js             Automated acceptance test (the brief's script) — see section 8
docs/samples/                   Matched customer proof + maker work order, 48-image color proof, phone screenshot
```

**Not supplied, so not included:** `source/orbit.js` (only the compiled bundle existed). The 3D mesh can't be edited and rebuilt until the source is provided. The supplied renders were embedded as WebP, so the files are `.webp`, not `.png`.

## 3. Final asset names and alt text

| File | Use | Alt text |
|---|---|---|
| `bbc-navy.webp` (+ `-768`, `-600`) | Default hero / Navy Blue | "Navy Blue leather baseball belt with silver-tone buckle and one leather keeper" |
| `bbc-royal.webp` | Royal Blue | "Royal Blue leather baseball belt with silver-tone buckle and one leather keeper" |
| `bbc-carolina.webp` | Carolina Blue + material master for the 18 team leathers | same pattern |
| `bbc-red.webp`, `bbc-black.webp`, `bbc-white.webp` | Red, Black, White | same pattern |
| `bbc-gold.webp` | Gold-on-navy reference; only frame + prong are clipped over the chosen leather | decorative layer (no alt) |

Alt text updates live: "{Leather} leather baseball belt with {silver-tone|gold-tone} buckle and one leather keeper".

## 4. Swatches (digital starting values — physical samples and supplier codes required)

| # | Leather | sRGB | Source | Status |
|---|---|---|---|---|
| 1 | Navy Blue | `#152039` | `bbc-navy.webp` (matched render) | Digital starting value — needs physical sample + supplier code |
| 2 | Royal Blue | `#1B45C6` | `bbc-royal.webp` (matched render) | Digital starting value — needs physical sample + supplier code |
| 3 | Carolina Blue | `#8FC4E6` | `bbc-carolina.webp` (matched render) | Digital starting value — needs physical sample + supplier code |
| 4 | Red | `#C6161C` | `bbc-red.webp` (matched render) | Digital starting value — needs physical sample + supplier code |
| 5 | Black | `#161719` | `bbc-black.webp` (matched render) | Digital starting value — needs physical sample + supplier code |
| 6 | White | `#ECECEA` | `bbc-white.webp` (matched render) | Digital starting value — needs physical sample + supplier code |
| 7 | Aqua | `#25C7CD` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 8 | Teal | `#008385` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 9 | Forest Green | `#154734` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 10 | Kelly Green | `#009739` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 11 | Neon Green | `#9BFA20` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 12 | Purple | `#582C83` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 13 | Pink | `#F77EB7` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 14 | Maroon | `#590F2B` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 15 | Cardinal Red | `#981C32` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 16 | Burnt Orange | `#BF5700` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 17 | Tennessee Orange | `#FF8200` | generated from `bbc-carolina.webp` | Official UT digital reference (brand.utk.edu, not re-checked from here) — concept-only until sampled |
| 18 | Yellow | `#FFDD00` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 19 | Charcoal Gray | `#4E5259` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 20 | Silver Gray | `#B4BBC3` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 21 | Cream | `#F0E5CB` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 22 | Vegas Gold | `#C5B783` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 23 | Athletic Gold | `#FFB81C` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |
| 24 | Brown | `#693D2B` | generated from `bbc-carolina.webp` | Proposed generic team swatch — concept-only until sampled |

| Thread | sRGB | Supplier code |
|---|---|---|
| Navy | `#14223D` | **TBC** |
| Royal Blue | `#1B45C6` | **TBC** |
| Carolina Blue | `#8FC4E6` | **TBC** |
| Aqua | `#25C7CD` | **TBC** |
| Teal | `#008385` | **TBC** |
| Forest Green | `#154734` | **TBC** |
| Kelly Green | `#009739` | **TBC** |
| Neon Green | `#9BFA20` | **TBC** |
| Purple | `#582C83` | **TBC** |
| Pink | `#F77EB7` | **TBC** |
| Maroon | `#590F2B` | **TBC** |
| Cardinal Red | `#981C32` | **TBC** |
| Red | `#C6161C` | **TBC** |
| Burnt Orange | `#BF5700` | **TBC** |
| Tennessee Orange | `#FF8200` | **TBC** |
| Yellow | `#FFDD00` | **TBC** |
| Black | `#101114` | **TBC** |
| Charcoal Gray | `#4E5259` | **TBC** |
| Silver | `#C0C6CD` | **TBC** |
| White | `#FFFFFF` | **TBC** |
| Ivory | `#FFF9E9` | **TBC** |
| Vegas Gold | `#C5B783` | **TBC** |
| Gold | `#E9AA26` | **TBC** |
| Brown | `#693D2B` | **TBC** |

Gold/silver names describe appearance only. Athletic Gold, Vegas Gold, Gold thread and the gold-tone buckle are separate selections. No endorsement or licensing is implied.

## 5. Matched variant IDs

None — I had no catalog. The demo uses `DEMO-TIER-0` … `DEMO-TIER-6` and `DEMO-STANDARD-{leather}-{finish}-{size}`.
**Proposed Shopify model:** one custom-belt product with options **Size** × **Embroidery (0–6)**. Each variant price = verified base price + $5 × tier (12 sizes × 7 tiers = 84 variants). Leather, buckle finish, text, thread and logo travel as readable line item properties. If the store already uses an options app that charges for embroidery, reuse it instead and don't add tiers (avoid double charging).

## 6. Merchant inputs still needed before launch

1. Which product actually receives orders (`custom-baller-belt`, `custom-colored-belts` or `custom-team-belts`), and the current theme.
2. Verified base price(s) and whether embroidery is charged through variants or an existing app.
3. Real size range, sizing method and any between-sizes rule.
4. Production estimate / ship window and the custom-order (returns) policy.
5. Supplier codes for every leather and thread you'll sell; physical samples to approve colors.
6. Maker's embroidery limits: characters, fonts, max length per spot per size, hole and buckle clearances.
7. Confirmation that inside embroidery and all six locations are actually offered (if not, change the headline).
8. A private artwork upload path (existing app or small backend) before logo orders can be bought.
9. Wordmark file, founders/materials/process facts, real reviews (none are shown).
10. Team pricing, if any (the demo routes teams to a quote file and invents no discount).

## 7. Unconfirmed details (concept-only)

Hardware geometry and buckle size, hole pattern and count, tip shape, keeper construction, edge finish, the four "built the same" facts, all character limits, the athletic block font, team leather colors, every supplier code, and how well the generated team colors match real leather. **Don't promise exact color matching across screens or for unsampled materials.**

## 8. Test results (tests/acceptance.js, Chromium headless — actual run)

**92 passed, 0 failed.** Covered:
- Six spots entered in order (07, CG, 24, GRANT, CA, FOR DAD): camera target for each, totals +$5 → +$30, bar subtotal matches.
- Drag rotation; rotate-right × 6 (a full turn) keeps the design.
- All 24 leathers × both finishes apply the exact swatch hex and keep all marks. Leather pixels are identical before and after a metal switch.
- White for all spots, Gold center back, Pink inside. Persist after switching to Tennessee Orange. Use main, low-contrast warning (keeps the choice), "Mixed" summary.
- All blank = $0. 07 → 00 stays +$30 as the string "00". Clearing back left hip → +$25.
- PNG export: inside message absent unless opted in (pixel diff confirms; studio and placement guide).
- WebGL disabled (`?nowebgl`): labeled placement guide + six fields.
- Logo: $0 on select, +$15 hips + back, +$20 with 07, tip logo swap keeps +$20 and 07 comes back, JPEG replace keeps placements, all six +$30, corrupt file keeps the JPEG, `getLogoFile()` returns the unmodified original, mixed design sends only active marks, Remove restores text.
- Size required. Refresh keeps design, size and step. Confirmation required and resets after edits. A failed add keeps the design. Two same-variant belts stay separate. Editing line 1 leaves line 2 untouched. Work orders match.
- Mismatched tier and tampered totals rejected (mock validator). Overlong inside text capped at 14 with in-place feedback. An unavailable color falls back with a notice. Shared build file drops the inside message unless opted in. No personal text in URLs.
- Roster paste keeps 00/07, flags duplicates, missing numbers and sizes not offered, counts quantities, blocks the quote until fixed.
- 375×667, 390×844, 768×1024, 1440×900: belt + first interaction + Build My Belt visible without scrolling, no horizontal overflow, studio touch targets ≥ 44 px. Visible keyboard focus, keyboard swatch selection, reduced motion, text labels on every color.

**Performance (lab, not field data):** Chromium, 390×844 @3x, 4× CPU slowdown, 1.6 Mbps / 150 ms, from an *uncompressed* local server.
LCP **~2.5 s** (2524–2544 ms across runs), CLS **0**. Swatch tap → paint 12 ms. First number entry 2.75 s because it starts WebGL on a *software* renderer (SwiftShader). Later entries 471 ms on that same software renderer. Real-device INP was **not** measured. Gzip/Brotli on Shopify's CDN should lower LCP, but I haven't measured that.

**Not tested:** real Shopify cart/checkout, the Shopify Function, the artwork upload endpoint, real phones and GPUs, screen readers (only labels checked), analytics with a real consent tool, a calibrated-display color check against a production sample.

## 9. Preview on an unpublished Shopify theme, and roll back

1. **Online Store → Themes →** on the live theme choose **… → Duplicate**. Rename the copy "BBC Studio – review". Never edit the live theme.
2. On the copy: **… → Edit code**. Upload into **Assets**: `baller-belt-studio.js`, `baller-belt-studio.css`, `bbc-orbit.js`, `shopify/assets/bbc-shopify-cart.js`. Add `shopify/sections/baller-belt-studio.liquid` to **Sections**, `shopify/snippets/bbc-cart-line-design.liquid` to **Snippets**, and `shopify/templates/product.baller-belt.json` to **Templates**.
3. **Content → Files:** upload the seven `bbc-*.webp` renders (template references `shopify://shop_images/bbc-*.webp`).
4. Use a **draft/test product** (not a live one) with Size × Embroidery variants, and set its template to `product.baller-belt`.
5. In the theme's cart item loop, add `{% render 'bbc-cart-line-design', item: item %}`.
6. **Customize** the copy → open the test product → set palettes, thread codes, sizing, policy, ship window. Use **Preview** / share the preview link. Don't publish.
7. Test with Shopify's test payments on a development store, or stop before payment.
8. **Roll back:** delete the copy (or just never publish it). The live theme is untouched. Delete the test product and the uploaded files if wanted.

## 10. Render prompts for missing views (no image generator was available here)

Use the brief's master direction (geometry master = supplied assembled belt) and change only what's listed:

- **On-uniform (homepage "On the field"):** "…same belt geometry, stitch spacing and hardware, worn through the loops of plain light-gray baseball pants, front three-quarter from belt height, tip to the player's left of the buckle, number area blank, no logos, no team marks, no face, seamless pale stone background, same neutral softbox. Landscape 3:2."
- **Unfastened hardware view:** "…buckle and tongue end only, unfastened, laid flat, full hinged clamp assembly and single prong visible, one keeper, no tongue passing through. Same light and background."
- **Campaign image (never a proof of an order):** "…one belt, same geometry, embellished with a stitched '07' on the tip in ivory thread, low dramatic raking softbox, deep warm shadow. No words, logos or props."

Placeholder blocks in the demo are labeled "On-uniform render needed" until an approved render exists.

## 11. References

I couldn't open the Nokona, Pioneer, 44 Pro, ballerbeltco.com or brand.utk.edu pages from this environment (network-restricted). The visual identity and copy here are original and copy nothing from those sites. Tennessee Orange #FF8200 is used as given in the brief.

## 12. Privacy and analytics

Player text, logos and file names never go to analytics or URLs. The analytics stub (`bbc-store.js`) only fires with consent, sends events once (`builder_start`), and allowlists non-personal fields (step, count, leather, finish, quantity, rows, method). Share files contain no size and leave out the inside message unless the player opts in. Logos are never put in share files.
