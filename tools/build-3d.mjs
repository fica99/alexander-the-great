// Bundles src3d/ into two self-contained pages: dist/3d/index.html (English) and dist/3d/ru.html (Russian).
// Usage: node tools/build-3d.mjs
import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), read = p => readFileSync(join(root, p), 'utf8')
const fonts = read('src/style.css').match(/@font-face\s*{[^}]+}/g).join('\n').replace(/url\("fonts\/([^"]+)"\)/g, (_, f) => `url("data:font/woff2;base64,${readFileSync(join(root, 'src/fonts', f)).toString('base64')}")`)
const js = (await build({ entryPoints: [join(root, 'src3d/main.js')], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', legalComments: 'none' })).outputFiles[0].text
const swap = (html, from, to) => { if (!html.includes(from)) throw new Error('marker not found: ' + from); return html.replace(from, () => to) }
let html = read('src3d/index.html')
html = swap(html, '/*css*/', swap(read('src3d/style.css'), '/*fonts*/', fonts))
html = swap(html, '/*map*/', read('src/map-data.js'))
html = swap(html, '/*js*/', '/*! three.js, MIT licence, (c) 2010-2026 three.js authors */\n' + js.replaceAll('</script', '<\\/script'))
mkdirSync(join(root, 'dist/3d'), { recursive: true })
writeFileSync(join(root, 'dist/3d/index.html'), html)
writeFileSync(join(root, 'dist/3d/ru.html'), swap(swap(html, "PAGE_LANG = 'en'", "PAGE_LANG = 'ru'"), '<html lang="en">', '<html lang="ru">'))
console.log(`dist/3d: ${(html.length / 1048576).toFixed(2)} MB per page`)
