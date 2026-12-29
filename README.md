# Showpass iOS test automation

This proof of concept tests buyer checkout, sign-in, and the Organizer Dashboard on iPhone simulators using Appium and Detox. Appium also covers iPad cash Point of sale.

## Set up a new Mac

1. Use an Apple Silicon Mac with Git, Xcode, and an iOS simulator runtime. Check Xcode with `xcodebuild -version` and `xcrun simctl list runtimes`. Install the pinned Node version from the repository root using [nvm](https://github.com/nvm-sh/nvm).

   ```sh
   nvm install
   nvm use
   npm ci
   ```

2. [Download the signed Beta simulator build](apps/README.md#download-the-packaged-beta-app) or [build a compatible Beta app from source](apps/README.md#build-beta-from-frontend-source). The download needs GitHub access. Building also needs the frontend checkout, its pinned Node and pnpm versions, Python 3, and Ruby with Bundler.
3. Copy the settings template on a fresh clone and list available simulators. Set `IOS_UDID` in `.env.local` to the new Mac's iPhone simulator. Keep only the selected simulator booted.

   ```sh
   cp .env.example .env.local
   xcrun simctl list devices available
   ```

4. Check the saved bundle, then install and open it. `app:install` opens Simulator or Device Hub. Use `npm run app:check -- --installed` to check the installed copy or `npm run app:open` to reopen it.

   ```sh
   npm run app:check
   npm run app:install
   ```

5. To try Appium, set `SHOWPASS_CUSTOMER_EMAIL` and `SHOWPASS_CUSTOMER_PASSWORD` for a Beta QA buyer and run `npm run test:login`. It checks that the buyer can sign in and open **Personal info**. Appium and its XCUITest driver are pinned in `package.json`. If Appium reports a missing driver, check `npm exec -- appium driver list --installed` from the root. An `APPIUM_HOME` override can make Appium look outside the repo for drivers. For Detox's extra tools, see the [Detox setup](detox/README.md).

## Run a scenario

Run these commands from the repository root, one simulator test at a time. Purchase commands submit a Beta test-mode payment by default. Start with `npm run test:public:dry-run` to prepare a guest checkout without submitting, or prefix another purchase command with `DRY_RUN=1`. See the [accounts and recovery guide](docs/testing.md).

| Scenario                     | Appium                            | Detox                              |
| ---------------------------- | --------------------------------- | ---------------------------------- |
| Guest ticket purchase        | `npm run test:public:guest`       | `npm run test:detox:public:guest`  |
| Signed-in ticket purchase    | `npm run test:public:login`       | `npm run test:detox:public:login`  |
| Native buyer sign-in         | `npm run test:login`              | `npm run test:detox:login`         |
| Organizer Dashboard          | `npm run test:dashboard`          | `npm run test:detox:dashboard`     |
| iPhone Point of sale by card | `npm run test:organizer:pos`      | `npm run test:detox:organizer:pos` |
| iPad Point of sale by cash   | `npm run test:organizer:pos:ipad` | —                                  |

## Choose an environment

Set `APP_ENV=beta` or `APP_ENV=local`. Beta is the default, and shell and CI settings take precedence over `.env.local`. Purchase scenarios and recovery are Beta only. The default Beta and Local builds share a bundle ID, so use separate simulators for them.

| Environment | Default simulator bundle             | Site and API                      |
| ----------- | ------------------------------------ | --------------------------------- |
| Beta        | `apps/Showpass-Beta-Simulator.app`   | `https://beta.showpass.com/`      |
| Local       | `apps/Showpass-Local-Default-ID.app` | `https://localhost.showpass.com/` |

Use `BETA_APP_PATH` or `LOCAL_APP_PATH` to override the bundle path. For Local sign-in or Dashboard navigation, see the [Local server setup](apps/README.md#showpass-local).

## Check changes without a simulator

After `npm ci`, run the same checks as the [Mobile QA workflow](.github/workflows/appium.yml).

```sh
npm ci --prefix detox --ignore-scripts
npm run check
npm run typecheck:detox
npm run test:detox:discovery
```

`npm run check` runs lint, formatting, the Appium type check and unit tests, and Appium spec discovery. The Detox commands check its JavaScript types and list its specs. These checks need no iOS runtime, Showpass credentials, or payment.

## Find your way around

- `appium/tests/` has runnable WebdriverIO specs and offline unit tests. `appium/src/` has page objects, flows, and runner support. Register new E2E specs in `config/specs.ts`.
- `detox/tests/` has runnable Jest specs. `detox/support/` has its native and WebView actions.
- `scripts/run-ios-test.ts` selects the scenario and runner and resolves the accounts each needs.
- `config/` and `test-data/` hold runtime settings and shared fixtures. `support/purchase/` handles payment submission, order verification, and recovery for both runners.

See [AGENTS.md](AGENTS.md) for code boundaries and purchase safeguards. The [CI handoff](docs/playwright-ci-install-handoff.md) records the simulator ZIP and what remains to verify in `showpass-test-automation`.
