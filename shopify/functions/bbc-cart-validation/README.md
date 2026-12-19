# bbc-cart-validation (proposed Shopify Function — NOT deployed, NOT tested)

Server-side check that a personalized belt's **Embroidery variant tier** matches its **line item properties**,
so browser arithmetic or edited properties can never change the price.

Shopify Functions (Cart and Checkout Validation API) run inside a custom app. Creating the app, deploying,
and activating the validation in **Settings → Checkout** requires the merchant's Partner/Dev account.

Rule enforced per cart line that has a `_design` attribute:

1. Count spots = text spots whose normalized value is non-empty + logo spots.
2. Variant's `Embroidery` option must equal that count (0–6), otherwise block checkout with
   "Embroidery for this belt doesn't match its price. Please edit the belt."
3. Tip text must be 1–2 digits; other texts within their length limits (configured by the maker).
4. Logo spots must carry an `_artwork_id`.

Files: `src/run.graphql` (input query) and `src/run.js` (logic). Scaffold the extension with
`shopify app generate extension --template cart_checkout_validation --flavor vanilla-js` and replace these two files.
