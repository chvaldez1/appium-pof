import { browser } from '@wdio/globals';
import { baseURL } from '@config/test-settings.ts';

class BuyerAccountWebviewPage {
  async isRenderedAtPath(path: string): Promise<boolean> {
    const url = new URL(await browser.getUrl());
    if (url.origin !== new URL(baseURL).origin || !url.pathname.endsWith(path)) return false;
    return browser.execute(
      () => document.readyState === 'complete' && Boolean(document.body?.innerText.trim()),
    );
  }
}

export const buyerAccountWebviewPage = new BuyerAccountWebviewPage();
