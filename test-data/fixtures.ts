import { existsSync, readFileSync } from 'node:fs';
import { appEnvironment, type AppEnvironment } from '@config/environments.ts';
import { baseURL } from '@config/test-settings.ts';
import { comicConAdult } from '@test-data/beta/single-day-events.ts';

export interface SingleDayEvent {
  slug: string;
  eventName: string;
  ticketName: string;
  expectedCardTotalCents: number;
}

export interface TestData {
  events: { singleDay: SingleDayEvent };
}

export type CheckoutScenario = Omit<SingleDayEvent, 'slug'> & { eventUrl: string; quantity: number };

export function singleDayCheckout(): CheckoutScenario {
  const { slug, eventName, ticketName, expectedCardTotalCents } =
    loadTestData(appEnvironment).events.singleDay;
  return {
    eventUrl: new URL(`${slug}/`, baseURL).href,
    eventName,
    ticketName,
    quantity: 1,
    expectedCardTotalCents,
  };
}

export function loadTestData(environment: AppEnvironment): TestData {
  if (environment === 'beta') return { events: { singleDay: comicConAdult } };

  const fixture = new URL('./local/fixtures.json', import.meta.url);
  const setup = 'Fill in test-data/local/fixtures.json using test-data/local/fixtures.example.json.';
  if (!existsSync(fixture)) throw new Error(setup);

  let data: { events?: { singleDay?: Partial<Record<keyof SingleDayEvent, unknown>> } } | null;
  try {
    data = JSON.parse(readFileSync(fixture, 'utf8'));
  } catch (error) {
    throw new Error(setup, { cause: error });
  }
  const { slug, eventName, ticketName, expectedCardTotalCents } = data?.events?.singleDay ?? {};
  if (
    typeof slug !== 'string' ||
    !/^[a-zA-Z0-9_-]+$/.test(slug) ||
    typeof eventName !== 'string' ||
    !eventName.trim() ||
    typeof ticketName !== 'string' ||
    !ticketName.trim() ||
    typeof expectedCardTotalCents !== 'number' ||
    !Number.isSafeInteger(expectedCardTotalCents) ||
    expectedCardTotalCents < 0
  ) {
    throw new Error(
      `${setup} Set events.singleDay with a slug, event name, ticket name, and total in cents.`,
    );
  }
  return { events: { singleDay: { slug, eventName, ticketName, expectedCardTotalCents } } };
}
