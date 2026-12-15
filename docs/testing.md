# Running the iOS scenarios

Use the [command table and environment setup](../README.md). Run one simulator test at a time.

## Native sign-in and Dashboard

Set `SHOWPASS_CUSTOMER_EMAIL` and `SHOWPASS_CUSTOMER_PASSWORD` for native sign-in. The test signs into the buyer Account and checks for **Personal info**.

Set `SHOWPASS_ORGANIZER_EMAIL` and `SHOWPASS_ORGANIZER_PASSWORD` for Dashboard navigation. Use `SHOWPASS_ORGANIZATION_NAME` if your organization differs from the Beta fixture. The test opens Check in, Point of sale, Manage events, Event stats, Employees, My stats, Guestlist, and Product stats. Each destination check starts at the Dashboard.

For Beta, the shared launcher can read literal buyer and Organizer fixtures from a local `showpass-playwright` checkout. Set `PLAYWRIGHT_REPO_PATH` if needed. For Local, supply accounts for your own database in `.env.local` or the shell and follow the [Local server setup](../apps/README.md#showpass-local).

## Public purchases

Both checkout cases open the configured [Beta event](../test-data/beta/single-day-events.ts), select one Adult ticket, verify the price, and use the approved Stripe test card. They verify the saved order, charge details, and issued ticket after one submission.

- **Guest** uses a generated email when you provide `PUBLIC_GUEST_EMAIL_BASE`, or it can use the existing Beta customer fixture. Supply `PUBLIC_GUEST_NAME` and `PUBLIC_GUEST_PHONE` when using your own values. An explicit `PUBLIC_GUEST_EMAIL` must be unused for purchases.
- **Signed in** defaults to the Playwright `customerForSystemGatewayPaymentIntent` fixture in both Appium and Detox. Set both `PUBLIC_CUSTOMER_EMAIL` and `PUBLIC_CUSTOMER_PASSWORD` to use a different Beta buyer with a complete name and phone number. Each purchase requires a buyer with no prior orders, which the test checks before payment.
- Both cases sign in as the Organizer through the Beta API to verify orders for the event venue. Keep credentials in the ignored `.env.local` or CI secrets.

The test commands reuse the installed app. Run `npm run app:install` to install or update the selected build. Start each purchase with an empty basket. To explicitly clear app state, set `RESET_APP=1`. Detox resets iOS state by reinstalling the installed build.

Set `DRY_RUN=1` before any purchase command to prepare checkout and stop before payment.

## Organizer Point of sale

Run `npm run test:organizer:pos` for Appium or `npm run test:detox:organizer:pos` for Detox against the installed Beta app. Both search **Point of sale → Tickets** for **Comic Con**, add one **Adult** ticket, and use the same Stripe test card and generated customer details as public guest checkout. A payment run checks the app's confirmation, the $25.46 order recorded by Mobile Point of Sale, and the issued ticket.

Prefix either command with `DRY_RUN=1` to stop at **Process order**. The Detox case signs out first if needed and submits the Organizer credentials. If iOS shows **Save Password?**, choose **Not Now** while the test waits for the organization row.

Both dry runs passed on Showpass Beta 3.7.7 (195) on iOS 27 with `RESET_APP=0`. Appium used an existing Organizer session. Detox signed in from a signed-out state and used Appium once to dismiss the iOS **Save Password?** prompt during the run. Both verified one Adult ticket, the $25.46 total, and a tappable **Process order** button after Stripe card entry. Neither run submitted payment.

Both runners subsequently completed separate Beta test payments on the same build. Each verified the app confirmation, a $25.46 Mobile Point of Sale order for venue 1547, and one issued Comic Con Adult ticket. Appium reused the Organizer session. Detox used a fresh Organizer sign-in with Appium assistance for the iOS password prompt.

## iPad Point of sale

Select an iPad simulator with `IOS_UDID` and run `APP_ENV=beta npm run test:organizer:pos:ipad`. Appium searches for **Comic Con**, adds one **Adult** ticket, and enters a unique buyer email. It selects **None** for ticket and receipt delivery, chooses the $30 Cash preset, and submits **Checkout** once. It checks the app confirmation, verifies the saved cash total and venue, and checks that the ticket was issued.

The full purchase passed on the iPad Pro 13-inch (M5) simulator on iPadOS 26.3.1 using Showpass Beta 3.7.7 (195), a retained Organizer session, and **Purchaser info** enabled. It verified a $20.00 cash order and one issued ticket. Use `npm run recover:pos` with the printed run tag if you need to check an uncertain payment.

## Order recovery

If a purchase outcome is uncertain, use the printed run tag to verify the saved order before another attempt.

```sh
npm run recover:public -- appium-<timestamp>
npm run recover:pos -- appium-<timestamp>
```

Both runners save recovery data under `artifacts/ios-app/purchase/runs/<run-tag>/`. A recovery command reads the saved order and issued ticket. It never submits payment. Managed Appium output is filtered, and Detox command traces and screenshots are disabled for these runs.

Appium and Detox both passed guest checkout on Showpass Beta 3.7.7 (195) on iOS 27. Each passing run matched the app confirmation to a $25.46 test-mode order and verified one issued Adult ticket. The passing Appium run reused the installed app with `RESET_APP=0`.
