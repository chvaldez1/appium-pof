# Detox iOS setup

Use the [shared test commands and environment settings](../README.md). The [test guide](../docs/testing.md) covers the required accounts and purchase inputs.

Install the repo's pinned dependencies from its root.

```sh
npm ci
npm ci --prefix detox --ignore-scripts
```

For a simulator run, install AppleSimulatorUtils and prepare the Detox framework cache for the active Xcode. [Detox environment setup](https://wix.github.io/Detox/docs/introduction/environment-setup/) and [framework cache](https://wix.github.io/Detox/docs/cli/build-framework-cache/).

```sh
./detox/node_modules/.bin/detox build-framework-cache
```

Detox uses the selected signed simulator bundle. The purchase cases read the embedded page and use Detox's secure WebView accessibility API for the Stripe iframe fields. [Detox secure WebView actions](https://wix.github.io/Detox/docs/api/webviews/#assecured).
