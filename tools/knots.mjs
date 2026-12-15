// Renders the knot for several seeds into one contact sheet folder.
// Usage: node tools/knots.mjs <outDir> <seed...>
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { mkdirSync } from 'node:fs';
const [outDir, ...seeds] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
for (const seed of seeds) {
  await page.goto(pathToFileURL(resolve('dist/index.html')).href + `?capture=1&knot=${seed}`);
  await page.evaluate(() => window.__cap.ready);
  await page.evaluate(async () => { window.__app.jump(5000); await window.__cap.run(1000 / 60, 200); });
  await page.locator('#tondo').screenshot({ path: join(outDir, `knot-${seed}.png`) });
}
await browser.close();
console.log('done');
