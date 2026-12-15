// Inlines src/ into one self-contained file: dist/index.html (works offline and from file://).
// Usage: node tools/build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => join(root, 'src', f);

let html = readFileSync(src('index.html'), 'utf8');
let css = readFileSync(src('style.css'), 'utf8');
css = css.replace(/url\("fonts\/([^"]+)"\)/g, (_, f) => {
  const b64 = readFileSync(src(join('fonts', f))).toString('base64');
  return `url("data:font/woff2;base64,${b64}")`;
});
const js = (f) => readFileSync(src(f), 'utf8');

const swap = (from, to) => {
  if (!html.includes(from)) throw new Error(`build: marker not found: ${from}`);
  html = html.replace(from, () => to);
};
swap('<link rel="stylesheet" href="style.css">', `<style>\n${css}\n</style>`);
swap('<script src="map-data.js"></script>', `<script>\n${js('map-data.js')}\n</script>`);
swap('<script src="app.js"></script>', `<script>\n${js('app.js')}\n</script>`);

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist', 'index.html'), html);
console.log(`dist/index.html: ${(html.length / 1024).toFixed(0)} KB`);
