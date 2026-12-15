import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { projectRoot } from '@config/project-paths.ts';

export interface PurchaseRunMarker {
  runTag: string;
  email: string;
  startedAt: string;
  cashTotalCents?: number;
}

export const purchaseArtifactRoot = resolve(
  projectRoot,
  process.env.APPIUM_ARTIFACT_DIR ?? 'artifacts/ios-app',
  'purchase',
);
const runTagPattern = /^appium-\d+$/;

export function purchaseRunDirectory(runTag: string, root = purchaseArtifactRoot): string {
  assert.match(runTag, runTagPattern, 'Use an appium-<timestamp> purchase run tag.');
  return resolve(root, 'runs', runTag);
}

export function preparePurchaseRun(runTag: string, root = purchaseArtifactRoot): void {
  const output = purchaseRunDirectory(runTag, root);
  assert.ok(
    !existsSync(resolve(output, 'run.json')),
    `Purchase run ${runTag} already exists. Recover that run before starting another payment.`,
  );
  mkdirSync(output, { recursive: true });
}

export function writePurchaseRunMarker(marker: PurchaseRunMarker, root = purchaseArtifactRoot): void {
  writeFileSync(
    resolve(purchaseRunDirectory(marker.runTag, root), 'run.json'),
    JSON.stringify(marker, null, 2),
    { flag: 'wx' },
  );
}

export function writePurchaseResult(
  runTag: string,
  result: Record<string, unknown>,
  root = purchaseArtifactRoot,
): void {
  const output = purchaseRunDirectory(runTag, root);
  mkdirSync(output, { recursive: true });
  writeFileSync(resolve(output, 'public-result.json'), JSON.stringify(result, null, 2));
}

export function readPurchaseRunMarker(
  runTag: string,
  root = purchaseArtifactRoot,
): PurchaseRunMarker | undefined {
  const currentPath = resolve(purchaseRunDirectory(runTag, root), 'run.json');
  const legacyPath = resolve(root, 'run.json');
  const current = existsSync(currentPath);
  const path = current ? currentPath : legacyPath;
  if (!existsSync(path)) return undefined;
  const marker = JSON.parse(readFileSync(path, 'utf8')) as Partial<PurchaseRunMarker>;
  if (current) {
    assert.equal(marker.runTag, runTag, 'The saved purchase run tag does not match its folder.');
  } else if (!marker.email?.includes(runTag)) {
    return undefined;
  }
  assert.ok(marker.email, 'The saved purchase run has no buyer email.');
  assert.ok(
    marker.startedAt && !Number.isNaN(Date.parse(marker.startedAt)),
    'The saved purchase run has no valid start time.',
  );
  if (marker.cashTotalCents !== undefined) {
    assert.ok(
      Number.isSafeInteger(marker.cashTotalCents) && marker.cashTotalCents > 0,
      'The saved purchase run has no valid cash total.',
    );
    return {
      runTag,
      email: marker.email,
      startedAt: marker.startedAt,
      cashTotalCents: marker.cashTotalCents,
    };
  }
  return { runTag, email: marker.email, startedAt: marker.startedAt };
}
