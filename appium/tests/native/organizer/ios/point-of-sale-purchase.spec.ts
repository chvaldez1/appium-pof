import { preparePointOfSalePurchase } from '@flows/organizer/ios/point-of-sale-purchase.ts';
import { runPointOfSalePurchase } from '@purchase/run.ts';

describe('iPhone Point of sale', () => {
  it('completes a Comic Con Adult ticket purchase using the Stripe test card', async () => {
    await runPointOfSalePurchase(preparePointOfSalePurchase);
  });
});
