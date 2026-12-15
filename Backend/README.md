# Backend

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
