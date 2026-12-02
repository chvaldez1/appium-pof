const { by, element, waitFor, web } = require('detox');
const { setTimeout: delay } = require('node:timers/promises');
const { searchPrompt, buyTickets } = require('@test-data/event-webview.json');

const { projectModule } = require('@detox/project.cjs');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs, pollIntervalMs } = projectModule('@config/test-settings.ts');

const eventWebView = by.type('WKWebView');

/** @param {URL} expected */
async function waitForEventDocument(expected) {
  const html = web(eventWebView).element(by.web.tag('html'));
  const deadline = Date.now() + timeoutMs.webviewDiscovery;
  let lastPage;
  let lastError;
  do {
    try {
      lastPage = await html.runScript(
        (/** @type {HTMLElement} */ root, /** @type {string} */ buttonLabel) => {
          const page = root.ownerDocument;
          const { origin, pathname } = page.location;
          return {
            origin,
            pathname,
            showpassTitle: /showpass/i.test(page.title),
            loaded: page.readyState === 'complete' && Boolean(page.body?.innerText.trim()),
            buyTicketsVisible: Array.from(page.querySelectorAll('button')).some(
              (button) =>
                button.innerText.toUpperCase().replace(/\s+/g, ' ').includes(buttonLabel) &&
                button.getClientRects().length > 0 &&
                getComputedStyle(button).visibility === 'visible',
            ),
          };
        },
        [buyTickets],
      );
      if (
        lastPage.origin === expected.origin &&
        lastPage.pathname === expected.pathname &&
        lastPage.showpassTitle &&
        lastPage.loaded &&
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

  const searchInput = element(by.type('UITextField'));
  await waitFor(searchInput).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  await searchInput.clearText();
  await searchInput.typeText(eventName);
  await waitFor(searchInput).toHaveText(eventName).withTimeout(timeoutMs.uiControl);
  await searchInput.tapReturnKey();

  const eventCard = element(by.label(/^banner(?:\s|$)/i).withDescendant(by.text(eventName)));
  await waitFor(eventCard).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  await eventCard.tap();
  await waitForEventDocument(new URL(eventUrl));
}

module.exports = { openEvent, eventWebView };
