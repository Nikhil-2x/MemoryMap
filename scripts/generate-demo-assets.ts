/** Writes the demonstration photographs to demo-assets/, ready to try the uploader with. */
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { DEMO_PHOTOS, renderDemoPhoto } from './demo-data';
import { drawScene } from './scenes';

const root = resolve(import.meta.dirname, '..');
const target = join(root, 'demo-assets');
await mkdir(target, { recursive: true });

await Promise.all(
  DEMO_PHOTOS.map(async (photo) => {
    await writeFile(join(target, photo.filename), await renderDemoPhoto(photo));
  }),
);

// The same bytes under another name, for trying duplicate detection. Copied, not
// rendered again, because the film grain differs on every render.
const [first] = DEMO_PHOTOS;
if (first) await copyFile(join(target, first.filename), join(target, 'demo-identical-copy.jpg'));

// Illustrations for the sign-in page, which are committed.
const illustrations = {
  'scene-beach.svg': drawScene({ kind: 'beach', seed: 4, light: 'dusk' }),
  'scene-fort.svg': drawScene({ kind: 'fort', seed: 41, light: 'day' }),
  'scene-mountains.svg': drawScene({ kind: 'mountains', seed: 61, light: 'dawn' }),
};
for (const [name, svg] of Object.entries(illustrations)) {
  await writeFile(join(root, 'client/src/assets', name), `${svg}\n`);
}
console.log(`Wrote ${DEMO_PHOTOS.length + 1} photographs to ${target}`);
