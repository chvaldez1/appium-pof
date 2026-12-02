# Running the four iOS scenarios

Use the [command table and environment setup](../README.md). Run one simulator test at a time.

## Native sign-in and Dashboard

Set `SHOWPASS_CUSTOMER_EMAIL` and `SHOWPASS_CUSTOMER_PASSWORD` for native sign-in. The test signs into the buyer Account and checks for **Personal info**.

Set `SHOWPASS_ORGANIZER_EMAIL` and `SHOWPASS_ORGANIZER_PASSWORD` for Dashboard navigation. Use `SHOWPASS_ORGANIZATION_NAME` if your organization differs from the Beta fixture. The test opens Check in, Point of sale, Manage events, Event stats, Employees, My stats, Guestlist, and Product stats. Each destination check starts at the Dashboard.

For Beta, the shared launcher can read literal buyer and Organizer fixtures from a local `showpass-playwright` checkout. Set `PLAYWRIGHT_REPO_PATH` if needed. For Local, supply accounts for your own database in `.env.local` or the shell and follow the [Local server setup](../apps/README.md#showpass-local).

## Public purchases

Both checkout cases open the configured [Beta event](../test-data/beta/single-day-events.ts), select one Adult ticket, verify the price, and use the approved Stripe test card. They verify the saved order, charge details, and issued ticket after one submission.

- **Guest** uses a generated email when you provide `PUBLIC_GUEST_EMAIL_BASE`, or it can use the existing Beta customer fixture. Supply `PUBLIC_GUEST_NAME` and `PUBLIC_GUEST_PHONE` when using your own values. An explicit `PUBLIC_GUEST_EMAIL` must be unused for purchases.
- **Signed in** uses `PUBLIC_CUSTOMER_EMAIL` and `PUBLIC_CUSTOMER_PASSWORD`. Provide an unused Beta buyer account with a complete name and phone number for each purchase. The test signs in during checkout and checks for existing orders before payment.
- Both cases use Organizer credentials to read orders. Keep credentials in the ignored `.env.local` or CI secrets.

Set `DRY_RUN=1` before either purchase command to prepare checkout and stop before payment. The launcher selects `RESET_APP=1` by default for purchases. Use a dedicated simulator with an empty basket.

## Order recovery

If a purchase outcome is uncertain, use the printed run tag to verify the saved order before another attempt.

```sh
npm run recover:public -- appium-<timestamp>
```

Both runners save recovery data under `artifacts/ios-app/purchase/runs/<run-tag>/`. A recovery command reads the saved order and issued ticket. It never submits payment. Managed Appium output is filtered, and Detox command traces and screenshots are disabled for these runs.

The four-case suites have only been checked statically. Older simulator results were for earlier tests and builds.
