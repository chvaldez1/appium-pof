# Accounts, checkout, and recovery

Use the [scenario commands and environment setup](../README.md). Each run verifies the app already installed on the selected simulator. Use `npm run app:install` when changing builds. Set `RESET_APP=1` to request a fresh app state. Detox clears state by reinstalling from the configured simulator bundle.

## Supply test accounts

Set these values in the ignored `.env.local` or inject them from CI secrets. Shell values take precedence over `.env.local`.

- **Native buyer sign-in** uses `SHOWPASS_CUSTOMER_EMAIL` and `SHOWPASS_CUSTOMER_PASSWORD`.
- **Organizer Dashboard and all purchases** use `SHOWPASS_ORGANIZER_EMAIL` and `SHOWPASS_ORGANIZER_PASSWORD`. Set `SHOWPASS_ORGANIZATION_NAME` if the organization has a different name. Purchase verification requires Organizer access to the event venue.
- **Guest checkout and Point of sale** use `PUBLIC_GUEST_EMAIL_BASE`, `PUBLIC_GUEST_NAME`, and `PUBLIC_GUEST_PHONE`. An unused `PUBLIC_GUEST_EMAIL` can replace the email base. The launcher adds the run tag to the base address to generate a unique email.
- **Signed-in checkout** uses `PUBLIC_CUSTOMER_EMAIL` and `PUBLIC_CUSTOMER_PASSWORD` for a Beta buyer with a complete name and phone number.

For Beta, you can set `PLAYWRIGHT_REPO_PATH` to an existing local Playwright checkout. The launcher reads the `customerForSystemGatewayPaymentIntent` and `organizationForSystemGatewayPaymentIntent` fixtures when their environment values are absent. It reads fixture values without executing Playwright code. For Local, supply accounts from your own database. See the [Local server setup](../apps/README.md#showpass-local).

## Run a purchase

Start with an empty basket and use a buyer email with no orders at the test venue. The runner checks for existing orders before it prepares checkout, including in a dry run.

- **Public guest or signed-in checkout** adds one Adult ticket for the configured Beta event, checks the amount, and enters the approved Stripe test card. The runner submits once and matches the app confirmation to the saved test-mode order and one issued Adult ticket. See the [Beta event fixture](../test-data/beta/single-day-events.ts).
- **iPhone Point of sale** searches **Point of sale → Tickets** for **Comic Con**, adds one **Adult** ticket, and checks the $25.46 card total. It verifies a Mobile Point of Sale order and one issued ticket.
- **iPad Point of sale** runs on an iPad simulator with **Purchaser info** enabled. Appium adds the same ticket, sets ticket and receipt delivery to **None**, and selects the $30 Cash preset. It submits **Checkout** once, verifies the saved cash total, and checks the issued ticket.

Set `DRY_RUN=1` to stop before payment. For iPhone Point of sale, the dry run stops at **Process order**. If iOS shows **Save Password?** during Detox Organizer sign-in, choose **Not Now** while the test waits for the organization row.

## Recover an uncertain order

Replace the example tag below with the exact run tag printed by either runner. Run recovery before considering another payment attempt.

```sh
npm run recover:public -- appium-1798559388000
npm run recover:pos -- appium-1798559388000
```

Use `recover:pos` for both iPhone card and iPad cash Point of sale. Recovery reads the saved order and issued ticket without submitting payment. Both runners write a marker before submitting payment under `artifacts/ios-app/purchase/runs/<run-tag>/` by default. Keep this directory private. It can contain the buyer email and order identifiers. Managed Appium output is filtered. Detox command logging and automatic artifacts are disabled in the run configuration.

## Recorded Beta results

The local validation of the packaged Showpass Beta 3.7.7 (195) build at frontend revision `8094a26c` recorded four passes across the 11 Appium and Detox scenarios. The reCAPTCHA switch state was unrecorded for that validation. See the [CI handoff for the build identity](playwright-ci-install-handoff.md).

- Appium native sign-in passed on iOS 26.3.1. Both runners completed guest checkout on iOS 27.0. Appium completed the iPad cash purchase on iPadOS 26.3.1. Each completed order had a verified issued ticket.
- Signed-in checkout remained unresolved in both runners around native sign-in and the return to checkout. Detox native sign-in timed out waiting for **Personal info**.
- Dashboard navigation remained unresolved at **Manage events** in Appium and **Check in** in Detox. Both scenarios attempt all eight [Dashboard destinations](../test-data/organizer-navigation.ts).
- Appium iPhone Point of sale attempted one submission and recovery found no verified order. Detox iPhone Point of sale stopped before checkout at organization selection. Earlier iPhone Point of sale runs on Beta 3.7.7 (195) had verified $25.46 orders and issued tickets in both runners.
