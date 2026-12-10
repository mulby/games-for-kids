// Prototype 4: hedgerow life. You don't steer the mice. You plan things (ghosts) and the mice build
// them from twigs, farm the plots, eat from the larder, sleep, play, make friends, marry and raise
// families. Weather is the trouble: dry days slow the crops unless water gets to them.
// A: plan the picture in your bubble / pick up and put down / pick up a mouse.
// B on a mouse: choose it. Then B somewhere tells it what to do (a job, a bed, a mouse, a spot).
//   With a mouse chosen, X and Y pick a wish (heart, friends, house, baby); B on a second mouse makes it.
// B while holding a thing: throw it away. X and Y: change what you plan.
//
// This file is the rules only. Everything you see comes from an art module passed to startLife():
// art-grey.js (the greybox) or art-diorama.js (the toy diorama). See ART below for what it provides.
import { setup, tunables, THREE, icon, rand, pickOne, COLORS, clamp } from './core.js';
import PACKS from './stories.js';
const V = THREE.Vector3;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const T = tunables('protoLife.v1', {
  speed: 10,            // cursor speed
  binHold: .9,          // seconds of holding B to throw away something built
  reach: 1.8,           // how close the cursor reaches
  seeNear: 2.0,         // a home's front fades for a view when its cursor comes this close to the room's edge
  seeFar: 3.0,          // ...and comes back once the cursor is this far (the gap stops it flickering at the edge)
  walkIn: .45,          // seconds the cursor rests over a faded home's floor before it steps inside
  walkOut: .35,         // seconds of pushing against the room's edge to step back out
  dayLength: 150,       // seconds in a day
  mouseSpeed: 3,        // mouse walking speed
  hungry: .010,         // how fast needs drop each second
  sleepy: .006,
  bored: .011,
  lonely: .012,
  growTime: 40,         // seconds a watered crop takes to ripen
  cropYield: 3,         // food from one harvest
  startFood: 8,         // food in the larder at the start
  sunDrain: 90,         // seconds a plot stays wet on a sunny day
  dryDrain: 22,         // ...and on a dry day
  barrelMax: 6,         // water a rain barrel holds
  friendChat: 14,       // friendship from one chat
  friendNear: .4,       // friendship each second spent near each other
  babyDays: 1,          // days as a baby
  kidDays: 2,           // days as a kid
  maxMice: 14,
  maxThings: 40,
});

/* ---------- pictures (no words needed) */
const ST = 'stroke="rgba(0,0,0,.35)" stroke-width="2"';
const svg = (s, inner) => `<svg width="${s}" height="${s}" viewBox="0 0 40 40">${inner}</svg>`;
export const PIC = {
  plot: s => svg(s, `<rect x="3" y="20" width="34" height="14" rx="2" fill="#7a5230" ${ST}/>${[10, 20, 30].map(x => `<path d="M${x} 21 L${x - 4} 8 M${x} 21 L${x} 6 M${x} 21 L${x + 4} 8" stroke="#6fbf4a" stroke-width="3" stroke-linecap="round"/>`).join('')}`),
  bed: s => svg(s, `<rect x="3" y="16" width="34" height="14" rx="3" fill="#8ec5ff" ${ST}/><rect x="5" y="10" width="12" height="9" rx="3" fill="#fff" ${ST}/><rect x="4" y="29" width="4" height="6" fill="#8a6a4a"/><rect x="32" y="29" width="4" height="6" fill="#8a6a4a"/>`),
  house: s => svg(s, `<path d="M7 36 V12 Q20 2 33 12 V36 Z" fill="#9b6b43" ${ST}/><ellipse cx="20" cy="11" rx="13" ry="4" fill="#d2a679"/><path d="M15 36 V26 Q20 20 25 26 V36 Z" fill="#3b2a1e"/>`),
  barrel: s => svg(s, `<rect x="9" y="6" width="22" height="30" rx="5" fill="#8a6a4a" ${ST}/><rect x="9" y="12" width="22" height="3" fill="#5a4030"/><rect x="9" y="27" width="22" height="3" fill="#5a4030"/><path d="M20 15 C15 22 16 25 20 25 C24 25 25 22 20 15 Z" fill="#4aa3d8"/>`),
  larder: s => svg(s, `<rect x="4" y="14" width="32" height="22" rx="2" fill="#c8955a" ${ST}/><rect x="2" y="10" width="36" height="6" rx="2" fill="#8a5a30"/>${[11, 20, 29].map(x => `<circle cx="${x}" cy="8" r="4.5" fill="#e8c547" ${ST}/>`).join('')}`),
  bench: s => svg(s, `<rect x="4" y="16" width="32" height="6" rx="2" fill="#b07a4a" ${ST}/><rect x="4" y="8" width="32" height="5" rx="2" fill="#b07a4a" ${ST}/><rect x="8" y="22" width="4" height="12" fill="#7a5230"/><rect x="28" y="22" width="4" height="12" fill="#7a5230"/>`),
  toy: s => svg(s, `<circle cx="20" cy="20" r="14" fill="#ff6b6b" ${ST}/><path d="M7 16 Q20 25 33 16" stroke="#fff" stroke-width="4" fill="none"/>`),
  flower: s => svg(s, `<rect x="19" y="20" width="3" height="16" fill="#4f9a48"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="${(20 + 8 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(15 + 8 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="6" fill="#ff9ec7" ${ST}/>`).join('')}<circle cx="20" cy="15" r="4.5" fill="#ffd23f"/>`),
  arch: s => svg(s, `<path d="M7 37 V21 A13 13 0 0 1 33 21 V37" fill="none" stroke="#fff" stroke-width="5"/>${[[7, 20], [12, 11], [20, 7], [28, 11], [33, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#ff9ec7" ${ST}/>`).join('')}`),
  cradle: s => svg(s, `<path d="M5 18 H35 C35 30 28 34 20 34 C12 34 5 30 5 18 Z" fill="#e8c48a" ${ST}/><path d="M24 18 C24 8 35 8 35 18 Z" fill="#ffd1dc" ${ST}/><circle cx="15" cy="17" r="5" fill="#f2e2d0" ${ST}/>`),
  blanket: s => svg(s, `<rect x="4" y="8" width="32" height="24" rx="2" fill="#e5484d" ${ST}/>${[[4, 8], [20, 8], [12, 16], [28, 16], [4, 24], [20, 24]].map(([x, y]) => `<rect x="${x}" y="${y}" width="8" height="8" fill="#fff"/>`).join('')}`),
  heart: s => icon('heart', '#ff6b8a', s),
  star: s => icon('star', '#ffd23f', s),
  ring: s => svg(s, `<circle cx="20" cy="23" r="11" fill="none" stroke="#ffd23f" stroke-width="5"/><path d="M15 9 L20 3 L25 9 L20 13 Z" fill="#9fe8ff" ${ST}/>`),
  baby: s => svg(s, `<circle cx="20" cy="22" r="12" fill="#f2e2d0" ${ST}/><circle cx="10" cy="11" r="5" fill="#f2e2d0" ${ST}/><circle cx="30" cy="11" r="5" fill="#f2e2d0" ${ST}/><circle cx="15" cy="21" r="2" fill="#222"/><circle cx="25" cy="21" r="2" fill="#222"/><circle cx="20" cy="27" r="2.2" fill="#ff8fa3"/>`),
  chat: s => svg(s, `<circle cx="13" cy="20" r="9" fill="#ffd23f" ${ST}/><circle cx="27" cy="20" r="9" fill="#ffd23f" ${ST}/><path d="M17 21 h6" stroke="#333" stroke-width="3" stroke-linecap="round"/>`),
  go: s => svg(s, `<path d="M20 4 C12 4 7 10 7 16 C7 25 20 36 20 36 C20 36 33 25 33 16 C33 10 28 4 20 4 Z" fill="#fff" ${ST}/><circle cx="20" cy="16" r="5" fill="#888"/>`),
  zzz: s => `<span style="font-size:${Math.round(s * .7)}px">💤</span>`,
};
const NEED_PIC = { food: 'larder', sleep: 'bed', fun: 'toy', social: 'chat' };

/* ---------- materials: the mice gather them into the store, and every plan costs some */
export const MATS = ['twig', 'acorn', 'thread', 'petal'];
export const MAT_COLOR = { twig: '#8a5a2e', acorn: '#c9944e', thread: '#4d76b4', petal: '#ee6d8a' };
export const SOURCES = { twig: [5, -10], acorn: [-16.3, -3.6], thread: [13.6, -8], petal: [13, 5.5] };
export const STORE = [9.5, -9.4];
Object.assign(PIC, {
  twig: s => svg(s, `<path d="M6 32 L34 10 M20 21 L18 8 M27 15 L34 19" stroke="#8a5a2e" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M6 32 L34 10" stroke="rgba(0,0,0,.25)" stroke-width="1.5" fill="none"/>`),
  acorn: s => svg(s, `<ellipse cx="20" cy="25" rx="10" ry="12" fill="#d9a35a" ${ST}/><path d="M8 18 Q20 4 32 18 Q20 22 8 18 Z" fill="#7a5232" ${ST}/><rect x="18.5" y="5" width="3" height="6" rx="1" fill="#5a3a22"/>`),
  thread: s => svg(s, `<rect x="9" y="5" width="22" height="5" rx="2" fill="#c99a62" ${ST}/><rect x="9" y="30" width="22" height="5" rx="2" fill="#c99a62" ${ST}/><rect x="12" y="10" width="16" height="20" fill="#4d76b4" ${ST}/>${[14, 19, 24].map(y => `<path d="M12 ${y} L28 ${y + 2}" stroke="#86a8dc" stroke-width="2"/>`).join('')}`),
  petal: s => svg(s, `<path d="M20 36 C6 26 8 10 20 4 C32 10 34 26 20 36 Z" fill="#ee6d8a" ${ST}/><path d="M20 33 L20 10" stroke="#f7b3c3" stroke-width="2.5" stroke-linecap="round"/>`),
  teapot: s => svg(s, `<path d="M8 34 Q4 20 12 15 H28 Q36 20 32 34 Z" fill="#7fa6d6" ${ST}/><path d="M12 15 Q20 6 28 15 Z" fill="#f4ead6" ${ST}/><circle cx="20" cy="8" r="2.5" fill="#f4ead6" ${ST}/><path d="M32 20 Q39 18 38 12" stroke="#7fa6d6" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M8 20 Q1 24 7 30" stroke="#7fa6d6" stroke-width="3.5" fill="none"/><path d="M16 34 V27 Q20 22 24 27 V34 Z" fill="#3b2a1e"/>`),
  pumpkin: s => svg(s, `${[10, 20, 30].map(x => `<ellipse cx="${x}" cy="24" rx="${x === 20 ? 9 : 8}" ry="12" fill="${x === 20 ? '#f0913a' : '#e07a2a'}" ${ST}/>`).join('')}<rect x="18" y="6" width="4" height="7" rx="1" fill="#5f7d34"/><path d="M22 9 Q30 4 32 10 Q26 12 22 9 Z" fill="#7fae3c"/><path d="M16 36 V29 Q20 24 24 29 V36 Z" fill="#3b2a1e"/>`),
  toadstool: s => svg(s, `<rect x="13" y="18" width="14" height="18" rx="3" fill="#f4ead6" ${ST}/><path d="M3 20 Q20 -2 37 20 Z" fill="#d8473a" ${ST}/>${[[12, 13], [20, 9], [28, 13], [18, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3" fill="#fffaf0"/>`).join('')}<path d="M17 36 V30 Q20 26 23 30 V36 Z" fill="#3b2a1e"/>`),
});

/* ---------- what can be planned: each a blueprint the mice build from materials in the store */
export const BP = {
  plot: { mats: { twig: 1 }, work: 2, r: 1.5 },
  bed: { mats: { twig: 1, thread: 1 }, work: 2, r: 1.1 },
  house: { mats: { twig: 4, acorn: 1 }, work: 6, r: 2.9 },
  barrel: { mats: { twig: 2 }, work: 2, r: .7 },
  larder: { mats: { twig: 2, acorn: 1 }, work: 3, r: 1.3 },
  bench: { mats: { twig: 2 }, work: 2, r: 1.1 },
  toy: { mats: { acorn: 1 }, work: 1, r: .5 },
  flower: { mats: { petal: 1 }, work: 1, r: .4 },
  arch: { mats: { twig: 2, petal: 1 }, work: 3, r: 1.4 },
  cradle: { mats: { twig: 1, thread: 1 }, work: 2, r: .8 },
  blanket: { mats: { thread: 1, petal: 1 }, work: 1, r: 1.3 },
};
const total = mats => Object.values(mats).reduce((s, n) => s + n, 0);
for (const b of Object.values(BP)) b.cost = total(b.mats);
// a plan is a kind, and for houses a style with its own look and cost
export const HOUSE_STYLES = {
  stump: { twig: 4, acorn: 1 },
  teapot: { twig: 2, acorn: 1, thread: 1, petal: 1 },
  pumpkin: { twig: 2, thread: 1, petal: 2 },
  toadstool: { twig: 2, acorn: 2, petal: 1 },
};
export const PLANS = {};
for (const k of Object.keys(BP)) {
  if (k === 'house') for (const [style, mats] of Object.entries(HOUSE_STYLES)) PLANS[style === 'stump' ? 'house' : style] = { kind: 'house', style, mats };
  else PLANS[k] = { kind: k, mats: BP[k].mats };
}
export const PALETTE = ['plot', 'house', 'teapot', 'pumpkin', 'toadstool', 'bed', 'barrel', 'larder', 'bench', 'toy', 'flower', 'arch', 'cradle', 'blanket'];
// things for inside a home: placed, moved, turned and recoloured by the players in a house's cutaway
export const TINTS = ['#d8473a', '#4f78b3', '#7c9a3e', '#ee8aa4', '#e0b84a'];
export const DECOR = {
// r: how close counts as "on it" for picking up and keeping inside the walls; box: half width and depth of what a mouse
// can't walk through (measured from the models, posts and overhangs included)
  bed: { mats: { twig: 1, thread: 1 }, r: .95, box: [.58, .82], link: 'bed' },
  rug: { mats: { thread: 2 }, r: .8, flat: true },
  table: { mats: { twig: 2 }, r: .65, box: [.56, .4] },
  chair: { mats: { twig: 1 }, r: .38, box: [.27, .29] },
  armchair: { mats: { twig: 1, thread: 2 }, r: .6, box: [.46, .44] },
  stove: { mats: { twig: 1, acorn: 2 }, r: .55, box: [.45, .33] },
  dresser: { mats: { twig: 2, acorn: 1 }, r: .6, box: [.56, .25] },
  lamp: { mats: { twig: 1, acorn: 1 }, r: .45, box: [.33, .33] },
  plant: { mats: { acorn: 1, petal: 1 }, r: .38, box: [.28, .28] },
  cradle: { mats: { twig: 1, thread: 1 }, r: .7, box: [.4, .63], link: 'cradle' },
  picture: { mats: { twig: 1, petal: 1 }, r: .4, wall: true },
  clock: { mats: { twig: 1, acorn: 1 }, r: .35, wall: true },
};
export const DECOR_LIST = Object.keys(DECOR);
Object.assign(PIC, {
  rug: s => svg(s, `<ellipse cx="20" cy="22" rx="17" ry="11" fill="#d8473a" ${ST}/><ellipse cx="20" cy="22" rx="11" ry="6.5" fill="#f4ead6"/><ellipse cx="20" cy="22" rx="6" ry="3.2" fill="#e0b84a"/>`),
  table: s => svg(s, `<rect x="3" y="13" width="34" height="6" rx="2" fill="#b07a4a" ${ST}/><rect x="2" y="10" width="36" height="5" rx="2" fill="#fbf3df" ${ST}/><rect x="7" y="19" width="4" height="16" fill="#7a5230"/><rect x="29" y="19" width="4" height="16" fill="#7a5230"/>`),
  chair: s => svg(s, `<rect x="11" y="4" width="18" height="16" rx="3" fill="#b07a4a" ${ST}/><rect x="9" y="19" width="22" height="5" rx="2" fill="#c99a62" ${ST}/><rect x="11" y="24" width="3.5" height="12" fill="#7a5230"/><rect x="25.5" y="24" width="3.5" height="12" fill="#7a5230"/>`),
  armchair: s => svg(s, `<rect x="9" y="5" width="22" height="20" rx="6" fill="#4f78b3" ${ST}/><rect x="3" y="15" width="9" height="17" rx="4" fill="#4f78b3" ${ST}/><rect x="28" y="15" width="9" height="17" rx="4" fill="#4f78b3" ${ST}/><rect x="10" y="21" width="20" height="10" rx="3" fill="#86a8dc" ${ST}/><rect x="6" y="32" width="4" height="5" fill="#7a5230"/><rect x="30" y="32" width="4" height="5" fill="#7a5230"/>`),
  stove: s => svg(s, `<rect x="25" y="2" width="5" height="14" fill="#3a3534"/><rect x="6" y="14" width="28" height="22" rx="2" fill="#4b4442" ${ST}/><rect x="11" y="22" width="12" height="9" rx="2" fill="#ff9a3c"/><path d="M14 31 Q17 24 20 31" fill="#ffd23f"/><circle cx="28" cy="26" r="2" fill="#c99a3e"/>`),
  dresser: s => svg(s, `<rect x="6" y="4" width="28" height="18" fill="#9b6b43" ${ST}/>${[11, 20, 29].map(x => `<circle cx="${x}" cy="11" r="3.5" fill="#fbf3df" ${ST}/>`).join('')}<rect x="5" y="20" width="30" height="16" rx="1" fill="#b07a4a" ${ST}/><rect x="9" y="24" width="9" height="9" fill="#c99a62"/><rect x="22" y="24" width="9" height="9" fill="#c99a62"/>`),
  lamp: s => svg(s, `<circle cx="20" cy="16" r="13" fill="#ffe28a" opacity=".45"/><path d="M11 18 L15 6 H25 L29 18 Z" fill="#ee8aa4" ${ST}/><rect x="18.5" y="18" width="3" height="14" fill="#7a5230"/><ellipse cx="20" cy="34" rx="8" ry="3" fill="#7a5230"/>`),
  plant: s => svg(s, `${[[-1, 1], [0, 0], [1, 1]].map(([d, k]) => `<path d="M20 24 Q${20 + d * 14} ${14 + k * 4} ${20 + d * 9} ${4 + k * 6}" stroke="#5f8f34" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('')}<circle cx="20" cy="6" r="4" fill="#ee8aa4" ${ST}/><path d="M11 23 H29 L26 37 H14 Z" fill="#c4693c" ${ST}/>`),
  picture: s => svg(s, `<rect x="4" y="7" width="32" height="26" rx="2" fill="#c99a3e" ${ST}/><rect x="8" y="11" width="24" height="18" fill="#bfe0f5"/><path d="M8 29 Q16 18 22 24 Q27 20 32 26 V29 Z" fill="#7c9a3e"/><circle cx="27" cy="15" r="3" fill="#ffd23f"/>`),
  clock: s => svg(s, `<circle cx="20" cy="20" r="16" fill="#9b6b43" ${ST}/><circle cx="20" cy="20" r="12" fill="#fbf3df"/><path d="M20 20 V11 M20 20 L26 23" stroke="#3b2a1e" stroke-width="3" stroke-linecap="round"/>`),
  turn: s => svg(s, `<path d="M30 20 A10 10 0 1 1 20 10" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M18 3 L27 10 L18 16 Z" fill="#fff"/>`),
  bin: s => svg(s, `<rect x="10" y="12" width="20" height="24" rx="3" fill="#9aa0a6" ${ST}/><rect x="7" y="7" width="26" height="5" rx="2" fill="#7a7f85" ${ST}/><path d="M16 17 V31 M24 17 V31" stroke="#6b7076" stroke-width="2.5"/>`),
  out: s => svg(s, `<path d="M6 36 V12 Q20 1 34 12 V36 Z" fill="#9b6b43" ${ST}/><path d="M13 36 V22 Q20 14 27 22 V36 Z" fill="#fff3cc"/><path d="M20 30 H34 M28 24 L34 30 L28 36" stroke="#3b2a1e" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
});
export const WISHES = ['go', 'heart', 'chat', 'house', 'baby'];
export const BOUNDS = { x0: -17.5, x1: 15, z0: -11.2, z1: 12.5 };
export const WOODPILE = SOURCES.twig;
export const AGE = { baby: .5, kid: .72, adult: 1.15 };

/* ---------- ART: what an art module gives startLife (all visuals live there)
  setup: extra options for core setup (camera offset, fov, look, dpr...)
  init(G, ctx) -> art: builds the scenery and returns the hooks below.
    ctx = { T, BP, BOUNDS, PIC, AGE, woodpile, sources, store, stock, MATS, MAT_COLOR, DECOR, TINTS }
    It draws each source (twigs, acorns, thread, petals) and may set source.g so it can shake; and the store.
  art.thing(th): th.real (and, unbuilt, th.ghost and th.sticks) into th.g;   art.sync(th): show its state
    th.need / th.got: materials a plan needs and has (th.cost, th.have: the same as totals); th.style for houses
  art.store(stock): show what's in the store
  art.room(house) -> { r, open }: optional. A house you can step into: floor radius r, its open front half-angle.
    Without it, houses are just picked up and moved like anything else (the greybox).
  art.decor(item, house): item.g into house.g;  art.decorSync(item): position, turn, colour, built;  art.decorRemove(item)
    item = { type, x, z (in the house), rot, tint (index into TINTS), built, held }
  art.weather({ weather, light, dt }): sky, ground, light, rain
  art.mouse(m, o): m.g > m.inner > m.body (+ m.hat, m.carry, m.basket if o.basket)
  art.hat(m), art.carry(m, kind), art.mood(m, colour|null), art.select(m, colour|null), art.married(m)
  art.animate(m, dt, t): optional extra life for a mouse after the rules move it
  art.spot(pos) -> { g, star };  art.cursor(p): p.cone and p.hand;  art.cursorFrame(p, t)
  art.frame(dt, t): optional ambient animation;  art.mouseH: bubble height over an adult (2.3)
*/

export function startLife(ART) {

const G = setup({
  tune: T, back: './', buttons: ['a', 'b', 'x', 'y'], size: [40, 28], split: 'fixed', offset: [0, 23, 17.5], spawn: [[-3, 4], [3, 4]],
  ground: '#b9d99a', title: PIC.house(70) + PIC.heart(70) + PIC.plot(70), ...(ART.setup || {}),
});
G.noSteps = true;
const { scene } = G;
G.bounds = { x: 19, z: 13.5 };
// materials: where they're found, and the store the mice bring them to
const STOCK_MAX = 20, STOCK_LOW = 5;
const stock = { twig: 4, acorn: 2, thread: 2, petal: 2 }, claim = {}, gathering = {};
for (const k of MATS) { claim[k] = 0; gathering[k] = 0; }
const freeStock = k => stock[k] - claim[k];
const afford = need => MATS.every(k => freeStock(k) >= (need[k] || 0));
let stockDirty = true;
function spend(need) { for (const k of MATS) stock[k] -= need[k] || 0; stockDirty = true; }
function refund(need) { for (const k of MATS) stock[k] = Math.min(STOCK_MAX, stock[k] + (need[k] || 0)); stockDirty = true; }
const store = { pos: new V(STORE[0], 0, STORE[1]) };
const sources = MATS.map(mat => ({ mat, pos: new V(SOURCES[mat][0], 0, SOURCES[mat][1]), cool: 0, g: null }));
const woodpile = sources[0];
const art = ART.init(G, { T, BP, BOUNDS, PIC, AGE, woodpile, sources, store, stock, MATS, MAT_COLOR, DECOR, TINTS });
const storeSpot = () => store.pos.clone().add(new V(rand(-1, 1), 0, 1.7));


/* ---------- things */
const things = [];
let thingId = 0;
function addThing(kind, pos, built = false, o = {}) {
  const style = kind === 'house' ? o.style || 'stump' : null, need = { ...(style ? HOUSE_STYLES[style] : BP[kind].mats) };
  const th = { id: ++thingId, kind, style, pos: new V(pos.x, 0, pos.z), built, need, got: {}, inc: {}, cost: total(need), have: 0, prog: built ? 1 : 0,
    users: new Set(), held: null, res: null, food: 0, water: 0, grow: -1, g: new THREE.Group(), hammer: 0, hidden: !!o.hidden, inside: o.inside || null };
  if (kind === 'house') th.decor = [];
  if (!th.hidden) art.thing(th);
  th.g.position.copy(th.pos); scene.add(th.g); things.push(th);
  sync(th);
  return th;
}
const sync = th => { if (!th.hidden) art.sync(th); };
function finish(th, builders) {
  th.built = true; th.prog = 1;
  if (th.ghost) th.g.remove(th.ghost); if (th.sticks) th.g.remove(th.sticks); th.ghost = th.sticks = null;
  th.real.visible = true; th.real.scale.setScalar(1);
  G.squash(th.real, .4, .45); G.sound.fanfare(); G.confetti(th.pos.clone().setY(1.5), 40);
  builders.forEach(m => happy(m));
  sync(th);   // lets the art know it's built (it sweeps the grass off the floor)
}
function removeThing(th) {
  scene.remove(th.g); things.splice(things.indexOf(th), 1);
  if (!th.hidden) refund(th.built ? th.need : th.got);   // throwing a thing away gives its materials back
  for (const m of mice) if (m.cradle === th) m.cradle = null;
  for (const m of mice) { if (m.home === th) m.home = null; }
  for (const r of runs) if (r.thing === th) { r.thing = null; r.phase = 'need'; }
}
const built = k => things.filter(t => t.kind === k && t.built && !t.held);
const totalFood = () => things.filter(t => t.kind === 'larder' && t.built).reduce((s, t) => s + t.food, 0);
function nearestOf(list, p) { let b = null, bd = Infinity; for (const t of list) { const d = flat(t.pos, p); if (d < bd) { bd = d; b = t; } } return b; }
function approach(th, m, r) {
  const d = new V(m.pos.x - th.pos.x, 0, m.pos.z - th.pos.z); if (d.lengthSq() < 1e-4) d.set(0, 0, 1);
  d.normalize().multiplyScalar(r).add(th.pos); return d;
}
const door = h => h.pos.clone().add(new V(rand(-.6, .6), 0, BP.house.r + .5));
// homes you can step into: mice walk in and out by the door
const roomOf = h => art.room ? art.room(h) : null;
function houseAt(pos) { if (!art.room) return null; for (const h of things) if (h.kind === 'house' && h.built && !h.held && flat(h.pos, pos) < roomOf(h).r + .2) return h; return null; }
const doorOf = h => h.pos.clone().add(new V(0, 0, BP.house.r + .5));
function route(from, to) { const hf = houseAt(from), ht = houseAt(to), path = []; if (hf !== ht) { if (hf) path.push(doorOf(hf)); if (ht) path.push(doorOf(ht)); } return path; }

/* ---------- clock and weather */
let clock = 0, weather = 'sun', dayNum = 1;
const dayF = () => clock / T.dayLength + 7 / 24;
const hour = () => (dayF() % 1) * 24;
const isNight = () => { const h = hour(); return h >= 21 || h < 6; };
const meal = h => (h >= 7 && h < 9) || (h >= 12 && h < 13.5) || (h >= 18 && h < 19.5);
const PLAN = ['sun', 'dry', 'rain'];
function stepWeather(dt) {
  const d = Math.floor(dayF()) + 1;
  if (d !== dayNum) {
    dayNum = d;
    weather = d <= 3 ? PLAN[d - 1] : (Math.random() < .3 ? 'rain' : Math.random() < .35 ? 'dry' : 'sun');
    if (weather === 'rain') G.sound.whoosh();
  }
  const h = hour(), light = clamp(Math.min((h - 5) / 2, (22 - h) / 2), 0, 1);
  art.weather({ weather, light, dt });
  // water and crops
  for (const th of things) {
    if (!th.built || th.held) continue;
    if (th.kind === 'plot') {
      if (weather === 'rain') th.water = 1;
      else th.water = Math.max(0, th.water - dt / (weather === 'dry' ? T.dryDrain : T.sunDrain));
      if (th.grow >= 0 && th.grow < 1 && th.water > 0) th.grow = Math.min(1, th.grow + dt / T.growTime);
      sync(th);
    }
    if (th.kind === 'barrel' && weather === 'rain' && th.water < T.barrelMax) { th.water = Math.min(T.barrelMax, th.water + dt * .4); sync(th); }
  }
}

/* ---------- mice */
const mice = [];
const FUR = ['#c8b8a8', '#8d7b6a', '#e8dccb', '#b08968', '#9aa0a6', '#d4a373', '#a9907a', '#e0c9a6'];
let mouseId = 0;
function addMouse(pos, o = {}) {
  const age = o.age || 'adult';
  const m = { id: ++mouseId, pos: new V(pos.x, 0, pos.z), face: rand(0, 6.28), color: o.color || FUR[mouseId % FUR.length], age,
    born: o.born ?? dayF(), home: o.home || null, parents: o.parents || null, partner: null, married: false, job: o.job || null,
    needs: { food: rand(.6, .95), sleep: rand(.8, 1), fun: rand(.55, .9), social: rand(.5, .9) }, act: null, run: null, held: null, sel: null, order: null, mood: .8, bkey: '', pose: null, moving: false, last: null, poked: -9 };
  art.mouse(m, o);
  m.body.scale.setScalar(AGE[age]);
  setHat(m);
  m.g.position.copy(m.pos); scene.add(m.g); mice.push(m);
  return m;
}
const setHat = m => art.hat(m);
const setCarry = (m, kind) => art.carry(m, kind);

/* friendships: 0 to 100 */
const friends = new Map();
const fkey = (a, b) => a.id < b.id ? a.id + '-' + b.id : b.id + '-' + a.id;
const friend = (a, b) => friends.get(fkey(a, b)) || 0;
const addFriend = (a, b, n) => { if (a !== b) friends.set(fkey(a, b), clamp(friend(a, b) + n, 0, 100)); };

let hearts = 0;
function happy(m, count = true) {
  if (count) hearts++;
  G.float(m.pos.clone().setY(2.2), PIC.heart(30), { size: 28 });
  G.sound.heart(hearts);
}

/* ---------- what a mouse does next */
const act = (kind, o = {}) => { const a = { kind, phase: 'go', t: 0, goT: 0, ...o }; return a; };
function use(m, a) { if (a.thing) a.thing.users.add(m); return a; }
function bedFor(m) {
  const free = built('bed').filter(b => b.users.size === 0 && (!b.owner || b.owner === m || !mice.includes(b.owner) || b.owner.home !== m.home));
  let own = free.find(b => b.owner === m);
  if (!own) own = nearestOf(free.filter(b => !b.owner), m.home ? m.home.pos : m.pos) || nearestOf(free.filter(b => b.owner !== m), m.home ? m.home.pos : m.pos);
  if (own) own.owner = m;
  return own;
}
// a mouse who can't find what it needs walks over to a cursor and shows a picture, then gets on with things
function want(m, need) {
  if (!G.players.length || (m.wantAt || -99) > clock) return null;
  m.wantAt = clock + 25;
  return act('want', { need, t: 5 });
}
function think(m) {
  if (m.order) { const o = m.order; m.order = null; const a = orderAct(m, o); if (a) { a.ordered = true; return a; } }
  const h = hour(), night = isNight(), N = m.needs, adult = m.age === 'adult';
  const opts = [
    ['sleep', night ? 6 : (1 - N.sleep) * 3 - 1.2],
    ['eat', (1 - N.food) * 3.2 + (meal(h) ? .8 : 0) - (N.food > .75 ? 3 : 0)],
    ['work', adult && !night ? 1.4 + (h >= 8 && h < 17 ? .8 : 0) : -9],
    ['play', night ? -9 : (1 - N.fun) * 2.3 + (adult ? 0 : 1.4)],
    ['chat', night ? -9 : (1 - N.social) * 2.3],
    ['wander', .4],
  ].map(([k, s]) => [k, s + rand(0, .4) - (k === m.last && k !== 'work' && k !== 'sleep' ? .7 : 0)]).sort((a, b) => b[1] - a[1]);
  for (const [k] of opts) { const a = plan(m, k); if (a) return a; }
  return act('wander', { goal: m.pos.clone(), idle: 1 });
}
function plan(m, kind) {
  switch (kind) {
    case 'sleep': {
      const bed = bedFor(m);
      if (bed) return use(m, act('sleep', { thing: bed, goal: bed.pos.clone() }));
      if (isNight()) return act('sleep', { ground: true, goal: m.home ? door(m.home) : m.pos.clone() });
      return null;
    }
    case 'eat': {
      const L = nearestOf(built('larder').filter(l => l.food > 0 && l.users.size < 2), m.pos);
      if (L) return use(m, act('eat', { thing: L, goal: approach(L, m, 1.6) }));
      return m.needs.food < .5 ? want(m, 'food') : null;
    }
    case 'work': return jobTask(m);
    case 'play': {
      const toy = nearestOf(built('toy').filter(t => t.users.size < 3), m.pos);
      if (toy) return use(m, act('play', { thing: toy, goal: approach(toy, m, 1.1) }));
      return m.needs.fun < .5 ? want(m, 'fun') : null;
    }
    case 'chat': {
      let best = null, bs = -Infinity;
      for (const o of mice) {
        if (o === m || o.age === 'baby' || o.held || o.run && o.run.phase !== 'need') continue;
        if (o.act && (o.act.ordered || !['wander', 'go', 'want'].includes(o.act.kind))) continue; // only chat with a mouse who isn't busy
        const s = friend(m, o) * .3 + rand(0, 10) - flat(o.pos, m.pos);
        if (s > bs) { bs = s; best = o; }
      }
      if (!best) return null;
      return startChat(m, best);
    }
    case 'wander': {
      const fl = Math.random() < .4 ? pickOne(built('flower')) : null;
      const goal = fl ? fl.pos.clone().add(new V(rand(-1.2, 1.2), 0, rand(-1.2, 1.2))) : new V(rand(BOUNDS.x0 + 1, BOUNDS.x1 - 1), 0, rand(BOUNDS.z0 + 1, BOUNDS.z1 - 1));
      return act('wander', { goal, idle: rand(1, 3) });
    }
  }
  return null;
}
function startChat(m, o) {
  // meet on a free bench if one is handy, else halfway
  const mid = m.pos.clone().add(o.pos).multiplyScalar(.5);
  const bench = nearestOf(built('bench').filter(b => b.users.size === 0 && flat(b.pos, mid) < 8), mid);
  let ga, gb;
  if (bench) { const s = new V(.5, 0, 0).applyAxisAngle(new V(0, 1, 0), 0); ga = bench.pos.clone().sub(s).add(new V(0, 0, .35)); gb = bench.pos.clone().add(s).add(new V(0, 0, .35)); }
  else { const d = o.pos.clone().sub(m.pos).setY(0); if (d.lengthSq() < 1e-4) d.set(1, 0, 0); d.normalize().multiplyScalar(.7); ga = mid.clone().sub(d); gb = mid.clone().add(d); }
  endAct(o);
  const a = act('chat', { with: o, goal: ga, bench, lead: true });
  o.act = act('chat', { with: m, goal: gb, bench });
  if (bench) { bench.users.add(m); bench.users.add(o); a.thing = bench; o.act.thing = bench; }
  return a;
}

/* jobs: builders fetch materials from the store and build; farmers plant, water and harvest.
   Anyone gathers materials into the store when it runs short. Each helps the others when idle. */
function jobTask(m) {
  // a plan with all its materials and nobody building it: anyone lends a hand
  const ready = things.some(b => !b.built && !b.held && !b.hidden && b.have >= b.cost && b.users.size === 0);
  const tasks = m.job === 'farm' && !ready ? [farmTask, buildTask, gatherTask] : [buildTask, gatherTask, farmTask];
  for (const f of tasks) { const a = f(m); if (a) return a; }
  return null;
}
// a material this plan still needs that the store can give it
function needMat(b) { for (const k of MATS) if ((b.got[k] || 0) + (b.inc[k] || 0) < (b.need[k] || 0) && freeStock(k) > 0) return k; return null; }
function buildTask(m, only) {
  let best = null, bd = Infinity, task = null, mat = null;
  for (const b of only ? [only] : things) {
    if (b.built || b.held || b.hidden) continue;
    const d = flat(b.pos, m.pos) - (runs.some(r => r.asking && r.s.steps[r.i]?.need === b.kind) ? 15 : 0);
    if (b.have >= b.cost) { if (b.users.size < 3 && d < bd) { bd = d; best = b; task = 'build'; } }
    else { const k = needMat(b); if (k && d + 3 < bd) { bd = d + 3; best = b; task = 'fetch'; mat = k; } }
  }
  if (!best) return null;
  if (task === 'build') return use(m, act('work', { task, bp: best, thing: best, goal: approach(best, m, BP[best.kind].r + .6) }));
  claim[mat]++; best.inc[mat] = (best.inc[mat] || 0) + 1;
  return act('work', { task, mat, bp: best, pending: true, stage: 'fetch', goal: storeSpot() });
}
// what the plans and the furniture waiting in homes still need, beyond what's in the store
function shortOf() {
  const d = {}; for (const k of MATS) d[k] = -freeStock(k) + gathering[k] * -1;
  for (const b of things) if (!b.built && !b.hidden) for (const k of MATS) d[k] += Math.max(0, (b.need[k] || 0) - (b.got[k] || 0) - (b.inc[k] || 0));
  for (const h of things) if (h.decor) for (const it of h.decor) if (!it.built) for (const k of MATS) d[k] += it.need[k] || 0;
  return d;
}
function gatherTask(m, mat) {
  let k = mat || null;
  if (!k) { const d = shortOf(); let most = 0; for (const q of MATS) if (d[q] > most) { most = d[q]; k = q; } }
  if (!k) { let lo = STOCK_LOW; for (const q of MATS) { const n = stock[q] + gathering[q]; if (n < lo) { lo = n; k = q; } } }  // keep a little of everything
  if (!k || stock[k] + gathering[k] >= STOCK_MAX) return null;
  gathering[k]++;
  const src = sources.find(s => s.mat === k);
  return act('work', { task: 'gather', mat: k, src, gathering: true, stage: 'fetch', goal: approach(src, m, 1.3) });
}
function farmTask(m, only) {
  const plots = (only ? [only] : built('plot')).filter(p => p.built && !p.held && (!p.res || p.res === m || !p.res.act || p.res.act.plot !== p));
  const larder = nearestOf(built('larder'), m.pos);
  const pick = test => nearestOf(plots.filter(test), m.pos);
  let p, a = null;
  if (larder && (p = pick(p => p.grow >= 1))) a = act('work', { task: 'harvest', plot: p, thing: p, goal: approach(p, m, 1.6) });
  else if ((p = pick(p => p.grow >= 0 && p.grow < 1 && p.water < .35))) {
    const barrel = nearestOf(built('barrel').filter(b => b.water >= 1), p.pos);
    const stream = new V(15.1, 0, clamp(p.pos.z, BOUNDS.z0, BOUNDS.z1));
    const src = barrel && flat(barrel.pos, p.pos) < flat(stream, p.pos) ? barrel : null;
    a = act('work', { task: 'water', plot: p, thing: p, src, stage: 'get', goal: src ? approach(src, m, 1) : stream });
  } else if ((p = pick(p => p.grow < 0))) a = act('work', { task: 'plant', plot: p, thing: p, goal: approach(p, m, 1.6) });
  if (a) p.res = m;
  return a;
}
function orderAct(m, o) {
  if (o.source) return gatherTask(m, o.source.mat) || act('go', { goal: approach(o.source, m, 1.3), idle: 2 });
  if (o.mouse) { if (o.mouse.held || o.mouse.age === 'baby') return act('go', { goal: o.mouse.pos.clone(), idle: 2 }); return startChat(m, o.mouse); }
  const th = o.thing;
  if (th) {
    if (!th.built) { if (m.age === 'adult') { m.job = 'build'; setHat(m); } return buildTask(m, th) || act('go', { goal: approach(th, m, 2), idle: 2 }); }
    if (th.kind === 'plot') { if (m.age === 'adult') { m.job = 'farm'; setHat(m); } return farmTask(m, th) || act('go', { goal: approach(th, m, 1.8), idle: 2 }); }
    if (th.kind === 'bed' && th.users.size === 0) { th.owner = m; return use(m, act('sleep', { thing: th, goal: th.pos.clone(), nap: 4 })); }
    if (th.kind === 'larder' && th.food > 0) return use(m, act('eat', { thing: th, goal: approach(th, m, 1.6) }));
    if (th.kind === 'toy') return use(m, act('play', { thing: th, goal: approach(th, m, 1.1) }));
    if (th.kind === 'house') { m.home = th; G.sound.coin(); return act('go', { goal: door(th), idle: 2 }); }
    return act('go', { goal: approach(th, m, BP[th.kind].r + .7), idle: 2.5 });
  }
  return act('go', { goal: o.pos.clone(), idle: 3 });
}
function endAct(m) {
  const a = m.act; if (!a) return;
  m.act = null; m.last = a.kind;
  if (a.kind === 'sleep' && a.phase === 'use' && a.thing && a.thing.item && !m.held) { const s = bedSide(a.thing.item, m.pos); if (s) { const h = a.thing.item.house; m.pos.set(s.x, 0, s.z); unstick(m, obstacles(h), null); unwedge(m, h); } }   // climbs out beside the bed
  if (a.thing) a.thing.users.delete(m);
  if (a.plot && a.plot.res === m) a.plot.res = null;
  if (a.pending && a.bp) {   // a fetch that didn't arrive: let go of the claim, or put back what was carried
    a.bp.inc[a.mat] = Math.max(0, (a.bp.inc[a.mat] || 0) - 1);
    if (a.stage === 'fetch') claim[a.mat] = Math.max(0, claim[a.mat] - 1); else refund({ [a.mat]: 1 });
  }
  if (a.gathering) gathering[a.mat] = Math.max(0, gathering[a.mat] - 1);
  setCarry(m, null);
  if (a.kind === 'chat' && a.with && a.with.act && a.with.act.with === m) endAct(a.with);
}

function walk(m, goal, dt, k = 1) {
  // the bed it's going to use only counts as free for the last step, climbing in from beside it
  const item = m.act && m.act.thing && m.act.thing.item, allow = item && DECOR[item.type].box && pushOut(goal.x, goal.z, boxOf(item), .05) ? item : null;
  const h = houseAt(goal) || houseAt(m.pos);
  if (h && h.decor.length) goal = clearSpot(goal, obstacles(h), allow);
  const next = h && h.decor.length ? navStep(m, h, goal, allow) : !h && art.room ? aroundHomes(m.pos, goal) : goal;
  const dx = goal.x - m.pos.x, dz = goal.z - m.pos.z, d = Math.hypot(dx, dz);
  if (d < .2 || (m.nav && m.nav.pts.partial && m.nav.pts.length === 1 && flat(m.nav.pts[0], m.pos) < .15)) { m.nav = null; return true; }
  const sp = T.mouseSpeed * k * (m.age === 'kid' ? 1.1 : 1) * (m.mood < .35 ? .7 : 1);
  const nx = next.x - m.pos.x, nz = next.z - m.pos.z, nd = Math.hypot(nx, nz) || 1;
  const s = Math.min(nd, sp * dt);
  const x0 = m.pos.x, z0 = m.pos.z;
  m.pos.x += nx / nd * s; m.pos.z += nz / nd * s; m.face = Math.atan2(nx, nz); m.moving = true;
  m.esc = !!(h && m.nav && m.nav.out);
  if (h && !m.esc) {
    unstick(m, obstacles(h), allow);
    // pinned against a piece for a moment (wedged in a gap): squeeze past it to open floor
    if (Math.hypot(m.pos.x - x0, m.pos.z - z0) < s * .25) { if ((m.stall = (m.stall || 0) + dt) > .35) { m.squeeze = true; m.stall = 0; } } else m.stall = 0;
  }
  return false;
}
// outdoors, a mouse walks round a home rather than through its walls (in and out is by the door, see route)
function aroundHomes(from, to) {
  let best = null, bt = 1;
  const dx = to.x - from.x, dz = to.z - from.z, L2 = dx * dx + dz * dz || 1;
  for (const h of things) {
    if (h.kind !== 'house' || !h.built || h.held) continue;
    const R = roomOf(h).r + .5, cx = h.pos.x - from.x, cz = h.pos.z - from.z;
    const t = clamp((cx * dx + cz * dz) / L2, 0, 1), px = from.x + dx * t - h.pos.x, pz = from.z + dz * t - h.pos.z;
    if (px * px + pz * pz < R * R && t < bt && Math.hypot(cx, cz) > R - .1 && flat(to, h.pos) > R - .1) { bt = t; best = { h, R, px, pz }; }
  }
  if (!best) return to;
  // go for the edge of the home on the side the straight line passes, a little out
  const { h, R } = best; let { px, pz } = best; const k = Math.hypot(px, pz);
  if (k < .01) { px = -dz; pz = dx; } const kk = Math.hypot(px, pz);
  const side = { x: h.pos.x + px / kk * (R + .4), y: 0, z: h.pos.z + pz / kk * (R + .4) };
  // walking straight at that point could still clip the home: step along the circle towards it instead
  const a0 = Math.atan2(from.x - h.pos.x, from.z - h.pos.z), a1 = Math.atan2(side.x - h.pos.x, side.z - h.pos.z);
  let da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)); da = Math.sign(da) * Math.min(Math.abs(da), .5);
  const rr = Math.max(R + .4, Math.hypot(from.x - h.pos.x, from.z - h.pos.z));
  return Math.abs(da) < .05 ? side : { x: h.pos.x + Math.sin(a0 + da) * rr, y: 0, z: h.pos.z + Math.cos(a0 + da) * rr };
}
// indoors, a mouse finds its way round the furniture on a small grid over the room (A*, then straightened)
const NAV_C = .15;
function navGrid(h, allow) {
  const key = obsGen + ':' + (allow ? allow.id : 0);
  if (h.nav && h.nav.key === key) return h.nav;
  const room = roomOf(h), R0 = room.r + .7, n = Math.ceil(R0 * 2 / NAV_C), obs = obstacles(h).filter(o => o.item !== allow), free = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -R0 + (i + .5) * NAV_C, z = -R0 + (j + .5) * NAV_C, d = Math.hypot(x, z), a = Math.abs(Math.atan2(x, z));
    let ok = d < room.r - .22 || (a < room.open - .12 && d < R0);
    if (ok) for (const o of obs) if (pushOut(h.pos.x + x, h.pos.z + z, o, MOUSE_R + .04)) { ok = false; break; }
    free[j * n + i] = ok ? 1 : 0;
  }
  // keep only the floor a mouse can reach from the door, so no one is sent into a pocket behind the furniture
  const door = Math.floor((room.r + .3 + R0) / NAV_C) * n + Math.floor(R0 / NAV_C), seen = new Uint8Array(n * n), q = [door];
  if (free[door]) { seen[door] = 1; while (q.length) { const c = q.pop(), ci = c % n, cj = (c - ci) / n; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= n || j >= n) continue; const k = j * n + i; if (free[k] && !seen[k]) { seen[k] = 1; q.push(k); } } } }
  return (h.nav = { key, n, R0, raw: free, free: free[door] ? seen : free });
}
function navStep(m, h, goal, allow) {
  const g = navGrid(h, allow), key = g.key + ':' + goal.x.toFixed(2) + ',' + goal.z.toFixed(2);
  if (!m.nav || m.nav.key !== key) m.nav = { key, pts: navPath(g, h, m.pos, goal) };
  // squeezed into a gap the grid counts as closed: slip out to the nearest open spot, even brushing past a piece
  const c = navCell(g, h, m.pos); if (g.free[c]) m.squeeze = false;
  m.nav.out = !g.free[c] && m.nav.pts.length > 0 && (m.squeeze || flat(m.nav.pts[0], m.pos) < .6);
  const pts = m.nav.pts;
  while (pts.length > 1 && flat(pts[0], m.pos) < .12) pts.shift();
  return pts.length ? pts[0] : goal;
}
// the nearest open floor to p in a home (where a mouse can stand clear of every piece)
function openSpot(h, p) {
  const g = navGrid(h, null), n = g.n, c0 = navCell(g, h, p);
  if (g.free[c0]) return null;
  let best = -1, bd = Infinity; const ci = c0 % n, cj = Math.floor(c0 / n);
  for (let k = 0; k < n * n; k++) { if (!g.free[k]) continue; const d = (k % n - ci) ** 2 + (Math.floor(k / n) - cj) ** 2; if (d < bd) { bd = d; best = k; } }
  return best < 0 ? null : { x: h.pos.x - g.R0 + (best % n + .5) * NAV_C, y: 0, z: h.pos.z - g.R0 + (Math.floor(best / n) + .5) * NAV_C };
}
// still inside a piece after being pushed (wedged between two): hop to open floor
function unwedge(m, h, allow, dt) {
  for (const o of obstacles(h)) if (o.item !== allow && pushOut(m.pos.x, m.pos.z, o, MOUSE_R * .6)) {
    const q = openSpot(h, m.pos); if (!q) return; const d = flat(q, m.pos);
    if (d < .6 && !dt) m.pos.set(q.x, 0, q.z);   // a hop
    else if (dt) { const k = Math.min(1, T.mouseSpeed * dt / d); m.pos.x += (q.x - m.pos.x) * k; m.pos.z += (q.z - m.pos.z) * k; m.face = Math.atan2(q.x - m.pos.x, q.z - m.pos.z); m.moving = true; }   // further: it edges out
    return;
  }
}
const navCell = (g, h, p) => clamp(Math.floor((p.z - h.pos.z + g.R0) / NAV_C), 0, g.n - 1) * g.n + clamp(Math.floor((p.x - h.pos.x + g.R0) / NAV_C), 0, g.n - 1);
function navPath(g, h, from, to) {
  const { n, R0, free } = g, cell = p => navCell(g, h, p);
  const ctr = c => ({ x: h.pos.x - R0 + (c % n + .5) * NAV_C, y: 0, z: h.pos.z - R0 + (Math.floor(c / n) + .5) * NAV_C });
  const nearestFree = c => { if (free[c]) return c; let best = -1, bd = Infinity; const ci = c % n, cj = Math.floor(c / n); for (let j = Math.max(0, cj - 8); j < Math.min(n, cj + 9); j++) for (let i = Math.max(0, ci - 8); i < Math.min(n, ci + 9); i++) { const k = j * n + i, d = (i - ci) ** 2 + (j - cj) ** 2; if (free[k] && d < bd) { bd = d; best = k; } } return best; };
  const a = nearestFree(cell(from)), b = nearestFree(cell(to));
  if (a < 0 || b < 0) return [to];
  const gs = new Float32Array(n * n).fill(Infinity), came = new Int32Array(n * n).fill(-1), open = [a], bi = b % n, bj = Math.floor(b / n);
  const hh = c => Math.hypot(c % n - bi, Math.floor(c / n) - bj);
  gs[a] = 0; const fs = new Map([[a, hh(a)]]);
  while (open.length) {
    let bk = 0; for (let k = 1; k < open.length; k++) if (fs.get(open[k]) < fs.get(open[bk])) bk = k;
    const c = open[bk]; open.splice(bk, 1);
    if (c === b) break;
    const ci = c % n, cj = Math.floor(c / n);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const k = j * n + i; if (!free[k] || (di && dj && (!free[cj * n + i] || !free[j * n + ci]))) continue;
      const t = gs[c] + (di && dj ? 1.414 : 1);
      if (t < gs[k]) { gs[k] = t; came[k] = c; fs.set(k, t + hh(k)); if (!open.includes(k)) open.push(k); }
    }
  }
  let end = b;
  if (b !== a && came[b] < 0) { let bd = hh(a); for (let k = 0; k < n * n; k++) if (came[k] >= 0 && hh(k) < bd) { bd = hh(k); end = k; } if (end === b) end = a; }
  const cells = [end]; while (cells[0] !== a) cells.unshift(came[cells[0]]);
  // straighten: keep a corner only where the straight line would cross a blocked cell
  const sees = (p, q) => { const d = flat(p, q), steps = Math.ceil(d / (NAV_C * .5)); for (let s = 1; s < steps; s++) { const t = s / steps; if (!free[cell({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t })]) return false; } return true; };
  const pts = []; let cur = from;
  const toFree = !!free[cell(to)], way = cells.map(ctr); if (end === b && toFree) way.push(to);
  for (let k = 0; k < way.length; k++) { if (k === way.length - 1 || !sees(cur, way[k + 1])) { pts.push(way[k]); cur = way[k]; } }
  pts.partial = end !== b || !toFree;   // the spot can't be reached: it gets as close as it can, and that will do
  return pts;
}
// furniture as boxes on the floor: { item, x, z, c, s, hx, hz } (c, s: the cosine and sine of its turn)
const MOUSE_R = .24;
const boxOf = d => { const p = decorPos(d), D = DECOR[d.type]; return { item: d, x: p.x, z: p.z, c: Math.cos(d.rot), s: Math.sin(d.rot), hx: D.box[0], hz: D.box[1] }; };
function obstacles(at) {
  const h = at && at.decor ? at : houseAt(at); if (!h) return [];
  if (h.obsKey !== obsGen) { h.obsKey = obsGen; h.obs = h.decor.filter(d => d.built && !d.held && DECOR[d.type].box).map(boxOf); }
  return h.obs;
}
let obsGen = 0;
const obsChanged = () => obsGen++;
// if (x, z) is within r of the box: the nearest point outside it, and the way out
function pushOut(x, z, o, r) {
  const rx = x - o.x, rz = z - o.z, lx = rx * o.c - rz * o.s, lz = rx * o.s + rz * o.c;   // into the box's own frame
  const ex = o.hx + r, ez = o.hz + r;
  if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) return null;
  let qx = lx, qz = lz, nx = 0, nz = 0;
  if (ex - Math.abs(lx) < ez - Math.abs(lz)) { qx = Math.sign(lx || 1) * ex; nx = Math.sign(lx || 1); } else { qz = Math.sign(lz || 1) * ez; nz = Math.sign(lz || 1); }
  const back = (a, b) => [a * o.c + b * o.s, -a * o.s + b * o.c];
  const [wx, wz] = back(qx, qz), [wnx, wnz] = back(nx, nz);
  return { x: o.x + wx, z: o.z + wz, nx: wnx, nz: wnz };
}
function unstick(m, obs, allow) {
  for (let k = 0; k < 2; k++) for (const o of obs) { if (o.item === allow) continue; const h = pushOut(m.pos.x, m.pos.z, o, MOUSE_R); if (h) { m.pos.x = h.x; m.pos.z = h.z; } }
}
// a goal inside a piece moves to its edge (unless it is the piece the mouse is going to use)
function clearSpot(goal, obs, allow) {
  let g = goal;
  for (let k = 0; k < 2; k++) for (const o of obs) { if (o.item === allow) continue; const h = pushOut(g.x, g.z, o, MOUSE_R + .05); if (h) g = { x: h.x, y: 0, z: h.z }; }
  return g;
}
function faceTo(m, p) { m.face = Math.atan2(p.x - m.pos.x, p.z - m.pos.z); }
function nearestCursor(m) { return nearestOf(G.players, m.pos)?.pos; }

function doAct(m, dt, t) {
  const a = m.act;
  if (a.thing && (a.thing.held || !things.includes(a.thing))) return endAct(m);
  if (a.bp && (a.bp.held || !things.includes(a.bp) || a.bp.built && a.task === 'fetch')) return endAct(m);
  if (a.phase === 'go') {
    a.goT += dt; if (a.goT > 30) return endAct(m);
    if (a.kind === 'want') {
      const c = nearestCursor(m); a.t -= dt;
      if (c && flat(c, m.pos) > 2.6) walk(m, route(m.pos, c)[0] || c, dt); else if (c) faceTo(m, c);   // by the door if the cursor is in another home
      if (a.t <= 0) endAct(m);
      return;
    }
    if (a.kind === 'chat' && !(a.with.act && a.with.act.with === m)) return endAct(m);
    if (a.routed !== a.goal) { a.routed = a.goal; a.path = route(m.pos, a.goal); const ap = a.thing && bedSide(a.thing.item, m.pos); if (ap) a.path.push(ap); }   // in and out of homes by the door
    if (walk(m, a.path.length ? a.path[0] : a.goal, dt)) { if (a.path.length) a.path.shift(); else arrive(m, a); }
    return;
  }
  run(m, a, dt, t);
}
function arrive(m, a) {
  a.phase = 'use';
  switch (a.kind) {
    case 'sleep': if (a.thing) { m.pos.copy(a.thing.pos); if (a.thing.face != null) m.face = a.thing.face; } break;
    case 'eat': if (a.thing.food <= 0) return endAct(m); a.thing.food--; sync(a.thing); a.t = 3; break;
    case 'play': a.t = 5; a.ang = Math.atan2(m.pos.z - a.thing.pos.z, m.pos.x - a.thing.pos.x); break;
    case 'chat': a.t = 3.5; a.wait = 0; break;
    case 'go': case 'wander': a.t = a.idle ?? 2; break;
    case 'work':
      if (a.task === 'fetch') {
        if (a.stage === 'fetch') { a.t = 1; break; }
        const b = a.bp; b.got[a.mat] = (b.got[a.mat] || 0) + 1; b.have++; b.inc[a.mat] = Math.max(0, b.inc[a.mat] - 1); a.pending = false; sync(b);
        G.sound.place(); G.pop(b.pos.clone().setY(.5), MAT_COLOR[a.mat], 6, { speed: 2, up: 2, life: .5 });
        if (b.have >= b.cost) G.sound.ding(3);
        return endAct(m);
      }
      if (a.task === 'gather') {
        if (a.stage === 'fetch') { a.t = 2; break; }
        stock[a.mat] = Math.min(STOCK_MAX, stock[a.mat] + 1); gathering[a.mat] = Math.max(0, gathering[a.mat] - 1); a.gathering = false; stockDirty = true;
        G.sound.place(); G.float(store.pos.clone().setY(2.6), PIC[a.mat](30) + '+1', { size: 24 });
        return endAct(m);
      }
      if (a.task === 'water' && a.stage === 'pour') { a.plot.water = 1; sync(a.plot); G.sound.splash(); G.pop(a.plot.pos.clone().setY(.4), ['#4aa3d8', '#cfe8ff'], 14, { speed: 3, up: 3, life: .6 }); return endAct(m); }
      if (a.task === 'harvest' && a.stage === 'store') {
        const L = a.larder; if (L && things.includes(L) && !L.held) { L.food = Math.min(16, L.food + T.cropYield); sync(L); G.sound.coin(); G.float(L.pos.clone().setY(2), PIC.larder(30) + '+' + T.cropYield, { size: 26 }); }
        return endAct(m);
      }
      a.t = a.task === 'build' ? Infinity : a.task === 'water' ? 1 : 2;
      break;
  }
}
function run(m, a, dt, t) {
  const N = m.needs;
  switch (a.kind) {
    case 'sleep':
      m.pose = 'lie'; m.poseY = a.thing ? .55 : .18;
      N.sleep = Math.min(1, N.sleep + dt * (a.thing ? .1 : .05));
      if (a.nap != null) { a.nap -= dt; if (a.nap <= 0 && !isNight()) return endAct(m); }
      else if (!isNight() && (N.sleep >= .95 || !a.thing)) return endAct(m);
      return;
    case 'eat':
      m.pose = 'eat'; faceTo(m, a.thing.pos); N.food = Math.min(1, N.food + dt * .4);
      if ((a.t -= dt) <= 0) { N.food = 1; endAct(m); happy(m); }
      return;
    case 'play': {
      const toy = a.thing; a.ang += dt * 2.2;
      m.pos.set(toy.pos.x + Math.cos(a.ang) * 1.1, 0, toy.pos.z + Math.sin(a.ang) * 1.1);
      m.face = Math.atan2(-Math.sin(a.ang), Math.cos(a.ang)) + Math.PI; m.moving = true;
      toy.real.rotation.y += dt * 3;
      N.fun = Math.min(1, N.fun + dt * .22);
      for (const o of toy.users) if (o !== m) addFriend(m, o, dt * 1.2);
      if ((a.t -= dt) <= 0) { N.fun = 1; endAct(m); happy(m); }
      return;
    }
    case 'chat': {
      const o = a.with; faceTo(m, o.pos);
      if (o.act && o.act.with === m && o.act.phase === 'use') {
        m.pose = 'talk'; N.social = Math.min(1, N.social + dt * .3);
        if ((a.t -= dt) <= 0) {
          if (a.lead) { addFriend(m, o, T.friendChat * (a.bench ? 1.6 : 1)); happy(m); happy(o, false); m.needs.social = o.needs.social = 1; m.needs.fun = Math.min(1, m.needs.fun + .25); o.needs.fun = Math.min(1, o.needs.fun + .25); }
          endAct(m);
        }
      } else if ((a.wait += dt) > 8) endAct(m);
      return;
    }
    case 'go': case 'wander':
      if (built('flower').some(f => flat(f.pos, m.pos) < 2.5)) N.fun = Math.min(1, N.fun + dt * .05);
      if ((a.t -= dt) <= 0) endAct(m);
      return;
    case 'work': return work(m, a, dt, t);
  }
}
function work(m, a, dt, t) {
  m.pose = 'work';
  if (a.task === 'build') {
    const b = a.bp; faceTo(m, b.pos);
    b.prog = Math.min(1, b.prog + dt / BP[b.kind].work); sync(b);
    if ((b.hammer -= dt) <= 0) { b.hammer = .35; G.sound.turn(); if (Math.random() < .5) G.pop(b.pos.clone().setY(.6), '#d9b38c', 3, { speed: 2, up: 2.5, life: .4, size: .6 }); }
    if (b.prog >= 1) { const crew = [...b.users]; crew.forEach(endAct); finish(b, crew.length ? crew : [m]); }
    return;
  }
  if (a.task === 'fetch') {
    faceTo(m, store.pos);
    if ((a.t -= dt) <= 0) {
      stock[a.mat]--; claim[a.mat] = Math.max(0, claim[a.mat] - 1); stockDirty = true;
      setCarry(m, a.mat); G.sound.pick(); a.stage = 'deliver'; a.phase = 'go'; a.goal = approach(a.bp, m, BP[a.bp.kind].r + .5);
    }
    return;
  }
  if (a.task === 'gather') {
    faceTo(m, a.src.pos);
    if ((a.hammer = (a.hammer || 0) - dt) <= 0) { a.hammer = .5; G.pop(a.src.pos.clone().setY(.6), MAT_COLOR[a.mat], 3, { speed: 2, up: 2.5, life: .4, size: .6 }); }
    if ((a.t -= dt) <= 0) { setCarry(m, a.mat); G.sound.pick(); a.stage = 'deliver'; a.phase = 'go'; a.goal = storeSpot(); }
    return;
  }
  const p = a.plot;
  if (a.task === 'plant') { faceTo(m, p.pos); if ((a.t -= dt) <= 0) { p.grow = 0; sync(p); G.sound.pop(); G.pop(p.pos.clone().setY(.4), '#6fbf4a', 10, { speed: 2, up: 2, life: .5 }); endAct(m); } return; }
  if (a.task === 'water') {
    if ((a.t -= dt) <= 0) {
      if (a.src) { if (!things.includes(a.src) || a.src.water < 1) return endAct(m); a.src.water -= 1; sync(a.src); }
      setCarry(m, 'water'); G.sound.plip(); a.stage = 'pour'; a.phase = 'go'; a.goal = approach(p, m, 1.5);
    }
    return;
  }
  if (a.task === 'harvest') {
    faceTo(m, p.pos);
    if ((a.t -= dt) <= 0) {
      p.grow = -1; sync(p); setCarry(m, 'crop'); G.sound.pick(); G.pop(p.pos.clone().setY(.6), '#e8c547', 12, { speed: 2.5, up: 3, life: .6 });
      const L = nearestOf(built('larder'), m.pos);
      if (!L) return endAct(m);
      a.larder = L; a.stage = 'store'; a.phase = 'go'; a.goal = approach(L, m, 1.6); a.thing = L; if (p.res === m) p.res = null;
    }
  }
}

/* ---------- each frame for each mouse */
const tmpV = new V();
function updateMouse(m, dt, t) {
  moveMouse(m, dt, t);
  // a little smaller indoors, so the rooms fit
  const sk = !m.held && houseAt(m.pos) ? .78 : 1, sc = m.g.scale.x; if (Math.abs(sk - sc) > .001) m.g.scale.setScalar(sc + (sk - sc) * Math.min(1, dt * 6 || 1));
  if (art.animate) art.animate(m, dt, t);
}

/* ---------- furniture in homes */
let decorId = 0;
const decorPos = it => it.house.pos.clone().add(new V(it.x, 0, it.z));
function addDecor(h, type, x, z, o = {}) {
  const it = { id: ++decorId, type, x, z, rot: o.rot || 0, tint: o.tint || 0, house: h, need: { ...DECOR[type].mats }, built: false, held: null, link: null };
  if (DECOR[type].wall) Object.assign(it, snapDecor(h, type, h.pos.x + x, h.pos.z + z));
  h.decor.push(it);
  art.decor(it, h);
  if (o.built) finishDecor(it, false); else if (afford(it.need)) finishDecor(it, true); else art.decorSync(it);
  return it;
}
// made straight away from what's in the store; otherwise it waits as an outline until the mice gather enough
// the spot beside a bed (or cradle) a mouse walks to before climbing in: the long side nearer to it
function bedSide(it, from) {
  if (!it || !DECOR[it.type].box) return null;
  const p = decorPos(it), D = DECOR[it.type], c = Math.cos(it.rot), s = Math.sin(it.rot), off = D.box[0] + MOUSE_R + .15;
  const a = { x: p.x + c * off, y: 0, z: p.z - s * off }, b = { x: p.x - c * off, y: 0, z: p.z + s * off };
  const room = roomOf(it.house), inA = flat(a, it.house.pos) < room.r - .3, inB = flat(b, it.house.pos) < room.r - .3;
  if (inA !== inB) return inA ? a : b;
  return flat(a, from) < flat(b, from) ? a : b;
}
function finishDecor(it, pay) {
  if (pay) { spend(it.need); G.sound.fanfare(); G.confetti(decorPos(it).setY(1.2), 24); }
  it.built = true;
  const link = DECOR[it.type].link;
  if (link) { it.link = addThing(link, decorPos(it), true, { hidden: true, inside: it.house }); it.link.item = it; }
  placeDecor(it);
}
function placeDecor(it) {
  obsChanged();
  // put down on top of a mouse: the mouse steps aside (one asleep in another bed stays put)
  for (const m of mice) if (!m.held && m.age !== 'baby' && !(m.act && m.act.kind === 'sleep' && m.act.phase === 'use') && houseAt(m.pos) === it.house) { unstick(m, obstacles(it.house), null); unwedge(m, it.house); }
  if (it.link) {
    it.link.pos.copy(decorPos(it)); it.link.face = it.rot - Math.PI / 2;
    for (const m of [...it.link.users]) endAct(m);
    for (const m of mice) if (m.cradle === it.link) m.pos.copy(it.link.pos);
  }
  art.decorSync(it);
}
function removeDecor(it) {
  obsChanged();
  const h = it.house; h.decor.splice(h.decor.indexOf(it), 1);
  if (it.built) refund(it.need);
  if (it.link) { for (const m of [...it.link.users]) endAct(m); removeThing(it.link); }
  art.decorRemove(it);
}
// where a piece may stand: on the floor inside the walls, or (pictures and clocks) on the wall, facing in
function snapDecor(h, type, px, pz) {
  const D = DECOR[type], room = roomOf(h), lx = px - h.pos.x, lz = pz - h.pos.z;
  if (D.wall) {
    let a = Math.atan2(lx, lz); const lim = room.open + .3;
    if (Math.abs(a) < lim) a = a < 0 ? -lim : lim;
    const rr = room.r - .1; return { x: Math.sin(a) * rr, z: Math.cos(a) * rr, rot: a + Math.PI };
  }
  const d = Math.hypot(lx, lz), max = room.r - D.r * .8 - .1, k = d > max ? max / d : 1;
  return { x: lx * k, z: lz * k };
}
function moveMouse(m, dt, t) {
  m.pose = null; m.moving = false;
  if (m.held) {
    m.held.hand.getWorldPosition(tmpV); m.g.position.set(tmpV.x, tmpV.y - 1.6, tmpV.z);
    m.inner.rotation.set(0, 0, Math.sin(t * 16) * .35); m.inner.position.y = 0; m.body.rotation.set(Math.sin(t * 9) * .2, 0, 0);
    return;
  }
  m.body.rotation.set(0, 0, 0);
  if (m.age === 'baby') {
    m.inner.position.y = (m.cradle ? .45 : .2) + Math.abs(Math.sin(t * 2 + m.id)) * .05; m.inner.rotation.set(0, 0, 0);
    m.g.position.set(m.pos.x, 0, m.pos.z); m.mood = 1; art.mood(m, null);
    return;
  }
  const a = m.act, asleep = a && a.kind === 'sleep' && a.phase === 'use', N = m.needs;
  N.food = Math.max(0, N.food - T.hungry * dt);
  if (!asleep) { N.sleep = Math.max(0, N.sleep - T.sleepy * dt); N.fun = Math.max(0, N.fun - T.bored * dt); N.social = Math.max(0, N.social - T.lonely * dt); }
  const vals = Object.values(N), lo = Math.min(...vals), avg = vals.reduce((s, v) => s + v, 0) / vals.length;
  m.mood = .4 * lo + .6 * avg;
  if (m.run && (m.run.phase === 'go' || m.run.phase === 'wait')) storyMouse(m, dt, t);
  else { if (!m.act) m.act = think(m); if (m.act) doAct(m, dt, t); }
  m.pos.x = clamp(m.pos.x, BOUNDS.x0, BOUNDS.x1); m.pos.z = clamp(m.pos.z, BOUNDS.z0, BOUNDS.z1);
  const esc = m.esc; m.esc = false;
  if (!esc && !(a && a.kind === 'sleep' && a.phase === 'use') && m.act === a) { const obs = obstacles(m.pos); if (obs.length) { unstick(m, obs, a && a.thing && a.thing.item); if (!m.moving) unwedge(m, houseAt(m.pos), a && a.thing && a.thing.item, dt); } }
  // how it looks
  m.g.position.set(m.pos.x, 0, m.pos.z);
  let dr = m.face - m.g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); m.g.rotation.y += dr * Math.min(1, dt * 10);
  const inn = m.inner; inn.rotation.set(0, 0, 0); inn.position.y = 0;
  if (m.pose === 'lie') { inn.rotation.z = 1.35; inn.position.y = m.poseY; }
  else if (m.pose === 'dance') { inn.rotation.y = t * 7; inn.position.y = Math.abs(Math.sin(t * 8)) * .35; }
  else if (m.pose === 'hop' || m.pose === 'talk') inn.position.y = Math.abs(Math.sin(t * (m.pose === 'hop' ? 7 : 4) + m.id)) * (m.pose === 'hop' ? .4 : .15);
  else if (m.pose === 'work') inn.rotation.x = .25 + Math.sin(t * 12 + m.id) * .2;
  else if (m.pose === 'eat') inn.rotation.x = .2 + Math.sin(t * 10) * .15;
  else if (m.moving) inn.position.y = Math.abs(Math.sin(t * 15 + m.id)) * (m.mood > .6 ? .16 : .05);
  if (m.mood < .35 && m.pose !== 'lie') inn.rotation.x += .18;
  art.mood(m, m.mood > .6 ? '#6ad46a' : m.mood > .35 ? '#ffd23f' : '#6aa7ff');
}

/* ---------- life events */
function grow(m, age) {
  m.age = age; G.sound.fanfare(); G.confetti(m.pos.clone().setY(1), 30);
  const from = m.body.scale.x, to = AGE[age]; G.tween(.6, k => m.body.scale.setScalar(from + (to - from) * k));
  if (m.basket) { m.g.remove(m.basket); m.basket = null; }
  m.cradle = null;
  if (age === 'adult') { const farm = mice.filter(o => o.job === 'farm').length, build = mice.filter(o => o.job === 'build').length; m.job = farm <= build ? 'farm' : 'build'; setHat(m); }
  m.pos.z += 1.2;
}
function ages() {
  const d = dayF();
  for (const m of mice) {
    if (m.age === 'baby' && d - m.born >= T.babyDays) grow(m, 'kid');
    else if (m.age === 'kid' && d - m.born >= T.babyDays + T.kidDays) grow(m, 'adult');
  }
}
const world = {
  hour, night: isNight, day: () => dayNum, weather: () => weather, food: totalFood, friend,
  mice: () => mice, things: built, residents: h => mice.filter(m => m.home === h), kidsOf: m => mice.filter(k => k.parents && k.parents.includes(m)),
};
const life = {
  ...world, addFriend,
  befriendAll(list, n) { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) addFriend(list[i], list[j], n); },
  coupleUp(a, b) { a.partner = b; b.partner = a; addFriend(a, b, 10); happy(a); happy(b); G.pop(a.pos.clone().add(b.pos).multiplyScalar(.5).setY(1.5), ['#ff6b8a', '#ffd1dc'], 24); },
  marry(a, b) {
    if (a.partner !== b) this.coupleUp(a, b);
    a.married = b.married = true; art.married(a); art.married(b);
    G.sound.fanfare(); G.sound.bell(); G.confetti(a.pos.clone().add(b.pos).multiplyScalar(.5).setY(2), 90); happy(a); happy(b);
  },
  moveIn(list, house) { for (const m of list) { m.home = house; for (const b of things) if (b.owner === m) b.owner = null; } G.sound.coin(); G.confetti(house.pos.clone().setY(2.5), 40); list.forEach(m => happy(m)); },
  baby(a, b, cradle) {
    if (mice.length >= T.maxMice) return;
    const home = a.home, spot = cradle ? cradle.pos.clone() : home ? door(home) : a.pos.clone();
    const color = '#' + new THREE.Color(a.color).lerp(new THREE.Color(b.color), .5).getHexString();
    const kid = addMouse(spot, { age: 'baby', home, parents: [a, b], color, basket: !cradle });
    kid.cradle = cradle || null; kid.born = dayF();
    addFriend(kid, a, 60); addFriend(kid, b, 60);
    G.sound.fanfare(); G.confetti(spot.clone().setY(1.5), 60); happy(a); happy(b);
  },
  hearts(list) { list.forEach(m => happy(m)); },
  feed(list) { list.forEach(m => { m.needs.food = 1; m.needs.social = 1; m.needs.fun = Math.min(1, m.needs.fun + .4); }); },
  takeFood(n) { for (const L of built('larder')) { const k = Math.min(n, L.food); L.food -= k; n -= k; sync(L); } },
  place(kind, [x, z]) { return addThing(kind, new V(x, 0, z)); },
};

/* ---------- storylines (see stories.js) */
const STORIES = PACKS.flatMap(p => p.stories.map(s => ({ ...s, pack: p.id })));
const runs = [], doneAt = new Map();
let runId = 0;
const spots = STORIES.filter(s => s.trigger && s.trigger.spot).map(s => {
  const pos = new V(s.trigger.spot[0], 0, s.trigger.spot[1]), { g, star } = art.spot(pos);
  g.position.copy(pos); scene.add(g);
  return { s, g, star, pos };
});
const free = m => !m.run && !m.held && m.age !== 'baby' && !(m.act && m.act.kind === 'sleep' && m.act.phase === 'use');
function keyOf(s, cast) { return s.once === 'ever' ? s.id : s.id + ':' + cast.map(m => m.id).sort().join(','); }
function allowed(s, cast) { const k = keyOf(s, cast); if (!doneAt.has(k)) return true; return s.again != null && dayF() - doneAt.get(k) >= s.again; }
function findCast(s) {
  const tr = s.trigger, fm = mice.filter(free);
  if (tr.pair) {
    for (let i = 0; i < fm.length; i++) for (let j = i + 1; j < fm.length; j++) {
      const a = fm[i], b = fm[j];
      if (tr.pair({ ...world, a, b, friend: friend(a, b) }) && allowed(s, [a, b])) return { cast: [a, b] };
    }
  }
  if (tr.mouse) for (const m of fm) if (tr.mouse({ ...world, m }) && allowed(s, [m])) return { cast: [m] };
  if (tr.near) for (const m of fm) {
    const th = built(tr.near.thing).find(t => flat(t.pos, m.pos) < (tr.near.r || 2));
    if (th && (!tr.near.test || tr.near.test({ ...world, m, thing: th })) && allowed(s, [m])) return { cast: [m], found: th };
  }
  if (tr.spot) {
    const sp = spots.find(q => q.s === s);
    if (!sp || !sp.g.visible || !G.players.some(p => flat(p.pos, sp.pos) < 2.5)) return null;
    const cast = fm.sort((a, b) => flat(a.pos, sp.pos) - flat(b.pos, sp.pos)).slice(0, tr.cast || 2);
    if (cast.length && allowed(s, cast)) return { cast, spot: sp.pos };
  }
  if (tr.world && tr.world(world)) { const cast = fm.slice(0, tr.cast || 2); if (cast.length && allowed(s, cast)) return { cast }; }
  return null;
}
function startRun(s, found) {
  const r = { id: ++runId, s, cast: found.cast, guests: [], i: 0, phase: 'need', thing: null, found: found.found, spot: found.spot, goals: new Map(), arrived: new Set(), t: 0, goT: 0, asking: false };
  for (const m of r.cast) { if (m.run) endRun(m.run, true); m.run = r; }
  runs.push(r);
  G.sound.bell(); r.cast.forEach(m => G.ring(m.pos, '#ffd23f', 2.4, .8));
  if (r.spot) { G.confetti(r.spot.clone().setY(1.5), 40); }
  return r;
}
const members = r => [...r.cast, ...r.guests];
function endRun(r, cancelled) {
  for (const m of members(r)) if (m.run === r) m.run = null;
  runs.splice(runs.indexOf(r), 1);
  G.hudOff('q' + r.id);
  if (!cancelled && !r.s.wish) {
    doneAt.set(keyOf(r.s, r.cast), dayF());
    const sp = spots.find(q => q.s === r.s); if (sp && r.s.once === 'ever') sp.g.visible = false;
  }
}
function findNeed(st, r) {
  let list = built(st.need);
  const home = r.cast[0].home;
  if (st.where === 'home') list = list.filter(t => home && flat(t.pos, home.pos) < 6);
  if (st.where === 'spot') list = list.filter(t => r.spot && flat(t.pos, r.spot) < 7);
  if (st.free) list = list.filter(t => !mice.some(m => m.home === t && !r.cast.includes(m)));
  return nearestOf(list, r.cast[0].pos);
}
function resolveAt(where, r) {
  if (where === 'home') return r.cast[0].home;
  if (where === 'spot') return r.spot ? { pos: r.spot, virtual: true } : null;
  if (where === 'thing') return r.found;
  if (where === 'meet') return { pos: r.cast[0].pos.clone().add(r.cast[r.cast.length - 1].pos).multiplyScalar(.5), virtual: true };
  return nearestOf(built(where), r.cast[0].pos);
}
function stepRun(r, dt) {
  const st = r.s.steps[r.i];
  if (!st) return endRun(r);
  if (r.cast.some(m => !mice.includes(m))) return endRun(r, true);
  if (r.phase === 'need') {
    let th = null;
    if (st.need) {
      th = findNeed(st, r);
      if (!th) { if (!r.asking) { r.asking = true; G.sound.hm(); } G.hud('q' + r.id, PIC.star(24) + PIC[st.need](32), { say: `Some mice are waiting for ${NEED_SAY[st.need] || 'a ' + st.need}. Build one and their story goes on.`, side: true }); return; }
    } else if (st.at) th = resolveAt(st.at, r);
    if (r.asking) { r.asking = false; G.hudOff('q' + r.id); G.sound.ding(5); }
    r.thing = th;
    if (st.party && !r.guests.length) {
      const n = st.party === true ? 5 : st.party;
      r.guests = mice.filter(m => free(m) && !r.cast.includes(m) && r.cast.some(c => friend(c, m) >= 10)).sort((a, b) => Math.max(...r.cast.map(c => friend(c, b))) - Math.max(...r.cast.map(c => friend(c, a)))).slice(0, n);
      r.guests.forEach(m => { m.run = r; });
    }
    const all = members(r);
    all.forEach(endAct);
    r.goals.clear(); r.arrived.clear(); r.goT = 0;
    if (th) {
      const rad = th.virtual ? 1.4 : (BP[th.kind] ? BP[th.kind].r : 1) + .7;
      all.forEach((m, k) => {
        const inner = k < r.cast.length, n = inner ? r.cast.length : all.length - r.cast.length, j = inner ? k : k - r.cast.length;
        const ang = (inner ? Math.PI / 2 : Math.PI * 1.5) + (j - (n - 1) / 2) * (inner ? .9 : .6), rr = inner ? rad : rad + 1.6;
        r.goals.set(m, th.pos.clone().add(new V(Math.cos(ang) * rr, 0, Math.sin(ang) * rr)));
      });
    }
    r.phase = th ? 'go' : 'wait'; r.t = st.wait || 2;
    return;
  }
  if (r.phase === 'go') {
    if (r.thing && !r.thing.virtual && (!things.includes(r.thing) || r.thing.held)) { r.phase = 'need'; return; }
    r.goT += dt;
    if (members(r).every(m => r.arrived.has(m) || m.held || !mice.includes(m)) || r.goT > 25) { r.phase = 'wait'; r.t = st.wait || 2; }
    return;
  }
  if (r.phase === 'wait') {
    if ((r.t -= dt) <= 0) {
      try { st.then && st.then(life, r); } catch (e) { console.warn('story step failed', r.s.id, e); }
      r.i++; r.phase = 'need';
      for (const m of r.guests) if (m.run === r) m.run = null;
      r.guests = [];
    }
  }
}
function storyMouse(m, dt, t) {
  const r = m.run, st = r.s.steps[r.i];
  if (m.act) endAct(m);
  if (r.phase === 'go') {
    const g = r.goals.get(m);
    if (!g || walk(m, g, dt)) { r.arrived.add(m); if (r.thing) faceTo(m, r.thing.pos); }
  } else { m.pose = (st && st.anim) || 'sit'; if (r.thing) faceTo(m, r.thing.pos); }
}
// a wish: the players tell two mice what should happen, and it becomes a storyline like any other
function wishStory(kind, a, b) {
  const steps = [];
  const meet = { at: 'meet', show: ['chat', 'heart'], anim: 'hop', wait: 4, then: life => life.addFriend(a, b, 30) };
  const court = { need: 'bench', show: ['heart'], anim: 'sit', wait: 4, then: life => { life.addFriend(a, b, 20); life.coupleUp(a, b); } };
  const wed = { need: 'arch', show: ['ring', 'heart'], party: true, anim: 'dance', wait: 6, then: life => life.marry(a, b) };
  const move = { need: 'house', free: true, show: ['house', 'heart'], anim: 'hop', wait: 2, then: (life, r) => life.moveIn([a, b], r.thing) };
  const baby = { need: 'cradle', where: 'home', show: ['cradle', 'heart'], anim: 'hop', wait: 3, then: (life, r) => life.baby(a, b, r.thing) };
  if (kind === 'chat') steps.push(meet);
  if (kind === 'heart' || kind === 'house' || kind === 'baby') {
    if (a.partner !== b) { if (friend(a, b) < 40) steps.push(meet); steps.push(court); }
    if (!(a.married && a.partner === b)) steps.push(wed);
  }
  if ((kind === 'house' || kind === 'baby') && !(a.home && a.home === b.home)) steps.push(move);
  if (kind === 'baby') steps.push(baby);
  if (!steps.length) steps.push({ at: 'meet', show: ['heart'], anim: 'dance', wait: 3, then: life => life.hearts([a, b]) });
  return { id: 'wish-' + kind, wish: true, steps };
}

/* ---------- start: two homes along the hedge, a larder, a plot, and four mice */
const homeA = addThing('house', new V(-12, 0, -8.5), true), homeB = addThing('house', new V(-4, 0, -8.5), true, { style: 'teapot' });
if (art.room) {   // furnished homes, a bed each inside
  const furnish = (h, list) => list.forEach(([type, x, z, rot, tint]) => addDecor(h, type, x, z, { rot, tint, built: true }));
  furnish(homeA, [['rug', 0, .3, 0, 0], ['bed', -1.05, -1, 0, 0], ['bed', 1.05, -1, 0, 3], ['table', 0, .95, 0, 4], ['chair', -.85, .95, Math.PI / 2, 0],
    ['stove', -1.85, .5, Math.PI / 2, 0], ['picture', 0, -3, 0, 2], ['lamp', 1.75, .4, 0, 4]]);
  furnish(homeB, [['rug', 0, .2, 0, 1], ['bed', -1.05, -1, 0, 1], ['bed', 1.05, -1, 0, 2], ['armchair', -1.55, .85, Math.PI * .6, 1], ['dresser', 1.75, .6, -Math.PI / 2, 0],
    ['plant', .3, .95, 0, 3], ['clock', 0, -3, 0, 0]]);
} else for (const x of [-14.5, -9.5, -6.5]) addThing('bed', new V(x, 0, -4.5), true);
const larder0 = addThing('larder', new V(1, 0, -4), true); larder0.food = T.startFood; sync(larder0);
const plot0 = addThing('plot', new V(8, 0, -3.5), true); plot0.grow = .6; plot0.water = .7; sync(plot0);
addThing('plot', new V(8, 0, 1.5));       // a plan, so the builders get going straight away
addThing('flower', new V(3, 0, 4.5), true);
const m1 = addMouse(new V(-13, 0, -5.5), { home: homeA, job: 'farm', born: -9 });
const m2 = addMouse(new V(-11, 0, -5.5), { home: homeA, job: 'build', born: -9 });
const m3 = addMouse(new V(-5, 0, -5.5), { home: homeB, job: 'farm', born: -9 });
const m4 = addMouse(new V(-3, 0, -5.5), { home: homeB, job: 'build', born: -9 });
addFriend(m1, m2, 35); addFriend(m3, m4, 30); addFriend(m2, m3, 20); addFriend(m1, m4, 15);
m1.needs.fun = .45; // someone will soon wish for a toy

/* ---------- the two cursors */
G.onPlayer = p => {
  art.cursor(p);
  p.held = null; p.pal = 0; p.wish = 0; p.sel = null; p.inside = null; p.dpal = 0; p.tint = 0; p.palKey = '';
  drawPal(p);
};
// what a plan costs: a dot for each piece, filled when the store has it
function costDots(need) {
  let h = '';
  for (const k of MATS) for (let i = 0; i < (need[k] || 0); i++) { const c = MAT_COLOR[k], full = freeStock(k) > i; h += `<span style="display:inline-block;width:11px;height:11px;margin:0 1px;border-radius:50%;box-sizing:border-box;border:3px solid ${c};background:${full ? c : '#fffaf0'}"></span>`; }
  return h ? `<div style="line-height:0;margin-top:2px">${h}</div>` : '';
}
const btn = (b, html) => `<span style="display:inline-flex;align-items:center;margin:0 3px"><b style="display:inline-block;width:18px;height:18px;border-radius:50%;background:#3b2a1e;color:#fffaf0;font:700 12px/18px sans-serif;text-align:center;margin-right:2px">${b}</b>${html}</span>`;
const swatch = c => `<span style="display:inline-block;width:24px;height:24px;border-radius:7px;background:${c};border:3px solid #fffaf0;box-shadow:0 0 0 2px rgba(0,0,0,.3)"></span>`;
function palHtml(p) {
  if (p.inside) {
    const it = p.held && p.held.decor;
    if (it) return btn('X', `<span style="display:inline-block;background:#6b4a2b;border-radius:50%;line-height:0">${PIC.turn(24)}</span>`) + btn('Y', swatch(TINTS[(it.tint + 1) % TINTS.length])) + btn('B', PIC.bin(26));
    const type = DECOR_LIST[p.dpal];
    return `<div>${PIC[type](36)}</div>` + costDots(DECOR[type].mats);
  }
  if (p.held) return null;
  if (p.sel) return `<span style="display:inline-block;width:16px;height:16px;border-radius:50%;background:${p.sel.color};border:3px solid ${COLORS[p.i]}"></span>` + PIC[WISHES[p.wish]](36);
  const id = PALETTE[p.pal];
  return `<div>${PIC[id](36)}</div>` + costDots(PLANS[id].mats);
}
function drawPal(p) {
  const html = palHtml(p), key = html || '';
  if (key === p.palKey) return; p.palKey = key;
  G.bubble('pal' + p.i, p.hand, html, { lift: .7 });
}
function target(p) {
  let best = null, bd = Infinity;
  for (const m of mice) { if (m.held) continue; const d = flat(m.pos, p.pos) - 1; if (d < T.reach - .6 && d < bd) { bd = d; best = { mouse: m, pos: m.pos, size: .9 }; } }
  for (const th of things) { if (th.held || th.hidden) continue; const d = flat(th.pos, p.pos) - BP[th.kind].r * .6; if (d < T.reach && d < bd) { bd = d; best = { thing: th, pos: th.pos, size: BP[th.kind].r + .3 }; } }
  for (const s of sources) { const d = flat(s.pos, p.pos) - .3; if (d < .9 && d < bd) { bd = d; best = { source: s, pos: s.pos, size: 1.2 }; } }
  return best;
}
// A on a source: shake some loose, like shaking a tree
function shake(p, s) {
  if (s.cool > 0) { G.sound.hm(); return; }
  s.cool = 1.2;
  if (s.g) G.squash(s.g, .3, .35);
  G.rumble(p, .15, .2, 80);
  if (stock[s.mat] >= STOCK_MAX) { G.sound.hm(); return; }
  stock[s.mat]++; stockDirty = true;
  G.sound.pick(); G.pop(s.pos.clone().setY(1), MAT_COLOR[s.mat], 10, { speed: 2.5, up: 3, life: .6 });
  G.float(s.pos.clone().setY(2.2), PIC[s.mat](30) + '+1', { size: 24 });
}

/* ---------- stepping into a home to furnish it */
function enter(p, h, walked = false) {
  if (p.sel) select(p, null);
  p.inside = h; p.held = null; p.push = 0; p.over = 0;
  G.view.focus(p.i, { pos: h.pos, offset: [0, 7, 11], look: [0, 1.1, -.2], hide: 1 });
  p.speedK = .42; p.model.scale.setScalar(.55);
  if (!walked) p.pos.set(h.pos.x, 0, h.pos.z + roomOf(h).r * .35); p.vel.set(0, 0, 0);
  G.sound.whoosh(); G.ring(h.pos, COLORS[p.i], roomOf(h).r + .5, .5);
  drawPal(p);
}
function leave(p, walked = false) {
  const h = p.inside;
  if (p.held && p.held.decor) dropDecor(p);
  if (p.held) { p.push = 0; return; }   // the piece in hand has nowhere to go here: stay in until it's put down
  p.inside = null; G.view.focus(p.i, null); p.speedK = 1; p.model.scale.setScalar(1);
  if (walked) { const dx = p.pos.x - h.pos.x, dz = p.pos.z - h.pos.z, d = Math.hypot(dx, dz) || 1, r = roomOf(h).r + 1.4; p.pos.set(h.pos.x + dx / d * r, 0, h.pos.z + dz / d * r); }
  else p.pos.copy(doorOf(h));
  p.vel.set(0, 0, 0); p.push = 0; p.over = 0; p.outCool = .8;
  G.sound.whoosh(); drawPal(p);
}
G.constrain = (pos, p) => {
  if (!p.inside) return;
  const h = p.inside, r = roomOf(h).r - .3, dx = pos.x - h.pos.x, dz = pos.z - h.pos.z, d = Math.hypot(dx, dz);
  if (d > r) { pos.x = h.pos.x + dx / d * r; pos.z = h.pos.z + dz / d * r; p.push = (p.push || 0) + 1; } else p.push = 0;   // pushing at the edge walks back out (counted in steps)
};
// Looking into homes: a view sees through a home's front and roof while its player's cursor is close (or inside it),
// and the cursor steps in by resting over the floor, and back out by pushing against the edge. No button needed.
function seeIn(dt) {
  if (!art.seeInto) return;
  const split = G.view.isSplit && G.view.isSplit();
  for (const p of G.players) {
    p.outCool = Math.max(0, (p.outCool || 0) - dt);
    if (p.inside) { if ((p.push || 0) * (1 / 60) > T.walkOut) leave(p, true); continue; }
    const h = !p.held && !p.outCool ? things.find(h => h.kind === 'house' && h.built && !h.held && flat(h.pos, p.pos) < roomOf(h).r * .72) : null;
    p.over = h && h === p.overH ? (p.over || 0) + dt : 0; p.overH = h;
    if (h && p.over > T.walkIn) enter(p, h, true);
  }
  for (const h of things) {
    if (h.kind !== 'house' || !h.fades) continue;
    const see = h.see ||= [{ near: false, amt: 0 }, { near: false, amt: 0 }];
    for (let v = 0; v < 2; v++) {
      const s = see[v]; let gone = false, near = false;
      if (h.built && !h.held) for (const p of G.players) {
        if (split && p.i !== v) continue;
        if (p.inside === h) gone = true;
        else if (!p.inside && flat(p.pos, h.pos) - roomOf(h).r < (s.near ? T.seeFar : T.seeNear)) near = true;
      }
      s.near = near;
      const goal = gone || near ? 1 : 0;
      s.amt += (goal - s.amt) * Math.min(1, dt * 6); if (Math.abs(goal - s.amt) < .01) s.amt = goal;
      art.seeInto(h, v, gone && s.amt >= 1 ? 2 : s.amt);
    }
  }
}
function decorTarget(p) {
  let best = null, bd = Infinity;
  for (const it of p.inside.decor) { if (it.held) continue; const d = flat(decorPos(it), p.pos) - DECOR[it.type].r * .5 + (DECOR[it.type].flat ? .25 : 0); if (d < .55 && d < bd) { bd = d; best = it; } }
  return best;
}
function followCursor(p, it) { Object.assign(it, snapDecor(p.inside, it.type, p.pos.x, p.pos.z)); art.decorSync(it); }
// would a piece here sit inside another? (boxes that cross by more than a sliver; rugs and wall things never block)
function overlaps(h, type, x, z, rot, except) {
  const D = DECOR[type]; if (!D.box) return null;
  const a = { x: h.pos.x + x, z: h.pos.z + z, c: Math.cos(rot), s: Math.sin(rot), hx: D.box[0] - .04, hz: D.box[1] - .04 };
  const axes = o => [[o.c, -o.s], [o.s, o.c]], rad = (o, [ux, uz]) => o.hx * Math.abs(o.c * ux - o.s * uz) + o.hz * Math.abs(o.s * ux + o.c * uz);
  for (const d of h.decor) {
    if (d === except || d.held || !DECOR[d.type].box) continue;
    const b = boxOf(d); let apart = false;
    for (const ax of [...axes(a), ...axes(b)]) { const dist = Math.abs((b.x - a.x) * ax[0] + (b.z - a.z) * ax[1]); if (dist > rad(a, ax) + rad(b, ax)) { apart = true; break; } }
    if (!apart) return d;
  }
  return null;
}
function noRoom(p, at) { G.sound.hm(); G.rumble(p, .1, .2, 50); G.ring(decorPos({ house: p.inside, x: at.x, z: at.z }).setY(0), '#e0614f', .8, .35); }
function dropDecor(p) {
  const it = p.held.decor;
  if (overlaps(p.inside, it.type, it.x, it.z, it.rot, it)) { noRoom(p, it); return; }
  it.held = null; p.held = null;
  followCursor(p, it); placeDecor(it);
  if (it.g) G.squash(it.g, .3, .35); G.sound.place(); drawPal(p);
}
function insideFrame(p) {
  const h = p.inside, it = p.held && p.held.decor;
  if (it) followCursor(p, it);
  const tg = it ? null : decorTarget(p);
  G.mark(p.i, it ? null : tg ? decorPos(tg) : p.pos, it ? .5 : tg ? DECOR[tg.type].r + .2 : .45);
  if (p.st.aP) {
    if (it) dropDecor(p);
    else if (tg) { tg.held = p; p.held = { decor: tg }; obsChanged(); p.tint = tg.tint; if (tg.link) for (const m of [...tg.link.users]) endAct(m); G.sound.pick(); G.rumble(p, .1, .3, 60); drawPal(p); }
    else if (h.decor.length >= 24) G.sound.hm();
    else {
      const type = DECOR_LIST[p.dpal], at = snapDecor(h, type, p.pos.x, p.pos.z);
      if (overlaps(h, type, at.x, at.z, at.rot ?? 0)) noRoom(p, at);
      else { const n = addDecor(h, type, at.x, at.z, { rot: at.rot ?? 0, tint: p.tint }); if (n.g) G.squash(n.g, .5, .4); G.sound.place(); G.rumble(p, .2, .2, 70); }
    }
  }
  if (p.st.bP) {
    if (it) { it.held = null; p.held = null; removeDecor(it); G.pop(p.pos.clone().setY(1.2), '#fff', 14); G.sound.whoosh(); drawPal(p); }
    else leave(p);
  }
  if (p.st.xP || p.st.yP) {
    if (it && p.st.xP) { if (DECOR[it.type].wall) G.sound.hm(); else { it.rot += Math.PI / 4; art.decorSync(it); G.sound.turn(); } }
    else if (it) { it.tint = p.tint = (it.tint + 1) % TINTS.length; art.decorSync(it); G.sound.pop(); drawPal(p); }
    else { p.dpal = (p.dpal + (p.st.xP ? 1 : -1) + DECOR_LIST.length) % DECOR_LIST.length; G.sound.turn(); drawPal(p); }
  }
}
function select(p, m) {
  if (p.sel) art.select(p.sel, null);
  for (const q of G.players) if (q !== p && q.sel === m) { q.sel = null; drawPal(q); }
  p.sel = m; p.wish = 0;
  if (m) { art.select(m, COLORS[p.i]); G.sound.join(); G.hop(m.inner, .4, .3); faceTo(m, p.pos); }
  drawPal(p);
}
function command(p, tg) {
  const m = p.sel, wish = WISHES[p.wish];
  if (tg && tg.mouse && tg.mouse !== m && wish !== 'go') {
    const b = tg.mouse;
    if (m.age !== 'adult' || b.age !== 'adult') { G.sound.hm(); return; }
    if (m.run) endRun(m.run, true); if (b.run) endRun(b.run, true);
    startRun(wishStory(wish, m, b), { cast: [m, b] });
    G.float(m.pos.clone().add(b.pos).multiplyScalar(.5).setY(2.5), PIC.star(36) + PIC[wish](40), { size: 32, dur: 1.6 });
  } else {
    m.order = tg ? (tg.mouse ? { mouse: tg.mouse } : tg.source ? { source: tg.source } : { thing: tg.thing }) : { pos: p.pos.clone() };
    if (m.run && m.run.phase !== 'need') endRun(m.run, true);
    endAct(m);
    G.float(m.pos.clone().setY(2.3), '❗', { size: 34 }); G.sound.hop();
    G.ring(tg ? tg.pos : p.pos, COLORS[p.i], 1.6, .5);
  }
  select(p, null);
}
function pickUp(p, tg) {
  if (tg.mouse) {
    const m = tg.mouse; endAct(m); if (p.sel === m) select(p, null); art.select(m, null);
    for (const q of G.players) if (q.sel === m) select(q, null);
    m.held = p; p.held = { mouse: m }; G.sound.hop(); G.sound.nibble(); G.float(m.pos.clone().setY(2.2), '❗', { size: 30 });
  } else {
    const th = tg.thing; th.held = p; p.held = { thing: th };
    for (const m of mice) if (m.act && (m.act.thing === th || m.act.bp === th || m.act.plot === th)) endAct(m);
    th.users.clear(); G.sound.pick();
  }
  G.rumble(p, .1, .3, 60); drawPal(p);
}
function putDown(p) {
  const h = p.held, pos = p.pos.clone().setY(0);
  pos.x = clamp(pos.x, BOUNDS.x0, BOUNDS.x1); pos.z = clamp(pos.z, BOUNDS.z0, BOUNDS.z1);
  if (h.mouse) {
    const m = h.mouse; m.held = null; m.pos.copy(pos); m.g.position.copy(pos);
    m.needs.fun = Math.min(1, m.needs.fun + .1); G.squash(m.body, .4, .4); G.sound.place(); happy(m, false);
    if (m.cradle && flat(m.cradle.pos, pos) > 1.5) m.cradle = null;
  } else {
    const th = h.thing; if (crowded(pos, th.kind, th)) { noSpace(p, pos, BP[th.kind].r); return; }
    th.held = null; th.pos.copy(pos); th.g.position.copy(pos); G.squash(th.g, .35, .35); G.sound.place(); G.ring(pos, '#fff', BP[th.kind].r + .6, .4);
  }
  p.held = null; drawPal(p);
}
function binHeld(p) { const th = p.held.thing; p.held = null; removeThing(th); G.pop(p.pos.clone().setY(2), '#fff', 16); G.sound.whoosh(); G.rumble(p, .3, .4, 120); drawPal(p); }
// is there room on the ground here? (things may sit close, but not inside each other, the store or the gathering spots)
function crowded(pos, kind, except) {
  const r = BP[kind].r;
  for (const t of things) if (t !== except && !t.hidden && !t.held && flat(t.pos, pos) < (r + BP[t.kind].r) * .72) return t;
  for (const q of [store, ...sources]) if (flat(q.pos, pos) < r * .72 + 1.1) return q;
  return null;
}
function noSpace(p, pos, r) { G.sound.hm(); G.rumble(p, .1, .2, 50); G.ring(pos, '#e0614f', r + .4, .35); }
function planHere(p) {
  if (things.length >= T.maxThings) { G.sound.hm(); return; }
  const pos = p.pos.clone(); pos.x = clamp(pos.x, BOUNDS.x0 + 1, BOUNDS.x1 - 1); pos.z = clamp(pos.z, BOUNDS.z0 + 1, BOUNDS.z1 - 1);
  if (crowded(pos, PLANS[PALETTE[p.pal]].kind)) { noSpace(p, pos, BP[PLANS[PALETTE[p.pal]].kind].r); return; }
  const plan = PLANS[PALETTE[p.pal]], th = addThing(plan.kind, pos, false, { style: plan.style });
  G.squash(th.ghost, .5, .4); G.sound.place(); G.ring(pos, COLORS[p.i], BP[th.kind].r + .8, .5); G.rumble(p, .2, .2, 70);
}

/* ---------- the counters at the top */
// Only what a player acts on: the food in the larder, the building stuff in the store, and the weather when it's
// out of the ordinary. Tap one to hear what it means. How each mouse feels shows over the mouse instead.
const NEED_SAY = { bench: 'a garden bench', arch: 'a wedding arch', house: 'an empty house', cradle: 'a cradle', blanket: 'a picnic blanket' };
const SAY = {
  food: 'Food in the larder. The mice eat it. Grow crops to fill it up.',
  mats: 'Building stuff in the store: twigs, acorn caps, thread and petals. Shake bushes to find more.',
  rain: 'Rain! The crops are getting a drink.',
  dry: 'A dry spell. Crops need water. A water barrel helps.',
};
function drawHud() {
  const food = totalFood(), grown = mice.filter(m => m.age !== 'baby').length;
  G.hud('food', PIC.larder(28) + `<span class="n">${food}</span>`, { say: SAY.food, low: food < Math.max(2, grown) });
  matsHud();
  if (weather === 'rain' || weather === 'dry') G.hud('weather', `<span style="font-size:26px">${weather === 'rain' ? '🌧️' : '☀️🥀'}</span>`, { say: SAY[weather], side: true });
  else G.hudOff('weather');
}
function matsHud() { G.hud('mats', MATS.map(k => `<span style="display:inline-flex;align-items:center;margin-right:2px">${PIC[k](24)}<span class="n">${stock[k]}</span></span>`).join(''), { say: SAY.mats, quiet: true }); }
const pulseT = new Map();
function bubbleOf(m) {
  if (m.held) return ['', ''];
  const r = m.run, st = r && r.s.steps[r.i];
  if (r && st) {
    if (r.phase === 'need' && r.asking && r.cast.includes(m)) return ['ask' + st.need, PIC.star(26) + PIC[st.need](42)];
    if (r.phase !== 'need') { const show = st.show || [st.need || 'star']; return ['show' + show.join(), show.map(k => PIC[k](36)).join('')]; }
  }
  const a = m.act;
  if (a && a.kind === 'want') return ['want' + a.need, PIC[NEED_PIC[a.need]](42)];
  if (a && a.kind === 'sleep' && a.phase === 'use') return a.thing ? ['zzz', PIC.zzz(36)] : ['zzzbed', PIC.zzz(30) + PIC.bed(34)];
  if (a && a.kind === 'chat' && a.phase === 'use') { const n = 1 + Math.min(2, Math.floor(friend(m, a.with) / 34)); return ['chat' + n, PIC.heart(26).repeat(n)]; }
  if (m.mood < .3 && m.needs.food < .25) return ['hungry', PIC.larder(34)];
  if (m.mood < .25 && m.age !== 'baby') return ['sad', '<span style="font-size:34px;line-height:1">😟</span>'];
  return ['', ''];
}

// looking into a home, a mouse outside it between the camera and the room would fill the view: that view leaves it out
function hideInFront() {
  for (const m of mice) {
    let hide = 0;
    for (const p of G.players) {
      const h = p.inside; if (!h) continue;
      const r = roomOf(h).r, lx = m.pos.x - h.pos.x, lz = m.pos.z - h.pos.z;
      if (houseAt(m.pos) !== h && lz > r * .5 && lz < r + 9 && Math.abs(lx) < r + 1.5 + (lz - r) * .4) hide |= 1 << p.i;
    }
    const mask = hide === 3 ? 1 << 5 : hide === 1 ? 1 << 3 : hide === 2 ? 1 << 4 : 1;
    if (m.layerMask !== mask) { m.layerMask = mask; m.g.traverse(o => { o.layers.mask = mask; }); }
  }
}

/* ---------- every frame */
let slow = 0;
G.onFrame((dt, t) => {
  if (art.frame) art.frame(dt, t);
  if (!G.started) { for (const m of mice) updateMouse(m, 0, t); return; }
  clock += dt;
  stepWeather(dt);
  for (const m of mice) updateMouse(m, dt, t);
  if (art.room) { hideInFront(); seeIn(dt); }
  // friends grow just by spending time near each other
  for (let i = 0; i < mice.length; i++) for (let j = i + 1; j < mice.length; j++) {
    const a = mice[i], b = mice[j];
    if (a.age !== 'baby' && b.age !== 'baby' && flat(a.pos, b.pos) < 2.5) addFriend(a, b, dt * T.friendNear);
  }
  for (const r of runs.slice()) stepRun(r, dt);
  for (const sp of spots) { sp.star.rotation.y += dt * 2; sp.star.position.y = 1.8 + Math.sin(t * 2) * .2; }
  slow -= dt;
  if (slow <= 0) {
    slow = .5; ages(); drawHud();
    for (const h of things) if (h.decor) for (const it of h.decor) if (!it.built && !it.held && afford(it.need)) finishDecor(it, true);
    // at most three stories at once, but a star the players walk onto always gets to start
    for (const s of STORIES) { if (runs.length >= 3 && !s.trigger.spot) continue; if (runs.some(r => r.s === s)) continue; const f = findCast(s); if (f) startRun(s, f); }
  }
  // bubbles over the mice
  for (const m of mice) {
    const [k, html] = bubbleOf(m);
    if (k !== m.bkey) { m.bkey = k; G.bubble(m, m.g, html || null, { lift: (art.mouseH || 2.3) * AGE[m.age] / 1.15 + .3 }); if (k.startsWith('ask') || k.startsWith('want')) G.sound.hm(); }
    if (k.startsWith('ask') || k.startsWith('want') || k === 'zzzbed') { const pt = (pulseT.get(m) || 0) - dt; if (pt <= 0) { G.pulse(m); pulseT.set(m, 2.2); } else pulseT.set(m, pt); }
  }
  // materials changed: the store, the counters and the cost dots in the bubbles
  for (const s of sources) s.cool = Math.max(0, s.cool - dt);
  if (stockDirty) { stockDirty = false; if (art.store) art.store(stock); matsHud(); for (const p of G.players) drawPal(p); }
  // the players
  for (const p of G.players) {
    art.cursorFrame(p, t);
    if (p.inside) { insideFrame(p); continue; }
    if (p.held && p.held.thing) { p.hand.getWorldPosition(tmpV); p.held.thing.g.position.set(tmpV.x, tmpV.y - .4, tmpV.z); }
    const tg = p.held ? null : target(p);
    // throwing away something already built takes holding B (the ring shrinks), so mashing can't bin the larder by accident
    const bin = p.held && p.held.thing && p.held.thing.built;
    if (bin && p.st.b) { p.binT = (p.binT || 0) + dt; if (p.binT >= T.binHold) { p.binT = 0; binHeld(p); continue; } } else p.binT = 0;
    G.mark(p.i, p.held ? p.pos : tg && tg.pos, p.held ? 1 - .75 * (p.binT || 0) / T.binHold : tg ? tg.size : 1);
    if (p.st.aP) {
      if (p.held) putDown(p);
      else if (tg && tg.source) shake(p, tg.source);
      else if (tg && tg.thing && tg.thing.kind === 'house' && tg.thing.built && art.room) enter(p, tg.thing);
      else if (tg) pickUp(p, tg); else planHere(p);
    }
    if (p.st.bP) {
      if (p.held && p.held.thing) { if (!p.held.thing.built) binHeld(p); else { G.sound.turn(); G.rumble(p, .1, .2, 40); } }
      else if (p.held) putDown(p);
      else if (p.sel && !(tg && tg.mouse === p.sel)) command(p, tg);
      else if (p.sel) select(p, null);
      else if (tg && tg.mouse && tg.mouse.age !== 'baby') select(p, tg.mouse);
      else if (tg && tg.mouse) { G.hop(tg.mouse.inner, .4, .3); G.sound.hop(); }
      else { G.ring(p.pos, '#fff', 1, .3); G.sound.pop(); }
    }
    if ((p.st.xP || p.st.yP) && !p.held) {
      const d = p.st.xP ? 1 : -1;
      if (p.sel) p.wish = (p.wish + d + WISHES.length) % WISHES.length; else p.pal = (p.pal + d + PALETTE.length) % PALETTE.length;
      G.sound.turn(); drawPal(p);
    }
  }
});

window.__proto = { G, T, art, mice, things, runs, spots, STORIES, life, world, friend, addFriend, addThing, addMouse, target, wishStory, startRun, BP, PALETTE, WISHES,
  PLANS, MATS, DECOR, DECOR_LIST, TINTS, stock, claim, gathering, sources, store, addDecor, removeDecor, enter, leave, houseAt, decorPos,
  boxOf, obstacles, MOUSE_R, roomOf, sync, finishDecor, openSpot, pushOut, markStock() { stockDirty = true; },
  get hearts() { return hearts; }, get weather() { return weather; }, set weather(v) { weather = v; }, get clock() { return clock; }, set clock(v) { clock = v; }, hour, isNight, dayF, totalFood, woodpile };
return window.__proto;
}
