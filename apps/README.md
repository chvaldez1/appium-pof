# Showpass apps for an iPhone simulator

This guide creates `apps/Showpass-Beta-Simulator.app` from frontend source. Simulator apps are ignored by Git, so a fresh clone does not contain one. Start with the [repository setup](../README.md#first-iphone-run), then follow these steps if you do not already have a Beta simulator `.app`. This is not the TestFlight binary.

Use an Apple Silicon Mac with Xcode, an iOS simulator runtime, [nvm](https://github.com/nvm-sh/nvm), Ruby 3.3+ with Bundler, and access to the mobile Beta configuration in `showpass-frontend`. Keep these build commands in one terminal so exported paths remain available.

## Install and run an already-built app

### QA commands on Beta

The QA commands use **Showpass Beta**, bundle ID `com.showpass.swift.beta`. The Beta scheme sets both the API and embedded site to `https://beta.showpass.com/`. Use `IOS_UDID` to choose an iPhone or iPad simulator.

```sh
nvm use
npm run app:qa:install
npm run test:qa:login
```

`test:qa:login` uses the Beta buyer fixture from the Playwright checkout and verifies **Personal info** on the authenticated Account screen. `test:qa:login-screen` opens the email field from a signed-out session. `test:qa:pos` installs the same Beta build, uses the Beta organizer fixture for a fresh login when needed, opens **Point of sale**, and checks for **Tickets**. Set `PLAYWRIGHT_REPO_PATH` if your Playwright checkout is in a different location from the repository default.

### Showpass Beta

Once the matching app is at `apps/Showpass-Beta-Simulator.app`, run these commands from this repository root:

```sh
nvm use
npm run app:install
REUSE_INSTALLED_APP=1 npm run test:organizer:navigation
```

The commands use `IOS_UDID` from your ignored `.env.local`. To run organizer POS on an iPad, set the device for that run with `IOS_UDID=<your-ipad-simulator-udid> npm run test:qa:pos`.

The WebKit investigation used a 3.7.7 (195) simulator build from frontend commit `b73f94c397d22c75a7c6267b15b456c587b33880`. On the iOS 26.3 simulator, Google reCAPTCHA iOS SDK 18.9.1 crashed when Login opened. Updating the native SDK to 18.10.0-beta01 let the buyer sign in with Beta’s `enable_mobile_captcha` switch on. That prerelease dependency was specific to the investigation build.

The December 1, 2026 Beta and Local simulator builds use frontend commit `3fba4224d33396ff193c9377c8a07e03a845bba4`, Xcode 27.2, and the repo's locked native reCAPTCHA 18.9.1. The earlier Beta binary is archived at `apps/Showpass-Beta-Simulator-3.7.7-195-webkit-baseline.app`.

### Showpass Local

Showpass Local uses the frontend's iOS Development scheme with display name `Showpass Local` and the default bundle ID `com.showpass.swift.beta`. Use a separate simulator for Showpass Local so it can stay installed alongside Showpass Beta. For a Local run, start Docker's local Showpass proxy and its dependencies, then run these commands in separate terminals from their respective checkouts.

| Checkout            | Command                      |
| ------------------- | ---------------------------- |
| `web-app`           | `python manage.py runserver` |
| `showpass-frontend` | `pnpm next:start`            |

Showpass Local sends API and WebView traffic to `https://localhost.showpass.com/`. Docker's nginx forwards requests to Django on port 8000 and Next.js on port 3000. For a new simulator, add the existing mkcert root that signed the proxy's certificate while that simulator is booted.

```sh
xcrun simctl keychain "$IOS_UDID" add-root-cert "$(mkcert -CAROOT)/rootCA.pem"
```

Place the compatible Local build at `apps/Showpass-Local-Default-ID.app` or set `LOCAL_APP_PATH` in `.env.local` to its existing path. Run from this repository.

```sh
nvm use
npm run app:local:install
npm run app:local:open
```

These commands select `APP_ENV=local` and use `IOS_UDID` from `.env.local` or the shell. The bundled JavaScript lets this build launch without Metro.

## 1. Set the build version

From the Appium repository root:

```sh
export APPIUM_ROOT="$PWD"
export MOBILE_VERSION_NUMBER="$(node -p "require('./config/app-build.json').iosBeta.version")"
export MOBILE_BUILD_NUMBER="$(node -p "require('./config/app-build.json').iosBeta.build")"
```

`config/app-build.json` states the expected local Beta version and build. Change it only when testing a different release, and record the frontend commit you build. Matching numbers do not make a source build identical to TestFlight.

## 2. Build from a fresh frontend checkout

Use a separate, clean frontend checkout. The build sets the Beta version locally and generates native files. The source ref below is the revision used for this simulator build.

```sh
git clone --branch develop https://github.com/showpass/showpass-frontend.git ../showpass-frontend
export FRONTEND_ROOT="${FRONTEND_ROOT:-$(cd ../showpass-frontend && pwd)}"
cd "$FRONTEND_ROOT"
git switch --detach b73f94c397d22c75a7c6267b15b456c587b33880
git rev-parse --short HEAD
nvm install
nvm use
corepack enable
pnpm install --frozen-lockfile
cd packages/mobile
bundle install
cd "$FRONTEND_ROOT"
```

Set the version/build from the Appium configuration in this disposable frontend checkout, then prepare the Beta JavaScript and iOS dependencies:

```sh
node <<'JS'
const fs = require('node:fs');
const path = 'packages/mobile/keys.beta.json';
const keys = JSON.parse(fs.readFileSync(path, 'utf8'));
keys.public.VERSION_NUMBER = process.env.MOBILE_VERSION_NUMBER;
keys.public.BUILD_NUMBER = process.env.MOBILE_BUILD_NUMBER;
fs.writeFileSync(path, `${JSON.stringify(keys, null, 2)}\n`);
JS
SENTRY_DISABLE_AUTO_UPLOAD=true SENTRY_DISABLE_NATIVE_DEBUG_UPLOAD=true pnpm mobile:build:beta
python3 "$APPIUM_ROOT/scripts/ios-simulator/prepare-recaptcha.py" "$FRONTEND_ROOT"
cd packages/mobile
```

The Python step applies the native SDK update in the disposable checkout. It verifies the checksums of Google's source and binary archives, pins both native pods, and checks every resolved pod version against the frontend lockfile. Run it after the normal Beta dependency preparation.

Compile a self-contained Beta simulator app. Keep Xcode signing **enabled** so the executable embeds its Keychain entitlements. The explicit deployment target avoids Xcode 27 failures seen with the frontend's standard Fastlane simulator lane. The small patch below changes a **generated** Pods script. If the generated script differs, inspect it before continuing.

```sh
python3 - <<'PY'
from pathlib import Path
p = Path('ios/Pods/Target Support Files/Pods-mobile/Pods-mobile-frameworks.sh')
s = p.read_text()
old = 'lipo -remove "$arch" -output "$binary" "$binary"'
new = 'temp_binary="${binary}.lipo-temp"\n      lipo -remove "$arch" -output "$temp_binary" "$binary"\n      mv -f "$temp_binary" "$binary"'
if old in s:
    p.write_text(s.replace(old, new))
elif new not in s:
    raise SystemExit('Generated Pods script changed; inspect it before building.')
PY
SITE_URL=https://beta.showpass.com/ SHOWPASS_API_URL=https://beta.showpass.com/ \
  SENTRY_DISABLE_AUTO_UPLOAD=true SENTRY_DISABLE_NATIVE_DEBUG_UPLOAD=true xcodebuild \
  -workspace ios/mobile.xcworkspace -scheme Beta -configuration Beta \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath fastlane/releases/ios/beta-build \
  -jobs 2 \
  ARCHS=arm64 ONLY_ACTIVE_ARCH=YES IPHONEOS_DEPLOYMENT_TARGET=16.0 \
  CODE_SIGNING_ALLOWED=YES CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=- build
export BUILT_APP="$PWD/fastlane/releases/ios/beta-build/Build/Products/Beta-iphonesimulator/mobile.app"
```

This direct build was verified on Apple Silicon with Xcode 27. It is for a simulator only; do not use it for a device archive or store upload. The frontend's `pnpm fastlane:ios:sim:beta` is the intended long-term lane, but it failed on Xcode 27 because generated Pods targets declared deployment versions below the SDK minimum.

## 3. Copy the simulator app into this repository

After `xcodebuild` succeeds, return to the Appium checkout and save the output under the standard ignored path:

```sh
cd "$APPIUM_ROOT"
nvm use
ditto "$BUILT_APP" apps/Showpass-Beta-Simulator.app
codesign --verify --deep --strict apps/Showpass-Beta-Simulator.app
```

Continue at [install and run the first test](../README.md#first-iphone-run). Keep the app installed for later runs; rebuilding is only needed when the binary changes.

## Debugging the app

To open the installed Beta app yourself, choose `IOS_UDID` in `.env.local`, then run from the Appium repository root:

```sh
npm run app:open
```

This opens the phone window and launches the installed app without rebuilding or starting a test.

To inspect a native crash, open `packages/mobile/ios/mobile.xcworkspace` from the frontend checkout in Xcode, select the same simulator, and choose **Debug → Attach to Process → mobile** while Showpass Beta is running. The executable is `mobile`; its bundle ID is `com.showpass.swift.beta`.

For React Native JavaScript changes and Metro tools, use the [frontend mobile development guide](https://github.com/showpass/showpass-frontend/blob/develop/packages/mobile/README.md). Use the Beta simulator app to reproduce Beta-only behavior.
