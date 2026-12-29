# iOS simulator CI handoff for showpass-test-automation

The first CI milestone is to install Showpass Beta on a fresh iPhone simulator and verify the installed app identity. The linked pilot prepared a manual `ios-simulator-install.yml` sample that reports the ARM64 runner, Xcode version, and available runtimes. CI installation remains unverified in that handoff. App launch, sign-in, and mobile E2E runs are later milestones.

## Packaged simulator fixture

| Field             | Value                                                              |
| ----------------- | ------------------------------------------------------------------ |
| GitHub repository | `showpass/showpass-test-automation`                                |
| Release tag       | `ios-simulator-fixture-3.7.7-195-8094a26c`                         |
| ZIP               | `Showpass-Beta-Simulator-3.7.7-195-8094a26c-recaptcha-18.10.0.zip` |
| SHA-256           | `3b9ce6565f67848de28bfafb1211e8d344adc3dd65baffa24684c03e397dcf28` |
| Frontend commit   | `8094a26c37e1060aada2f0252bb98ae1e6d4e53e`                         |
| Build tools       | Xcode 27.3 (27C47), ARM64 iOS Simulator SDK 27.3                   |
| Native reCAPTCHA  | 18.10.0                                                            |

The release handoff recorded the uploaded ZIP and verified its digest. Local validation also verified extraction, signature, and the ARM64 simulator executable. [Internal release](https://github.com/showpass/showpass-test-automation/releases/tag/ios-simulator-fixture-3.7.7-195-8094a26c) · [Download and install on a Mac](../apps/README.md#download-the-packaged-beta-app).

## CI install checklist

1. Use a manually triggered job on `macos-26`. Follow the private Release download pattern in the destination repo's `.github/workflows/playwright-electron.yml`. Give the download step read access to repository contents.
2. Download the named ZIP with `gh release download`, verify its SHA-256 with `shasum -a 256 --check`, and extract it with `ditto -x -k`. Check the app with `codesign --verify --deep --strict`. Use `CFBundleExecutable` from the extracted `Info.plist` to locate the executable, and check it with `file` and `xcrun vtool -arch arm64 -show-build`.
3. Report `xcodebuild -version` and `xcrun simctl list runtimes`. Create a fresh simulator for an available iOS runtime using `xcrun simctl create`. Use its returned UDID as `IOS_UDID` and the extracted bundle path as `APP_PATH`.
4. Install the app and read the installed bundle path. Check the three keys in its `Info.plist` with `/usr/libexec/PlistBuddy`.

   ```sh
   xcrun simctl boot "$IOS_UDID"
   xcrun simctl bootstatus "$IOS_UDID" -b
   xcrun simctl install "$IOS_UDID" "$APP_PATH"
   xcrun simctl get_app_container "$IOS_UDID" com.showpass.swift.beta app
   ```

   | Installed field              | Expected value            |
   | ---------------------------- | ------------------------- |
   | `CFBundleIdentifier`         | `com.showpass.swift.beta` |
   | `CFBundleShortVersionString` | `3.7.7`                   |
   | `CFBundleVersion`            | `195`                     |

5. Fail the job if any installed value differs. Record the workflow path, run link, simulator runtime, and installed identity. [GitHub manual workflow dispatch](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

## Integrate the mobile harness

The standalone checkout uses npm lockfiles and runs lint, type checks, offline unit tests, and discovery in its `Mobile QA` workflow. The destination repo uses pnpm. When integrating, add the mobile dependencies and scripts to the destination's pnpm setup and bring over the offline checks. The simulator install pilot only needs macOS tools and GitHub release access.

Use CI secrets or local environment settings for QA credentials. Keep app bundles, personal simulator IDs, local fixtures, and purchase run artifacts outside source control. See the [scenario setup and recorded local results](testing.md).
