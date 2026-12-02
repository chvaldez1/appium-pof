import { target } from '@config/test-settings.ts';
import { createSharedConfig } from '@config/wdio.shared.conf.ts';
import { createIosCapabilities } from '@config/capabilities/ios.capabilities.ts';

if (target !== 'ios-app') {
  throw new Error('This POF uses TARGET=ios-app.');
}

export const config = createSharedConfig(createIosCapabilities());
