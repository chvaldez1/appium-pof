const { beforeAll } = require('@jest/globals');
const { device } = require('detox');

beforeAll(async () => {
  await device.installApp();
  await device.launchApp({
    newInstance: true,
    ...(process.env.RESET_APP === '1' ? { resetAppState: true } : {}),
    permissions: { location: 'never', notifications: 'NO' },
  });
});
