import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';

export const BASE_URL = process.env.VERIFY_URL ?? 'http://localhost:5173';
export const DEMO = { email: 'demo@memorymap.example', password: 'memorymap-demo-1' };

/** Uses an installed Chrome or Edge, so no browser is downloaded. */
export async function launchBrowser(): Promise<Browser> {
  // Software WebGL, because headless machines often have no GPU.
  const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  try {
    return await chromium.launch({ channel: 'chrome', args });
  } catch {
    return await chromium.launch({ channel: 'msedge', args });
  }
}

export async function signIn(context: BrowserContext): Promise<void> {
  const response = await context.request.post(`${BASE_URL}/api/v1/auth/login`, {
    data: DEMO,
    headers: { Origin: new URL(BASE_URL).origin },
  });
  if (!response.ok()) throw new Error('Could not sign in. Run "npm run seed" first.');
}

/** Waits until images in view have loaded and, when there is a map, its markers exist. */
export async function settle(page: Page, hasMap = false): Promise<void> {
  if (hasMap) {
    await page.locator('.map-print img').first().waitFor({ timeout: 25_000 });
    // A marker can exist while the map around it has collapsed to nothing.
    const box = await page.locator('.maplibregl-map').first().boundingBox();
    if (!box || box.height < 150) throw new Error(`Map has no height: ${JSON.stringify(box)}`);
  }
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
  await page.waitForTimeout(hasMap ? 1500 : 300);
}
