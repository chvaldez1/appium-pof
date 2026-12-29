# Showpass iOS simulator builds

Use a signed ARM64 simulator `.app` on an Apple Silicon Mac. Git ignores app bundles. For a new laptop, start with the packaged Beta build or follow the source build recipe below. See the [new Mac setup](../README.md#set-up-a-new-mac) for the test harness dependencies.

## Download the packaged Beta app

The packaged Showpass Beta 3.7.7 (195) build is an internal release asset. You need access to `showpass/showpass-test-automation` and an authenticated GitHub CLI for the commands below. With Homebrew, install the CLI using `brew install gh`. Use `gh auth login` to sign in if needed. [Showpass simulator fixture release](https://github.com/showpass/showpass-test-automation/releases/tag/ios-simulator-fixture-3.7.7-195-8094a26c).

Run from the test repo root with the default Beta app path empty. If you already have a compatible build at a different path, set `BETA_APP_PATH` and continue to installation.

```bash
(
  set -e
  fixture_dir=$(mktemp -d "${TMPDIR:-/tmp}/showpass-beta.XXXXXX")
  fixture_name=Showpass-Beta-Simulator-3.7.7-195-8094a26c-recaptcha-18.10.0
  fixture_sha=3b9ce6565f67848de28bfafb1211e8d344adc3dd65baffa24684c03e397dcf28
  gh release download ios-simulator-fixture-3.7.7-195-8094a26c \
    --repo showpass/showpass-test-automation --pattern "$fixture_name.zip" --dir "$fixture_dir"
  printf '%s  %s\n' "$fixture_sha" "$fixture_dir/$fixture_name.zip" | shasum -a 256 --check
  ditto -x -k "$fixture_dir/$fixture_name.zip" "$fixture_dir/extracted"
  codesign --verify --deep --strict "$fixture_dir/extracted/$fixture_name.app"
  ditto "$fixture_dir/extracted/$fixture_name.app" apps/Showpass-Beta-Simulator.app
)
```

## Install the Beta app

Use the pinned Node version and set `IOS_UDID` in `.env.local` to the selected simulator. The install command boots the simulator, installs the app, opens Simulator or Device Hub, and launches Showpass.

```sh
nvm use
APP_ENV=beta npm run app:check
APP_ENV=beta npm run app:install
APP_ENV=beta npm run app:check -- --installed
```

## Build Beta from frontend source

This recipe produces a compatible 3.7.7 (195) simulator app from frontend revision `3fba4224` with native reCAPTCHA `18.10.0-beta01`. Use the release ZIP for the packaged `8094a26c` build with stable reCAPTCHA `18.10.0`. The local build recipe was verified on Apple Silicon with Xcode 27.2.

For the source build, install Python 3 and Ruby 3.3 or later with Bundler. Use `nvm`, Corepack, and the Node and pnpm versions pinned by the frontend checkout. Ensure you have access to `showpass-frontend` and its mobile Beta configuration. `bundle install` installs the mobile Ruby dependencies, including CocoaPods. Run the steps in one shell so the exported paths remain available.

### 1. Read the expected build version

From the Appium repository root:

```sh
export APPIUM_ROOT="$PWD"
export MOBILE_VERSION_NUMBER="$(node -p "require('./config/app-build.json').iosBeta.version")"
export MOBILE_BUILD_NUMBER="$(node -p "require('./config/app-build.json').iosBeta.build")"
```

`config/app-build.json` states the expected Beta version and build. Change it when testing a different release and record the frontend commit you built. Record the reCAPTCHA version and the state of `enable_mobile_captcha` when verifying sign-in.

### 2. Install frontend dependencies

This command creates a separate checkout for the build. The recipe updates the Beta version locally and generates native files there.

```sh
git clone https://github.com/showpass/showpass-frontend.git ../showpass-frontend-simulator
export FRONTEND_ROOT="$(cd ../showpass-frontend-simulator && pwd)"
cd "$FRONTEND_ROOT"
export FRONTEND_REVISION=3fba4224d33396ff193c9377c8a07e03a845bba4
git switch --detach "$FRONTEND_REVISION"
git rev-parse --short HEAD
nvm install
nvm use
corepack enable
pnpm install --frozen-lockfile
cd packages/mobile
bundle install
cd "$FRONTEND_ROOT"
```

### 3. Prepare the mobile build

Set the Beta version and build in the disposable checkout and prepare the bundled JavaScript and iOS dependencies.

```sh
node <<'JS'
const fs = require('node:fs');
const path = 'packages/mobile/keys.beta.json';
const keys = JSON.parse(fs.readFileSync(path, 'utf8'));
keys.public.VERSION_NUMBER = process.env.MOBILE_VERSION_NUMBER;
keys.public.BUILD_NUMBER = process.env.MOBILE_BUILD_NUMBER;
fs.writeFileSync(path, `${JSON.stringify(keys, null, 2)}\n`);
JS
SKIP_POD_INSTALL=1 SENTRY_DISABLE_AUTO_UPLOAD=true SENTRY_DISABLE_NATIVE_DEBUG_UPLOAD=true pnpm mobile:build:beta
python3 "$APPIUM_ROOT/scripts/ios-simulator/prepare-recaptcha.py" "$FRONTEND_ROOT" --source-commit "$FRONTEND_REVISION"
cd packages/mobile
(
  cd ios
  KEYSFILE=packages/mobile/keys.beta.json node ../../../node_modules/react-native-keys/keysIOS.js
)
```

The Python step applies the native SDK update in the disposable checkout. It verifies the checksums of Google's source and binary archives, pins both native pods, and checks every resolved pod version against the frontend lockfile. Run it after the normal Beta dependency preparation.

### 4. Compile and sign the simulator app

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
  ARCHS=arm64 ONLY_ACTIVE_ARCH=YES IPHONEOS_DEPLOYMENT_TARGET=16.0 build
export BUILT_APP="$PWD/fastlane/releases/ios/beta-build/Build/Products/Beta-iphonesimulator/mobile.app"
```

Use these signing and build settings only for the simulator. The frontend's `pnpm fastlane:ios:sim:beta` lane failed on Xcode 27 because generated Pods targets declared deployment versions below the SDK minimum.

### 5. Copy and verify the build

After `xcodebuild` succeeds, return to the test checkout. Copy to an unused bundle path and set `BETA_APP_PATH` if the default path already contains a build you want to keep.

```sh
cd "$APPIUM_ROOT"
nvm use
ditto "$BUILT_APP" apps/Showpass-Beta-Simulator.app
codesign --verify --deep --strict apps/Showpass-Beta-Simulator.app
APP_ENV=beta npm run app:check
```

Continue to [install the Beta app](#install-the-beta-app). Keep the app installed for future runs of the same build.

## Showpass Local

Showpass Local uses the frontend's iOS Development scheme with display name `Showpass Local` and bundle ID `com.showpass.swift.beta` by default. Use a separate simulator for Local. For a Local run, start Docker's local Showpass proxy and its dependencies, then run these commands in separate terminals from their respective checkouts.

| Checkout            | Command                      |
| ------------------- | ---------------------------- |
| `web-app`           | `python manage.py runserver` |
| `showpass-frontend` | `pnpm next:start`            |

Showpass Local sends API and WebView traffic to `https://localhost.showpass.com/`. Docker's nginx forwards requests to Django on port 8000 and Next.js on port 3000. On the new Mac, use the mkcert root that signed the proxy's certificate. With the Local simulator booted and `IOS_UDID` set in the shell, add the root to that simulator.

```sh
xcrun simctl keychain "$IOS_UDID" add-root-cert "$(mkcert -CAROOT)/rootCA.pem"
```

Place a compatible Local build at `apps/Showpass-Local-Default-ID.app` or set `LOCAL_APP_PATH` in `.env.local` to its path. Run from the test repository. The bundled JavaScript lets it launch without Metro.

```sh
nvm use
APP_ENV=local npm run app:install
APP_ENV=local npm run app:open
```

## Debugging the app

To open the installed Beta app yourself, choose `IOS_UDID` in `.env.local`, then run from the Appium repository root:

```sh
npm run app:open
```

This opens the phone window and launches the installed app without rebuilding or starting a test.

To inspect a native crash, open `packages/mobile/ios/mobile.xcworkspace` from the frontend checkout in Xcode, select the same simulator, and choose **Debug → Attach to Process → mobile** while Showpass Beta is running. The executable is `mobile`; its bundle ID is `com.showpass.swift.beta`.

For React Native JavaScript changes and Metro tools, use the [frontend mobile development guide](https://github.com/showpass/showpass-frontend/blob/develop/packages/mobile/README.md). Use the Beta simulator app to reproduce Beta-only behavior.
