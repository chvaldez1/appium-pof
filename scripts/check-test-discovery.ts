import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConfigParser } from '@wdio/config/node';
import { e2eSpecs } from '@config/specs.ts';
import { projectRoot } from '@config/project-paths.ts';

// Uses the parser already installed with WebdriverIO; starts no server or device.
const registered = Object.values(e2eSpecs);
const discover = (paths: string[]) =>
  ConfigParser.getFilePaths(paths, projectRoot)
    .flat()
    .map((path) => fileURLToPath(path));
const discovered = discover(registered);
const inventory = globSync('appium/tests/**/*.spec.ts', { cwd: projectRoot }).map((path) =>
  resolve(projectRoot, path),
);
assert.deepEqual([...discovered].sort(), inventory.sort(), 'Every E2E spec must be registered exactly once.');
assert.equal(new Set(discovered).size, registered.length, 'The spec registry contains duplicates.');
assert.ok(discovered.every((path) => !path.includes('/appium/tests/unit/')));

assert.equal(discovered.length, 4, 'The Appium POF needs four scenarios.');
console.log('WebdriverIO discovered the four Appium POF specs.');
