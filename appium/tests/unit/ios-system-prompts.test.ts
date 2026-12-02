import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dismissPresentIosSystemPrompt } from '@support/permissions/ios-system-prompts.ts';

const unexpectedButton = async () => assert.fail('An unrelated alert should not invoke a system button.');

void test('an absent iOS prompt performs one inspection without waiting for its grace period', async () => {
  let inspections = 0;
  const dismissed = await dismissPresentIosSystemPrompt({
    getAlertText: async () => {
      inspections += 1;
      throw new Error('An attempt was made to operate on a modal dialog when one was not open');
    },
    dismissAlert: async () => assert.fail('There is no alert to dismiss.'),
    execute: unexpectedButton,
  });
  assert.equal(dismissed, false);
  assert.equal(inspections, 1);
});

void test('dismisses known system prompts and preserves application alerts', async () => {
  for (const [alert, expected] of [
    ['Showpass Would Like to Use Your Current Location', 1],
    ['Showpass Would Like to Send You Notifications', 1],
    ['Save password for use elsewhere?', 0],
    ['Sign in to Showpass', 0],
    ['Location lookup failed. Retry?', 0],
    ['Payment failed. Retry?', 0],
  ] as const) {
    let dismissals = 0;
    await dismissPresentIosSystemPrompt({
      execute: unexpectedButton,
      getAlertText: async () => alert,
      dismissAlert: async () => {
        dismissals += 1;
      },
    });
    assert.equal(dismissals, expected);
  }
});

void test('declines optional Apple account and password storage prompts by button label', async () => {
  for (const [text, button] of [
    ['Sign-In to Apple Account', 'Cancel'],
    ['Save Password? We’ll store your password so it can be used the next time you need it.', 'Not Now'],
  ]) {
    const pressed: string[] = [];
    await dismissPresentIosSystemPrompt({
      getAlertText: async () => text,
      dismissAlert: unexpectedButton,
      execute: async (_, { buttonLabel }) => pressed.push(buttonLabel),
    });
    assert.deepEqual(pressed, [button]);
  }
});

void test('iOS prompt inspection preserves driver failures instead of reporting no prompt', async () => {
  await assert.rejects(
    dismissPresentIosSystemPrompt({
      getAlertText: async () => {
        throw new Error('WebDriverAgent connection refused');
      },
      dismissAlert: async () => assert.fail('The driver is unavailable.'),
      execute: unexpectedButton,
    }),
    /WebDriverAgent connection refused/,
  );
});
