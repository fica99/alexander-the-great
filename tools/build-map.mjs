// Builds src/map-data.js: projected land, rivers, regions, mountains, labels and the route.
// World units are kilometres (equal-area conic projection, scale = Earth radius in km).
// Usage: node tools/build-map.mjs <countries-topojson> <rivers-geojson> <out-js>
import { readFileSync, writeFileSync } from 'node:fs';
import { geoConicEqualArea, geoPath } from 'd3-geo';
import * as topojson from 'topojson-client';

const [countriesFile, riversFile, outFile] = process.argv.slice(2);
if (!outFile) {
  console.error('usage: node tools/build-map.mjs <countries-50m.json> <rivers.geojson> <out.js>');
  process.exit(1);
}

const EXTENT = [[-3700, -3500], [3800, 3600]];
const projection = geoConicEqualArea()
  .parallels([30, 42])
  .rotate([-48, 0])
  .center([0, 35])
  .scale(6371)
  .translate([0, 0])
  .clipExtent(EXTENT);

const P = (lon, lat) => {
  const p = projection([lon, lat]);
  return [round(p[0]), round(p[1])];
};
const round = (v) => Math.round(v * 10) / 10;

// Collects rings/lines from a d3 geoPath stream.
function collect(geo, { closed }) {
  const parts = [];
  let cur = null;
  const ctx = {
    moveTo(x, y) { cur = [[x, y]]; parts.push(cur); },
    lineTo(x, y) { cur.push([x, y]); },
    closePath() {},
    arc() {}, rect() {},
  };
  geoPath(projection, ctx)(geo);
  return parts.filter((p) => p.length >= (closed ? 3 : 2));
}

// Douglas-Peucker on [x,y] arrays.
function simplify(points, tol) {
  if (points.length <= 2) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  const tol2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-9;
    let best = -1, bestD = tol2;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      let t = ((px - ax) * dx + (py - ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const ex = ax + t * dx - px, ey = ay + t * dy - py;
      const d = ex * ex + ey * ey;
      if (d > bestD) { bestD = d; best = i; }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const area = (ring) => {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    s += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  }
  return Math.abs(s / 2);
};

const flat = (pts) => pts.flatMap(([x, y]) => [round(x), round(y)]);
const bbox = (pts) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x; if (y < y0) y0 = y;
    if (x > x1) x1 = x; if (y > y1) y1 = y;
  }
  return [round(x0), round(y0), round(x1), round(y1)];
};

// ---------- Land ----------
const topo = JSON.parse(readFileSync(countriesFile, 'utf8'));
const land = topojson.merge(topo, topo.objects.countries.geometries);
const landRings = collect(land, { closed: true })
  .map((r) => simplify(r, 1.6))
  .filter((r) => r.length >= 4 && area(r) > 120);
let landVerts = 0;
for (const r of landRings) landVerts += r.length;

// ---------- Rivers ----------
const RIVER_NAMES = new Map([
  ['Nile', 'nile'], ['Rosetta Branch', 'nile'], ['Damietta Branch', 'nile'],
  ['Tigris', 'tigris'], ['Dicle', 'tigris'],
  ['Euphrates', 'euphrates'], ['Firat', 'euphrates'], ['Al Furat', 'euphrates'],
  ['Shatt al Arab', 'shatt'], ['Jordan', 'jordan'],
  ['Indus', 'indus'], ['Chenab', 'chenab'], ['Sutlej', 'sutlej'],
  ['Amu  Darya', 'oxus'], ['Amu Darya', 'oxus'], ['Panj', 'oxus'],
  ['Syr Darya', 'jaxartes'], ['Naryn', 'jaxartes'],
  ['Helmand', 'helmand'], ['Ganges', 'ganges'], ['Yamuna', 'yamuna'], ['Danube', 'danube'],
]);
const riversGeo = JSON.parse(readFileSync(riversFile, 'utf8'));
const rivers = [];
for (const f of riversGeo.features) {
  const id = RIVER_NAMES.get(f.properties.name);
  if (!id) continue;
  for (const line of collect(f, { closed: false })) {
    const s = simplify(line, 1.2);
    if (s.length >= 2) rivers.push({ id, pts: flat(s), bb: bbox(s) });
  }
}
// Granicus (Biga Cayi) is too small for Natural Earth: draw it by hand.
const granicus = [[27.33, 39.93], [27.28, 40.02], [27.25, 40.12], [27.24, 40.22], [27.27, 40.33], [27.31, 40.41]].map(([a, b]) => P(a, b));
rivers.push({ id: 'granicus', pts: flat(granicus), bb: bbox(granicus) });
// Hydaspes (Jhelum) and Hyphasis (Beas) are missing from the 50m set too.
const HAND_RIVERS = {
  hydaspes: [[75.2, 33.6], [74.8, 34.08], [74.35, 34.2], [73.5, 34.35], [73.55, 33.8], [73.65, 33.15], [73.73, 32.93], [73.2, 32.55], [72.4, 32.25], [72.15, 31.15]],
  hyphasis: [[77.15, 32.3], [77.1, 31.96], [76.93, 31.71], [76.4, 31.9], [76.0, 31.97], [75.6, 31.75], [75.3, 31.5], [74.95, 31.17]],
};
for (const [id, line] of Object.entries(HAND_RIVERS)) {
  const pts = line.map(([a, b]) => P(a, b));
  rivers.push({ id, pts: flat(pts), bb: bbox(pts) });
}

// ---------- Regions (approximate, 334 BC) ----------
// Achaemenid Persian Empire. Edges that run through seas are clipped by the land mask at runtime.
const persia = [
  [26.17, 40.02], [26.38, 40.17], [26.55, 40.33], [26.7, 40.43], [27.4, 40.62], [28.0, 40.75],
  [28.98, 40.98], [29.04, 41.06], [29.08, 41.14], [29.11, 41.23], [29.3, 41.4],
  [30.5, 41.45], [32.0, 42.1], [34.9, 42.35], [36.5, 41.95], [38.5, 41.35], [40.5, 41.4], [41.6, 41.9],
  [42.6, 42.8], [44.5, 42.7], [46.5, 41.9], [48.6, 41.6],
  [50.5, 40.0], [52.8, 40.6], [54.0, 41.5], [56.0, 43.0], [58.5, 43.5], [60.5, 43.2],
  [63.5, 42.0], [66.5, 41.3], [68.5, 41.2], [70.0, 40.6], [71.5, 40.5], [72.5, 39.6], [73.0, 38.5],
  [72.0, 37.0], [73.5, 36.0], [74.5, 35.0], [73.5, 34.0], [72.5, 32.5], [71.5, 30.5], [70.5, 28.5],
  [69.5, 26.5], [68.8, 24.5],
  [67.0, 24.2], [64.0, 24.7], [61.5, 24.8], [58.5, 25.1], [56.5, 26.4], [55.0, 26.6], [52.5, 27.0],
  [50.5, 28.6], [49.2, 29.6], [48.2, 29.9],
  [47.0, 30.3], [45.5, 31.0], [44.0, 31.8], [42.5, 32.6], [41.0, 33.3], [39.5, 33.6], [38.5, 33.0],
  [37.5, 31.8], [36.5, 30.2], [35.2, 29.4], [34.7, 28.0], [35.2, 26.0], [35.9, 24.0],
  [32.9, 23.9], [30.5, 24.4], [29.0, 25.0], [28.0, 27.5], [27.0, 29.5], [25.4, 31.6],
  [25.8, 33.2], [26.6, 35.1], [27.2, 36.2], [27.05, 37.0], [26.9, 38.0], [26.6, 38.6], [26.3, 39.3],
  [26.05, 39.55], [26.08, 39.92],
].map(([a, b]) => P(a, b));

// Macedonia with Greece and Thrace (Alexander's home, 336 BC).
const home = [
  [19.3, 40.4], [20.0, 41.8], [21.5, 42.3], [23.0, 42.6], [25.0, 42.9], [27.0, 43.0], [28.6, 43.3],
  [29.2, 41.35], [28.95, 41.02], [27.9, 40.95], [27.1, 40.72], [26.62, 40.39], [26.4, 40.2],
  [26.15, 39.98], [25.5, 39.5], [25.6, 37.0], [23.5, 35.9], [21.5, 36.5], [20.3, 38.3], [19.2, 39.8],
].map(([a, b]) => P(a, b));

// ---------- Mountains (painted as brush strokes) ----------
const MOUNTAINS = {
  taurus: [[29.5, 37.0], [31.5, 37.25], [33.0, 37.1], [34.5, 37.3], [36.0, 37.8], [38.0, 38.2]],
  pontic: [[35.5, 40.8], [38.0, 40.6], [40.5, 40.7], [42.0, 41.0]],
  caucasus: [[38.5, 44.0], [41.0, 43.3], [43.5, 42.8], [45.5, 42.3], [47.5, 41.6], [49.0, 40.9]],
  zagros: [[44.0, 37.5], [45.5, 35.5], [47.0, 34.0], [49.0, 32.0], [51.0, 30.0], [53.0, 28.5], [55.5, 27.5]],
  alborz: [[48.5, 37.0], [50.5, 36.5], [52.5, 36.0], [54.5, 36.6], [56.5, 37.2]],
  hindukush: [[66.0, 35.0], [68.0, 35.3], [70.0, 35.8], [71.5, 36.3], [73.5, 36.5]],
  himalaya: [[74.2, 35.2], [75.5, 34.4], [77.0, 33.4], [79.0, 31.5], [81.0, 30.0]],
  pamir: [[72.5, 39.0], [74.0, 38.0], [75.5, 37.5]],
  haemus: [[22.5, 43.0], [24.5, 42.8], [27.0, 42.8]],
  pindus: [[20.8, 40.5], [21.3, 39.5], [21.8, 38.8]],
  lebanon: [[35.8, 33.6], [36.3, 34.4]],
};
const mountains = Object.entries(MOUNTAINS).map(([id, pts]) => ({ id, pts: flat(pts.map(([a, b]) => P(a, b))) }));

// ---------- Labels ----------
// [kind, id, English, Russian, lon, lat]; kind: city | region | sea | river | kingdom.
const LABELS = [
  ['city', 'pella', 'Pella', 'Пелла', 22.52, 40.76],
  ['city', 'troy', 'Troy', 'Троя', 26.24, 39.96],
  ['city', 'gordium', 'Gordium', 'Гордий', 31.98, 39.65],
  ['city', 'issus', 'Issus', 'Исс', 36.2, 36.85],
  ['city', 'tyre', 'Tyre', 'Тир', 35.2, 33.27],
  ['city', 'alexandria', 'Alexandria', 'Александрия', 29.92, 31.2],
  ['city', 'gaugamela', 'Gaugamela', 'Гавгамелы', 43.25, 36.36],
  ['city', 'babylon', 'Babylon', 'Вавилон', 44.42, 32.54],
  ['city', 'persepolis', 'Persepolis', 'Персеполь', 52.89, 29.93],
  ['region', 'macedonia', 'Macedonia', 'Македония', 22.6, 41.35],
  ['region', 'greece', 'Greece', 'Греция', 22.0, 38.5],
  ['region', 'asia-minor', 'Asia Minor', 'Малая Азия', 33.2, 38.9],
  ['region', 'egypt', 'Egypt', 'Египет', 30.6, 26.6],
  ['region', 'persia', 'Persian Empire', 'Персидская держава', 57.6, 31.2],
  ['region', 'india', 'India', 'Индия', 76.0, 27.0],
  ['sea', 'mediterranean', 'Mediterranean Sea', 'Средиземное море', 20.5, 34.6],
  ['sea', 'black-sea', 'Black Sea', 'Чёрное море', 34.5, 43.4],
  ['sea', 'aegean', 'Aegean Sea', 'Эгейское море', 25.1, 38.6],
  ['sea', 'caspian', 'Caspian Sea', 'Каспийское море', 50.9, 41.9],
  ['sea', 'persian-gulf', 'Persian Gulf', 'Персидский залив', 51.6, 27.9],
  ['river', 'granicus', 'Granicus', 'Граник', 27.0, 40.05],
  ['river', 'nile', 'Nile', 'Нил', 31.35, 27.6],
  ['river', 'euphrates', 'Euphrates', 'Евфрат', 39.6, 35.4],
  ['river', 'tigris', 'Tigris', 'Тигр', 43.4, 34.6],
  ['river', 'indus', 'Indus', 'Инд', 70.4, 28.4],
  ['river', 'hydaspes', 'Hydaspes', 'Гидасп', 72.7, 32.75],
  ['river', 'hyphasis', 'Hyphasis', 'Гифасис', 76.3, 31.45],
  // The kingdoms after Alexander's death: shown only in the finale.
  ['kingdom', 'k-macedonia', 'Macedonia', 'Македония', 22.0, 41.2],
  ['kingdom', 'k-egypt', 'Egypt', 'Египет', 28.6, 27.2],
  ['kingdom', 'k-seleucid', 'Seleucid Empire', 'Сирийское царство', 56.0, 31.6],
].map(([kind, id, en, ru, lon, lat]) => ({ kind, id, en, ru, at: P(lon, lat) }));

// ---------- Route (334-323 BC), simplified ----------
// `key` marks points the app refers to (captions and stops).
const ROUTE = [
  ['pella', 22.52, 40.76], [null, 23.85, 40.82], [null, 24.98, 40.95], [null, 26.08, 40.73],
  [null, 26.75, 40.57], ['sestos', 26.4, 40.23], ['abydos', 26.4, 40.17], ['troy', 26.24, 39.96],
  ['granicus', 27.25, 40.2], ['sardis', 28.04, 38.49], [null, 27.34, 37.94], ['miletus', 27.28, 37.53],
  ['halicarnassus', 27.42, 37.04], ['lycia', 29.3, 36.4], ['perge', 30.85, 36.96], [null, 30.17, 38.07],
  ['gordium', 31.98, 39.65], [null, 32.85, 39.93], [null, 34.77, 37.27], [null, 34.9, 36.92],
  ['issus', 36.2, 36.85], [null, 35.9, 35.2], [null, 35.65, 34.12], [null, 35.37, 33.56],
  ['tyre', 35.2, 33.27], [null, 34.46, 31.5], [null, 32.57, 31.04], [null, 31.25, 29.85],
  ['alexandria', 29.92, 31.2], [null, 27.23, 31.35], ['siwa', 25.52, 29.2], [null, 31.25, 29.85],
  [null, 32.57, 31.04], [null, 34.46, 31.5], [null, 35.2, 33.27], [null, 38.2, 36.0],
  ['gaugamela', 43.25, 36.36], [null, 44.01, 36.19], ['babylon1', 44.42, 32.54], [null, 48.26, 32.19],
  [null, 51.7, 30.6], ['persepolis', 52.89, 29.93], [null, 48.5, 34.8], [null, 51.43, 35.6],
  [null, 54.3, 36.2], [null, 59.5, 36.5], [null, 62.2, 34.35], [null, 62.1, 32.37], [null, 65.7, 31.6],
  [null, 69.2, 35.0], [null, 66.9, 36.76], [null, 66.96, 39.65], ['jaxartes', 69.62, 40.28],
  [null, 66.96, 39.65], [null, 66.9, 36.76], [null, 69.2, 35.0], [null, 72.8, 33.75],
  ['hydaspes', 73.7, 32.9], ['hyphasis', 75.1, 31.6], [null, 73.7, 32.9], [null, 71.6, 30.0],
  [null, 68.4, 25.4], [null, 65.0, 25.8], [null, 61.0, 27.2], [null, 57.4, 28.1], [null, 53.17, 30.2],
  [null, 52.89, 29.93], [null, 48.26, 32.19], [null, 48.5, 34.8], ['babylon', 44.42, 32.54],
].map(([key, lon, lat]) => ({ key, at: P(lon, lat) }));

// ---------- Cracks for the finale ----------
// After Alexander's death the plate breaks: a crack runs from Babylon to the sea near Cyprus,
// then splits three ways to the rim. The pieces are Macedonia, Egypt and the Seleucid Empire.
const CRACKS = {
  stem: [[44.42, 32.54], [42.6, 33.3], [40.4, 33.7], [38.3, 34.3], [36.0, 34.5], [33.2, 34.2]],
  branches: [
    [[33.2, 34.2], [30.6, 35.0], [28.3, 35.3], [26.4, 36.5], [25.6, 38.4], [25.8, 39.6], [26.4, 40.2],
      [27.3, 40.6], [28.4, 40.75], [29.05, 41.1], [29.9, 42.0], [31.2, 43.6], [32.0, 45.5]],
    [[33.2, 34.2], [30.3, 33.7], [27.4, 34.2], [24.3, 34.4], [21.0, 34.9], [17.5, 35.4]],
    [[33.2, 34.2], [34.0, 32.6], [34.3, 31.3], [34.6, 30.1], [34.95, 29.45], [34.5, 28.0], [35.5, 26.5],
      [37.0, 24.0], [38.6, 21.5]],
  ],
};
const cracks = {
  stem: flat(CRACKS.stem.map(([a, b]) => P(a, b))),
  branches: CRACKS.branches.map((b) => flat(b.map(([a, c]) => P(a, c)))),
};

const data = {
  units: 'km',
  extent: EXTENT,
  land: landRings.map((r) => ({ pts: flat(r), bb: bbox(r) })),
  rivers,
  persia: flat(persia),
  home: flat(home),
  mountains,
  labels: LABELS,
  route: ROUTE,
  cracks,
};

const json = JSON.stringify(data);
writeFileSync(outFile, `// Generated by tools/build-map.mjs. Do not edit by hand.\nwindow.MAP_DATA = ${json};\n`);
console.log(`land rings: ${landRings.length}, land vertices: ${landVerts}, rivers: ${rivers.length}, bytes: ${json.length}`);
