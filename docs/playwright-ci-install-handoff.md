# Verify that GitHub Actions can install Showpass Beta on an iOS simulator

In this `showpass-playwright` session, set up and run one GitHub Actions job that installs the exact local Showpass Beta build specified below on an iPhone simulator. Stop once CI verifies the installed bundle ID, version, and build number. App launch, sign-in, and Appium are out of scope.

## 1. Check the existing CI setup

Open `.github/workflows/playwright-electron.yml`. Use its `macos-26` runner and its pattern for downloading a private GitHub Release asset, checking its SHA-256, and extracting it with `ditto`. Create a separate workflow for the iOS install check.

## 2. Get the simulator build into CI

Package this exact local `.app` on the Mac that holds it. The ZIP preserves the top-level app directory and executable permissions.

```sh
APP_PATH="/Users/christianvaldez/Documents/personal/appium-pof/apps/Showpass-Beta-Simulator-3.7.7-195-8094a26c-recaptcha-18.10.0.app"
PACKAGE_DIR="$(mktemp -d)"
ZIP_PATH="$PACKAGE_DIR/${APP_PATH##*/}.zip"
ditto -c -k --sequesterRsrc --keepParent "$APP_PATH" "$ZIP_PATH"
shasum -a 256 "$ZIP_PATH"
```

Make this ZIP available to CI using the same private GitHub Release asset convention as the Electron workflow. Record the release tag, ZIP filename, and SHA-256. If the local path is inaccessible from your session, continue preparing the workflow and request a ZIP packaged from this exact bundle. If release access is missing, report the access needed to run the job.

## 3. Add a manually triggered workflow

Create `.github/workflows/ios-simulator-install.yml` with `workflow_dispatch` and required inputs for `release_tag`, `asset_name`, and `asset_sha256`. Use an ARM64 macOS runner and start with `macos-26`. Give the job read access to repository contents for the Release download.

## 4. Download and check the app on the runner

Download the ZIP with `gh release download`, verify it with `shasum -a 256 --check`, and extract it with `ditto -x -k`. Resolve the path to the extracted `.app`. Read its `CFBundleExecutable` from `Info.plist` and check that the executable is ARM64 and built for iOS Simulator. `file` and `xcrun vtool -show-build` can verify those two properties.

## 5. Boot a fresh simulator and verify the install

Log `xcodebuild -version` and list available runtimes with `xcrun simctl list runtimes`. Choose an available iOS runtime and compatible iPhone device type. Create a fresh simulator with `xcrun simctl create` and use the returned UDID as `IOS_UDID`.

```sh
xcrun simctl boot "$IOS_UDID"
xcrun simctl bootstatus "$IOS_UDID" -b
xcrun simctl install "$IOS_UDID" "$APP_PATH"
xcrun simctl get_app_container "$IOS_UDID" com.showpass.swift.beta app
```

Read the `Info.plist` from the installed app path returned by the final command. Log these values and fail the job if any differ.

| Installed field              | Expected value            |
| ---------------------------- | ------------------------- |
| `CFBundleIdentifier`         | `com.showpass.swift.beta` |
| `CFBundleShortVersionString` | `3.7.7`                   |
| `CFBundleVersion`            | `195`                     |

## 6. Run it and report the result

Once the workflow is available to dispatch, run it with the release tag, ZIP filename, and SHA-256. Wait for CI to finish. Share the workflow path, run link, simulator runtime, and the three installed values. If you’re blocked from dispatching or the job fails, report the exact prerequisite or failing step. [GitHub’s manual workflow documentation](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
