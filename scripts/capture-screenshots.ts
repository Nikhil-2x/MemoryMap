/** Captures the documentation screenshots from the running application and the demo account. */
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { BASE_URL, launchBrowser, settle, signIn } from './browser';

const target = resolve(process.argv[2] ?? join(import.meta.dirname, '../docs/screenshots'));
const demoAssets = resolve(import.meta.dirname, '../demo-assets');
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

interface Shot {
  name: string;
  path: string;
  viewport?: typeof DESKTOP;
  hasMap?: boolean;
  signedOut?: boolean;
  prepare?: (page: Page) => Promise<void>;
}

const openFirstPhoto = async (page: Page) => {
  await page.locator('.photo-grid button').first().click();
  await page.getByRole('dialog').getByText('Original file').waitFor();
  await settle(page);
  await page.waitForTimeout(2500);
};

const SHOTS: Shot[] = [
  { name: 'login', path: '/login', signedOut: true },
  { name: 'overview', path: '/', hasMap: true },
  { name: 'memory-map', path: '/map', hasMap: true },
  {
    name: 'memory-map-selection',
    path: '/map',
    hasMap: true,
    prepare: async (page) => {
      await page
        .getByRole('button', { name: /Evening promenade/ })
        .first()
        .click();
      await page.waitForTimeout(3500);
    },
  },
  { name: 'timeline', path: '/timeline' },
  { name: 'all-photos', path: '/photos' },
  { name: 'photo-detail', path: '/photos', prepare: openFirstPhoto },
  {
    name: 'uploader',
    path: '/photos',
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Add photographs' }).first().click();
      await page
        .getByLabel('Choose photographs')
        .setInputFiles(
          ['demo-identical-copy.jpg', 'demo-goa-02.jpg'].map((file) => join(demoAssets, file)),
        );
      await page.waitForTimeout(500);
    },
  },
  {
    name: 'memories',
    path: '/memories',
    // Suggestions arrive after the saved memories, and their thumbnails later still.
    prepare: (page) => page.waitForTimeout(2500),
  },
  {
    name: 'memory-suggestions',
    path: '/memories',
    prepare: async (page) => {
      await page.getByRole('heading', { name: 'Suggested memories' }).evaluate((heading) => {
        heading.scrollIntoView({ block: 'start' });
      });
      await settle(page);
    },
  },
  { name: 'needs-review', path: '/review' },
  {
    name: 'metadata-editor',
    path: '/review',
    prepare: async (page) => {
      await page.getByRole('button', { name: /Add details to demo-forwarded-01/ }).click();
      await page.getByLabel('Choose a location').locator('canvas').waitFor();
      await page.waitForTimeout(2500);
    },
  },
  { name: 'analytics', path: '/analytics' },
  { name: 'settings', path: '/settings' },
  { name: 'mobile-overview', path: '/', viewport: PHONE, hasMap: true },
  { name: 'mobile-map', path: '/map', viewport: PHONE, hasMap: true },
  { name: 'mobile-timeline', path: '/timeline', viewport: PHONE },
  { name: 'mobile-photos', path: '/photos', viewport: PHONE },
];

await mkdir(target, { recursive: true });
const browser = await launchBrowser();
const problems: string[] = [];

async function capture(shot: Shot): Promise<void> {
  const context = await browser.newContext({ viewport: shot.viewport ?? DESKTOP });
  const page = await context.newPage();
  page.on('console', (message) => {
    // Being signed out is reported by the browser as a failed request.
    if (message.type() === 'error' && !shot.signedOut)
      problems.push(`${shot.name}: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`${shot.name}: ${error.message}`));
  if (!shot.signedOut) await signIn(context);
  await page.goto(BASE_URL + shot.path);
  await page.locator('h1').first().waitFor({ state: 'attached' });
  await settle(page, shot.hasMap);
  await shot.prepare?.(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  if (overflow > 0) problems.push(`${shot.name}: page is ${overflow}px wider than the screen`);
  await page.screenshot({ path: join(target, `${shot.name}.png`) });
  await context.close();
}

// A few at a time. Each map renders in software, which is heavy on the processor.
const queue = [...SHOTS];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let shot = queue.shift(); shot; shot = queue.shift()) {
      const { name } = shot;
      await capture(shot).catch((error: unknown) => problems.push(`${name}: ${String(error)}`));
    }
  }),
);
await browser.close();
console.log(`Captured ${SHOTS.length} screens in ${target}`);
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
