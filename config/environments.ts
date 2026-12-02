import '@config/local-env.ts';
import iosBuilds from '@config/app-build.json' with { type: 'json' };

export type AppEnvironment = 'local' | 'beta';

export const environments = {
  local: {
    siteURL: 'https://localhost.showpass.com/',
    apiURL: 'https://localhost.showpass.com/',
    iosBuild: iosBuilds.iosLocalDefault,
    iosAppPath: 'apps/Showpass-Local-Default-ID.app',
  },
  beta: {
    siteURL: 'https://beta.showpass.com/',
    apiURL: 'https://beta.showpass.com/',
    iosBuild: iosBuilds.iosBeta,
    iosAppPath: 'apps/Showpass-Beta-Simulator.app',
  },
} as const;

export function resolveAppEnvironment(env: NodeJS.ProcessEnv): AppEnvironment {
  const requested = env.APP_ENV;
  if (requested === 'local' || requested === 'beta') return requested;
  if (requested !== undefined) throw new Error('Set APP_ENV to local or beta.');
  return env.APP_ID === iosBuilds.iosLocal.bundleId || env.APP_ID === iosBuilds.iosSimulatorQa.bundleId
    ? 'local'
    : 'beta';
}

export const appEnvironment = resolveAppEnvironment(process.env);
export const environment = environments[appEnvironment];

export function requireBetaEnvironment(operation: string): void {
  if (appEnvironment !== 'beta') throw new Error(`Use APP_ENV=beta for ${operation}.`);
}
