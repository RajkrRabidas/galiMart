# Backend

## Persistent authentication sessions

OTP verification issues a 15-minute JWT access token and a 30-day rotating
refresh token. Refresh credentials are stored as SHA-256 hashes in MongoDB
(`RefreshSession` records); the refresh endpoint rotates each credential and
revokes active sessions if a previously rotated token is reused. The existing
`POST /api/auth/refresh-token` route remains available, and
`POST /api/auth/refresh` is an alias.

Web clients receive the refresh token only as an HttpOnly cookie. Production
cookies are Secure and SameSite=None for the configured cross-origin
deployments; set `AUTH_COOKIE_SAME_SITE` to override this when appropriate.
Cookie-based refresh and logout requests must have an allowed Origin. Configure
the production API origins in `Backend/config/authOrigins.js` when deploying
another frontend origin.

Capacitor clients identify themselves with `X-Client-Platform: capacitor`.
Their refresh token is returned only to that client path and stored with
Android Keystore-backed secure storage; do not replace this with browser
localStorage. Install/sync the Capacitor plugin and rebuild the native app
after frontend dependency changes. Access tokens remain in memory and refresh
automatically through the shared Axios client.

The legacy Redis-backed refresh token format is accepted once and migrated to a
MongoDB session when possible. Users with an expired legacy token must complete
OTP login again.

## Google Play review login

For Play Console app access or local testing, use a dedicated account with
sample data. To let the account sign in without receiving an SMS, configure
these variables on the backend deployment:

```env
PLAY_REVIEW_MODE=true
PLAY_REVIEW_PHONE=<dedicated customer phone number>
PLAY_REVIEW_OTP=<six-digit reviewer code>
```

Give the same phone number and code to the reviewer in Play Console under **App
access**. Do not put the code in frontend code, source control, or public
documentation.

The configured code is accepted only for login to the exact configured phone
number, for any account role. It is not available for registration or other
phone numbers. Normal users continue to receive SMS OTPs. Keep the configured
account limited to testing/review data and disable `PLAY_REVIEW_MODE` when this
login is no longer needed. When disabled, the three variables are ignored.

The backend rejects an enabled configuration unless the phone normalizes to a
10-digit number and the code contains exactly six digits.

If normal login returns `SMS_PROVIDER_PAYMENT_REQUIRED`, the SMS provider has
rejected delivery for billing or balance reasons. Resolve that in the SMS
provider account; retrying the login or changing app code cannot restore SMS
credits. The failed OTP is discarded, and the normal OTP cooldown remains in
effect. Do not log or share full Axios errors because they may include the SMS
API key, phone number, and OTP.

## Seller category listings

Sellers create listings through `POST /api/items/new-menu` with listing images
and JSON `categoryData`. The server loads the authenticated seller's shop and
uses its stored `shopType`; client-supplied shop types and verification flags
are ignored. The shop must be approved and verified to create drafts or publish.
`GET /api/items/my-listings` returns the authenticated seller's products,
restaurant menu items, and services (including drafts). Drafts can be published
with `PATCH /api/items/publish/:id`, which repeats the server-side verification
checks. Public shop listing responses omit drafts.

Product and restaurant menu documents retain the existing `MenuItem` fields
used by cart and order flows, with category fields grouped in `categoryData`.
Services use a separate `ServiceListing` collection so service pricing and
availability are not modeled as stock inventory.

Before deploying variant-aware carts to a database that already has cart data,
run `npm run migrate:cart-variants` from `Backend` with its normal `MONGO_URI`
configured. This replaces only the legacy unique cart index (user/shop/item)
with the variant-aware index; run it once before deploying the new backend.

Medicine shops must submit their retail drug licence type, number, issuing
state/union territory, expiry, registered pharmacist number, and licence
document through `PUT /api/shops/medicine-compliance`. An admin must review and
approve the submission through
`PATCH /api/admin/shops/:shopId/medicine-compliance` before medicine listings
can be created or published. The server checks that the licence has not expired
when listings are created, published, publicly fetched, and ordered. This
workflow is a platform verification gate, not a substitute for checking current
state-specific requirements or obtaining professional regulatory advice.
Schedule X and unclassified drugs are intentionally excluded until their
licence and dispensing controls are implemented. Schedule H/H1 items must be
marked prescription-required; checkout blocks those items until prescription
verification is available.

## Payout details encryption

The backend requires `PAYMENT_DETAILS_ENCRYPTION_KEY` to encrypt shop and rider
payout details. Generate a 32-byte key (64 hexadecimal characters) with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

In Railway, open the backend service's **Variables** settings, add
`PAYMENT_DETAILS_ENCRYPTION_KEY` with the generated value, and redeploy. Keep
the key private, do not put it in frontend variables or source control, and
keep the same key across redeployments; replacing it makes previously stored
payout details impossible to decrypt. Use a separate generated key for each
environment.

## Manual seller withdrawals

Sellers can request withdrawals from their available balance (paid, delivered
orders only), after saving payout details. A request reserves its amount and
only one request per shop can be open at a time. Admins approve or reject
requests; after an offline bank/UPI transfer, an admin records its transfer
reference to mark it paid. Request account details are encrypted and snapshotted
so changing the seller's saved account does not alter an existing request.

Before enabling withdrawals, reconcile any seller transfers made manually
before this feature was deployed. Those historical transfers were not recorded
as payout requests and cannot be inferred automatically. A settled order is
excluded from the available balance.
