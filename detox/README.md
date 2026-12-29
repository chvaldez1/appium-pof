# Detox iOS setup

Complete the [new Mac setup](../README.md#set-up-a-new-mac) first. Detox uses the same `.env.local`, signed app, and selected simulator as Appium.

From the repository root, install the pinned Detox dependencies without running their install scripts.

```sh
npm ci --prefix detox --ignore-scripts
```

For simulator runs, install AppleSimulatorUtils with Homebrew and build the Detox framework cache for the active Xcode. Repeat the cache command after switching Xcode versions. [Detox environment setup](https://wix.github.io/Detox/docs/introduction/environment-setup/) · [Framework cache](https://wix.github.io/Detox/docs/cli/build-framework-cache/).

```sh
brew tap wix/brew
brew install applesimutils
./detox/node_modules/.bin/detox build-framework-cache
```

Run `npm run test:detox:login` with a Beta QA buyer, or choose another [scenario command](../README.md#run-a-scenario). The public purchase cases use Detox's secure WebView actions to type into Stripe iframe fields. See the [account and purchase requirements](../docs/testing.md) and [Detox secure WebView actions](https://wix.github.io/Detox/docs/api/webviews/#assecured).
