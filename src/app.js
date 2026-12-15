/* Alexander the Great's campaign in one minute: from Pella to India and back to Babylon.
   One clock drives everything (camera, map, DOM motion), so a capture tool can step it frame by frame. */
(function () {
  'use strict';

  const MAP = window.MAP_DATA;
  const params = new URLSearchParams(location.search);
  const CAPTURE = params.has('capture');
  const REDUCED = params.has('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COARSE = params.has('touch') || matchMedia('(pointer: coarse)').matches;

  // ---------------------------------------------------------------- texts
  // English by default; the Russian lesson opens with ?lang=ru.
  const LANG = params.get('lang') === 'ru' ? 'ru' : 'en';
  const T = {
    en: {
      docTitle: 'Alexander the Great’s campaign',
      docDescription: 'Alexander the Great’s campaign in one minute: an interactive map for a history lesson.',
      stage: 'Map of Alexander the Great’s campaign',
      sound: 'Sound',
      eraSuffix: 'BC',
      eraSr: (y) => `${y} BC`,
      title: 'Alexander the Great',
      titleFact: 'He became king of Macedonia at 20.',
      titleAside: 'His lands are orange on the map.',
      hintTouch: 'Swipe up to lead the army',
      hintDesk: 'Scroll or press Space to lead the army',
      story: [
        ['In 334 BC, Alexander went to war against Persia.', 'The Persian Empire is blue on the map. It was the largest empire of its time.'],
        ['His first victory: at the Granicus River.', 'Alexander fought in the front line and nearly died.'],
        ['Asia Minor falls to Alexander.', 'Years BC count backwards: first 334, then 333.'],
        ['At Issus, Alexander beat the Persian king Darius III.', 'Darius ran away from the battle.'],
        ['Egypt accepted Alexander as its pharaoh.', 'Here he founded a city and named it Alexandria.'],
        ['At Gaugamela, Alexander crushed the Persian army.', 'The Persian Empire fell. Now it was his.'],
        ['In India, he beat King Porus and his war elephants.', 'Porus fought bravely, so Alexander let him keep his kingdom.'],
      ],
      stopH: 'The Gordian Knot',
      stopText: 'Legend says: whoever unties this knot will rule Asia.',
      knot: 'Cut the knot',
      knotHintTouch: 'Swipe across the knot to cut it',
      knotHintDesk: 'Drag across the knot or press Enter',
      knotMiss: 'Cut through the middle of the knot',
      resultMain: 'Alexander didn’t untie the knot. He cut it with his sword!',
      resultAside: 'Ever since, people say “cut the Gordian knot”: solve a hard problem with one bold move.',
      next: 'March on',
      refuseHintTouch: 'Swipe up to march further east',
      refuseHintDesk: 'Scroll or press Space to march further east',
      refuse: ['His soldiers refused to go further.', 'They were tired after eight years of war. Alexander turned back.'],
      death: ['In 323 BC, Alexander died in Babylon. He was only 32.', 'He never lost a battle.'],
      split: ['His generals split the empire into kingdoms.', 'Greek language and culture spread across the East.'],
      quizStart: 'Answer 3 questions',
      quizProgress: (i) => `Question ${i} of 3`,
      quiz: [
        { q: 'Which empire did Alexander conquer?', a: ['The Roman Empire', 'The Persian Empire', 'The Chinese Empire'], ok: 1 },
        { q: 'What did he do with the Gordian knot?', a: ['Untied it', 'Left it alone', 'Cut it with his sword'], ok: 2 },
        { q: 'Why did Alexander turn back in India?', a: ['His soldiers refused to go on', 'He lost a battle', 'He reached the end of the world'], ok: 0 },
      ],
      quizRight: 'Right!',
      quizWrong: (a) => `Not quite. The right answer: ${a}.`,
      score: (n) => `${n} of 3`,
      scoreText: [
        'Play again and read the captions on the way.',
        'Play again and read the captions on the way.',
        'Good! Play again to get all three.',
        'Excellent! You know Alexander’s campaign.',
      ],
      restart: 'Play again',
    },
    ru: {
      docTitle: 'Поход Александра Македонского',
      docDescription: 'Поход Александра Македонского за одну минуту: интерактивная карта для урока истории в 5 классе.',
      stage: 'Карта похода Александра Македонского',
      sound: 'Звук',
      eraSuffix: 'до н. э.',
      eraSr: (y) => `${y} год до нашей эры`,
      title: 'Александр Македонский',
      titleFact: 'В 20 лет он стал царём Македонии.',
      titleAside: 'Его земли на карте — оранжевые.',
      hintTouch: 'Листай вверх — армия пойдёт',
      hintDesk: 'Крути колёсико или жми пробел — армия пойдёт',
      story: [
        ['334 год до н. э. Александр пошёл войной на Персию.', 'Персидская держава на карте — синяя. Это самая большая держава того времени.'],
        ['Первая победа — у реки Граник.', 'Александр сам бился в первых рядах и чуть не погиб.'],
        ['Малая Азия переходит к Александру.', 'Годы до нашей эры идут назад: сначала 334-й, потом 333-й.'],
        ['При Иссе Александр разбил персидского царя Дария III.', 'Дарий бежал с поля боя.'],
        ['Египет признал Александра фараоном.', 'Здесь он основал город и назвал его Александрией.'],
        ['При Гавгамелах Александр разгромил армию персов.', 'Персидская держава пала. Теперь она принадлежала ему.'],
        ['В Индии он разбил царя Пора и его боевых слонов.', 'Пор бился храбро, и Александр оставил ему царство.'],
      ],
      stopH: 'Гордиев узел',
      stopText: 'Легенда: кто развяжет этот узел, будет править Азией.',
      knot: 'Разрубить узел',
      knotHintTouch: 'Проведи пальцем по узлу, чтобы разрубить его',
      knotHintDesk: 'Проведи мышкой по узлу или нажми Enter',
      knotMiss: 'Режь через середину узла',
      resultMain: 'Александр не стал развязывать узел. Он разрубил его мечом!',
      resultAside: 'С тех пор говорят «разрубить гордиев узел» — решить трудное дело одним смелым ударом.',
      next: 'Идти дальше',
      refuseHintTouch: 'Листай вверх — дальше на восток',
      refuseHintDesk: 'Крути колёсико или жми пробел — дальше на восток',
      refuse: ['Воины отказались идти дальше.', 'Они устали за восемь лет войны. Александр повернул назад.'],
      death: ['В 323 году до н. э. Александр умер в Вавилоне. Ему было всего 32 года.', 'Он не проиграл ни одной битвы.'],
      split: ['Полководцы разделили его державу на царства.', 'А греческий язык и культура распространились по всему Востоку.'],
      quizStart: 'Ответить на 3 вопроса',
      quizProgress: (i) => `Вопрос ${i} из 3`,
      quiz: [
        { q: 'Какую державу завоевал Александр?', a: ['Римскую', 'Персидскую', 'Китайскую'], ok: 1 },
        { q: 'Что он сделал с гордиевым узлом?', a: ['Развязал', 'Не тронул', 'Разрубил мечом'], ok: 2 },
        { q: 'Почему Александр повернул назад в Индии?', a: ['Воины отказались идти дальше', 'Он проиграл битву', 'Дошёл до края земли'], ok: 0 },
      ],
      quizRight: 'Верно!',
      quizWrong: (a) => `Не совсем. Верный ответ: ${a}.`,
      score: (n) => `${n} из 3`,
      scoreText: [
        'Пройди ещё раз и читай подписи по пути.',
        'Пройди ещё раз и читай подписи по пути.',
        'Хорошо! Пройди ещё раз, чтобы ответить на все три.',
        'Отлично! Ты знаешь поход Александра.',
      ],
      restart: 'Пройти заново',
    },
  }[LANG];
  for (const l of MAP.labels) l.text = l[LANG];

  // ---------------------------------------------------------------- math
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpLog = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));
  const wrapAngle = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const lerpAngle = (a, b, t) => a + wrapAngle(b - a) * t;
  const ease = {
    linear: (t) => t,
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    out: (t) => 1 - Math.pow(1 - t, 3),
    outQuint: (t) => 1 - Math.pow(1 - t, 5),
    in: (t) => t * t * t,
    inQuad: (t) => t * t,
    outBack: (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  };
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = rng(334);

  // ---------------------------------------------------------------- clock and tweens
  let now = 0;
  let generation = 0;
  const tweens = new Set();
  function tween(dur, fn, easing = ease.inOut, delay = 0) {
    const gen = generation;
    return new Promise((resolve) => {
      tweens.add({ t0: now + delay, dur: Math.max(dur, 1e-6), fn, easing, resolve, gen });
    });
  }
  const wait = (s) => tween(s, () => {}, ease.linear);
  function runTweens() {
    for (const t of tweens) {
      const k = (now - t.t0) / t.dur;
      if (k < 0) continue;
      t.fn(t.easing(k >= 1 ? 1 : k), k >= 1 ? 1 : k);
      if (k >= 1) { tweens.delete(t); t.resolve(); }
    }
  }
  const dur = (s) => (REDUCED ? Math.min(s, 0.25) : s);

  // ---------------------------------------------------------------- route
  const route = (function build(points) {
    const P = points.map((p) => p.at);
    const xs = [], ys = [], ss = [];
    const keyS = {};
    let total = 0;
    const push = (x, y) => {
      if (xs.length) {
        const d = Math.hypot(x - xs[xs.length - 1], y - ys[ys.length - 1]);
        if (d < 0.01) return;
        total += d;
      }
      xs.push(x); ys.push(y); ss.push(total);
    };
    const get = (i) => {
      if (i < 0) { const a = P[0], b = P[1]; return [2 * a[0] - b[0], 2 * a[1] - b[1]]; }
      if (i >= P.length) { const a = P[P.length - 1], b = P[P.length - 2]; return [2 * a[0] - b[0], 2 * a[1] - b[1]]; }
      return P[i];
    };
    const knot = (a, b, t) => t + Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5) + 1e-4;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      const t0 = 0, t1 = knot(p0, p1, t0), t2 = knot(p1, p2, t1), t3 = knot(p2, p3, t2);
      const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 4));
      for (let j = 0; j < n; j++) {
        const t = t1 + ((t2 - t1) * j) / n;
        const pt = [0, 0];
        for (let c = 0; c < 2; c++) {
          const a1 = ((t1 - t) / (t1 - t0)) * p0[c] + ((t - t0) / (t1 - t0)) * p1[c];
          const a2 = ((t2 - t) / (t2 - t1)) * p1[c] + ((t - t1) / (t2 - t1)) * p2[c];
          const a3 = ((t3 - t) / (t3 - t2)) * p2[c] + ((t - t2) / (t3 - t2)) * p3[c];
          const b1 = ((t2 - t) / (t2 - t0)) * a1 + ((t - t0) / (t2 - t0)) * a2;
          const b2 = ((t3 - t) / (t3 - t1)) * a2 + ((t - t1) / (t3 - t1)) * a3;
          pt[c] = ((t2 - t) / (t2 - t1)) * b1 + ((t - t1) / (t2 - t1)) * b2;
        }
        push(pt[0], pt[1]);
        if (j === 0 && points[i].key) keyS[points[i].key] = total;
      }
    }
    const last = P[P.length - 1];
    push(last[0], last[1]);
    if (points[P.length - 1].key) keyS[points[P.length - 1].key] = total;
    return { xs: Float64Array.from(xs), ys: Float64Array.from(ys), ss: Float64Array.from(ss), keyS, total };
  })(MAP.route);

  function routeIndex(s) {
    const ss = route.ss;
    let lo = 0, hi = ss.length - 1;
    if (s <= 0) return 0;
    if (s >= ss[hi]) return hi - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ss[mid] <= s) lo = mid; else hi = mid; }
    return lo;
  }
  function posAt(s, out = [0, 0]) {
    const i = routeIndex(s);
    const ss = route.ss;
    const t = clamp((s - ss[i]) / (ss[i + 1] - ss[i] || 1));
    out[0] = lerp(route.xs[i], route.xs[i + 1], t);
    out[1] = lerp(route.ys[i], route.ys[i + 1], t);
    return out;
  }
  function headingAt(s, back = 50, ahead = 170) {
    const a = posAt(Math.max(0, s - back)), b = posAt(Math.min(route.total, s + ahead));
    return Math.atan2(b[0] - a[0], -(b[1] - a[1]));
  }
  const K = route.keyS;
  const routeBB = (function () {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < route.xs.length; i++) {
      x0 = Math.min(x0, route.xs[i]); x1 = Math.max(x1, route.xs[i]);
      y0 = Math.min(y0, route.ys[i]); y1 = Math.max(y1, route.ys[i]);
    }
    return [x0, y0, x1, y1];
  })();

  // The world is painted inside a round plate (like the tondo of a Greek cup) with a meander rim.
  const PLATE = (function () {
    const cx = (routeBB[0] + routeBB[2]) / 2, cy = (routeBB[1] + routeBB[3]) / 2;
    const r = 3200, rim = 150;
    const circle = (rad, n) => {
      const a = new Float64Array(n * 2);
      for (let i = 0; i < n; i++) { const t = (i / n) * TAU; a[2 * i] = cx + Math.cos(t) * rad; a[2 * i + 1] = cy + Math.sin(t) * rad; }
      return a;
    };
    const rIn = r + 34, rOut = r + rim - 30;
    const unitKm = (rOut - rIn) / 3;
    const N = Math.round((TAU * (r + rim / 2)) / (8 * unitKm));
    const unit = [[0, 3], [0, 0], [6, 0], [6, 2], [4, 2], [4, 1], [2, 1], [2, 3]];
    const pts = [];
    for (let n = 0; n < N; n++) for (const [x, y] of unit) pts.push([n * 8 + x, y]);
    pts.push([N * 8, 3]);
    const toXY = (x, y) => {
      const a = (x / (N * 8)) * TAU;
      const rr = rOut - (y / 3) * (rOut - rIn);
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
    };
    const out = [];
    pts.forEach(([x, y], i) => {
      if (i === 0) { out.push(...toXY(x, y)); return; }
      const [x0, y0] = pts[i - 1];
      const steps = Math.max(1, Math.ceil(Math.abs(x - x0)));
      for (let k = 1; k <= steps; k++) out.push(...toXY(x0 + ((x - x0) * k) / steps, y0 + ((y - y0) * k) / steps));
    });
    return { cx, cy, r, rim, inner: circle(r, 180), outer: circle(r + rim, 180), meander: Float64Array.from(out) };
  })();
  const keyPos = (k) => posAt(K[k]);

  // ---------------------------------------------------------------- DOM
  const $ = (id) => document.getElementById(id);
  const stage = $('stage'), world = $('world'), canvas = $('map');
  const ctx = canvas.getContext('2d');
  const ui = {
    era: $('era'), eraNum: $('era-num'), eraSr: $('era-sr'),
    sound: $('sound'), flash: $('flash'), scrim: $('scrim'),
    title: $('title'), titleH: $('title-h'),
    caption: $('caption'), capMain: $('caption-main'), capAside: $('caption-aside'),
    hint: $('hint'), hintDot: $('hint-dot'), hintText: $('hint-text'),
    stop: $('stop'), stopBackdrop: $('stop-backdrop'), stopBody: $('stop-body'),
    stopH: $('stop-h'), stopText: $('stop-text'), tondo: $('tondo'), tondoSvg: $('tondo-svg'),
    stopHint: $('stop-hint'), stopResult: $('stop-result'), resMain: $('stop-result-main'),
    resAside: $('stop-result-aside'), stopNext: $('stop-next'),
    cta: $('cta'), quizStart: $('quiz-start'),
    quiz: $('quiz'), quizQ: $('quiz-q'), quizOptions: $('quiz-options'), quizFeedback: $('quiz-feedback'),
    quizSr: $('quiz-progress-sr'), quizDots: Array.from(document.querySelectorAll('#quiz-progress i')),
    end: $('end'), endH: $('end-h'), endText: $('end-text'), restart: $('restart'),
  };
  // Put the texts of the chosen language on the page.
  (function applyTexts() {
    document.documentElement.lang = LANG;
    document.title = T.docTitle;
    document.querySelector('meta[name="description"]').setAttribute('content', T.docDescription);
    stage.setAttribute('aria-label', T.stage);
    ui.sound.setAttribute('aria-label', T.sound);
    document.querySelector('.era-suffix').textContent = T.eraSuffix;
    ui.titleH.textContent = T.title;
    document.querySelector('.title-fact').textContent = T.titleFact;
    document.querySelector('.title-aside').textContent = T.titleAside;
    ui.stopH.textContent = T.stopH;
    ui.stopText.textContent = T.stopText;
    ui.tondo.querySelector('.sr-only').textContent = T.knot;
    ui.stopNext.textContent = T.next;
    ui.quizStart.textContent = T.quizStart;
    ui.restart.textContent = T.restart;
  })();
  const COL = {
    glaze: '#15100c', glazeDeep: '#0d0907', table: '#0a0705', clay: '#8e5434', clayHi: '#a8653f',
    ember: '#f2873a', emberHi: '#ffb063', lapis: '#2f56b0', lapisHi: '#5f86e0',
    bone: '#f3e5cc',
  };

  let W = 0, H = 0, dpr = 1;
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    const maxPixels = 2.6e6;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (W * H * dpr * dpr > maxPixels) dpr = Math.sqrt(maxPixels / (W * H));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }

  // Film grain baked once.
  (function makeGrain() {
    const c = document.createElement('canvas');
    c.width = c.height = 180;
    const g = c.getContext('2d');
    const img = g.createImageData(180, 180);
    const r = rng(7);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (r() - 0.5) * 150;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    stage.style.setProperty('--grain', `url(${c.toDataURL()})`);
  })();

  // ---------------------------------------------------------------- camera
  const cam = { x: 0, y: 0, h: 0, p: 0, k: 1, D: 1000, cx: 0, cy: 0 };
  const rig = { mode: 'title', from: null, t0: 0, dur: 0 };
  const follow = { h: 0, hv: 0, north: 0 };
  let cH = 1, sH = 0, cP = 1, sP = 0, KD = 1, VMIN = -1e9;

  function fitK(kmW, kmH) { return Math.min(W / kmW, H / kmH); }

  function camTarget(mode, o) {
    if (mode === 'title') {
      const a = posAt(0), b = keyPos('gordium');
      o.x = lerp(a[0], b[0], 0.45); o.y = lerp(a[1], b[1], 0.45) + 40;
      o.h = 0; o.p = 32 * DEG; o.D = 2600; o.k = fitK(1250, 1500);
      o.cx = W / 2; o.cy = H * 0.34;
    } else if (mode === 'follow') {
      // Long marches pull the camera back (zoom.z), so the army keeps the same speed on screen.
      // Far views turn north-up: a spinning map is hard to read from far away.
      const a = posAt(motion.s);
      const z = zoom.z;
      const h = follow.h;
      const ahead = 110 * z;
      o.x = a[0] + Math.sin(h) * ahead; o.y = a[1] - Math.cos(h) * ahead;
      const mid = 0.45 * clamp((z - 3) / 5);
      o.x = lerp(o.x, PLATE.cx, mid); o.y = lerp(o.y, PLATE.cy, mid);
      o.h = lerpAngle(h, 0, follow.north);
      o.p = lerp(57, 36, clamp((z - 1) / 5)) * DEG;
      o.D = 950 * z;
      o.k = fitK(560 * z, 900 * z) * (1 - 0.16 * motion.speedNorm);
      o.cx = W / 2; o.cy = H * 0.56;
    } else if (mode === 'stop') {
      const g = keyPos('gordium');
      o.x = g[0]; o.y = g[1] + 30; o.h = 0; o.p = 36 * DEG; o.D = 1800; o.k = fitK(900, 1300);
      o.cx = W / 2; o.cy = H * 0.5;
    } else if (mode === 'end') {
      const d = 2 * (PLATE.r + PLATE.rim);
      o.x = PLATE.cx; o.y = PLATE.cy + 150;
      o.h = 0; o.p = 18 * DEG; o.D = 12000;
      o.k = fitK(d + 1100, d + 1500);
      o.cx = W / 2; o.cy = H * (W > H ? 0.42 : 0.38);
    }
    return o;
  }
  const camT = { x: 0, y: 0, h: 0, p: 0, k: 1, D: 1000, cx: 0, cy: 0 };
  function setCamMode(mode, d = 1.4) {
    rig.from = Object.assign({}, cam);
    rig.mode = mode; rig.t0 = now; rig.dur = dur(d);
    if (mode === 'follow') { follow.h = rig.from.h; follow.hv = 0; }
  }
  function updateCamera(dt) {
    if (rig.mode === 'follow') {
      // Far views look further along the road, so the heading turns slowly and calmly.
      const z = zoom.z;
      const target = headingAt(motion.s, 50 * z, 170 * z);
      const err = wrapAngle(target - follow.h);
      const w2 = 14, damp = 7.5;
      follow.hv += (err * w2 - follow.hv * damp) * dt;
      follow.h += follow.hv * dt;
      const north = state === 'return' ? 1 : clamp((z - 1.6) / 2.2);
      follow.north += (north - follow.north) * (1 - Math.exp(-dt * 2.5));
    }
    camTarget(rig.mode, camT);
    const k = rig.dur > 0 ? clamp((now - rig.t0) / rig.dur) : 1;
    if (k >= 1 || !rig.from) { Object.assign(cam, camT); return; }
    const e = ease.inOut(k), f = rig.from;
    cam.x = lerp(f.x, camT.x, e); cam.y = lerp(f.y, camT.y, e);
    cam.h = lerpAngle(f.h, camT.h, e); cam.p = lerp(f.p, camT.p, e);
    cam.k = lerpLog(f.k, camT.k, e); cam.D = lerpLog(f.D, camT.D, e);
    cam.cx = lerp(f.cx, camT.cx, e); cam.cy = lerp(f.cy, camT.cy, e);
  }
  function prepCam() {
    cH = Math.cos(cam.h); sH = Math.sin(cam.h); cP = Math.cos(cam.p); sP = Math.sin(cam.p);
    KD = cam.k * cam.D;
    VMIN = sP > 1e-4 ? (cam.D * 0.12 - cam.D) / sP : -1e9;
  }
  // Camera space: u to the right, v forward. Ground point projection.
  const PX = (u, v) => cam.cx + (u * KD) / (cam.D + v * sP);
  const PY = (u, v) => cam.cy - (v * cP * KD) / (cam.D + v * sP);
  // Any 3D point (z = height above ground, km). Returns false when behind the camera.
  const P3 = { x: 0, y: 0, s: 1 };
  function project3(wx, wy, wz) {
    const dx = wx - cam.x, dy = wy - cam.y;
    const u = dx * cH + dy * sH, v = dx * sH - dy * cH;
    const zc = v * sP + cam.D - wz * cP;
    if (zc < cam.D * 0.1) return false;
    const s = KD / zc;
    P3.x = cam.cx + u * s; P3.y = cam.cy - (v * cP + wz * sP) * s; P3.s = s / cam.k;
    return true;
  }
  function groundAt(sx, sy, out) {
    const Y = (cam.cy - sy) / KD;
    const den = cP - Y * sP;
    let v = den > 1e-3 ? (Y * cam.D) / den : 1e5;
    v = clamp(v, VMIN, 12000);
    const u = ((sx - cam.cx) * (cam.D + v * sP)) / KD;
    out[0] = cam.x + u * cH + v * sH; out[1] = cam.y + u * sH - v * cH;
    return out;
  }
  const view = [0, 0, 0, 0];
  function computeView() {
    const c = [0, 0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const pts = [[0, 0], [W, 0], [0, H], [W, H], [W / 2, 0], [W / 2, H]];
    for (const [sx, sy] of pts) {
      groundAt(sx, sy, c);
      if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0];
      if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1];
    }
    const m = 80;
    view[0] = x0 - m; view[1] = y0 - m; view[2] = x1 + m; view[3] = y1 + m;
  }
  const hit = (bb) => !(bb[2] < view[0] || bb[0] > view[2] || bb[3] < view[1] || bb[1] > view[3]);

  // ---------------------------------------------------------------- path builders (with near-plane clipping)
  let bu = new Float64Array(16384), bv = new Float64Array(16384);
  function addPolygon(path, pts, n = pts.length >> 1) {
    if (bu.length < n * 2 + 8) { bu = new Float64Array(n * 4); bv = new Float64Array(n * 4); }
    let m = 0;
    let dx = pts[2 * n - 2] - cam.x, dy = pts[2 * n - 1] - cam.y;
    let pu = dx * cH + dy * sH, pv = dx * sH - dy * cH;
    let pin = pv >= VMIN;
    for (let i = 0; i < n; i++) {
      dx = pts[2 * i] - cam.x; dy = pts[2 * i + 1] - cam.y;
      const u = dx * cH + dy * sH, v = dx * sH - dy * cH;
      const cin = v >= VMIN;
      if (cin !== pin) { const t = (VMIN - pv) / (v - pv); bu[m] = pu + (u - pu) * t; bv[m] = VMIN; m++; }
      if (cin) { bu[m] = u; bv[m] = v; m++; }
      pu = u; pv = v; pin = cin;
    }
    if (m < 3) return;
    const x0 = PX(bu[0], bv[0]), y0 = PY(bu[0], bv[0]);
    path.moveTo(x0, y0);
    for (let i = 1; i < m; i++) path.lineTo(PX(bu[i], bv[i]), PY(bu[i], bv[i]));
    // Chrome fills many small shapes about 3 times faster when they end with lineTo instead of closePath.
    path.lineTo(x0, y0);
  }
  function addPolyline(path, pts, start = 0, end = pts.length >> 1) {
    let pu = 0, pv = 0, pin = false;
    for (let i = start; i < end; i++) {
      const dx = pts[2 * i] - cam.x, dy = pts[2 * i + 1] - cam.y;
      const u = dx * cH + dy * sH, v = dx * sH - dy * cH;
      const cin = v >= VMIN;
      if (i === start) { if (cin) path.moveTo(PX(u, v), PY(u, v)); }
      else if (cin && pin) path.lineTo(PX(u, v), PY(u, v));
      else if (cin) { const t = (VMIN - pv) / (v - pv), iu = pu + (u - pu) * t; path.moveTo(PX(iu, VMIN), PY(iu, VMIN)); path.lineTo(PX(u, v), PY(u, v)); }
      else if (pin) { const t = (VMIN - pv) / (v - pv), iu = pu + (u - pu) * t; path.lineTo(PX(iu, VMIN), PY(iu, VMIN)); }
      pu = u; pv = v; pin = cin;
    }
  }
  // Ribbon along the route between s0 and s1, half-width w km, as a world polygon.
  let ribbon = new Float64Array(4096);
  function addRibbon(path, s0, s1, w) {
    if (s1 - s0 < 0.5) return;
    const i0 = routeIndex(s0) + 1, i1 = routeIndex(s1);
    const step = Math.max(1, Math.floor((i1 - i0) / 900));
    const idx = [];
    idx.push(-1);
    for (let i = i0; i <= i1; i += step) idx.push(i);
    idx.push(-2);
    const n = idx.length;
    if (ribbon.length < n * 4) ribbon = new Float64Array(n * 8);
    const a = [0, 0], b = [0, 0];
    const pt = (j, out) => {
      const i = idx[j];
      if (i === -1) return posAt(s0, out);
      if (i === -2) return posAt(s1, out);
      out[0] = route.xs[i]; out[1] = route.ys[i]; return out;
    };
    for (let j = 0; j < n; j++) {
      pt(Math.max(0, j - 1), a); pt(Math.min(n - 1, j + 1), b);
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const c = pt(j, [0, 0]);
      ribbon[2 * j] = c[0] - ty * w; ribbon[2 * j + 1] = c[1] + tx * w;
      ribbon[2 * (2 * n - 1 - j)] = c[0] + ty * w; ribbon[2 * (2 * n - 1 - j) + 1] = c[1] - tx * w;
    }
    addPolygon(path, ribbon, 2 * n);
  }
  function routePolyline(path, s0, s1) {
    if (s1 - s0 < 0.5) return;
    const i0 = routeIndex(s0) + 1, i1 = routeIndex(s1);
    const a = posAt(s0), b = posAt(s1);
    const n = Math.max(0, i1 - i0 + 1) + 2;
    const tmp = new Float64Array(n * 2);
    tmp[0] = a[0]; tmp[1] = a[1];
    let j = 1;
    for (let i = i0; i <= i1; i++, j++) { tmp[2 * j] = route.xs[i]; tmp[2 * j + 1] = route.ys[i]; }
    tmp[2 * j] = b[0]; tmp[2 * j + 1] = b[1];
    addPolyline(path, tmp, 0, j + 1);
  }

  // ---------------------------------------------------------------- story state
  // Two stops end a chapter: the Gordian knot, and the river in India where the army refused to go on.
  const GATES = [{ key: 'gordium', kind: 'knot' }, { key: 'hyphasis', kind: 'refuse' }];
  let gateIdx = 0;
  let gate = K.gordium;
  // The next goal pulses on the map, and a dotted road leads to it.
  const MILESTONES = ['gordium', 'issus', 'alexandria', 'gaugamela', 'hydaspes', 'hyphasis'];
  function nextMilestone(s) {
    for (const k of MILESTONES) if (K[k] > s + 1) return k;
    return null;
  }
  const CONQUEST_FROM = K.abydos;
  const motion = { s: 0, target: 0, vel: 0, speed: 0, speedNorm: 0, dragging: false, moved: false, lastInput: -10, lastS: 0 };
  const fx = {};
  function resetFx() {
    Object.assign(fx, {
      persiaPulse: 0, ring: null, pella: 1, flood: null, found: 0, foundRing: -1,
      sun: 1, balk: 0, crack: 0, split: 0, kingdoms: 0, babylon: 0,
    });
  }
  resetFx();
  const zoom = { z: 1 };
  let state = 'title';
  let storyIndex = 0;
  let eraYear = 336;

  // Long marches cover more ground per swipe, and the camera pulls back to match:
  // every chapter takes a swipe or two, and the army keeps the same speed on screen.
  const PACE = [
    [0, 1], [K.gordium, 1], [K.gordium + 220, 1.4], [K.issus - 80, 1.4], [K.issus + 260, 2.4],
    [K.alexandria - 260, 2.4], [K.alexandria + 220, 4], [K.gaugamela - 700, 4.2], [K.gaugamela + 250, 4.2],
    [K.gaugamela + 1300, 10.5], [K.hydaspes - 1700, 10.5], [K.hydaspes - 160, 1.6], [K.hyphasis, 1.3],
    [K.hyphasis + 700, 9], [Infinity, 9],
  ];
  const ZOOM_MAX = 9; // beyond this the whole plate is in view already
  function paceAt(s) {
    for (let i = 1; i < PACE.length; i++) {
      if (s <= PACE[i][0]) {
        const [s0, p0] = PACE[i - 1], [s1, p1] = PACE[i];
        return lerp(p0, p1, ease.inOutSine(clamp((s - s0) / (s1 - s0))));
      }
    }
    return PACE[PACE.length - 1][1];
  }

  // Captions appear where things happened. Entries without text only turn the years.
  const STORY = [
    { s: K.sestos - 20, year: 334, fx: 'persia', dot: 'lapis', text: 0 },
    { s: K.granicus - 5, fx: 'battle', at: 'granicus', text: 1 },
    { s: K.lycia - 40, year: 333, text: 2 },
    { s: K.issus - 5, fx: 'battle', at: 'issus', text: 3 },
    { s: K.alexandria - 10, year: 332, fx: 'found', at: 'alexandria', text: 4 },
    { s: K.gaugamela - 5, year: 331, fx: 'battle flood', at: 'gaugamela', text: 5 },
    { s: K.persepolis, year: 330 },
    { s: K.persepolis + 1900, year: 329 },
    { s: K.jaxartes + 400, year: 328 },
    { s: K.jaxartes + 1100, year: 327 },
    { s: K.hydaspes - 5, year: 326, fx: 'battle', at: 'hydaspes', text: 6 },
    { s: K.hyphasis + 1300, year: 325 },
    { s: K.hyphasis + 2800, year: 324 },
  ].map((st) => (st.text === undefined ? st : Object.assign(st, { main: T.story[st.text][0], aside: T.story[st.text][1] })));
  // Slow-down "beats" near captions and stops, so a fast swipe still gives time to read.
  function beat(s) {
    let f = 1;
    const p = paceAt(s);
    for (const st of STORY) {
      if (!st.main) continue;
      const d = (s - st.s) / p;
      if (d > -40 && d < 160) f = Math.min(f, 0.38 + 0.62 * clamp(Math.abs(d - 50) / 110));
    }
    const toGate = (gate - s) / p;
    if (toGate < 260) f = Math.min(f, 0.45 + 0.55 * clamp(toGate / 260));
    return f;
  }
  // At the Hyphasis the way on leads east: the standard lunges that way, the army stays.
  const balkDir = (function () {
    const a = posAt(K.hyphasis - 80), b = keyPos('hyphasis');
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  })();

  // ---------------------------------------------------------------- conquest swath
  // Inside the Persian Empire the swath shows land taken from Persia; India lay outside it.
  function swath(from, to) {
    const list = [];
    for (let s = from; s < to + 10; s += 55) {
      const p = posAt(s);
      list.push({ s, x: p[0], y: p[1] });
    }
    return list;
  }
  const conquestPersia = swath(CONQUEST_FROM, K.gaugamela);
  const conquestIndia = swath(K.hydaspes - 450, K.hyphasis);
  const circlePts = new Float64Array(28 * 2);
  const floodPts = new Float64Array(64 * 2);
  function conquestPath(list) {
    const path = new Path2D();
    let any = false;
    const R = 175;
    for (const c of list) {
      const g = clamp((motion.s - c.s) / 260);
      if (g <= 0) break;
      const r = R * ease.out(g);
      const bb = [c.x - r, c.y - r, c.x + r, c.y + r];
      if (!hit(bb)) continue;
      // Small circles on screen need fewer points.
      const n = Math.round(clamp(r * cam.k * 0.3, 10, 28));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        circlePts[2 * i] = c.x + Math.cos(a) * r;
        circlePts[2 * i + 1] = c.y + Math.sin(a) * r;
      }
      addPolygon(path, circlePts, n);
      any = true;
    }
    return any ? path : null;
  }

  // ---------------------------------------------------------------- particles
  const dust = [];
  function spawnDust(dt) {
    // Dust is too small to see from far away.
    if (REDUCED || zoom.z > 2.2 || motion.speed < 25 * zoom.z) return;
    const n = (motion.speed / zoom.z) * dt * 0.05;
    let count = Math.floor(n) + (rand() < n % 1 ? 1 : 0);
    const a = posAt(motion.s);
    const h = follow.h;
    while (count-- > 0 && dust.length < 140) {
      const back = 6 + rand() * 16;
      dust.push({
        x: a[0] - Math.sin(h) * back + (rand() - 0.5) * 18,
        y: a[1] + Math.cos(h) * back + (rand() - 0.5) * 18,
        z: 0, vz: 4 + rand() * 9, life: 0, max: 0.9 + rand() * 0.8, r: 1 + rand() * 1.6,
      });
    }
  }
  function updateDust(dt) {
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.life += dt; d.z += d.vz * dt; d.vz *= Math.exp(-dt * 1.5);
      if (d.life > d.max) dust.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------- rendering
  const mountainMarks = (function () {
    const marks = [];
    for (const m of MAP.mountains) {
      const p = m.pts;
      for (let i = 0; i < p.length / 2 - 1; i++) {
        const ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * i + 2], by = p[2 * i + 3];
        const len = Math.hypot(bx - ax, by - ay);
        let tx = (bx - ax) / len, ty = (by - ay) / len;
        let nx = -ty, ny = tx;
        if (ny > 0) { nx = -nx; ny = -ny; }
        const steps = Math.max(1, Math.round(len / 42));
        for (let j = 0; j < steps; j++) {
          const t = (j + 0.5) / steps;
          const cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t;
          const size = 16 + ((j * 7) % 5) * 2;
          marks.push([
            cx - tx * size, cy - ty * size,
            cx + nx * size * 1.1, cy + ny * size * 1.1,
            cx + tx * size, cy + ty * size,
          ]);
        }
      }
    }
    return marks;
  })();

  const labelBoxes = [];
  // Screen areas covered by text blocks: map labels stay out of them.
  const uiRects = [];
  let uiRectsAge = 99;
  function refreshUiRects() {
    uiRects.length = 0;
    for (const el of [ui.era, ui.sound]) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) uiRects.push([r.left - 6, r.top - 4, r.right + 6, r.bottom + 4]);
    }
    // Text blocks sit bottom-left: keep the whole corner below their top edge clear,
    // so no map label hangs between the lines or under the text.
    const els = [];
    if (ui.title.style.visibility !== 'hidden') els.push(ui.title.querySelector('.title-h'), ui.title.querySelector('.title-fact'), ui.title.querySelector('.title-aside'));
    if (ui.capMain.textContent) els.push(ui.capMain, ui.capAside);
    if (hint.alpha > 0.05) els.push(ui.hint);
    for (const el of [ui.cta, ui.quiz, ui.end]) if (!el.hidden) els.push(el);
    let top = Infinity, right = 0;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      top = Math.min(top, r.top);
      right = Math.max(right, r.right);
    }
    // While the march runs, captions come and go: keep their zone clear all the time.
    if (state === 'march' || state === 'title' || state === 'refuse' || state === 'return') { top = Math.min(top, H * 0.72); right = W; }
    if (top < Infinity) uiRects.push([-100, top - 6, right + 24, H + 100]);
  }
  function placeLabel(x, y, w, h) {
    for (const b of labelBoxes) if (x < b[2] && x + w > b[0] && y < b[3] && y + h > b[1]) return false;
    labelBoxes.push([x - 4, y - 3, x + w + 4, y + h + 3]);
    return true;
  }
  const LABEL_STYLE = {
    region: { font: '600 15px Geologica', color: 'rgba(243,229,204,0.86)', pri: 2, spacing: '0.5px' },
    city: { font: '500 13px Geologica', color: 'rgba(243,229,204,0.92)', pri: 3, spacing: '0px' },
    sea: { font: 'italic 400 13px Geologica', color: 'rgba(243,229,204,0.42)', pri: 1, spacing: '0.4px' },
    river: { font: 'italic 500 12px Geologica', color: 'rgba(21,16,12,0.85)', pri: 0, spacing: '0px' },
    kingdom: { font: '700 16px Geologica', color: COL.bone, pri: 4, spacing: '0.2px' },
  };
  // Kingdom names belong to the finale only.
  const labelOrder = MAP.labels.filter((l) => l.kind !== 'kingdom').sort((a, b) => LABEL_STYLE[b.kind].pri - LABEL_STYLE[a.kind].pri);
  const hasLetterSpacing = 'letterSpacing' in CanvasRenderingContext2D.prototype;

  const FINALE = new Set(['finale', 'quiz', 'end']);
  // When the plate breaks, the world is painted off screen first, then drawn as pieces.
  const off = document.createElement('canvas');
  const offCtx = off.getContext('2d');
  function render() {
    prepCam();
    computeView();
    const finale = FINALE.has(state);
    const broken = finale && fx.crack > 0;
    if (broken && (off.width !== canvas.width || off.height !== canvas.height)) { off.width = canvas.width; off.height = canvas.height; }
    const g = broken ? offCtx : ctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = COL.table;
    g.fillRect(0, 0, W, H);

    // The plate: clay rim with a meander, glaze inside.
    const rimPath = new Path2D();
    addPolygon(rimPath, PLATE.outer);
    addPolygon(rimPath, PLATE.inner);
    g.fillStyle = COL.clay;
    g.fill(rimPath, 'evenodd');
    const meander = new Path2D();
    addPolyline(meander, PLATE.meander);
    g.lineJoin = 'miter';
    g.lineCap = 'butt';
    g.strokeStyle = COL.glaze;
    g.lineWidth = clamp(cam.k * 9, 0.7, 2.4);
    g.stroke(meander);
    const plate = new Path2D();
    addPolygon(plate, PLATE.inner);
    g.save();
    g.clip(plate);
    g.fillStyle = COL.glaze;
    g.fillRect(0, 0, W, H);

    // Land.
    const land = new Path2D();
    for (const r of MAP.land) if (hit(r.bb)) addPolygon(land, r.pts);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(243,229,204,0.16)';
    g.lineWidth = 3;
    g.stroke(land);
    g.fillStyle = COL.clay;
    g.fill(land, 'evenodd');

    g.save();
    g.clip(land, 'evenodd');
    const home = new Path2D();
    addPolygon(home, MAP.home);
    g.fillStyle = COL.ember;
    g.fill(home);
    const persia = new Path2D();
    addPolygon(persia, MAP.persia);
    const won = fx.flood && fx.flood.t >= 1;
    g.fillStyle = won ? COL.ember : fx.persiaPulse > 0 ? mixColor(COL.lapis, COL.lapisHi, fx.persiaPulse) : COL.lapis;
    g.fill(persia);
    if (!won) {
      g.save();
      g.clip(persia);
      const cq = conquestPath(conquestPersia);
      if (cq) { g.fillStyle = COL.ember; g.fill(cq); }
      // After Gaugamela the orange floods the whole Persian Empire.
      if (fx.flood) {
        const { x, y, r, t } = fx.flood;
        for (let i = 0; i < 64; i++) {
          const a = (i / 64) * TAU;
          floodPts[2 * i] = x + Math.cos(a) * r; floodPts[2 * i + 1] = y + Math.sin(a) * r;
        }
        const wave = new Path2D();
        addPolygon(wave, floodPts);
        g.fillStyle = COL.ember;
        g.fill(wave);
        g.strokeStyle = `rgba(255,224,181,${(0.9 * (1 - t)).toFixed(3)})`;
        g.lineWidth = 2 + 6 * (1 - t);
        g.stroke(wave);
      }
      g.restore();
    }
    const ci = conquestPath(conquestIndia);
    if (ci) { g.fillStyle = COL.ember; g.fill(ci); }
    // Painted mountains.
    const mpath = new Path2D();
    for (const m of mountainMarks) {
      if (m[2] < view[0] || m[2] > view[2] || m[3] < view[1] || m[3] > view[3]) continue;
      addPolyline(mpath, m, 0, 3);
    }
    g.strokeStyle = 'rgba(21,16,12,0.62)';
    g.lineWidth = 1.7;
    g.stroke(mpath);
    // Rivers.
    const rpath = new Path2D();
    for (const r of MAP.rivers) if (hit(r.bb)) addPolyline(rpath, r.pts);
    g.strokeStyle = 'rgba(21,16,12,0.8)';
    g.lineWidth = 1.4;
    g.stroke(rpath);
    // Inner relief line along the coast.
    g.strokeStyle = 'rgba(21,16,12,0.5)';
    g.lineWidth = 2.6;
    g.stroke(land);
    g.restore();

    drawRoute(g);
    g.restore();
    labelBoxes.length = 0;
    for (const r of uiRects) labelBoxes.push(r);
    drawMarkers(g);
    drawArmy(g);
    if (!finale) drawLabels(g);
    drawFog(g);
    if (broken) drawPieces(ctx);
    if (finale) drawFinaleLabels(ctx);
  }

  function mixColor(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(lerp(pa >> 16, pb >> 16, t));
    const gg = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
    const bl = Math.round(lerp(pa & 255, pb & 255, t));
    return `rgb(${r},${gg},${bl})`;
  }

  function widthFactor() { return clamp(0.75 / cam.k, 1, 6); }

  function drawRoute(g) {
    const s = motion.s;
    const wf = widthFactor();
    // The road ahead, up to the next goal.
    const goal = state === 'march' || state === 'title' ? nextMilestone(s) : null;
    if (goal) {
      const ap = new Path2D();
      routePolyline(ap, s, K[goal]);
      g.save();
      g.setLineDash([1, 7]);
      g.lineDashOffset = REDUCED ? 0 : -now * 14;
      g.strokeStyle = 'rgba(243,229,204,0.55)';
      g.lineWidth = 2.2;
      g.stroke(ap);
      g.restore();
    }
    // The road behind: glow + bright core.
    if (s > 0.5) {
      const glow = new Path2D();
      addRibbon(glow, 0, s, 11 * wf);
      g.fillStyle = 'rgba(255,176,99,0.28)';
      g.fill(glow);
      const core = new Path2D();
      addRibbon(core, 0, s, 3.6 * wf);
      g.fillStyle = '#ffe0b5';
      g.fill(core);
    }
  }

  // Won battles leave crossed swords on the map.
  const BATTLES = ['granicus', 'issus', 'gaugamela', 'hydaspes'];
  const battleDone = (k) => motion.s > K[k] - 5 || FINALE.has(state);
  function drawMarkers(g) {
    // In the finale the cities step back for the names of the new kingdoms.
    const dotsA = 1 - fx.kingdoms;
    g.globalAlpha = dotsA;
    // A new city: Alexandria glows gold.
    if (fx.found > 0.01 && dotsA > 0.01) {
      const p = keyPos('alexandria');
      if (project3(p[0], p[1], 0)) {
        const glow = g.createRadialGradient(P3.x, P3.y, 0, P3.x, P3.y, 18);
        glow.addColorStop(0, `rgba(255,208,138,${(0.6 * fx.found).toFixed(3)})`);
        glow.addColorStop(1, 'rgba(255,208,138,0)');
        g.fillStyle = glow;
        g.beginPath(); g.arc(P3.x, P3.y, 18, 0, TAU); g.fill();
        if (fx.foundRing >= 0) {
          const t = fx.foundRing;
          g.beginPath();
          g.arc(P3.x, P3.y, 6 + 42 * ease.out(t), 0, TAU);
          g.strokeStyle = `rgba(255,224,181,${((1 - t) * 0.9).toFixed(3)})`;
          g.lineWidth = 2.5 * (1 - t) + 0.5;
          g.stroke();
        }
      }
    }
    // City dots (a won battle shows swords there instead).
    for (const l of MAP.labels) {
      if (l.kind !== 'city' || dotsA <= 0.01) continue;
      if (BATTLES.includes(l.id) && battleDone(l.id)) continue;
      if (!project3(l.at[0], l.at[1], 0)) continue;
      const r = 3.2 * clamp(P3.s, 0.7, 1.3);
      g.beginPath();
      g.arc(P3.x, P3.y, r, 0, TAU);
      g.fillStyle = l.id === 'alexandria' && fx.found > 0 ? mixColor(COL.bone, '#ffc875', fx.found) : COL.bone;
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = COL.glaze;
      g.stroke();
    }
    g.globalAlpha = 1;
    for (const k of BATTLES) {
      if (!battleDone(k)) continue;
      const p = keyPos(k);
      if (!project3(p[0], p[1], 0)) continue;
      const sz = (cam.k > 0.2 ? 8 : 6) * clamp(P3.s, 0.8, 1.3);
      drawCrossed(g, P3.x, P3.y, sz);
      labelBoxes.push([P3.x - sz - 2, P3.y - sz - 2, P3.x + sz + 2, P3.y + sz + 2]);
      // The Granicus has no city dot: its name goes next to the swords.
      if (k === 'granicus' && cam.k > 0.2 && !FINALE.has(state)) {
        g.font = '600 13px Geologica';
        const tw = g.measureText(GRANICUS).width;
        const lx = P3.x + sz + 6;
        if (P3.x - sz > 4 && lx + tw < W - 6 && placeLabel(lx, P3.y - 8, tw, 16)) {
          g.textBaseline = 'middle';
          g.lineWidth = 3;
          g.strokeStyle = 'rgba(21,16,12,0.75)';
          g.strokeText(GRANICUS, lx, P3.y);
          g.fillStyle = COL.bone;
          g.fillText(GRANICUS, lx, P3.y);
        }
      }
    }
    // Battle ring.
    if (fx.ring) {
      const { x, y, t, z } = fx.ring;
      const r = (20 + 170 * ease.out(t)) * z;
      const path = new Path2D();
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * TAU;
        circlePts40[2 * i] = x + Math.cos(a) * r; circlePts40[2 * i + 1] = y + Math.sin(a) * r;
      }
      addPolygon(path, circlePts40);
      g.strokeStyle = `rgba(255,224,181,${(1 - t) * 0.9})`;
      g.lineWidth = 3 * (1 - t) + 1;
      g.stroke(path);
    }
    // The next goal pulses.
    if (state === 'march' || state === 'title') {
      const goal = nextMilestone(motion.s);
      const p = goal && keyPos(goal);
      if (p && project3(p[0], p[1], 0)) {
        const ph = REDUCED ? 0.3 : (now * 0.9) % 1;
        g.beginPath();
        g.arc(P3.x, P3.y, 6 + ph * 22, 0, TAU);
        g.strokeStyle = `rgba(255,176,99,${(1 - ph) * 0.85})`;
        g.lineWidth = 2;
        g.stroke();
      }
    }
    // Pella glows on the title screen.
    if (fx.pella > 0.01) {
      const p = posAt(0);
      if (project3(p[0], p[1], 0)) {
        const ph = REDUCED ? 0.3 : (now * 0.7) % 1;
        g.beginPath();
        g.arc(P3.x, P3.y, 7 + ph * 26, 0, TAU);
        g.strokeStyle = `rgba(255,224,181,${(1 - ph) * 0.9 * fx.pella})`;
        g.lineWidth = 2;
        g.stroke();
      }
    }
  }
  const circlePts40 = new Float64Array(80);

  function drawCrossed(g, x, y, s) {
    g.save();
    g.translate(x, y);
    g.lineCap = 'round';
    g.strokeStyle = COL.glaze;
    g.lineWidth = 4.2;
    g.beginPath();
    g.moveTo(-s, s); g.lineTo(s, -s); g.moveTo(s, s); g.lineTo(-s, -s);
    g.stroke();
    g.strokeStyle = COL.bone;
    g.lineWidth = 2;
    g.stroke();
    g.restore();
  }

  function drawArmy(g) {
    const a = posAt(motion.s);
    const h = rig.mode === 'follow' ? follow.h : headingAt(motion.s);
    const fxv = Math.sin(h), fyv = -Math.cos(h), rxv = Math.cos(h), ryv = Math.sin(h);
    const wf = widthFactor();
    // Shadow.
    if (cam.k > 0.45 && project3(a[0], a[1], 0)) {
      g.save();
      g.translate(P3.x, P3.y);
      g.scale(1, Math.max(0.35, cP * 0.2 + sP * 0.2 + 0.25));
      g.beginPath();
      g.arc(0, 0, 13 * clamp(P3.s * wf, 0.6, 2.4), 0, TAU);
      g.fillStyle = 'rgba(8,5,3,0.45)';
      g.fill();
      g.restore();
    }
    // Companions in a wedge behind the standard (only when the camera is close).
    const close = cam.k * (project3(a[0], a[1], 0) ? P3.s : 1);
    const moving = motion.speed > 8;
    if (close > 0.3) {
      const vis = clamp((close - 0.3) / 0.2);
      for (let row = 0; row < 5; row++) {
        for (let c = -row; c <= row; c++) {
          const back = (5 + row * 4.2) * wf;
          const side = c * 3.6 * wf;
          const bob = moving ? Math.abs(Math.sin(now * 12 + row * 1.7 + c * 0.9)) * 1.4 * wf : 0;
          const x = a[0] - fxv * back + rxv * side, y = a[1] - fyv * back + ryv * side;
          if (!project3(x, y, bob)) continue;
          const r = clamp(1.25 * P3.s * close * wf, 0.9, 2.6);
          g.globalAlpha = vis;
          g.fillStyle = COL.glaze;
          g.fillRect(P3.x - r - 0.6, P3.y - r * 2 - 0.6, r * 2 + 1.2, r * 2.6 + 1.2);
          g.fillStyle = (row + c) % 2 ? '#ffd29a' : COL.emberHi;
          g.fillRect(P3.x - r, P3.y - r * 2, r * 2, r * 2.6);
          g.globalAlpha = 1;
        }
      }
    }
    // Dust.
    for (const d of dust) {
      if (!project3(d.x, d.y, d.z)) continue;
      const t = d.life / d.max;
      g.fillStyle = `rgba(243,229,204,${(1 - t) * 0.32})`;
      g.beginPath();
      g.arc(P3.x, P3.y, (d.r + t * 4) * clamp(P3.s, 0.5, 1.6), 0, TAU);
      g.fill();
    }
    // Standard: the Vergina sun floating above the army.
    // At the Hyphasis it lunges ahead alone: the soldiers do not follow.
    if (fx.sun > 0.01) {
      const float = cam.k > 0.3 ? 16 * wf + (REDUCED ? 0 : Math.sin(now * 2.2) * 1.5 * wf) : 0;
      const bx = a[0] + balkDir[0] * 75 * fx.balk, by = a[1] + balkDir[1] * 75 * fx.balk;
      if (project3(bx, by, float)) {
        const sr = cam.k > 0.3 ? clamp(11 * P3.s * wf, 8, 18) : 7;
        g.globalAlpha = fx.sun;
        drawSun(g, P3.x, P3.y, sr, REDUCED ? 0 : now * 0.35);
        g.globalAlpha = 1;
        labelBoxes.push([P3.x - sr * 1.4, P3.y - sr * 1.4, P3.x + sr * 1.4, P3.y + sr * 1.4]);
      }
    }
  }

  function drawSun(g, x, y, r, rot) {
    g.save();
    g.translate(x, y);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, r * 3.2);
    glow.addColorStop(0, 'rgba(255,190,110,0.55)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(0, 0, r * 3.2, 0, TAU); g.fill();
    g.rotate(rot);
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const w = (TAU / 16) * 0.3;
      g.moveTo(Math.cos(a - w) * r * 0.42, Math.sin(a - w) * r * 0.42);
      g.lineTo(Math.cos(a) * r * (i % 2 ? 0.86 : 1), Math.sin(a) * r * (i % 2 ? 0.86 : 1));
      g.lineTo(Math.cos(a + w) * r * 0.42, Math.sin(a + w) * r * 0.42);
    }
    g.fillStyle = '#ffd08a';
    g.fill();
    g.beginPath(); g.arc(0, 0, r * 0.36, 0, TAU); g.fillStyle = '#ffe9c4'; g.fill();
    g.restore();
  }

  const GRANICUS = MAP.labels.find((l) => l.id === 'granicus').text;
  // Each kind keeps one font; the depth scale comes from the transform.
  // Changing the canvas font is slow on weak phones, a transform is cheap.
  const labelWidths = new Map();
  function drawLabels(g) {
    g.textBaseline = 'middle';
    let curKind = '';
    for (const l of labelOrder) {
      const st = LABEL_STYLE[l.kind];
      if ((l.kind === 'sea' || l.kind === 'river') && cam.k < 0.16) continue;
      if (!project3(l.at[0], l.at[1], 0)) continue;
      const sc = clamp(P3.s, 0.72, 1.25);
      // After Gaugamela the Persian Empire is gone: its name fades with the blue.
      const fade = clamp((P3.s - 0.3) / 0.25) * (l.id === 'persia' && fx.flood ? 1 - fx.flood.t : 1);
      if (fade <= 0.02) continue;
      if (P3.x < -80 || P3.x > W + 80 || P3.y < -20 || P3.y > H + 20) continue;
      if (l.kind !== curKind) {
        curKind = l.kind;
        g.font = st.font;
        if (hasLetterSpacing) g.letterSpacing = st.spacing;
      }
      let w0 = labelWidths.get(l.text);
      if (w0 === undefined) { w0 = g.measureText(l.text).width; labelWidths.set(l.text, w0); }
      const w = w0 * sc, hgt = 16 * sc;
      if (l.id === 'granicus' && battleDone('granicus')) continue;
      // Where the name may go: a city name right, left, above or below its dot;
      // a region name centred, a little up or down if needed.
      let spots;
      if (l.kind === 'city') {
        const right = [P3.x + 8, 0], left = [P3.x - 8 - w, 0];
        const above = [P3.x - w / 2, -1.25 * hgt], below = [P3.x - w / 2, 1.25 * hgt];
        spots = [right, left, above, below];
      } else {
        spots = [0, -1.6, 1.6, -2.5, 2.5].map((t) => [P3.x - w / 2, t * hgt]);
      }
      let x = null, y = null;
      for (const [sx, dy] of spots) {
        if (sx < 6 || sx + w > W - 6) continue;
        if (placeLabel(sx, P3.y + dy - hgt / 2, w, hgt)) { x = sx; y = P3.y + dy; break; }
      }
      if (x === null) continue;
      g.save();
      g.translate(x, y);
      g.scale(sc, sc);
      g.globalAlpha = fade;
      if (l.kind === 'city' || l.kind === 'region') {
        g.lineWidth = l.kind === 'region' ? 4 : 3;
        g.strokeStyle = l.kind === 'region' ? 'rgba(21,16,12,0.55)' : 'rgba(21,16,12,0.75)';
        g.strokeText(l.text, 0, 0);
      }
      g.fillStyle = st.color;
      g.fillText(l.text, 0, 0);
      g.restore();
    }
    if (hasLetterSpacing) g.letterSpacing = '0px';
  }

  // ---------------------------------------------------------------- the broken plate
  // After Alexander's death the plate cracks: from Babylon to the sea near Cyprus, then three ways
  // to the rim. The pieces are the kingdoms of his generals: Macedonia, Egypt and the Seleucid Empire.
  const CRACK = (function () {
    const r = rng(323);
    // Real cracks zigzag: split each line into short steps with a small sideways jitter.
    const jag = (pts) => {
      const out = [pts[0], pts[1]];
      for (let i = 2; i < pts.length; i += 2) {
        const x0 = pts[i - 2], y0 = pts[i - 1], x1 = pts[i], y1 = pts[i + 1];
        const len = Math.hypot(x1 - x0, y1 - y0) || 1;
        const n = Math.max(1, Math.round(len / 45));
        const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
        for (let k = 1; k <= n; k++) {
          const t = k / n, j = k === n ? 0 : (r() - 0.5) * 38;
          out.push(x0 + (x1 - x0) * t + nx * j, y0 + (y1 - y0) * t + ny * j);
        }
      }
      return Float64Array.from(out);
    };
    const Rfar = (PLATE.r + PLATE.rim) * 1.3;
    const toRim = (pts) => {
      const n = pts.length, x = pts[n - 2], y = pts[n - 1];
      const dx = x - PLATE.cx, dy = y - PLATE.cy, l = Math.hypot(dx, dy) || 1;
      return [...pts, PLATE.cx + (dx / l) * Rfar, PLATE.cy + (dy / l) * Rfar];
    };
    const stem = jag(MAP.cracks.stem);
    const branches = MAP.cracks.branches.map((b) => jag(toRim(b)));
    const J = [branches[0][0], branches[0][1]];
    const inside = (poly, x, y) => {
      let c = false;
      for (let i = 0, j = poly.length / 2 - 1; i < poly.length / 2; j = i++) {
        const xi = poly[2 * i], yi = poly[2 * i + 1], xj = poly[2 * j], yj = poly[2 * j + 1];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    // A piece lies between two neighbouring cracks, closed by an arc outside the plate.
    const endAngle = (b) => Math.atan2(b[b.length - 1] - PLATE.cy, b[b.length - 2] - PLATE.cx);
    const order = branches.map((b) => ({ b, a: endAngle(b) })).sort((p, q) => p.a - q.a);
    const kingdoms = MAP.labels.filter((l) => l.kind === 'kingdom');
    // How far each piece drifts (px) and turns (radians) once the plate breaks.
    const MOVE = { 'k-macedonia': [12, -0.035], 'k-egypt': [11, 0.03], 'k-seleucid': [5, 0.008] };
    const pieces = order.map((o, k) => {
      const next = order[(k + 1) % order.length];
      const a0 = o.a;
      let a1 = next.a;
      if (a1 <= a0) a1 += TAU;
      const poly = Array.from(o.b);
      const steps = Math.max(2, Math.ceil((a1 - a0) / 0.04));
      for (let i = 1; i < steps; i++) {
        const a = a0 + ((a1 - a0) * i) / steps;
        poly.push(PLATE.cx + Math.cos(a) * Rfar, PLATE.cy + Math.sin(a) * Rfar);
      }
      for (let i = next.b.length - 2; i >= 2; i -= 2) poly.push(next.b[i], next.b[i + 1]);
      const P = Float64Array.from(poly);
      const kingdom = kingdoms.find((l) => inside(P, l.at[0], l.at[1])) || null;
      const m = MOVE[kingdom ? kingdom.id : ''] || [6, 0];
      return { poly: P, kingdom, move: m[0], turn: m[1], dx: 0, dy: 0, rot: 0 };
    });
    return { stem, branches, J, pieces, inside };
  })();
  const BABYLON = MAP.labels.find((l) => l.id === 'babylon');
  const KINGDOMS = MAP.labels.filter((l) => l.kind === 'kingdom');
  for (const l of [BABYLON, ...KINGDOMS]) l.piece = CRACK.pieces.find((p) => CRACK.inside(p.poly, l.at[0], l.at[1])) || null;

  // Each piece drifts away from the junction, towards its kingdom.
  function placePieces(jx, jy) {
    const e = fx.split;
    for (const p of CRACK.pieces) {
      p.dx = p.dy = p.rot = 0;
      if (!p.kingdom || !project3(p.kingdom.at[0], p.kingdom.at[1], 0)) continue;
      const vx = P3.x - jx, vy = P3.y - jy, l = Math.hypot(vx, vy) || 1;
      p.dx = (vx / l) * p.move * e; p.dy = (vy / l) * p.move * e; p.rot = p.turn * e;
    }
  }
  // Draws the first part (t = 0..1) of a crack: a dark line, and a hot glow while it is fresh.
  function strokeCrack(g, pts, t, core, hot) {
    if (t <= 0) return;
    const m = Math.max(2, Math.ceil((pts.length / 2) * t));
    const path = new Path2D();
    addPolyline(path, pts, 0, m);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    if (hot > 0.01) {
      // A fresh crack glows like hot metal: soft wide light, then a thin white-hot line.
      g.globalAlpha = hot;
      g.strokeStyle = 'rgba(242,135,58,0.16)';
      g.lineWidth = 12;
      g.stroke(path);
      g.strokeStyle = 'rgba(255,176,99,0.4)';
      g.lineWidth = 5;
      g.stroke(path);
      g.strokeStyle = '#fff6e8';
      g.lineWidth = 1.5;
      g.stroke(path);
    }
    if (core > 0.01) {
      g.globalAlpha = core * (1 - hot * 0.85);
      g.strokeStyle = COL.table;
      g.lineWidth = 1.8;
      g.stroke(path);
    }
    g.globalAlpha = 1;
  }
  function drawPieces(g) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = COL.table;
    g.fillRect(0, 0, W, H);
    if (!project3(CRACK.J[0], CRACK.J[1], 0)) { g.drawImage(off, 0, 0, W, H); return; }
    const jx = P3.x, jy = P3.y;
    placePieces(jx, jy);
    const hot = 1 - clamp(fx.split * 1.5);
    for (const p of CRACK.pieces) {
      const path = new Path2D();
      addPolygon(path, p.poly);
      g.save();
      g.translate(jx + p.dx, jy + p.dy);
      g.rotate(p.rot);
      g.translate(-jx, -jy);
      g.clip(path);
      g.drawImage(off, 0, 0, W, H);
      // The crack from Babylon stays as a scar on the eastern piece.
      if (p === BABYLON.piece) strokeCrack(g, CRACK.stem, clamp(fx.crack / 0.45), 1, hot);
      g.restore();
    }
    // The three cracks to the rim glow while the plate breaks; then the gaps speak for themselves.
    if (hot > 0.01) {
      const rim = new Path2D();
      addPolygon(rim, PLATE.outer);
      g.save();
      g.clip(rim);
      for (const b of CRACK.branches) strokeCrack(g, b, clamp((fx.crack - 0.4) / 0.6), hot, hot);
      g.restore();
    }
  }
  // In the finale only a few names stay on the map: Babylon, then the new kingdoms.
  function drawFinaleLabels(g) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.textBaseline = 'middle';
    if (hasLetterSpacing) g.letterSpacing = '0px';
    let jx = 0, jy = 0;
    const broken = fx.crack > 0 && project3(CRACK.J[0], CRACK.J[1], 0);
    if (broken) { jx = P3.x; jy = P3.y; }
    const bandRect = uiRects.find((r) => r[0] === -100);
    const band = bandRect ? bandRect[1] : H;
    for (const l of [BABYLON, ...KINGDOMS]) {
      const alpha = l === BABYLON ? fx.babylon * (1 - fx.kingdoms) : fx.kingdoms;
      if (alpha <= 0.01 || !project3(l.at[0], l.at[1], 0)) continue;
      let x = P3.x, y = P3.y;
      const p = broken ? l.piece : null;
      if (p) {
        const c = Math.cos(p.rot), sn = Math.sin(p.rot), rx = x - jx, ry = y - jy;
        x = jx + rx * c - ry * sn + p.dx; y = jy + rx * sn + ry * c + p.dy;
      }
      const city = l.kind === 'city';
      g.font = city ? LABEL_STYLE.city.font : LABEL_STYLE.kingdom.font;
      const w = g.measureText(l.text).width;
      const tx = clamp(city ? x + 8 : x - w / 2, 8, W - 8 - w);
      if (y + 10 > band) continue; // stay clear of the text at the bottom
      g.globalAlpha = alpha;
      g.lineJoin = 'round';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(21,16,12,0.8)';
      g.strokeText(l.text, tx, y);
      g.fillStyle = COL.bone;
      g.fillText(l.text, tx, y);
      g.globalAlpha = 1;
    }
  }

  // Fog by distance: the land fades into the glaze far ahead.
  function drawFog(g) {
    if (sP < 0.25) return;
    const yAt = (v) => cam.cy - (v * cP * KD) / (cam.D + v * sP);
    const yFar = yAt(cam.D * 2.6), yNear = yAt(cam.D * 1.2);
    if (yNear <= 0) return;
    if (yFar > 0) { g.fillStyle = COL.glaze; g.fillRect(0, 0, W, yFar + 1); }
    const grd = g.createLinearGradient(0, yFar, 0, yNear);
    grd.addColorStop(0, 'rgba(21,16,12,1)');
    grd.addColorStop(0.45, 'rgba(21,16,12,0.55)');
    grd.addColorStop(1, 'rgba(21,16,12,0)');
    g.fillStyle = grd;
    g.fillRect(0, yFar, W, yNear - yFar);
  }

  // ---------------------------------------------------------------- sound (synthesised, no files)
  const Sound = {
    ctx: null, master: null, noise: null, on: true, lastStep: -1,
    // Creating the audio context is slow on weak phones, so it happens in a quiet moment.
    // It starts paused; the first tap or key press wakes it up.
    prepare() {
      if (CAPTURE || this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.on ? 0.5 : 0;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    },
    unlock() {
      if (CAPTURE) return;
      this.prepare();
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },
    setOn(v) {
      this.on = v;
      if (this.master) this.master.gain.setTargetAtTime(v ? 0.5 : 0, this.ctx.currentTime, 0.05);
    },
    ok() { return this.ctx && this.on && this.ctx.state === 'running'; },
    env(node, t, a, peak, d) {
      node.gain.setValueAtTime(0.0001, t);
      node.gain.exponentialRampToValueAtTime(peak, t + a);
      node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    },
    tone(type, f0, f1, t, a, peak, d) {
      const o = this.ctx.createOscillator(), gn = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
      this.env(gn, t, a, peak, d);
      o.connect(gn).connect(this.master);
      o.start(t); o.stop(t + a + d + 0.05);
    },
    hiss(t, type, f0, f1, q, a, peak, d) {
      const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), gn = this.ctx.createGain();
      src.buffer = this.noise;
      src.loop = true;
      f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
      this.env(gn, t, a, peak, d);
      src.connect(f).connect(gn).connect(this.master);
      src.start(t, Math.random() * 0.5); src.stop(t + a + d + 0.05);
    },
    step(intensity) {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.tone('sine', 110, 46, t, 0.004, 0.32 * intensity, 0.16);
      this.hiss(t, 'lowpass', 700, 300, 0.7, 0.003, 0.06 * intensity, 0.07);
    },
    boom() {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.tone('sine', 80, 32, t, 0.01, 0.6, 0.8);
      this.hiss(t, 'lowpass', 1400, 200, 0.8, 0.005, 0.35, 0.6);
      for (const f of [1320, 1913, 2711]) this.tone('triangle', f, f * 0.98, t + 0.02, 0.002, 0.05, 0.45);
    },
    gong() {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.tone('sine', 196, 194, t, 0.01, 0.16, 2.4);
      this.tone('sine', 294, 292, t, 0.01, 0.09, 2.0);
      this.tone('sine', 415, 412, t, 0.01, 0.05, 1.6);
    },
    slash() {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.hiss(t, 'bandpass', 900, 7000, 1.2, 0.01, 0.5, 0.22);
      this.tone('sine', 2650, 2600, t + 0.05, 0.002, 0.1, 0.7);
      this.tone('sine', 3970, 3900, t + 0.05, 0.002, 0.06, 0.5);
    },
    thud() {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.tone('sine', 150, 55, t, 0.004, 0.32, 0.2);
      this.hiss(t, 'lowpass', 500, 200, 0.7, 0.004, 0.12, 0.12);
    },
    // A bright bell: a new city, a right answer.
    chime() {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.tone('sine', 1046.5, 1046.5, t, 0.005, 0.12, 0.9);
      this.tone('sine', 1568, 1568, t + 0.09, 0.005, 0.08, 0.8);
      this.tone('triangle', 2093, 2093, t + 0.09, 0.003, 0.025, 0.5);
    },
    // A slow swell: the empire changes colour.
    swell() {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.hiss(t, 'lowpass', 300, 2400, 0.9, 1.0, 0.2, 1.4);
      this.tone('sine', 98, 98, t, 0.8, 0.16, 2.0);
      this.tone('sine', 147, 147, t + 0.2, 0.8, 0.1, 1.8);
      this.tone('sine', 196, 196, t + 0.4, 0.8, 0.07, 1.6);
    },
    // Pottery breaking.
    crack() {
      if (!this.ok()) return;
      const t = this.ctx.currentTime;
      this.hiss(t, 'highpass', 3000, 1200, 0.7, 0.002, 0.5, 0.18);
      this.tone('sine', 120, 40, t, 0.004, 0.45, 0.5);
      [2350, 3120, 4170, 2790].forEach((f, i) => this.tone('triangle', f, f * 0.97, t + 0.05 + i * 0.07, 0.002, 0.05, 0.35));
    },
  };
  function vibrate(p) { if (!CAPTURE && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* not allowed */ } } }

  // ---------------------------------------------------------------- DOM motion helpers
  function setStyle(el, o, y, extra = '') {
    el.style.opacity = o;
    el.style.transform = `translate3d(0, ${y}px, 0)${extra}`;
  }
  const shake = { amp: 0 };
  function kick(amp) { if (!REDUCED) shake.amp = Math.max(shake.amp, amp); }
  function flash(peak = 0.35) {
    tween(dur(0.6), (e) => { ui.flash.style.opacity = peak * (1 - e); }, ease.out);
  }

  // Title letters for the carve-in.
  (function splitTitle() {
    const words = ui.titleH.textContent.split(' ');
    ui.titleH.textContent = '';
    ui.titleH.setAttribute('aria-label', words.join(' '));
    words.forEach((w, wi) => {
      const ws = document.createElement('span');
      ws.className = 'word';
      ws.setAttribute('aria-hidden', 'true');
      for (const ch of w) {
        const s = document.createElement('span');
        s.className = 'ch';
        s.textContent = ch;
        ws.appendChild(s);
      }
      ui.titleH.appendChild(ws);
      if (wi < words.length - 1) ui.titleH.appendChild(document.createTextNode(' '));
    });
  })();
  const titleChars = Array.from(ui.titleH.querySelectorAll('.ch'));

  function carveTitle() {
    const fact = ui.title.querySelector('.title-fact');
    const aside = ui.title.querySelector('.title-aside');
    titleChars.forEach((c, i) => {
      // Each letter comes into focus: blur, rise and scale only.
      // (Changing the font axes per frame looked nice but made slow phones stutter.)
      c.style.opacity = 0;
      c.style.willChange = 'transform, opacity, filter';
      tween(dur(0.9), (e) => {
        c.style.opacity = clamp(e * 2.2);
        if (e < 1) {
          c.style.filter = `blur(${((1 - e) * 9).toFixed(2)}px)`;
          c.style.transform = `translate3d(0, ${((1 - e) * 0.35).toFixed(3)}em, 0) scale(${(1 + (1 - e) * 0.16).toFixed(3)})`;
        } else {
          c.style.filter = c.style.transform = c.style.willChange = '';
        }
      }, ease.outQuint, 0.25 + i * 0.045);
    });
    setStyle(fact, 0, 14); setStyle(aside, 0, 14);
    tween(dur(0.7), (e) => setStyle(fact, e, (1 - e) * 14), ease.out, 1.05);
    tween(dur(0.7), (e) => setStyle(aside, e, (1 - e) * 14), ease.out, 1.3);
    wait(1.7).then(() => { if (state === 'title') setHint(true); });
  }

  // Era counter: years BC count down.
  function renderEra(year) {
    ui.eraNum.textContent = '';
    for (const ch of String(year)) {
      const d = document.createElement('span');
      d.className = 'era-digit';
      const inner = document.createElement('span');
      inner.textContent = ch;
      d.appendChild(inner);
      ui.eraNum.appendChild(d);
    }
    ui.eraSr.textContent = T.eraSr(year);
  }
  let eraTarget = 336, eraBusy = false;
  async function rollEra(to) {
    eraTarget = Math.min(eraTarget, to);
    if (eraBusy) return;
    eraBusy = true;
    const gen = generation;
    while (eraYear > eraTarget) {
      const next = eraYear - 1;
      const digits = Array.from(ui.eraNum.children);
      const nextStr = String(next);
      const jobs = [];
      digits.forEach((d, i) => {
        if (d.textContent === nextStr[i]) return;
        const oldEl = d.firstChild;
        const newEl = document.createElement('span');
        newEl.textContent = nextStr[i];
        d.appendChild(newEl);
        jobs.push(tween(dur(0.42), (e) => {
          oldEl.style.transform = `translate3d(0, ${e * 100}%, 0)`;
          oldEl.style.opacity = 1 - e;
          newEl.style.transform = `translate3d(0, ${(e - 1) * 100}%, 0)`;
          newEl.style.opacity = e;
        }, ease.inOut).then(() => oldEl.remove()));
      });
      eraYear = next;
      ui.eraSr.textContent = T.eraSr(next);
      await Promise.all(jobs);
      await wait(0.12);
      if (gen !== generation) return;
    }
    eraBusy = false;
  }

  // Captions.
  let captionBusy = Promise.resolve();
  const CAPTION_HOLD = 2.4; // seconds a caption stays before the next one may replace it
  let captionAt = -10;
  function showCaption(main, aside, dot = 'ember') {
    captionBusy = captionBusy.then(async () => {
      const el = ui.caption;
      if (ui.capMain.textContent) {
        const hold = CAPTION_HOLD - (now - captionAt);
        if (hold > 0) await wait(hold);
        await tween(dur(0.2), (e) => setStyle(el, 1 - e, e * 8), ease.in);
      }
      ui.capMain.textContent = main;
      ui.capAside.textContent = aside || '';
      el.style.setProperty('--dot', dot === 'lapis' ? COL.lapisHi : COL.ember);
      captionAt = now;
      await tween(dur(0.5), (e) => setStyle(el, e, (1 - e) * 16), ease.outQuint);
    });
    return captionBusy;
  }
  function hideCaption() {
    captionBusy = captionBusy.then(() => tween(dur(0.25), (e) => setStyle(ui.caption, 1 - e, e * 8), ease.in).then(() => {
      ui.capMain.textContent = ''; ui.capAside.textContent = '';
    }));
    return captionBusy;
  }

  // Hint.
  const hint = { visible: false, alpha: 0 };
  ui.hintText.textContent = COARSE ? T.hintTouch : T.hintDesk;
  let hintFade = 0;
  function setHint(v) {
    if (hint.visible === v) return;
    hint.visible = v;
    const from = hint.alpha, my = ++hintFade;
    tween(dur(v ? 0.5 : 0.25), (e) => {
      if (my !== hintFade) return; // a newer fade took over
      hint.alpha = lerp(from, v ? 1 : 0, e);
      ui.hint.style.opacity = hint.alpha;
    }, ease.out);
  }

  // ---------------------------------------------------------------- knot scene
  const SVGNS = 'http://www.w3.org/2000/svg';
  const KNOT_SEED = +(params.get('knot') || 99);
  const knotScene = { done: false, opened: false, trail: [], pointer: null, angle: 0 };
  (function buildTondo() {
    // Meander band in the clay ring.
    const N = 30, rIn = 144, rOut = 155;
    const unit = [[0, 3], [0, 0], [6, 0], [6, 2], [4, 2], [4, 1], [2, 1], [2, 3]];
    const pts = [];
    for (let n = 0; n < N; n++) for (const [x, y] of unit) pts.push([n * 8 + x, y]);
    pts.push([N * 8, 3]);
    const toXY = (x, y) => {
      const a = (x / (N * 8)) * TAU - Math.PI / 2;
      const r = rOut - (y / 3) * (rOut - rIn);
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    let d = '';
    pts.forEach(([x, y], i) => {
      if (i === 0) { const p = toXY(x, y); d += `M${p[0].toFixed(2)} ${p[1].toFixed(2)}`; return; }
      const [x0, y0] = pts[i - 1];
      const steps = Math.max(1, Math.ceil(Math.abs(x - x0) * 2));
      for (let k = 1; k <= steps; k++) {
        const p = toXY(x0 + ((x - x0) * k) / steps, y0 + ((y - y0) * k) / steps);
        d += `L${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
      }
    });
    $('tondo-meander').setAttribute('d', d + 'Z');

    // The knot: a closed tangle of rope. Crossings alternate over/under like a real knot.
    const art = $('knot-art');
    const yoke = art.querySelector('.yoke');
    const grain = art.querySelector('.yoke-grain');
    const layer = document.createElementNS(SVGNS, 'g');
    layer.setAttribute('id', 'yoke-layer');
    layer.appendChild(yoke); layer.appendChild(grain);
    const clipGroup = $('knot-whole').parentNode;
    clipGroup.insertBefore(layer, $('knot-whole'));
    art.textContent = '';

    const r = rng(KNOT_SEED);
    const terms = [];
    for (let i = 0; i < 7; i++) {
      const f = () => 2 + Math.floor(r() * 6);
      terms.push({ a: (0.6 + r() * 0.6) / (1 + i * 0.15), fx: f(), fy: f(), fz: f(), px: r() * TAU, py: r() * TAU, pz: r() * TAU });
    }
    const NK = 1100;
    const P = [], Z = [];
    for (let k = 0; k < NK; k++) {
      const t = (k / NK) * TAU;
      let x = 0, y = 0, z = 0;
      for (const T of terms) { x += T.a * Math.cos(T.fx * t + T.px); y += T.a * Math.sin(T.fy * t + T.py); z += T.a * Math.cos(T.fz * t + T.pz); }
      const l = Math.hypot(x, y, z) || 1;
      P.push([(x / l) * 76, (y / l) * 68]);
      Z.push(z / l);
    }
    const L = [0];
    for (let k = 1; k <= NK; k++) L.push(L[k - 1] + Math.hypot(P[k % NK][0] - P[k - 1][0], P[k % NK][1] - P[k - 1][1]));
    const total = L[NK];
    const at = (sArc) => {
      let s0 = ((sArc % total) + total) % total;
      let lo = 0, hi = NK;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (L[mid] <= s0) lo = mid; else hi = mid; }
      const a0 = P[lo], a1 = P[(lo + 1) % NK];
      const t = (s0 - L[lo]) / (L[lo + 1] - L[lo] || 1);
      return [a0[0] + (a1[0] - a0[0]) * t, a0[1] + (a1[1] - a0[1]) * t, a1[0] - a0[0], a1[1] - a0[1]];
    };
    const seg = (s0, s1, step = 2) => {
      let d = '';
      for (let x = s0; x < s1 + 0.001; x += step) { const q = at(Math.min(x, s1)); d += `${d ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }
      return d;
    };
    const marks = (s0, s1) => {
      let d = '';
      const first = Math.ceil(s0 / 7) * 7;
      for (let x = first; x <= s1; x += 7) {
        const q = at(x);
        const l = Math.hypot(q[2], q[3]) || 1, tx = q[2] / l, ty = q[3] / l, nx = -ty, ny = tx;
        d += `M${(q[0] - nx * 3.4 - tx * 2.2).toFixed(1)} ${(q[1] - ny * 3.4 - ty * 2.2).toFixed(1)}L${(q[0] + nx * 3.4 + tx * 2.2).toFixed(1)} ${(q[1] + ny * 3.4 + ty * 2.2).toFixed(1)}`;
      }
      return d;
    };
    // Self-crossings of the closed curve.
    const visits = [];
    const inter = (a, b, c, d) => {
      const r1x = b[0] - a[0], r1y = b[1] - a[1], r2x = d[0] - c[0], r2y = d[1] - c[1];
      const den = r1x * r2y - r1y * r2x;
      if (Math.abs(den) < 1e-9) return null;
      const ua = ((c[0] - a[0]) * r2y - (c[1] - a[1]) * r2x) / den;
      const ub = ((c[0] - a[0]) * r1y - (c[1] - a[1]) * r1x) / den;
      return ua >= 0 && ua < 1 && ub >= 0 && ub < 1 ? [ua, ub] : null;
    };
    for (let i = 0; i < NK; i++) {
      const a = P[i], b = P[(i + 1) % NK];
      for (let j = i + 2; j < NK; j++) {
        if (i === 0 && j === NK - 1) continue;
        const h = inter(a, b, P[j], P[(j + 1) % NK]);
        if (h) {
          const zi = Z[i] + (Z[(i + 1) % NK] - Z[i]) * h[0], zj = Z[j] + (Z[(j + 1) % NK] - Z[j]) * h[1];
          visits.push(zi > zj ? { s: L[i] + h[0] * (L[i + 1] - L[i]), z: zi } : { s: L[j] + h[1] * (L[j + 1] - L[j]), z: zj });
        }
      }
    }
    const add = (cls, d, cap) => {
      const el = document.createElementNS(SVGNS, 'path');
      el.setAttribute('class', cls);
      el.setAttribute('d', d);
      if (cap) el.setAttribute('stroke-linecap', cap);
      art.appendChild(el);
    };
    const full = seg(0, total) + 'Z';
    add('rope-under', full);
    add('rope', full);
    add('rope-hi', full);
    add('rope-marks', marks(0, total));
    // Shade the far side of the ball.
    let back = '';
    for (let k = 0; k < NK; k++) {
      if (Z[k] < -0.15 && Z[(k + 1) % NK] < -0.15) back += `M${P[k][0].toFixed(1)} ${P[k][1].toFixed(1)}L${P[(k + 1) % NK][0].toFixed(1)} ${P[(k + 1) % NK][1].toFixed(1)}`;
    }
    add('rope-shade', back);
    visits.sort((p, q) => p.z - q.z);
    visits.forEach(({ s: v, z }) => {
      add('rope-under', seg(v - 11, v + 11, 1.5), 'butt');
      add('rope', seg(v - 14.5, v + 14.5, 1.5), 'butt');
      add('rope-hi', seg(v - 14.5, v + 14.5, 1.5), 'butt');
      add('rope-marks', marks(v - 14, v + 14));
      if (z < -0.15) add('rope-shade', seg(v - 14.5, v + 14.5, 1.5), 'butt');
    });
  })();

  // Bake the knot into one picture while the page loads.
  // A picture scales and spins smoothly even on weak phones; two hundred vector paths do not.
  function bakeKnot() {
    const art = $('knot-art');
    const paths = Array.from(art.querySelectorAll('path'));
    if (!paths.length) return;
    const ppu = clamp(Math.ceil((window.devicePixelRatio || 1) * 1.6), 2, 5); // pixels per tondo unit
    const c = document.createElement('canvas');
    c.width = c.height = 200 * ppu; // the knot fits in -100..100
    const g = c.getContext('2d');
    const looks = new Map();
    const look = (p) => {
      const key = p.getAttribute('class') + '|' + (p.getAttribute('stroke-linecap') || '');
      let st = looks.get(key);
      if (!st) {
        const cs = getComputedStyle(p);
        const tr = cs.transform || 'none';
        const n = (tr.match(/-?\d*\.?\d+(e-?\d+)?/g) || []).map(Number);
        const off = tr.startsWith('matrix(') ? [n[4], n[5]] : tr.startsWith('translate') ? [n[0] || 0, n[1] || 0] : [0, 0];
        st = { stroke: cs.stroke, width: parseFloat(cs.strokeWidth) || 1, cap: cs.strokeLinecap || 'butt', join: cs.strokeLinejoin || 'miter', alpha: cs.opacity === '' ? 1 : +cs.opacity, off };
        looks.set(key, st);
      }
      return st;
    };
    for (const p of paths) {
      const st = look(p);
      g.setTransform(ppu, 0, 0, ppu, (100 + st.off[0]) * ppu, (100 + st.off[1]) * ppu);
      g.globalAlpha = st.alpha;
      g.strokeStyle = st.stroke; g.lineWidth = st.width; g.lineCap = st.cap; g.lineJoin = st.join;
      g.stroke(new Path2D(p.getAttribute('d')));
    }
    c.toBlob((blob) => {
      if (!blob || knotScene.opened) return; // too late: the vector knot stays
      const im = document.createElementNS(SVGNS, 'image');
      im.setAttribute('x', -100); im.setAttribute('y', -100);
      im.setAttribute('width', 200); im.setAttribute('height', 200);
      im.setAttribute('href', URL.createObjectURL(blob));
      art.replaceChildren(im);
    });
  }

  function svgPoint(evt) {
    const pt = ui.tondoSvg.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    return pt.matrixTransform(ui.tondoSvg.getScreenCTM().inverse());
  }

  async function openKnot() {
    knotScene.done = false;
    knotScene.opened = true;
    ui.stop.hidden = false;
    ui.stopHint.textContent = COARSE ? T.knotHintTouch : T.knotHintDesk;
    const whole = $('knot-whole');
    whole.style.display = '';
    $('knot-half-a').style.display = 'none';
    $('knot-half-b').style.display = 'none';
    $('knot-fx').textContent = '';
    ui.stopResult.style.visibility = 'hidden';
    ui.stopResult.style.opacity = 0;
    ui.tondo.style.transform = '';
    setStyle(ui.stopH, 0, 16); setStyle(ui.stopText, 0, 16); setStyle(ui.stopHint, 0, 10);
    ui.tondo.style.opacity = 0;
    ui.stopBackdrop.style.opacity = 0;
    whole.setAttribute('transform', 'scale(1.3) rotate(-24)');
    whole.style.opacity = 0;
    Sound.gong();
    tween(dur(0.7), (e) => { ui.stopBackdrop.style.opacity = e; }, ease.out);
    tween(dur(0.6), (e) => setStyle(ui.stopH, e, (1 - e) * 16), ease.outQuint, 0.15);
    tween(dur(0.6), (e) => setStyle(ui.stopText, e, (1 - e) * 16), ease.outQuint, 0.3);
    tween(dur(0.8), (e) => {
      ui.tondo.style.opacity = clamp(e * 1.6);
      ui.tondo.style.transform = `scale(${lerp(0.55, 1, e)})`;
    }, ease.outBack, 0.25);
    await tween(dur(1.1), (e) => {
      whole.style.opacity = clamp(e * 2);
      whole.setAttribute('transform', `scale(${lerp(1.3, 1, e)}) rotate(${lerp(-24, 0, e)})`);
    }, ease.outQuint, 0.55);
    tween(dur(0.5), (e) => setStyle(ui.stopHint, e, (1 - e) * 10), ease.out);
    focusIfKeyboard(ui.tondo);
  }

  function onTondoDown(e) {
    if (knotScene.done || !knotScene.opened) return;
    e.preventDefault();
    Sound.unlock();
    ui.tondo.setPointerCapture(e.pointerId);
    knotScene.pointer = e.pointerId;
    const p = svgPoint(e);
    knotScene.trail = [{ x: p.x, y: p.y, t: now }];
    knotScene.start = { x: p.x, y: p.y };
  }
  function onTondoMove(e) {
    if (knotScene.pointer !== e.pointerId || knotScene.done) return;
    const p = svgPoint(e);
    knotScene.trail.push({ x: p.x, y: p.y, t: now });
    if (knotScene.trail.length > 24) knotScene.trail.shift();
    $('trail').setAttribute('points', knotScene.trail.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' '));
    // Cut as soon as the stroke has crossed the knot.
    const a = knotScene.start, b = p;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > 150 && lineDist(a, b) < 55) finishStroke(a, b);
  }
  function onTondoUp(e) {
    if (knotScene.pointer !== e.pointerId) return;
    knotScene.pointer = null;
    if (knotScene.done) return;
    const a = knotScene.start, b = svgPoint(e);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    $('trail').setAttribute('points', '');
    if (len < 12) { cutKnot(-0.42); return; } // A tap also works.
    if (lineDist(a, b) < 70 && len > 60) { finishStroke(a, b); return; }
    // Missed the middle: the knot shrugs.
    const whole = $('knot-whole');
    tween(dur(0.45), (k) => whole.setAttribute('transform', `rotate(${Math.sin(k * Math.PI * 4) * 6 * (1 - k)})`), ease.linear);
    ui.stopHint.textContent = T.knotMiss;
  }
  function lineDist(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    return Math.abs(dx * a.y - dy * a.x) / l; // distance from (0,0) to the line through a, b
  }
  function finishStroke(a, b) {
    $('trail').setAttribute('points', '');
    cutKnot(Math.atan2(b.y - a.y, b.x - a.x));
  }

  async function cutKnot(angle) {
    if (knotScene.done) return;
    knotScene.done = true;
    const myGen = generation;
    Sound.slash();
    vibrate([16, 40, 12]);
    kick(9);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const nx = -dy, ny = dx;
    const L = 400;
    const poly = (sgn) => [
      [dx * L, dy * L], [dx * L + nx * L * sgn, dy * L + ny * L * sgn],
      [-dx * L + nx * L * sgn, -dy * L + ny * L * sgn], [-dx * L, -dy * L],
    ].map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
    $('half-a-poly').setAttribute('points', poly(1));
    $('half-b-poly').setAttribute('points', poly(-1));
    const whole = $('knot-whole'), A = $('knot-half-a'), B = $('knot-half-b');
    whole.style.display = 'none';
    A.style.display = ''; B.style.display = '';
    A.setAttribute('transform', ''); B.setAttribute('transform', '');
    A.style.opacity = 1; B.style.opacity = 1;

    // Slash line.
    const fxg = $('knot-fx');
    fxg.textContent = '';
    const mk = (cls, w) => {
      const l = document.createElementNS(SVGNS, 'line');
      l.setAttribute('class', cls);
      l.setAttribute('x1', (-dx * 170).toFixed(1)); l.setAttribute('y1', (-dy * 170).toFixed(1));
      l.setAttribute('x2', (dx * 170).toFixed(1)); l.setAttribute('y2', (dy * 170).toFixed(1));
      l.setAttribute('stroke-width', w);
      l.setAttribute('stroke-dasharray', '340');
      l.setAttribute('stroke-dashoffset', '340');
      fxg.appendChild(l);
      return l;
    };
    const glow = mk('slash-glow', 18), core = mk('slash', 4);
    tween(dur(0.12), (e) => { glow.setAttribute('stroke-dashoffset', 340 * (1 - e)); core.setAttribute('stroke-dashoffset', 340 * (1 - e)); }, ease.out)
      .then(() => tween(dur(0.55), (e) => { glow.style.opacity = 0.5 * (1 - e); core.style.opacity = 1 - e; }, ease.out));

    // Rope fibres.
    const r = rng(17);
    for (let i = 0; i < 16; i++) {
      const t = (r() - 0.5) * 150;
      const x0 = dx * t, y0 = dy * t;
      const side = r() < 0.5 ? 1 : -1;
      const sp = 40 + r() * 90;
      const ln = document.createElementNS(SVGNS, 'line');
      ln.setAttribute('class', 'fiber');
      fxg.appendChild(ln);
      const rot = r() * TAU, spin = (r() - 0.5) * 8, len = 4 + r() * 7;
      tween(dur(0.9 + r() * 0.4), (e, k) => {
        const x = x0 + nx * side * sp * k, y = y0 + ny * side * sp * k + 160 * k * k;
        const a = rot + spin * k;
        ln.setAttribute('x1', (x - Math.cos(a) * len).toFixed(1)); ln.setAttribute('y1', (y - Math.sin(a) * len).toFixed(1));
        ln.setAttribute('x2', (x + Math.cos(a) * len).toFixed(1)); ln.setAttribute('y2', (y + Math.sin(a) * len).toFixed(1));
        ln.style.opacity = 1 - k;
      }, ease.linear);
    }

    // The halves fall off the yoke.
    const fall = (el, sgn, delay) => tween(dur(1.25), (e, k) => {
      const push = 34 * ease.out(Math.min(1, k * 2.2));
      const drop = 230 * ease.inQuad(clamp((k - 0.12) / 0.88));
      const x = nx * sgn * push, y = ny * sgn * push + drop;
      el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(sgn * 16 * k).toFixed(1)})`);
      el.style.opacity = 1 - clamp((k - 0.55) / 0.45);
    }, ease.linear, delay);
    fall(A, 1, 0.06);
    fall(B, -1, 0.1);
    wait(0.75).then(() => { if (myGen === generation) Sound.thud(); });

    tween(dur(0.3), (e) => setStyle(ui.stopHint, 1 - e, 0), ease.in);
    await wait(dur(0.9));
    if (myGen !== generation) return;
    // Make room for the result.
    const tRect = ui.tondo.getBoundingClientRect();
    ui.resMain.textContent = T.resultMain;
    ui.resAside.textContent = T.resultAside;
    ui.stopResult.style.visibility = 'visible';
    const rRect = ui.stopResult.getBoundingClientRect();
    const overlap = tRect.bottom - (rRect.top - 12);
    const scale = overlap > 0 ? clamp((tRect.height - overlap) / tRect.height, 0.55, 1) : 1;
    const shiftY = overlap > 0 ? -(tRect.height * (1 - scale)) / 2 : 0;
    tween(dur(0.7), (e) => {
      ui.tondo.style.transform = `translate3d(0, ${shiftY * e}px, 0) scale(${lerp(1, scale, e)})`;
    }, ease.inOut);
    tween(dur(0.6), (e) => setStyle(ui.stopResult, e, (1 - e) * 16), ease.outQuint, 0.25);
    await wait(dur(0.5));
    if (myGen !== generation) return;
    focusIfKeyboard(ui.stopNext);
  }

  // After the knot: on to Issus, Egypt and Persia.
  function continueFromKnot() {
    if (state !== 'stop') return;
    state = 'march';
    knotScene.opened = false;
    gateIdx = 1;
    gate = K[GATES[gateIdx].key];
    motion.vel = 0; motion.target = motion.s; motion.lastInput = now;
    setCamMode('follow', 1.6);
    tween(dur(0.6), (e) => {
      ui.stopBody.style.opacity = 1 - e;
      ui.stopBackdrop.style.opacity = 1 - e;
    }, ease.inOut).then(() => {
      ui.stop.hidden = true;
      ui.stopBody.style.opacity = '';
    });
  }

  // ---------------------------------------------------------------- the river where the army stopped
  const refusal = { t0: 0, tries: 0, busy: false, backAt: 0 };
  function enterRefuse() {
    state = 'refuse';
    motion.vel = 0;
    motion.target = motion.s = gate;
    Object.assign(refusal, { t0: now, tries: 0, busy: false, backAt: 0 });
    ui.hintText.textContent = COARSE ? T.refuseHintTouch : T.refuseHintDesk;
    setHint(true);
  }
  // The kid pushes on: the standard lunges east and springs back. The army stays put.
  function balk() {
    if (state !== 'refuse' || refusal.busy || now - refusal.t0 < 0.7) return;
    refusal.busy = true;
    refusal.tries++;
    setHint(false);
    Sound.thud();
    vibrate([20, 60, 20]);
    kick(4);
    tween(dur(0.22), (e) => { fx.balk = e; }, ease.out)
      .then(() => tween(dur(0.7), (e) => { fx.balk = 1 - e; }, ease.outBack))
      .then(() => { refusal.busy = false; });
    if (refusal.tries === 1) {
      showCaption(T.refuse[0], T.refuse[1]);
      refusal.backAt = now + 2.6;
    }
  }
  async function startReturn() {
    if (state !== 'refuse') return;
    state = 'return';
    setHint(false);
    const myGen = generation;
    const s0 = motion.s, s1 = route.total;
    await tween(dur(3.8), (e) => { motion.s = motion.target = lerp(s0, s1, e); }, ease.inOut);
    if (myGen !== generation) return;
    enterFinale();
  }

  // ---------------------------------------------------------------- finale
  async function enterFinale() {
    state = 'finale';
    const myGen = generation;
    motion.vel = 0;
    rollEra(323);
    setCamMode('end', 2.6);
    showCaption(T.death[0], T.death[1]);
    Sound.gong();
    tween(dur(0.8), (e) => { fx.babylon = e; }, ease.out, 0.6);
    tween(dur(1.8), (e) => { fx.sun = 1 - e; }, ease.inOut, 0.6);
    await wait(3.4); // time to read
    if (myGen !== generation) return;
    breakPlate();
    await wait(1.0);
    if (myGen !== generation) return;
    showCaption(T.split[0], T.split[1]);
    await wait(1.2);
    if (myGen !== generation) return;
    ui.cta.hidden = false;
    setStyle(ui.cta, 0, 12);
    await tween(dur(0.5), (e) => setStyle(ui.cta, e, (1 - e) * 12), ease.outQuint);
    focusIfKeyboard(ui.quizStart);
  }
  function breakPlate() {
    Sound.crack();
    vibrate([30, 50, 24]);
    kick(10);
    flash(0.22);
    tween(dur(0.9), (e) => { fx.crack = e; }, ease.out);
    tween(dur(1.2), (e) => { fx.split = e; }, ease.outBack, 0.7);
    tween(dur(0.8), (e) => { fx.kingdoms = e; }, ease.out, 1.2);
  }

  // ---------------------------------------------------------------- quiz
  const quiz = { i: 0, score: 0, locked: false };
  const ICON = {
    right: '<svg viewBox="0 0 20 20"><path d="M5 10.5l3.2 3.2L15 7"/></svg>',
    wrong: '<svg viewBox="0 0 20 20"><path d="M6 6l8 8M14 6l-8 8"/></svg>',
  };
  async function startQuiz() {
    if (state !== 'finale') return;
    state = 'quiz';
    const myGen = generation;
    Object.assign(quiz, { i: 0, score: 0, locked: false });
    // The caption and the button leave first; then the first question comes in.
    hideCaption();
    await tween(dur(0.25), (e) => setStyle(ui.cta, 1 - e, 0), ease.in);
    if (myGen !== generation) return;
    ui.cta.hidden = true;
    ui.quizDots.forEach((d) => { d.className = ''; });
    ui.quiz.hidden = false;
    showQuestion();
  }
  function showQuestion() {
    const q = T.quiz[quiz.i];
    quiz.locked = false;
    ui.quizQ.textContent = q.q;
    ui.quizSr.textContent = T.quizProgress(quiz.i + 1);
    ui.quizDots.forEach((d, i) => d.classList.toggle('is-now', i === quiz.i));
    ui.quizFeedback.textContent = '';
    const buttons = q.a.map((text, j) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      const mark = document.createElement('span');
      mark.className = 'opt-mark';
      mark.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.className = 'opt-text';
      label.textContent = text;
      b.append(mark, label);
      b.addEventListener('click', () => answer(j, buttons));
      return b;
    });
    ui.quizOptions.replaceChildren(...buttons);
    setStyle(ui.quiz, 0, 14);
    tween(dur(0.45), (e) => setStyle(ui.quiz, e, (1 - e) * 14), ease.outQuint);
    // Keyboard: straight to the answers. Touch and screen readers: start reading at the question.
    (keyboardMode ? buttons[0] : ui.quizQ).focus({ preventScroll: true });
  }
  async function answer(j, buttons) {
    if (quiz.locked || state !== 'quiz') return;
    quiz.locked = true;
    const myGen = generation;
    const q = T.quiz[quiz.i];
    const right = j === q.ok;
    if (right) quiz.score++;
    buttons.forEach((b, k) => {
      b.setAttribute('aria-disabled', 'true');
      if (k === q.ok) { b.classList.add('is-right'); b.firstChild.innerHTML = ICON.right; }
      else if (k === j) { b.classList.add('is-wrong'); b.firstChild.innerHTML = ICON.wrong; }
      else b.classList.add('is-dim');
    });
    ui.quizDots[quiz.i].className = right ? 'is-right' : 'is-wrong';
    // Name the right answer in words too: colour alone does not reach everyone.
    const okText = q.a[q.ok].charAt(0).toLowerCase() + q.a[q.ok].slice(1);
    ui.quizFeedback.textContent = right ? T.quizRight : T.quizWrong(okText);
    if (right) { Sound.chime(); vibrate(14); }
    else {
      Sound.thud();
      vibrate([20, 40, 20]);
      const b = buttons[j];
      if (!REDUCED) tween(0.4, (e, k) => { b.style.transform = `translate3d(${(Math.sin(k * Math.PI * 5) * 7 * (1 - k)).toFixed(1)}px, 0, 0)`; }, ease.linear);
    }
    await wait(right ? 0.9 : 2.0); // time to see the answer
    if (myGen !== generation) return;
    await tween(dur(0.22), (e) => setStyle(ui.quiz, 1 - e, -e * 8), ease.in);
    if (myGen !== generation) return;
    quiz.i++;
    if (quiz.i < T.quiz.length) showQuestion(); else finishQuiz();
  }
  function finishQuiz() {
    state = 'end';
    ui.quiz.hidden = true;
    ui.endH.textContent = T.score(quiz.score);
    ui.endText.textContent = T.scoreText[quiz.score];
    ui.end.hidden = false;
    if (quiz.score === T.quiz.length) Sound.chime();
    setStyle(ui.end, 0, 16);
    tween(dur(0.6), (e) => setStyle(ui.end, e, (1 - e) * 16), ease.outQuint)
      .then(() => (keyboardMode ? ui.restart : ui.endH).focus({ preventScroll: true }));
  }

  // ---------------------------------------------------------------- flow
  function startMarch() {
    if (state !== 'title') return;
    state = 'march';
    setCamMode('follow', 1.7);
    tween(dur(0.6), (e) => {
      ui.title.style.opacity = 1 - e;
      ui.title.style.transform = `translate3d(0, ${-e * 26}px, 0)`;
    }, ease.in).then(() => { ui.title.style.visibility = 'hidden'; });
    tween(dur(0.8), (e) => { fx.pella = 1 - e; }, ease.out);
    setHint(false);
  }

  async function enterStop() {
    state = 'stop';
    motion.vel = 0;
    setHint(false);
    hideCaption();
    rollEra(333);
    setCamMode('stop', 1.3);
    await wait(dur(0.55));
    openKnot();
  }

  function triggerStory(st) {
    if (st.year) rollEra(st.year);
    if (st.main) showCaption(st.main, st.aside, st.dot);
    const kind = st.fx || '';
    if (kind.includes('persia')) {
      tween(dur(1.6), (e) => { fx.persiaPulse = Math.sin(e * Math.PI); }, ease.linear);
    }
    if (kind.includes('battle')) {
      const p = keyPos(st.at);
      const ring = { x: p[0], y: p[1], t: 0, z: zoom.z };
      fx.ring = ring;
      tween(dur(1.1), (e) => { ring.t = e; }, ease.linear).then(() => { if (fx.ring === ring) fx.ring = null; });
      flash(0.32);
      kick(7);
      Sound.boom();
      vibrate(28);
    }
    if (kind.includes('flood')) {
      // The Persian Empire falls: orange floods out of Gaugamela over all of it.
      const p = keyPos(st.at);
      const flood = { x: p[0], y: p[1], r: 0, t: 0 };
      fx.flood = flood;
      wait(0.5).then(() => Sound.swell());
      tween(dur(2.6), (e, k) => { flood.r = 3600 * e; flood.t = k; }, ease.inOut, 0.5);
    }
    if (kind.includes('found')) {
      // A new city: Alexandria lights up.
      Sound.chime();
      tween(dur(0.8), (e) => { fx.found = e; }, ease.out);
      tween(dur(1.4), (e) => { fx.foundRing = e; }, ease.out).then(() => { fx.foundRing = -1; });
    }
  }

  function reset() {
    generation++;
    tweens.clear();
    state = 'title';
    Object.assign(motion, { s: 0, target: 0, vel: 0, speed: 0, speedNorm: 0, dragging: false, moved: false, lastInput: -10, lastS: 0 });
    resetFx();
    gateIdx = 0;
    gate = K[GATES[0].key];
    zoom.z = 1;
    follow.north = 0;
    storyIndex = 0;
    eraYear = 336; eraTarget = 336; eraBusy = false;
    renderEra(336);
    dust.length = 0;
    captionBusy = Promise.resolve();
    captionAt = -10;
    ui.capMain.textContent = ''; ui.capAside.textContent = '';
    setStyle(ui.caption, 0, 0);
    ui.title.style.visibility = '';
    ui.title.style.opacity = 1; ui.title.style.transform = '';
    ui.stop.hidden = true;
    ui.cta.hidden = true;
    ui.quiz.hidden = true;
    ui.end.hidden = true;
    ui.flash.style.opacity = 0;
    hint.visible = false; hint.alpha = 0;
    rig.mode = 'title'; rig.from = null; rig.dur = 0;
    knotScene.done = false; knotScene.opened = false;
    hint.visible = false; hint.alpha = 0; ui.hint.style.opacity = 0;
    ui.hintText.textContent = COARSE ? T.hintTouch : T.hintDesk;
    Object.assign(refusal, { t0: 0, tries: 0, busy: false, backAt: 0 });
    Object.assign(quiz, { i: 0, score: 0, locked: false });
    dirty = true;
    carveTitle();
  }

  // ---------------------------------------------------------------- input
  let keyboardMode = false;
  window.addEventListener('keydown', () => { keyboardMode = true; }, true);
  window.addEventListener('pointerdown', () => { keyboardMode = false; }, true);
  const focusIfKeyboard = (el) => { if (keyboardMode) el.focus({ preventScroll: true }); };
  const KM_PER_PX = 0.8;
  // States where swipes, taps, the wheel and Space lead the army.
  const INPUT_STATES = new Set(['title', 'march', 'refuse']);
  function push(km) {
    if (km <= 0) return;
    if (state === 'title') startMarch();
    if (state === 'refuse') { balk(); return; }
    if (state !== 'march') return;
    motion.target = Math.min(gate, motion.target + km * beat(motion.target) * paceAt(motion.target));
    motion.lastInput = now;
    motion.moved = true;
    setHint(false);
  }
  const drag = { id: null, x: 0, y: 0, samples: [] };
  stage.addEventListener('pointerdown', (e) => {
    Sound.unlock();
    if (e.target.closest('button') || !INPUT_STATES.has(state)) return;
    if (drag.id !== null) return;
    drag.id = e.pointerId; drag.x = drag.x0 = e.clientX; drag.y = drag.y0 = e.clientY; drag.t0 = e.timeStamp;
    drag.samples = [{ t: e.timeStamp, d: 0 }];
    motion.dragging = true;
    motion.vel = 0;
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag.id) return;
    const dy = drag.y - e.clientY, dx = e.clientX - drag.x;
    drag.x = e.clientX; drag.y = e.clientY;
    const d = dy + Math.max(0, dx) * 0.5;
    if (d > 0) push(d * KM_PER_PX);
    const last = drag.samples[drag.samples.length - 1];
    drag.samples.push({ t: e.timeStamp, d: last.d + Math.max(0, d) });
    while (drag.samples.length > 2 && e.timeStamp - drag.samples[0].t > 110) drag.samples.shift();
  });
  const endDrag = (e) => {
    if (e.type === 'pointerup') Sound.unlock();
    if (e.pointerId !== drag.id) return;
    drag.id = null;
    motion.dragging = false;
    // A short tap moves the army one step: kids often tap instead of swiping.
    if (e.type === 'pointerup' && e.timeStamp - drag.t0 < 350 && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 10) {
      push(1);
      if (state === 'march') motion.vel = Math.max(motion.vel, 420);
      return;
    }
    const s = drag.samples;
    if (s.length > 1 && state === 'march') {
      const dt = (s[s.length - 1].t - s[0].t) / 1000;
      if (dt > 0.01) motion.vel = clamp(((s[s.length - 1].d - s[0].d) / dt) * KM_PER_PX * 0.55, 0, 900);
    }
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  window.addEventListener('wheel', (e) => {
    if (!INPUT_STATES.has(state)) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1;
    const d = (e.deltaY + Math.max(0, e.deltaX)) * unit;
    if (d > 0) push(Math.min(d * 0.55, 140));
    e.preventDefault();
  }, { passive: false });
  const FORWARD_KEYS = new Set(['ArrowDown', 'ArrowRight', 'ArrowUp', 'PageDown', ' ', 'Spacebar']);
  window.addEventListener('keydown', (e) => {
    Sound.unlock();
    if (state === 'stop') {
      const onOther = e.target.closest && e.target.closest('button') && e.target !== ui.tondo;
      if ((e.key === 'Enter' || e.key === ' ') && knotScene.opened && !knotScene.done && !onOther) { e.preventDefault(); cutKnot(-0.42); }
      return;
    }
    if (e.target.closest && e.target.closest('button')) return;
    if (FORWARD_KEYS.has(e.key) && INPUT_STATES.has(state)) {
      e.preventDefault();
      if (state === 'refuse') { balk(); return; }
      if (state === 'title') { push(1); }
      if (state === 'march') { motion.vel = Math.max(motion.vel, 420); motion.lastInput = now; setHint(false); }
    }
  });

  ui.tondo.addEventListener('pointerdown', onTondoDown);
  ui.tondo.addEventListener('pointermove', onTondoMove);
  ui.tondo.addEventListener('pointerup', (e) => { Sound.unlock(); onTondoUp(e); });
  ui.tondo.addEventListener('pointercancel', onTondoUp);
  ui.tondo.addEventListener('click', (e) => { if (e.detail === 0) cutKnot(-0.42); }); // keyboard "click"
  ui.stopNext.addEventListener('click', () => continueFromKnot());
  ui.quizStart.addEventListener('click', () => startQuiz());
  ui.restart.addEventListener('click', () => reset());
  ui.sound.addEventListener('click', () => {
    Sound.unlock();
    Sound.setOn(!Sound.on);
    ui.sound.setAttribute('aria-pressed', String(Sound.on));
  });
  window.addEventListener('resize', () => { resize(); dirty = true; });

  // ---------------------------------------------------------------- main loop
  let stepDist = 0;
  function update(dt) {
    if (state === 'march') {
      if (!motion.dragging && motion.vel > 0) {
        motion.target = Math.min(gate, motion.target + motion.vel * dt * beat(motion.target) * paceAt(motion.target));
        motion.vel *= Math.exp(-dt * 2.3);
        if (motion.vel < 10) motion.vel = 0;
      }
      motion.s += (motion.target - motion.s) * (1 - Math.exp(-dt * 8));
      if (gate - motion.s < 0.8 && motion.target >= gate) motion.s = gate;
      // Idle reminder.
      if (!hint.visible && now - motion.lastInput > 4 && motion.vel === 0 && gate - motion.s > 30) setHint(true);
    }
    // Speed, steps and the story work the same on the march and on the way home.
    if (state === 'march' || state === 'return') {
      motion.speed = dt > 0 ? (motion.s - motion.lastS) / dt : 0;
      stepDist += motion.s - motion.lastS;
      if (stepDist > 48 * zoom.z && motion.speed > 20 * zoom.z) {
        stepDist = 0;
        Sound.step(clamp(0.5 + motion.speed / zoom.z / 900, 0.5, 1));
      }
      while (storyIndex < STORY.length && motion.s >= STORY[storyIndex].s) triggerStory(STORY[storyIndex++]);
    } else {
      motion.speed *= Math.exp(-dt * 6);
    }
    motion.lastS = motion.s;
    if (state === 'march' && motion.s >= gate) {
      if (GATES[gateIdx].kind === 'knot') enterStop(); else enterRefuse();
    }
    if (state === 'refuse') {
      // Nobody pushes? Then the army refuses on its own.
      if (!refusal.tries && now - refusal.t0 > 3.2) balk();
      if (refusal.backAt && now >= refusal.backAt) startReturn();
    }
    if (state !== 'title' && !FINALE.has(state)) zoom.z += (Math.min(paceAt(motion.s), ZOOM_MAX) - zoom.z) * (1 - Math.exp(-dt * 2.2));
    motion.speedNorm += (clamp(motion.speed / (650 * zoom.z)) - motion.speedNorm) * (1 - Math.exp(-dt * 3));
    spawnDust(dt);
    updateDust(dt);
    updateCamera(dt);
    // Hint finger.
    if (hint.alpha > 0.01 && !REDUCED) {
      const ph = (now * 0.75) % 1;
      const e = ease.inOut(clamp(ph / 0.7));
      ui.hintDot.style.transform = `translate(0px, ${(-e * 32).toFixed(1)}px)`;
      ui.hintDot.style.opacity = ph < 0.08 ? ph / 0.08 : ph > 0.7 ? 1 - (ph - 0.7) / 0.3 : 1;
    }
    // Shake.
    if (shake.amp > 0.05) {
      world.style.transform = `translate3d(${((rand() - 0.5) * shake.amp).toFixed(1)}px, ${((rand() - 0.5) * shake.amp).toFixed(1)}px, 0)`;
      ui.tondo.style.translate = `${((rand() - 0.5) * shake.amp * 0.6).toFixed(1)}px ${((rand() - 0.5) * shake.amp * 0.6).toFixed(1)}px`;
      shake.amp *= Math.exp(-dt * 9);
    } else if (shake.amp) {
      shake.amp = 0;
      world.style.transform = '';
      ui.tondo.style.translate = '';
    }
    // The glaze sheen follows the heading.
    const sx = Math.round(Math.sin(cam.h) * 0.28 * W);
    if (sx !== sheenX) { sheenX = sx; sheen.style.transform = `translate3d(${sx}px, 0, 0)`; }
  }
  const sheen = document.querySelector('.fx-sheen');
  let sheenX = null;

  // The final map stands still during the quiz: draw it once and leave it (saves the battery).
  let dirty = true;
  function frame(dt) {
    now += dt;
    // Read the layout before this frame changes any styles: then the read costs almost nothing.
    if (++uiRectsAge > 5) { uiRectsAge = 0; refreshUiRects(); }
    update(dt);
    runTweens();
    const settled = (state === 'quiz' || state === 'end') && fx.kingdoms >= 1 && now - rig.t0 > rig.dur && shake.amp === 0;
    if (!settled || dirty) { render(); dirty = false; }
  }

  let last = 0;
  function loop(ts) {
    const dt = last ? clamp((ts - last) / 1000, 0, 0.05) : 1 / 60;
    last = ts;
    frame(dt);
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------- boot
  resize();
  renderEra(336);
  const fontsReady = Promise.all([
    document.fonts.load('600 15px Geologica'),
    document.fonts.load('italic 400 13px Geologica'),
    document.fonts.load('800 42px Geologica'),
  ]).catch(() => {});
  reset();
  bakeKnot();
  // Warm up the sound engine once the title animation has settled.
  setTimeout(() => (window.requestIdleCallback || ((f) => f()))(() => Sound.prepare(), { timeout: 1500 }), 3000);

  window.__app = {
    get state() {
      return {
        state, s: motion.s, target: motion.target, gate, total: route.total, keys: K, cam: { ...cam }, eraYear, now,
        zoom: zoom.z, caption: ui.capMain.textContent, quiz: quiz.i, score: quiz.score,
      };
    },
    jump(km) { if (state === 'title') startMarch(); if (state === 'march') motion.target = motion.s = motion.lastS = Math.min(gate, km); },
    // Testing only: lead the army without pointer events (km of finger travel).
    push(km) { push(km); },
    // Testing only: put the army anywhere before the river, story included.
    jumpAny(km) {
      if (state === 'title') startMarch();
      ui.stop.hidden = true;
      state = 'march'; gateIdx = 1; gate = K.hyphasis;
      motion.s = motion.target = motion.lastS = Math.min(gate - 1, km);
      while (storyIndex < STORY.length && STORY[storyIndex].s <= motion.s) storyIndex++;
      if (motion.s > K.gaugamela) { const g = keyPos('gaugamela'); fx.flood = { x: g[0], y: g[1], r: 3600, t: 1 }; }
      if (motion.s > K.alexandria) fx.found = 1;
      fx.pella = 0;
      zoom.z = Math.min(paceAt(motion.s), ZOOM_MAX);
      setCamMode('follow', 0.01);
    },
    cut(angle = -0.42) { cutKnot(angle); },
    next() { continueFromKnot(); },
    // Testing only: skip to the river where the army stops ('refuse') or to the finale.
    skip(scene = 'finale') {
      if (state === 'title') startMarch();
      ui.stop.hidden = true;
      gateIdx = 1; gate = K.hyphasis;
      const s = scene === 'finale' ? route.total : gate;
      motion.s = motion.target = motion.lastS = s;
      while (storyIndex < STORY.length && STORY[storyIndex].s <= s) storyIndex++;
      const g = keyPos('gaugamela');
      Object.assign(fx, { flood: { x: g[0], y: g[1], r: 3600, t: 1 }, found: 1, pella: 0 });
      eraYear = eraTarget = scene === 'finale' ? 324 : 326;
      renderEra(eraYear);
      zoom.z = Math.min(paceAt(s), ZOOM_MAX);
      setCamMode('follow', 0.01);
      if (scene === 'finale') enterFinale(); else state = 'march';
    },
  };

  if (CAPTURE) {
    const tick = () => new Promise((r) => setTimeout(r, 0));
    window.__cap = {
      ready: fontsReady.then(() => true),
      async run(ms, n = 1) { for (let i = 0; i < n; i++) { frame(ms / 1000); await tick(); } },
    };
  } else {
    fontsReady.then(() => requestAnimationFrame(loop));
  }
})();

