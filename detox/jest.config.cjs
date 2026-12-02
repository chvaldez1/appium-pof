/** @type {import('@jest/types').Config.InitialOptions} */
module.exports = {
  testMatch: ['<rootDir>/tests/**/*.test.cjs'],
  testTimeout: 120_000,
  maxWorkers: 1,
  moduleNameMapper: {
    '^@config/(.*)$': '<rootDir>/../config/$1',
    '^@test-data/(.*)$': '<rootDir>/../test-data/$1',
    '^@purchase/(.*)$': '<rootDir>/../support/purchase/$1',
    '^@detox/(.*)$': '<rootDir>/support/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/setup-ios.cjs'],
  globalSetup: 'detox/runners/jest/globalSetup',
  globalTeardown: 'detox/runners/jest/globalTeardown',
  reporters: ['detox/runners/jest/reporter'],
  testEnvironment: 'detox/runners/jest/testEnvironment',
};
