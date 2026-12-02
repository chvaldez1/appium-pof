import { browser } from '@wdio/globals';
import { baseURL } from '@config/test-settings.ts';
import { assertShowpassPage } from '@support/assertions/showpass-page.ts';

describe('Safari setup', () => {
  it('loads the selected Showpass environment', async () => {
    await browser.url(baseURL);
    await assertShowpassPage();
  });
});
