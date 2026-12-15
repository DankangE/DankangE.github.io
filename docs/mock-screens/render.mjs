// Renders each mock screen (*.html here) to assets/img/sample-<name>.webp at 1200x750.
// Usage: PLAYWRIGHT=/path/to/node_modules/playwright node docs/mock-screens/render.mjs [name ...]
// CHROMIUM=/path/to/chrome overrides the browser. Needs cwebp on PATH. All data in the mocks is invented.
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../assets/img');
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const chromium = pw.chromium;
const names = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(here).filter(f => f.endsWith('.html')).map(f => f.slice(0, -5));
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 750 } });
for (const n of names) {
  await page.goto(pathToFileURL(join(here, n + '.html')).href);
  await page.evaluate(() => document.fonts.ready);
  const png = join(here, n + '.tmp.png');
  await page.screenshot({ path: png });
  execFileSync('cwebp', ['-quiet', '-q', '80', '-m', '6', png, '-o', join(out, 'sample-' + n + '.webp')]);
  execFileSync('rm', [png]);
  console.log('sample-' + n + '.webp');
}
await browser.close();
