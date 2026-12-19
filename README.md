# Baller Belt Co. — storefront and Belt Studio (demo)

A mobile-first storefront and custom-belt builder for Baller Belt Co., built on the supplied AI renders and 360° model.

**Run it locally**

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765/index.html. Add `?nowebgl` to see the no-3D fallback.

**Run the acceptance test** (with the server running):

```bash
node tests/acceptance.js
```

Everything store-specific (sizes, prices, codes, variant IDs) is **demo data** in `assets/bbc-config.js`. Cart and checkout are simulated. See **[docs/HANDOFF.md](docs/HANDOFF.md)** for what's real, the merchant inputs still needed, the Shopify files and how to preview them on an unpublished theme.
