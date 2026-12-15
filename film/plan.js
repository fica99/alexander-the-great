// The script of the film: what each scene is, what you do in it and why it matters. Times are seconds; a bar of music is 2 s.
export const DUR = 72
export const CHAPTERS = [['The young king', 3], ['The war with Persia', 5], ['India', 2], ['The way home', 2]]
export const CH_AT = [12, 12.75, 13.5, 14.0] // when each chapter appears in the list of contents
export const SCENES = [
  { k: 'pella', a: 16, b: 20, place: 'Pella', act: 'Tame the wild horse.', why: 'He is scared of his own shadow.', w: 17.7 },
  { k: 'granicus', a: 20, b: 22, place: 'Granicus, 334 BC', act: 'Charge across the river.', why: 'The first battle with Persia.', w: 20.7 },
  { k: 'gordium', a: 22, b: 26, place: 'Gordium, 333 BC', act: 'Undo this knot and rule Asia.', why: 'Everyone before you tried.', w: 23.0, to: 24.2, act2: 'Or just cut it.', a2: 24.45, cut: true },
  { k: 'issus', a: 26, b: 30, place: 'Issus, 333 BC', act: 'Squeeze the battlefield.', why: 'Now the bigger army can’t surround you.', w: 27.7, cut: true },
  { k: 'tyre', a: 30, b: 34, place: 'Tyre, 332 BC', act: 'Build a road into the sea.', why: 'The enemy city is on an island.', w: 31.5, cut: true },
  { k: 'alexandria', a: 34, b: 36, place: 'Alexandria, 331 BC', act: 'Grow a city out of sand.', why: 'People still live there.', w: 34.8 },
  { k: 'gaugamela', a: 36, b: 42, place: 'Gaugamela, 331 BC', act: 'Attack straight ahead?', why: 'You get surrounded.', w: 37.1, to: 38.1, act2: 'Trick them instead.', why2: 'Their line stretches. Strike the gap.', a2: 38.35, w2: 39.3 },
  { k: 'persepolis', a: 42, b: 46, place: 'Persepolis, 330 BC', act: 'Burn the Persian capital.', why: 'Later he regretted it.', w: 44.3, cut: true, late: 0.7 },
  { k: 'hydaspes', a: 46, b: 50, place: 'Hydaspes, 326 BC', act: 'Cross the river at night.', why: 'War elephants block the straight way.', w: 47.6, cut: true },
  { k: 'hyphasis', a: 50, b: 53, place: 'Hyphasis, 326 BC', act: 'Lead them further east.', why: 'After 8 years, his army says no.', w: 51.5, cut: true },
  { k: 'gedrosia', a: 53, b: 56, place: 'Gedrosia, 325 BC', act: 'Survive 60 days of desert.', why: 'Many never come out.', w: 54.5, cut: true },
  { k: 'babylon', a: 56, b: 60, place: 'Babylon, 323 BC', act: 'He dies at 32.', why: 'He never lost a major battle.', w: 57.7, cut: true },
]
export const at = t => SCENES.find(s => t >= s.a && t < s.b)
export const CUTS = [22, 26, 30, 42, 46, 50, 53, 56, 60] // the picture jumps here, and a render may start here
export const MELT = { 26: 0.75, 42: 0.85, 53: 0.6, 56: 0.6 } // cuts where the old picture is still on screen for a while
