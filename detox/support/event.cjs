const { by, device, element, waitFor, web } = require('detox');
const { setTimeout: delay } = require('node:timers/promises');
const { searchPrompt, buyTickets } = require('@test-data/event-webview.json');
const { nativeField } = require('@detox/native.cjs');

const { projectModule } = require('@detox/project.cjs');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs, pollIntervalMs } = projectModule('@config/test-settings.ts');

const eventWebView = by.type('WKWebView');

/** @param {URL} expected */
async function waitForEventDocument(expected) {
  const page = web(eventWebView);
  const html = page.element(by.web.tag('html'));
  const body = page.element(by.web.tag('body'));
  const deadline = Date.now() + timeoutMs.webviewDiscovery;
  let lastPage;
  let lastError;
  do {
    try {
      const { origin, pathname } = new URL(await html.getCurrentUrl());
      const showpassTitle = /showpass/i.test(await html.getTitle());
      const buyTicketsVisible = (await body.getText())
        .toUpperCase()
        .replace(/\s+/g, ' ')
        .includes(buyTickets);
      lastPage = { origin, pathname, showpassTitle, buyTicketsVisible };
      if (
        lastPage.origin === expected.origin &&
        lastPage.pathname === expected.pathname &&
        lastPage.showpassTitle &&
        lastPage.buyTicketsVisible
      ) {
        return;
      }
    } catch (error) {
      lastError = error;
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    await delay(Math.min(remaining, pollIntervalMs.webview));
  } while (Date.now() < deadline);

  throw new Error(
    `Expected a loaded Showpass event page with ${buyTickets} at ${expected.href}. Last WebView status ${JSON.stringify(lastPage ?? null)}.`,
    { cause: lastError },
  );
}

/**
 * @param {{eventName: string, eventUrl: string}} scenario
 */
async function openEvent({ eventName, eventUrl }) {
  const searchButton = element(by.text(searchPrompt));
  await waitFor(searchButton).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  await searchButton.tap();

  const searchInput = await nativeField(searchPrompt);
  await waitFor(searchInput).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  await searchInput.clearText();
  await searchInput.typeText(eventName);
  await waitFor(searchInput).toHaveText(eventName).withTimeout(timeoutMs.uiControl);
  await searchInput.tapReturnKey();

  const eventCard = element(by.text(eventName).withAncestor(by.type('UIScrollView')));
  await waitFor(eventCard).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  // The embedded site can keep the WebKit process busy. The checkout uses explicit UI waits.
  await device.disableSynchronization();
  await eventCard.tap();
  await waitFor(element(eventWebView)).toExist().withTimeout(timeoutMs.uiNavigation);
  await waitForEventDocument(new URL(eventUrl));
}

module.exports = { openEvent, eventWebView };
