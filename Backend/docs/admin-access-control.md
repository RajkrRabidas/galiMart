# Admin access control

Admin authorization is enforced by the API, not only by the dashboard:

- `view` can read admin records.
- `manage` can perform routine operational changes. Existing admin documents without an access level are treated as `manage`.
- `sensitive` can perform financial or other protected actions, after a fresh OTP.
- `isPlatformOwner` is a separate, manually provisioned flag. It cannot be assigned or removed through the admin API.

Provision the platform owner directly in MongoDB after confirming the account:

```javascript
db.users.updateOne(
  { phone: "normalized-phone-number" },
  {
    $set: {
      role: "admin",
      isPlatformOwner: true,
      adminAccessLevel: "sensitive"
    }
  }
)
```

Use the collection name configured for the `User` model if it differs from `users`. Keep the owner account limited and protected with an active phone number. The owner can assign `view`, `manage`, or `sensitive` to other admin accounts; each change requires a reason, a fresh OTP, and an audit record.

Sensitive-action OTPs use the existing SMS provider and its rate limiting. The resulting authorization is tied to the authenticated admin, expires after five minutes, and can authorize only one request. Protected payout actions and payout-detail reveals require both the `sensitive` tier and this OTP. Verification document access requires `manage` plus a fresh OTP and is recorded in the activity log.

For production, configure Redis and the existing SMS provider. The in-memory Redis fallback is intended only for local development and does not provide durable, cross-process OTP or replay state.
