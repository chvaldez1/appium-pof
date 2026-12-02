import { preparePublicPurchase } from '@flows/buyer/ios/public-purchase.ts';
import { runPublicPurchase } from '@purchase/run.ts';

describe('Public signed-in checkout', () => {
  it('buys and verifies one Adult ticket in Beta test mode', async () => {
    await runPublicPurchase('login', preparePublicPurchase);
  });
});
