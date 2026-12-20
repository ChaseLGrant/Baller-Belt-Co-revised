# Baller Belt Co. — Handoff

**Status:** working demo storefront, plus the Belt Studio fitted into your real theme (Prestige 8.3.0, exported 19 Dec 2026) as an **upload-ready, unpublished copy**: `dist/baller-belt-co-theme-with-studio-v2.zip`. **Nothing was published. No live product, app or order was touched, and no money was spent.**
The demo (`index.html`) still runs on labeled demo data in `assets/bbc-config.js`, now updated with facts from your theme (delivery times, no-cancellation policy, sizes 26–36).

## 0. Your theme: what I found and what I changed

**Found in the export (left exactly as it was):**
- **Prestige 8.3.0** (Maestrooo). Your logo, fonts, colors, menus and all other pages are unchanged.
- **Kickflip (MyCustomizer)**, the older version that runs through theme files (`*.mczr.liquid`, `templates/product.mczr*.liquid`, and a cart script rendered in `sections/main-cart.liquid`). Not touched. Kickflip sets its own prices, so the studio's $5-per-spot pricing can't run through it. The studio uses its own product instead (see section 5).
- **Upload-Lift** (image uploads on the team-belt page), **Shopify Forms** and **Inbox** app embeds. Not touched.
- `product.custom-baller-belt` has a "CUSTOMIZE MY BELT" button, with buy buttons and the variant picker turned off. `product.custom-team-belt` has Upload-Lift and per-size (26–36) quantity and jersey-number fields.
- Your FAQ says: ships worldwide; **10–14 business days, 14–21 overseas**; "high-quality pure leather from Italy"; embroidery on **3 areas (front, side, inner back)**; custom orders **can't be canceled**. The studio's default ship window and policy text use these words.
- The homepage testimonials read like template sample text (court, slam dunk, metallic studs, fashion designer). **Check them.** If they aren't from real customers, remove them before launch. The studio shows no reviews.

**Added (20 new files; none of them replace an existing file):**
```
sections/baller-belt-studio.liquid     The studio as a theme section. Everything is editable in Customize.
templates/product.belt-studio.json     Product page: studio + your existing custom-belt FAQ (copied word for word) + related products
snippets/bbc-cart-edit-link.liquid     "Edit design" link under a studio belt in the cart (only the cart line key goes in the URL)
assets/baller-belt-studio.js / .css    The studio
assets/bbc-orbit.js                    360° viewer (Three.js, MIT), loaded only when needed
assets/bbc-shopify-cart.js             Adds to cart with Shopify's cart API and opens Prestige's own cart drawer
assets/bbc-{navy,royal,carolina,red,black,white}.webp (+ -768 sizes), bbc-gold.webp
```
**Edited (3 small, marked "Baller Belt Co."):**
- `snippets/line-item.liquid`: one line that shows the Edit design link (only for belts that have a studio design).
- `snippets/product-card.liquid` and `snippets/product-card-horizontal.liquid`: quick buy is turned off for products that use the `belt-studio` template, because a belt needs a design first.

**How the studio decides whether it can sell:**
- It reads the product's **Size** option for the size buttons, and an **Embroidery** option with values `0`–`6` for pricing. The base price is the variant with Embroidery `0`.
- If either option is missing, the studio still works as a designer, but Add to Cart explains that online checkout isn't set up yet and adds nothing.
- It also refuses to add if a variant's price isn't base + $5 × spots, if the size is sold out, or if a thread has no supplier code. This way the customer never pays a different amount than the studio shows.
- **Spots:** your FAQ lists 3 embroidery areas and the studio has 6. In Customize, "Turn off spots" hides any you don't offer (for example `opposite,backLeft,backRight`), and those spots can't be priced or ordered.

## 1. What is real, demo, or still needs integration

| Area | State |
|---|---|
| AI renders (6 leathers + gold reference), 360° model, studio interactions | **Real** — taken unchanged from the supplied preview |
| 24 leather and 24 thread swatches,  per spot (0–6 → $0–$30) | **Real** values from the brief |
| Hero-as-builder, 4 steps, fit, proof, reset with undo, refresh-safe draft | **Working** in the demo |
| Team logo (PNG/JPEG check, decode, transparent-padding trim, replace/remove, 6 placements) | **Working**; file stays on the device (IndexedDB) |
| Cart, checkout, team quote | **Simulated** (localStorage). Checkout is disabled |
| Ship window (10–14 / 14–21 business days), no-cancellation policy, team sizes 26–36 | **From your store's FAQ and team page** (theme export) |
| In your theme: sizes, base price and variants | **Read live** from the product's Size and Embroidery options |
| Sizing method, thread/leather supplier codes, single-belt size range | **Still needed** (demo placeholders) |
| Base belt price | **Unknown — not invented**. Comes from your Embroidery `0` variant once you create it |
| Enforced tier pricing, private artwork storage, revocable share links | **Need Shopify + an app/backend** (`theme/` handles tier pricing in the browser; the server check is in `shopify/functions/`) |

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
theme/                          Your Prestige theme. Commit b2db274 is the untouched export; later commits add the studio (section 0)
dist/baller-belt-co-theme-with-studio-v2.zip   theme/ zipped, ready for Online Store → Themes → Add theme → Upload zip file
shopify/functions/bbc-cart-validation/       Proposed server-side tier check (Shopify Function). Not deployed; unit-checked (tests/validation-function.js)
tests/acceptance.js             Automated acceptance test for the demo (the brief's script). See section 8
tests/render-theme-section.js   Renders the theme section with a sample product (liquidjs). See section 8
tests/theme-integration.js      Runs the rendered section against a fake Shopify cart. See section 8
tests/validation-function.js    Unit checks for the proposed server-side check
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

None yet. Your export holds theme files only, not products, so no real variant IDs are known. The studio reads them live from whichever product uses the `belt-studio` template.
**Product to create (as a draft):** one product with options **Size** (26, 28, 30, 32, 34, 36, or your verified range) × **Embroidery** (`0`, `1`, … `6`). Each variant price = your base price + $5 × the Embroidery value (6 sizes × 7 = 42 variants). Set its theme template to `belt-studio`. Leather, buckle, text, thread and logo travel as readable line item properties, plus a hidden `_design` record used by Edit design and the server check.

## 6. Merchant inputs still needed before launch

1. Whether the studio should replace Kickflip for single belts, or run beside it at first. (Right now Kickflip is untouched and the studio needs its own draft product.)
2. Verified base price(s) and whether embroidery is charged through variants or an existing app.
3. The single-belt size range (team sizes are 26–36), how to measure, and any between-sizes rule.
4. Confirm the FAQ's delivery times and no-cancellation policy still apply to studio belts (they're the defaults now).
5. Supplier codes for every leather and thread you'll sell; physical samples to approve colors.
6. Maker's embroidery limits: characters, fonts, max length per spot per size, hole and buckle clearances.
7. Which of the six spots you actually offer. Your FAQ says three (front, side, inner back). Turn the rest off in Customize → Turn off spots.
8. A private artwork upload path before logo orders can be bought. Upload-Lift is on your store, but I couldn't confirm it offers private storage or an API the studio can call.
9. Real reviews (the homepage testimonials look like sample text), and confirmation of the "pure leather from Italy" claim before the studio repeats it.
10. Team pricing, if any (the demo routes teams to a quote file and invents no discount).

## 7. Unconfirmed details (concept-only)

Hardware geometry and buckle size, hole pattern and count, tip shape, keeper construction, edge finish, the four "built the same" facts, all character limits, the athletic block font, team leather colors, every supplier code, and how well the generated team colors match real leather. **Don't promise exact color matching across screens or for unsampled materials.**

## 8. Test results (Chromium headless — actual runs)

**Theme integration: 24 passed, 0 failed** (`tests/theme-integration.js`). The section was rendered from your theme's Liquid with a sample product (`tests/render-theme-section.js`) and run against a fake Shopify cart. It is not a real store, so Shopify's own Liquid engine, the real Prestige drawer and checkout were **not** tested.
- Sizes come from the Size option, base price from the Embroidery `0` variant.
- Size 32 + "24" on the tip adds the 32 / 1-spot variant. No price is sent from the browser. The maker sees "24 — thread (code)". Prestige is asked to re-render its cart drawer and receives the `cart:change` event that opens it.
- Edit design reopens the saved belt, saves the change as one line (old line removed by key), and cleans up the URL.
- A sold-out size, and a product without Size/Embroidery options, both show a message and add nothing.
- Switched-off spots are hidden and can't reach the design or price. (This found a bug: they only hid after a refresh. Fixed.)
- No script errors.

**Server-side check: 14 passed, 0 failed** (`tests/validation-function.js`). It blocks a 1-spot price with 2 spots designed, hand-added text on a 0-spot belt, an embroidered belt without a design, changed spelling, over-length text, and logos without stored artwork.

**Theme Check** (Shopify's linter) reports **0 problems in the added or edited files**. The 27 warnings it gives are all in the theme's original files.

**Demo storefront (tests/acceptance.js):**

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

1. **Online Store → Themes → Add theme → Upload zip file**, choose `dist/baller-belt-co-theme-with-studio-v2.zip`. Shopify adds it as an **unpublished** theme. Your live theme keeps running.
2. **Products → Add product:** create the belt from section 5 and leave it as a **Draft**. Leave **Theme template** on Default for now: Shopify only lists templates from the *live* theme, so `belt-studio` appears there only after this copy is published. Until then, the copy shows the studio through `?view=belt-studio`, which the theme editor and the Edit design link both use.
3. On the uploaded theme, click **Customize**, choose **Products → belt-studio** in the top dropdown, set your draft belt as the preview product, and select the **Belt Studio** section. Fill in **Thread supplier codes** (Name|CODE, one per line; every thread you sell needs one), check sizes, ship window and policy, and turn off any spots you don't offer.
4. Click the **eye/Preview** button and try it on your phone: build a belt, add to cart, open the cart drawer, click **Edit design**, and change it. Stop before paying, or use Shopify's test payments.
5. **Don't publish** until you've approved it. After publishing, set the belt's **Theme template** to `belt-studio` so its normal link shows the studio. Publishing later switches every visitor to this copy, so first check that the copy's other pages still match your live theme (theme settings changed after 19 Dec 2026 aren't in this zip).
6. **Roll back:** delete the uploaded theme, or simply never publish it. Delete the draft product if you want. The live theme, Kickflip and Upload-Lift were never changed.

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
