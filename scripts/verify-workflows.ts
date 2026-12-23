/**
 * Drives the running application in a real browser through the major workflows.
 * Every workflow registers its own user, so runs do not affect other data.
 */
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { BrowserContext, Page } from 'playwright-core';
import { BASE_URL, launchBrowser, settle, signIn } from './browser';
import { renderDemoPhoto, type DemoPhoto } from './demo-data';

const API = `${BASE_URL}/api/v1`;
const PASSWORD = 'workflow-pass-1';
const folder = await mkdtemp(join(tmpdir(), 'memorymap-verify-'));
const scene = (seed: number) => ({ kind: 'beach', seed, light: 'day' }) as const;

const FILES: DemoPhoto[] = [
  {
    filename: 'goa-1.jpg',
    scene: scene(1),
    takenAt: '2025:12:10 10:00:00',
    offset: '+05:30',
    gps: [15.5, 73.8],
  },
  { filename: 'goa-2.jpg', scene: scene(2), takenAt: '2025:12:11 10:00:00', gps: [15.52, 73.81] },
  { filename: 'goa-3.jpg', scene: scene(3), takenAt: '2025:12:12 10:00:00', gps: [15.48, 73.79] },
  { filename: 'no-gps.webp', format: 'webp', scene: scene(4), takenAt: '2025:12:11 12:00:00' },
];
await Promise.all(
  FILES.map(async (file) => writeFile(join(folder, file.filename), await renderDemoPhoto(file))),
);

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function register(page: Page): Promise<string> {
  const email = `verify-${crypto.randomUUID()}@example.com`;
  await page.goto(`${BASE_URL}/register`);
  await page.getByLabel('Name').fill('Workflow Tester');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('heading', { name: /^Welcome, Workflow/ }).waitFor();
  return email;
}

async function upload(page: Page, names: string[]): Promise<void> {
  await page.getByRole('button', { name: 'Add photographs' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add photographs' });
  await dialog
    .getByLabel('Choose photographs')
    .setInputFiles(names.map((name) => join(folder, name)));
  await dialog.getByRole('button', { name: /^Upload/ }).click();
  await dialog.getByRole('button', { name: 'Uploading…' }).waitFor({ state: 'detached' });
}
const closeUploader = (page: Page) => page.getByRole('button', { name: 'Done' }).click();
const visit = (page: Page, label: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label }).click();

async function photoIds(page: Page): Promise<string[]> {
  const response = await page.request.get(`${API}/photos`);
  const body = (await response.json()) as { data: { photos: { id: string }[] } };
  return body.data.photos.map((photo) => photo.id);
}

async function saveSuggestion(page: Page): Promise<void> {
  await visit(page, 'Memories');
  await page
    .getByText(/Grouped because 3 photographs were captured within 3 calendar days/)
    .waitFor();
  await page.getByLabel('Memory title').fill('Goa trip');
  await page.getByRole('button', { name: 'Save memory' }).click();
  await page.getByRole('link', { name: /Goa trip/ }).click();
  await page.getByText('10–12 December 2025, 3 photographs').waitFor();
}

type Workflow = (page: Page, context: BrowserContext) => Promise<void>;

const WORKFLOWS: Record<string, Workflow> = {
  '1 register, sign in, upload, extract, gallery, map': async (page) => {
    const email = await register(page);
    await visit(page, 'Settings');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await visit(page, 'Overview');

    await upload(page, ['goa-1.jpg']);
    await page.getByText('Added with date and location').waitFor();
    await closeUploader(page);
    await visit(page, 'All photos');
    await page
      .locator('.photo-grid')
      .getByRole('button', { name: /goa-1\.jpg/ })
      .click();
    await page.getByText('10 December 2025 at 10:00 (UTC+05:30)').waitFor();
    await page.getByText('15.5000° N, 73.8000° E').waitFor();
    await page.getByRole('button', { name: 'Close' }).click();
    await visit(page, 'Memory map');
    await page.getByRole('button', { name: 'Show goa-1.jpg' }).click();
    await page.getByText('1 photograph here').waitFor();
    await settle(page, true);
  },

  '2 upload without GPS, assign location, marker appears': async (page) => {
    await register(page);
    await upload(page, ['no-gps.webp']);
    await page.getByText('Added, with no location').waitFor();
    await page.getByRole('link', { name: 'Review missing details' }).click();
    await page.getByText('Missing location').waitFor();
    await page.getByRole('button', { name: /Add details to no-gps/ }).click();
    const map = page.getByRole('region', { name: 'Choose a location' });
    await map.locator('canvas').waitFor();
    // The canvas exists before the style does, and clicks count only once both are ready.
    await map.getByText('Loading map…').waitFor({ state: 'detached' });
    await page.waitForTimeout(500);
    await map.locator('canvas').click({ position: { x: 380, y: 130 } });
    check(
      (await page.getByLabel('Latitude').inputValue()) !== '',
      'Clicking the map set no latitude',
    );
    await page.getByLabel('Place name').fill('Picked on map');
    await page.getByRole('button', { name: 'Save details' }).click();
    await page.getByText('Nothing to review').waitFor();
    await visit(page, 'Memory map');
    await page.getByRole('button', { name: 'Show no-gps.webp' }).waitFor();
    await settle(page, true);
    await page.getByText(/Picked on map/).waitFor();
  },

  '3 upload related photographs, accept suggestion, view memory': async (page) => {
    await register(page);
    await upload(page, ['goa-1.jpg', 'goa-2.jpg', 'goa-3.jpg']);
    await closeUploader(page);
    await saveSuggestion(page);
    await page.reload();
    await page.getByRole('heading', { name: 'Goa trip' }).waitFor();
    check((await page.locator('.photo-grid li').count()) === 3, 'Expected three photographs');
    await visit(page, 'Memories');
    await page.getByText('No suggestions right now.', { exact: false }).waitFor();
  },

  '4 upload an identical photograph twice': async (page) => {
    await register(page);
    await upload(page, ['goa-1.jpg']);
    await closeUploader(page);
    await upload(page, ['goa-1.jpg']);
    await page.getByText('This exact file is already in your collection').waitFor();
    check((await photoIds(page)).length === 1, 'The duplicate was stored');
  },

  '5 two users cannot reach each other': async (page, context) => {
    await register(page);
    await upload(page, ['goa-1.jpg']);
    const [id] = await photoIds(page);
    check(id, 'Upload did not create a photograph');
    const other = await context.browser()?.newContext();
    check(other, 'No second browser context');
    const stranger = await other.newPage();
    await register(stranger);
    for (const suffix of ['', '/thumbnail', '/preview']) {
      const mine = await page.request.get(`${API}/photos/${id}${suffix}`);
      const theirs = await stranger.request.get(`${API}/photos/${id}${suffix}`);
      check(mine.status() === 200, `Owner got ${mine.status()}`);
      check(theirs.status() === 404, `Stranger got ${theirs.status()} for ${suffix || 'details'}`);
    }
    check((await photoIds(stranger)).length === 0, 'Stranger sees photographs');
    await stranger.goto(`${BASE_URL}/photos?photo=${id}`);
    await stranger.getByText('Photograph not found').waitFor();
    await other.close();
  },

  '6 delete a photograph that belongs to a memory': async (page) => {
    await register(page);
    await upload(page, ['goa-1.jpg', 'goa-2.jpg', 'goa-3.jpg']);
    await closeUploader(page);
    await saveSuggestion(page);
    await page.getByRole('button', { name: /goa-3\.jpg/ }).click();
    const details = page.getByRole('dialog', { name: 'goa-3.jpg' });
    await details.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete photograph' }).click();
    await page.getByText('10–11 December 2025, 2 photographs').waitFor();
  },

  '7 map tiles unavailable': async (page, context) => {
    await context.route(/openfreemap|maplibre\.org/, (route) => route.abort());
    await register(page);
    await upload(page, ['goa-1.jpg']);
    await closeUploader(page);
    await visit(page, 'Memory map');
    await page.getByText('Some of the background map did not load', { exact: false }).waitFor();
    await settle(page, true);
    await visit(page, 'Timeline');
    await page.getByRole('heading', { name: 'December 2025', exact: true }).waitFor();
    await visit(page, 'All photos');
    await page
      .locator('.photo-grid')
      .getByRole('button', { name: /goa-1\.jpg/ })
      .waitFor();
  },

  '8 WebGL unavailable': async (page) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await register(page);
    await upload(page, ['goa-1.jpg']);
    await closeUploader(page);
    await visit(page, 'Memory map');
    await page.getByText('WebGL is unavailable', { exact: false }).waitFor();
    await visit(page, 'All photos');
    await page
      .locator('.photo-grid')
      .getByRole('button', { name: /goa-1\.jpg/ })
      .waitFor();
  },

  '9 automated accessibility scan (demo account)': async (page, context) => {
    const axe = await readFile(
      createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
      'utf8',
    );
    const findings: string[] = [];
    const scan = async (name: string) => {
      // Evaluated as text through the debugger, because the page's own CSP forbids injected scripts.
      await page.evaluate(axe);
      const violations = await page.evaluate(async () => {
        const { axe: runner } = window as unknown as {
          axe: { run: () => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> };
        };
        return (await runner.run()).violations.map(
          ({ id, nodes }) => `${id} x${nodes.length}: ${nodes[0]?.html.slice(0, 140) ?? ''}`,
        );
      });
      findings.push(...violations.map((violation) => `${name}: ${violation}`));
    };
    await page.goto(`${BASE_URL}/login`);
    await page.getByRole('heading', { name: 'Every photograph has a story' }).waitFor();
    await scan('/login');
    await signIn(context);
    for (const path of [
      '/',
      '/map',
      '/timeline',
      '/photos',
      '/memories',
      '/review',
      '/analytics',
      '/settings',
    ]) {
      await page.goto(BASE_URL + path);
      await page.locator('h1').first().waitFor({ state: 'attached' });
      await settle(page, path === '/' || path === '/map');
      await scan(path);
    }
    await page.goto(`${BASE_URL}/photos`);
    await page.locator('.photo-grid button').first().click();
    await page.getByText('Original file').waitFor();
    await scan('photo details');
    check(findings.length === 0, findings.join('\n    '));
  },
};

const only = process.argv[2];
const queue = Object.entries(WORKFLOWS).filter(([name]) => !only || name.startsWith(only));
const browser = await launchBrowser();
let failures = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, workflow] = next;
      const context = await browser.newContext({ viewport: { width: 1360, height: 850 } });
      context.setDefaultTimeout(20_000);
      const page = await context.newPage();
      const started = Date.now();
      try {
        await workflow(page, context);
        console.log(`PASS  ${name} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
      } catch (error) {
        failures += 1;
        console.log(`FAIL  ${name}\n    ${error instanceof Error ? error.message : String(error)}`);
      }
      await context.close();
    }
  }),
);
await browser.close();
await rm(folder, { recursive: true });
process.exitCode = failures > 0 ? 1 : 0;
