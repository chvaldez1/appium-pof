# Showpass Appium QA

TypeScript and WebdriverIO tests for the Showpass iPhone app and Safari against Local and Beta. Appium starts automatically for each run. Build a simulator `.app` from `showpass-frontend` or supply a compatible build.

## First iPhone run

This path gets a new reviewer from clone to a **read-only launch test**. The source-build recipe was verified on an Apple Silicon Mac with Xcode 27 and an iPhone simulator runtime. You need [nvm](https://github.com/nvm-sh/nvm); building the app also needs Ruby 3.3+ with Bundler and access to the mobile Beta configuration.

1. **Install this repository and Appium's iPhone driver.**

   ```sh
   git clone https://github.com/chvaldez1/appium-pof.git
   cd appium-pof
   export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
   . "$NVM_DIR/nvm.sh"
   nvm install
   nvm use
   npm ci
   npx appium driver install xcuitest
   ```

   The driver installation is one-time per QA machine. Skip it if `npx appium driver list --installed` already shows `xcuitest`.

2. **Get the Showpass Beta simulator app.** Follow the [source-build guide](apps/README.md) to create `apps/Showpass-Beta-Simulator.app`. If you already have a compatible simulator `.app`, copy it to that path with `ditto "/path/to/Showpass-Beta-Simulator.app" apps/Showpass-Beta-Simulator.app`. Device/TestFlight `.ipa` files cannot run in a simulator. The expected bundle ID and version live in [config/app-build.json](config/app-build.json).

3. **Choose your simulator once.** Run `xcrun simctl list devices available`, pick an iPhone, then copy the local settings template:

   ```sh
   cp .env.example .env.local
   ```

   Edit `IOS_UDID` in `.env.local` to the UUID beside that iPhone. Tests and app commands load this ignored file automatically. Keep `REUSE_INSTALLED_APP=1` to reuse the installed build. Change the UUID there to switch devices; an explicit shell value takes precedence.

   ```sh
   npm run app:check
   npm run app:install
   npm run app:check -- --installed
   ```

   The first check reads the `.app` you built; the second verifies the installed app. `app:install` boots the selected simulator, installs the build, and opens the phone window. Later, use `npm run app:open` to launch it without reinstalling. The viewer opens **Simulator** with older Xcode or **Device Hub** with Xcode 27+. On macOS before 26, expect Simulator. On macOS 27+ with Xcode 27, expect Device Hub. macOS 26 can have either, so the script checks the selected Xcode rather than guessing from macOS. [Apple introduced Device Hub with Xcode 27.](https://developer.apple.com/videos/play/wwdc2026/260/) You can watch the phone there while Appium runs.

4. **Run one test.**

   ```sh
   npm run test:launch
   ```

   Wait for the terminal to report **1 passing**. This test brings Showpass Beta to the foreground and checks that Explore appears. It does not log in, buy, or scan. Results are in `artifacts/ios-app/junit/`. Appium starts and stops with the command; you do not need a separate server. The app remains installed, so later runs need only `npm run test:launch`.

To check **Account → Login**, run `npm run test:login`. It opens the login screen and checks for the email field. Tested simulator builds exited before the form appeared; the test reports that exit explicitly. Check the reported error before classifying a new failure. `appium/src/screens/native/ios/auth/login.ts` holds selectors and actions and is not a runnable test. See the [test catalog](appium/tests/README.md) for guest checkout, Organizer, Safari, and other commands.

## Choose Local or Beta

`APP_ENV` selects the app build, site and API URLs, and event fixtures. It defaults to `beta`. Use `IOS_UDID` to select the simulator for that run. The default Local and Beta builds share a bundle ID, so use a separate simulator for each environment.

| `APP_ENV` | iOS app        | Site and API                      | Event fixtures                                    |
| --------- | -------------- | --------------------------------- | ------------------------------------------------- |
| `beta`    | Showpass Beta  | `https://beta.showpass.com/`      | [Beta event](test-data/beta/single-day-events.ts) |
| `local`   | Showpass Local | `https://localhost.showpass.com/` | `test-data/local/fixtures.json`                   |

Copy [the example](test-data/local/fixtures.example.json) to `test-data/local/fixtures.json` and fill in an event from your local database for WebView and checkout discovery checks. Git ignores that file. Use [local setup](docs/local-setup.md#choose-an-environment) for build paths and launch commands. Payment and order recovery commands use Beta test mode.

## Current proof

- On October 22, 2026, all eight Organizer navigation checks passed on iOS 26.3 with the unmodified frontend build 3.7.3 (185), after the operator disabled the CAPTCHA switch. The timing follow-up reduced test execution from 93.2 to 52.0 seconds with the same eight checks and restarts. These runs reused an authenticated session; fresh login was not independently established. The coding review's WebView and checkout changes have passed local checks and still need device verification.
- The Beta launch check passed on iOS 27, 26, and 18 simulators on October 4, 2026.
- Guest preparation was previously verified on iOS 18.6. Select your own current simulator through the ignored `.env.local`; do not copy a private device UUID into source.
- The freshly rebuilt 3.7.2 (180) app passed guest checkout preparation on iOS 18.6. One $25.46 Adult purchase was completed and its saved Mobile order, charge, and issued ticket were verified. The original run exposed an incorrect website-source assertion; that assertion was corrected and the same order was recovered without another payment. The full payment spec was not resubmitted after that correction.
- Mobile Safari passed on iOS 18.6; the event WebView passed on iOS 18.6 and 27.0. On this Mac, iOS 26 event loading is blocked by a WebKit crash; see the test catalog for evidence.
- Earlier simulator builds exited on Employee Login. The later Organizer navigation pass does not establish fresh-login coverage or prove ticket scanning and mobile Point of sale purchases.
- Hosted Safari and app-purchase CI runs are still to be verified.

## Where to look

- [Appium coding standards](docs/appium-coding-standards.md) explains good tests across XCUITest, UiAutomator2, and Safari, with examples and review findings.

- `appium/tests/native/`, `appium/tests/hybrid/`, and `appium/tests/mobile-web/` contain runnable E2E specs. `appium/tests/unit/` contains device-free unit tests.
- `appium/src/screens/native/ios/` contains iPhone page objects; `appium/src/screens/webviews/` contains embedded web page objects. `appium/src/flows/buyer/ios/` and `appium/src/flows/organizer/ios/` coordinate those journeys.
- `appium/src/api/` handles backend reads; `appium/src/flows/purchase/` verifies orders and tickets; `appium/src/data/` contains typed fixtures and generated guest inputs.
- `appium/src/support/` contains context, input, permission, selector, device, and artifact helpers. `appium/src/setup/` contains session hooks.
- `config/wdio.*.conf.ts` holds shared and platform runner options. Root `wdio.conf.ts` is the entry point. `config/specs.ts` registers Appium specs, and `config/environments.ts` defines the Local and Beta profiles.
- `test-data/` holds shared environment fixtures. `detox/` is reserved for Detox.
- [Architecture](docs/architecture.md), [local setup](docs/local-setup.md), and [testing conventions](docs/testing-conventions.md) explain the framework.
- The [Appium test catalog](appium/tests/README.md) lists current test commands and purchase recovery.
- [apps/README.md](apps/README.md) holds the full Beta simulator build and debugging details.

Run `npm run check` before sharing code changes; it checks lint, formatting, types, unit tests, and WebdriverIO spec discovery without launching the app.

Use import aliases instead of climbing folders:

```ts
import { iosLoginPage } from '@screens/native/ios/auth/login.ts';
import { timeoutMs } from '@config/test-settings.ts';
import { contextId } from '@support/contexts/context-id.ts';
```

Aliases are defined in `tsconfig.json` and resolved by the TypeScript/tsx runtime used by the scripts and WebdriverIO.
