# Meta Pixel, Conversions API and GA4

The ad agency's brief (2026-12-03) asks for the Meta Pixel with standard events, the Conversions API (CAPI) with deduplication, order outcomes sent to Meta, UTMs and GA4. Owner decisions: AddToCart fires on the Add to cart button (not on picking a pack); ConfirmedOrder and Delivered are sent automatically when staff change an order's status in the admin, with Refused and Fake added as cancel reasons; Meta Pixel + CAPI + GA4 are built into the code (no Google Tag Manager).

## Phase 1: pixel and browser events (this change)

- Pixel ID from `META_PIXEL_ID` (digits; default `1173194785171233`, IBADA's dataset; `off` disables). The layout renders the loader on every storefront page in both languages; Meta's script is loaded by our own code, so no inline script is needed and the nonce-based CSP keeps working. A `<noscript>` image covers browsers without JavaScript.
- Events (value and currency USD on each, content_ids = bundle IDs, content_type `product`):
  - PageView on the first load and on every client-side page change.
  - ViewContent when a product page opens (the selected pack).
  - AddToCart when a pack is added to the cart (with quantity and value).
  - InitiateCheckout when the checkout page has priced the cart (value, num_items, content_ids), with an event ID kept for CAPI.
  - Purchase on the thank-you page, once per order (sessionStorage guard), with the order total, num_items, content_ids and event ID `order-<number>`.
- CSP: `https://connect.facebook.net` in script-src; `https://www.facebook.com` in img-src and connect-src.
- Privacy policy (EN/AR): the site uses the Meta Pixel to measure ads.

## Phase 2: Conversions API and order outcomes (next)

- Secret `META_CAPI_TOKEN` (pasted into Vercel by the owner), optional `META_TEST_EVENT_CODE`.
- Orders store `_fbp`, `_fbc`, the client IP and user agent, and the UTMs from the landing URL.
- Server sends InitiateCheckout and Purchase with the same event IDs as the browser; user data: hashed phone (E.164), hashed first name, country `lb`, fbp, fbc, IP, user agent.
- Admin status change to Confirmed sends `ConfirmedOrder`; to Delivered sends `Delivered`. Cancel reasons Refused / Fake / Other are recorded. Sending never blocks or fails the status change.

## Phase 3: GA4

- `GA4_MEASUREMENT_ID`; gtag loaded the same way; same events mapped to GA4 ecommerce events; CSP for Google's hosts.
