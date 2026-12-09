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
  reach: 1.8,           // how close the cursor reaches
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

/* ---------- what can be planned: each a blueprint the mice build from twigs */
export const BP = {
  plot: { cost: 1, work: 2, r: 1.5 },
  bed: { cost: 2, work: 2, r: 1.1 },
  house: { cost: 5, work: 6, r: 1.9 },
  barrel: { cost: 2, work: 2, r: .7 },
  larder: { cost: 3, work: 3, r: 1.3 },
  bench: { cost: 2, work: 2, r: 1.1 },
  toy: { cost: 1, work: 1, r: .5 },
  flower: { cost: 0, work: 1, r: .4 },
  arch: { cost: 3, work: 3, r: 1.4 },
  cradle: { cost: 2, work: 2, r: .8 },
  blanket: { cost: 1, work: 1, r: 1.3 },
};
export const PALETTE = Object.keys(BP);
export const WISHES = ['go', 'heart', 'chat', 'house', 'baby'];
export const BOUNDS = { x0: -17.5, x1: 15, z0: -11.2, z1: 12.5 };
export const WOODPILE = [5, -10];
export const AGE = { baby: .5, kid: .72, adult: 1.15 };

/* ---------- ART: what an art module gives startLife (all visuals live there)
  setup: extra options for core setup (camera offset, fov, look, dpr...)
  init(G, ctx) -> art: builds the scenery and returns the hooks below. ctx = { T, BP, BOUNDS, PIC, AGE, woodpile }
  art.thing(th): th.real (and, unbuilt, th.ghost and th.sticks) into th.g;   art.sync(th): show its state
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
// the woodpile: where builders get twigs (always there)
const woodpile = { pos: new V(WOODPILE[0], 0, WOODPILE[1]) };
const art = ART.init(G, { T, BP, BOUNDS, PIC, AGE, woodpile });


/* ---------- things */
const things = [];
let thingId = 0;
function addThing(kind, pos, built = false) {
  const th = { id: ++thingId, kind, pos: new V(pos.x, 0, pos.z), built, have: 0, incoming: 0, prog: built ? 1 : 0, users: new Set(), held: null, res: null, food: 0, water: 0, grow: -1, g: new THREE.Group(), hammer: 0 };
  art.thing(th);
  th.g.position.copy(th.pos); scene.add(th.g); things.push(th);
  sync(th);
  return th;
}
const sync = th => art.sync(th);
function finish(th, builders) {
  th.built = true; th.prog = 1;
  if (th.ghost) th.g.remove(th.ghost); if (th.sticks) th.g.remove(th.sticks); th.ghost = th.sticks = null;
  th.real.visible = true; th.real.scale.setScalar(1);
  G.squash(th.real, .4, .45); G.sound.fanfare(); G.confetti(th.pos.clone().setY(1.5), 40);
  builders.forEach(m => happy(m));
}
function removeThing(th) {
  scene.remove(th.g); things.splice(things.indexOf(th), 1);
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
const door = h => h.pos.clone().add(new V(rand(-.6, .6), 0, 2.4));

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

/* jobs: builders carry twigs and build; farmers plant, water and harvest. Each helps the other when idle. */
function jobTask(m) {
  // a plan with all its twigs and nobody building it: anyone lends a hand
  const ready = things.some(b => !b.built && !b.held && b.have >= BP[b.kind].cost && b.users.size === 0);
  const tasks = m.job === 'farm' && !ready ? [farmTask, buildTask] : [buildTask, farmTask];
  for (const f of tasks) { const a = f(m); if (a) return a; }
  return null;
}
function buildTask(m, only) {
  let best = null, bd = Infinity, task = null;
  for (const b of only ? [only] : things) {
    if (b.built || b.held) continue;
    const cost = BP[b.kind].cost, d = flat(b.pos, m.pos) - (runs.some(r => r.asking && r.s.steps[r.i]?.need === b.kind) ? 15 : 0);
    if (b.have >= cost) { if (b.users.size < 3 && d < bd) { bd = d; best = b; task = 'build'; } }
    else if (b.have + b.incoming < cost && d + 3 < bd) { bd = d + 3; best = b; task = 'twig'; }
  }
  if (!best) return null;
  if (task === 'build') return use(m, act('work', { task, bp: best, thing: best, goal: approach(best, m, BP[best.kind].r + .6) }));
  best.incoming++;
  return act('work', { task, bp: best, pending: true, stage: 'fetch', goal: woodpile.pos.clone().add(new V(rand(-1.2, 1.2), 0, 1.4)) });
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
  if (a.thing) a.thing.users.delete(m);
  if (a.plot && a.plot.res === m) a.plot.res = null;
  if (a.pending && a.bp) a.bp.incoming = Math.max(0, a.bp.incoming - 1);
  setCarry(m, null);
  if (a.kind === 'chat' && a.with && a.with.act && a.with.act.with === m) endAct(a.with);
}

function walk(m, goal, dt, k = 1) {
  const dx = goal.x - m.pos.x, dz = goal.z - m.pos.z, d = Math.hypot(dx, dz);
  if (d < .2) return true;
  const sp = T.mouseSpeed * k * (m.age === 'kid' ? 1.1 : 1) * (m.mood < .35 ? .7 : 1);
  const s = Math.min(d, sp * dt);
  m.pos.x += dx / d * s; m.pos.z += dz / d * s; m.face = Math.atan2(dx, dz); m.moving = true;
  return false;
}
function faceTo(m, p) { m.face = Math.atan2(p.x - m.pos.x, p.z - m.pos.z); }
function nearestCursor(m) { return nearestOf(G.players, m.pos)?.pos; }

function doAct(m, dt, t) {
  const a = m.act;
  if (a.thing && (a.thing.held || !things.includes(a.thing))) return endAct(m);
  if (a.bp && (a.bp.held || !things.includes(a.bp) || a.bp.built && a.task === 'twig')) return endAct(m);
  if (a.phase === 'go') {
    a.goT += dt; if (a.goT > 30) return endAct(m);
    if (a.kind === 'want') {
      const c = nearestCursor(m); a.t -= dt;
      if (c && flat(c, m.pos) > 2.6) walk(m, c, dt); else if (c) faceTo(m, c);
      if (a.t <= 0) endAct(m);
      return;
    }
    if (a.kind === 'chat' && !(a.with.act && a.with.act.with === m)) return endAct(m);
    if (walk(m, a.goal, dt)) arrive(m, a);
    return;
  }
  run(m, a, dt, t);
}
function arrive(m, a) {
  a.phase = 'use';
  switch (a.kind) {
    case 'sleep': if (a.thing) m.pos.copy(a.thing.pos); break;
    case 'eat': if (a.thing.food <= 0) return endAct(m); a.thing.food--; sync(a.thing); a.t = 3; break;
    case 'play': a.t = 5; a.ang = Math.atan2(m.pos.z - a.thing.pos.z, m.pos.x - a.thing.pos.x); break;
    case 'chat': a.t = 3.5; a.wait = 0; break;
    case 'go': case 'wander': a.t = a.idle ?? 2; break;
    case 'work':
      if (a.task === 'twig') {
        if (a.stage === 'fetch') { a.t = 1; break; }
        a.bp.have++; a.bp.incoming = Math.max(0, a.bp.incoming - 1); a.pending = false; sync(a.bp);
        G.sound.place(); G.pop(a.bp.pos.clone().setY(.5), '#9b6b43', 6, { speed: 2, up: 2, life: .5 });
        if (a.bp.have >= BP[a.bp.kind].cost) G.sound.ding(3);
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
  if (a.task === 'twig') { faceTo(m, woodpile.pos); if ((a.t -= dt) <= 0) { setCarry(m, 'twig'); G.sound.pick(); a.stage = 'deliver'; a.phase = 'go'; a.goal = approach(a.bp, m, BP[a.bp.kind].r + .5); } return; }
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
function updateMouse(m, dt, t) { moveMouse(m, dt, t); if (art.animate) art.animate(m, dt, t); }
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
      if (!th) { if (!r.asking) { r.asking = true; G.sound.hm(); } G.hud('q' + r.id, PIC.star(24) + PIC[st.need](32)); return; }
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
const homeA = addThing('house', new V(-12, 0, -8.5), true), homeB = addThing('house', new V(-4, 0, -8.5), true);
for (const x of [-14.5, -9.5, -6.5]) addThing('bed', new V(x, 0, -4.5), true);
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
  p.held = null; p.pal = 0; p.wish = 0; p.sel = null;
  drawPal(p);
};
function drawPal(p) {
  if (p.held) G.bubble('pal' + p.i, null, null);
  else if (p.sel) G.bubble('pal' + p.i, p.hand, `<span style="display:inline-block;width:16px;height:16px;border-radius:50%;background:${p.sel.color};border:3px solid ${COLORS[p.i]}"></span>` + PIC[WISHES[p.wish]](36), { lift: .7 });
  else G.bubble('pal' + p.i, p.hand, PIC[PALETTE[p.pal]](36), { lift: .7 });
}
function target(p) {
  let best = null, bd = Infinity;
  for (const m of mice) { if (m.held) continue; const d = flat(m.pos, p.pos) - 1; if (d < T.reach - .6 && d < bd) { bd = d; best = { mouse: m, pos: m.pos, size: .9 }; } }
  for (const th of things) { if (th.held) continue; const d = flat(th.pos, p.pos) - BP[th.kind].r * .6; if (d < T.reach && d < bd) { bd = d; best = { thing: th, pos: th.pos, size: BP[th.kind].r + .3 }; } }
  return best;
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
    m.order = tg ? (tg.mouse ? { mouse: tg.mouse } : { thing: tg.thing }) : { pos: p.pos.clone() };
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
    const th = h.thing; th.held = null; th.pos.copy(pos); th.g.position.copy(pos); G.squash(th.g, .35, .35); G.sound.place(); G.ring(pos, '#fff', BP[th.kind].r + .6, .4);
  }
  p.held = null; drawPal(p);
}
function planHere(p) {
  if (things.length >= T.maxThings) { G.sound.hm(); return; }
  const pos = p.pos.clone(); pos.x = clamp(pos.x, BOUNDS.x0 + 1, BOUNDS.x1 - 1); pos.z = clamp(pos.z, BOUNDS.z0 + 1, BOUNDS.z1 - 1);
  const th = addThing(PALETTE[p.pal], pos);
  G.squash(th.ghost, .5, .4); G.sound.place(); G.ring(pos, COLORS[p.i], BP[th.kind].r + .8, .5); G.rumble(p, .2, .2, 70);
}

/* ---------- the counters at the top */
function drawHud() {
  const h = hour(), sky = isNight() ? '🌙' : weather === 'rain' ? '🌧️' : weather === 'dry' ? '🔥' : '☀️';
  G.hud('clock', `<span style="font-size:24px">${sky}</span>${dayNum}`);
  G.hud('food', PIC.larder(28) + totalFood());
  G.hud('hearts', PIC.heart(26) + hearts);
  for (const m of mice) {
    const face = m.age === 'baby' ? '🍼' : m.mood > .6 ? '😊' : m.mood > .35 ? '😐' : m.needs.food < .25 ? '😣' : '😟';
    G.hud('m' + m.id, `<span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:${m.color};border:2px solid rgba(0,0,0,.25)"></span>${m.married ? '💍' : ''}${face}`);
  }
}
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
  return ['', ''];
}

/* ---------- every frame */
let slow = 0;
G.onFrame((dt, t) => {
  if (art.frame) art.frame(dt, t);
  if (!G.started) { for (const m of mice) updateMouse(m, 0, t); return; }
  clock += dt;
  stepWeather(dt);
  for (const m of mice) updateMouse(m, dt, t);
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
    // at most three stories at once, but a star the players walk onto always gets to start
    for (const s of STORIES) { if (runs.length >= 3 && !s.trigger.spot) continue; if (runs.some(r => r.s === s)) continue; const f = findCast(s); if (f) startRun(s, f); }
  }
  // bubbles over the mice
  for (const m of mice) {
    const [k, html] = bubbleOf(m);
    if (k !== m.bkey) { m.bkey = k; G.bubble(m, m.g, html || null, { lift: (art.mouseH || 2.3) * AGE[m.age] / 1.15 + .3 }); if (k.startsWith('ask') || k.startsWith('want')) G.sound.hm(); }
    if (k.startsWith('ask') || k.startsWith('want') || k === 'zzzbed') { const pt = (pulseT.get(m) || 0) - dt; if (pt <= 0) { G.pulse(m); pulseT.set(m, 2.2); } else pulseT.set(m, pt); }
  }
  // the players
  for (const p of G.players) {
    art.cursorFrame(p, t);
    if (p.held && p.held.thing) { p.hand.getWorldPosition(tmpV); p.held.thing.g.position.set(tmpV.x, tmpV.y - .4, tmpV.z); }
    const tg = p.held ? null : target(p);
    G.mark(p.i, p.held ? p.pos : tg && tg.pos, p.held ? 1 : tg ? tg.size : 1);
    if (p.st.aP) { if (p.held) putDown(p); else if (tg) pickUp(p, tg); else planHere(p); }
    if (p.st.bP) {
      if (p.held && p.held.thing) { const th = p.held.thing; p.held = null; removeThing(th); G.pop(p.pos.clone().setY(2), '#fff', 16); G.sound.whoosh(); drawPal(p); }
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
  get hearts() { return hearts; }, get weather() { return weather; }, get clock() { return clock; }, set clock(v) { clock = v; }, hour, isNight, dayF, totalFood, woodpile };
return window.__proto;
}
