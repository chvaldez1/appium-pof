import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertIosAppBuild, expectedIosAppBuild } from '@config/ios-app-build.ts';
import iosBuilds from '@config/app-build.json' with { type: 'json' };

void test('accepts the configured iOS app identity, version and build', () => {
  assert.doesNotThrow(() => assertIosAppBuild(expectedIosAppBuild));
});

void test('rejects a different app with the same version and build', () => {
  const otherBundleId =
    expectedIosAppBuild.bundleId === iosBuilds.iosBeta.bundleId
      ? iosBuilds.iosSimulatorQa.bundleId
      : iosBuilds.iosBeta.bundleId;
  assert.throws(() => assertIosAppBuild({ ...expectedIosAppBuild, bundleId: otherBundleId }), /mismatch/);
});

void test('rejects a previous build before any test starts', () => {
  assert.throws(
    () => assertIosAppBuild({ ...expectedIosAppBuild, version: '3.6.7', build: '135' }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.ok(
        error.message.includes(`expected ${expectedIosAppBuild.version} (${expectedIosAppBuild.build})`),
      );
      assert.ok(error.message.includes('found 3.6.7 (135)'));
      return true;
    },
  );
});
