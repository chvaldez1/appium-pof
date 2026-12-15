import assert from 'node:assert/strict';
import { browser } from '@wdio/globals';
import { prepareIpadPointOfSalePurchase } from '@flows/organizer/ios/ipad-point-of-sale-purchase.ts';
import { runPointOfSalePurchase } from '@purchase/run.ts';
import { expectedIpadCashSource } from '@test-data/purchase-scenario.ts';

describe('iPad Point of sale', () => {
  it('completes a Comic Con Adult ticket purchase using Cash', async () => {
    const { model } = (await browser.execute('mobile: deviceInfo')) as { model: string };
    assert.match(model, /^iPad/i, 'Select an iPad with IOS_UDID for this test.');
    await runPointOfSalePurchase(prepareIpadPointOfSalePurchase, expectedIpadCashSource);
  });
});
