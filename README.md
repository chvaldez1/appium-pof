# Showpass mobile QA proof of concept

Five iPhone scenarios run in both Appium and Detox. Appium also covers a full iPad cash purchase.

| Scenario                                | Appium                            | Detox                              |
| --------------------------------------- | --------------------------------- | ---------------------------------- |
| Public ticket purchase as a guest       | `npm run test:public:guest`       | `npm run test:detox:public:guest`  |
| Public ticket purchase after signing in | `npm run test:public:login`       | `npm run test:detox:public:login`  |
| Native buyer sign-in                    | `npm run test:login`              | `npm run test:detox:login`         |
| Organizer Dashboard navigation          | `npm run test:dashboard`          | `npm run test:detox:dashboard`     |
| Organizer Point of sale ticket purchase | `npm run test:organizer:pos`      | `npm run test:detox:organizer:pos` |
| iPad Point of sale cash purchase        | `npm run test:organizer:pos:ipad` | —                                  |

The purchase commands submit a Beta test-mode payment. The [test guide](docs/testing.md) covers accounts, dry runs, and order recovery.

## First iPhone run

1. Use an Apple Silicon Mac with Xcode and an iOS Simulator runtime. Install the pinned Node version from `.nvmrc` and run `npm ci`.
2. Add a compatible signed simulator `.app`. The [build guide](apps/README.md) covers both builds, signing, and the Local server setup.
3. Copy [.env.example](.env.example) to `.env.local` if you need a local config. Set `IOS_UDID` to your iPhone simulator from `xcrun simctl list devices available`.
4. Run `npm run app:check` to verify the saved bundle and `npm run app:install` to install and open it. Use `npm run app:open` to reopen the installed app.
5. Install Appium's XCUITest driver once with `npx appium driver install xcuitest` if it is absent from `npx appium driver list --installed`. For Detox, see the [Detox setup](detox/README.md).

## Choose an environment

`APP_ENV` defaults to `beta`. Shell and CI values take precedence over `.env.local`.

| Profile | Default simulator bundle             | Site and API                      |
| ------- | ------------------------------------ | --------------------------------- |
| Beta    | `apps/Showpass-Beta-Simulator.app`   | `https://beta.showpass.com/`      |
| Local   | `apps/Showpass-Local-Default-ID.app` | `https://localhost.showpass.com/` |

Use `BETA_APP_PATH` or `LOCAL_APP_PATH` to point at an existing bundle elsewhere. Select the correct `IOS_UDID` when switching profiles. The builds share a bundle ID, so keep them on separate simulators.

## Static checks

Run these commands after installing the root dependencies.

```sh
npm ci --prefix detox --ignore-scripts
npm run lint
npm run format:check
npm run typecheck
npm run typecheck:detox
npm run test:discovery
npm run test:detox:discovery
```

The checks cover both spec inventories without starting a simulator, app server, or purchase. Appium's offline unit tests are available separately via `npm run test:unit`.

## Repository layout

- `appium/` holds WebdriverIO specs, page objects, flows, and unit tests.
- `detox/` holds the Jest specs, iOS setup, and Detox-specific UI actions.
- `config/` and `test-data/` hold settings and fixtures shared across runners.
- `support/purchase/` owns the shared checkout steps, Beta order verification, and recovery artifacts.

See [AGENTS.md](AGENTS.md) for code boundaries and purchase guardrails.
