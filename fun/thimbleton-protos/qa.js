// QA mode for Hedgerow life. Open life3d.html?qa (or life.html?qa). Nothing here loads in normal play.
//
//   ?qa                      the debug panel (the bug button, bottom left), fixed 1/60 s steps, a seeded world
//   ?qa&scenario=bedtime     start in a set-up state (see SCENARIOS below; the panel lists them)
//   &seed=7                  another seeded world (same seed, same inputs: the same run)
//   &bots=2                  join scripted players instead of waiting for controllers (for headless runs)
//   &paused=1                start paused; step with the panel or QA.advance(n)
//   &boxes=1                 show hit boxes, mouse paths and reach rings from the start
//   &speed=4                 run 4 steps a frame
//
// From a console or a test (Playwright's page.evaluate): window.QA, see the bottom of this file.

/* ----- a seeded Math.random, set before the world is made */
// A page that always runs QA (the published QA copy, where the address can't carry options) sets globalThis.QA_FORCE;
// there the options live in sessionStorage and the panel's scenario picker reloads the page.
const KEY = 'thimbleton-qa';
const stored = () => { try { return sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
const viaUrl = /[?&]qa(=|&|$)/.test(location.search) || !globalThis.QA_FORCE;
const params = new URLSearchParams(viaUrl ? location.search : stored());
const SEED = +(params.get('seed') || 1);
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
Math.random = mulberry32(SEED);
globalThis.QA_DEFAULTS = true;

/* ----- scenarios: each runs once the players are in (s.before runs straight away, before anyone joins) */
const H = (P, i) => P.things.filter(t => t.kind === 'house' && t.built)[i];
const toHour = (P, h) => { const day = Math.floor(P.clock / P.T.dayLength + 7 / 24); P.clock = ((day + h / 24) - 7 / 24) * P.T.dayLength; };
const fill = (P, n) => { for (const k of P.MATS) P.stock[k] = n; P.markStock(); };
export const SCENARIOS = {
  start: { about: 'The normal start, seeded', run() {} },
  bedtime: { about: 'Half past nine: mice walk home to bed. Player 1 in the stump, player 2 in the teapot',
    run(P, Q) { toHour(P, 21.4); P.enter(P.G.players[0], H(P, 0)); if (P.G.players[1]) P.enter(P.G.players[1], H(P, 1)); } },
  cramped: { about: 'A home packed with furniture and four mice walking about in it',
    run(P, Q) {
      const h = H(P, 0); fill(P, 20);
      for (const [type, x, z, rot] of [['table', 1.2, .6, .3], ['chair', .2, .4, 1], ['armchair', -.4, 1.4, -.5], ['plant', 1.5, -.1, 0], ['dresser', -1.4, 1.5, 2.2], ['lamp', .9, 1.6, 0]]) P.addDecor(h, type, x, z, { rot, built: true });
      for (const m of P.mice) { m.pos.set(h.pos.x + (Math.random() - .5) * 2, 0, h.pos.z + 1.6); m.act = null; }
      P.G.players[0] && P.enter(P.G.players[0], h);
    } },
  'look-in': { about: 'Player 1 at the teapot door, so their half sees in; player 2 further out in front, so the same home stays whole there',
    run(P, Q) { const h = H(P, 1); Q.cursor(0, h.pos.x + .6, h.pos.z + P.roomOf(h).r + 1.2); Q.cursor(1, h.pos.x, h.pos.z + 9.5); } },
  leaves: { about: 'Leaf litter, grass tufts and flowers up close, for flicker', run(P, Q) { Q.cursor(0, -6, 6); Q.cursor(1, 6, 8); } },
  dry: { about: 'A dry spell with an empty larder and dry plots', run(P, Q) { P.weather = 'dry'; for (const t of P.things) { if (t.kind === 'larder') { t.food = 0; P.sync(t); } if (t.kind === 'plot') { t.water = 0; P.sync(t); } } } },
  build: { about: 'A teapot and a pumpkin house half built, the store nearly empty',
    run(P, Q) {
      const a = P.addThing('house', new P.G.THREE.Vector3(6, 0, 7.5), false, { style: 'teapot' }), b = P.addThing('house', new P.G.THREE.Vector3(-6, 0, 8), false, { style: 'pumpkin' });
      for (const t of [a, b]) { const k = Object.keys(t.need)[0]; t.got[k] = Math.min(t.need[k], 2); t.have = 2; P.sync(t); }
      fill(P, 0); Q.cursor(0, 4, 7); Q.cursor(1, -6, 6);
    } },
  'empty-store': { about: 'Nothing in the store: new furniture waits as outlines', run(P, Q) { fill(P, 0); P.G.players[0] && P.enter(P.G.players[0], H(P, 0)); } },
  crowded: { about: 'Many days in: lots of mice, plans of every house style, the store full',
    run(P, Q) {
      fill(P, 20); const V = P.G.THREE.Vector3;
      [['teapot', 6, 7], ['pumpkin', -6, 8], ['toadstool', 12, 9], ['house', -14, 9]].forEach(([k, x, z]) => P.addThing('house', new V(x, 0, z), false, { style: k === 'house' ? 'stump' : k }));
      for (let i = 0; i < 6; i++) P.addMouse(new V(-8 + i * 3, 0, 2), { job: i % 2 ? 'farm' : 'build', born: -9 });
      Q.fast(P.T.dayLength * 3);
    } },
  'two-inside': { about: 'Both players decorating, each in a different home, one holding a rug',
    run(P, Q) { fill(P, 20); const [a, b] = P.G.players; P.enter(a, H(P, 0)); if (b) P.enter(b, H(P, 1)); a.dpal = P.DECOR_LIST.indexOf('rug'); } },
};

/* ----- attach to a running game */
export function attach(P) {
  const { G } = P, THREE = G.THREE, input = G.input;
  const name = params.get('scenario') || 'start', sc = SCENARIOS[name] || SCENARIOS.start;
  G.fixedDt = 1 / 60; G.speed = +(params.get('speed') || 1); G.paused = params.get('paused') === '1';
  const violations = [], log = [];
  let rec = null, replay = null, bots = [null, null];

  /* hit boxes: furniture boxes, the room walls, mouse size and path, thing sizes, the cursor's reach */
  const ov = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }));
  ov.renderOrder = 99; ov.frustumCulled = false; ov.visible = params.get('boxes') === '1'; G.scene.add(ov);
  function drawBoxes() {
    const pos = [], col = [], c = new THREE.Color(), y = .12;
    const seg = (a, b, color) => { pos.push(a.x, y, a.z, b.x, y, b.z); c.set(color); col.push(c.r, c.g, c.b, c.r, c.g, c.b); };
    const ring = (x, z, r, color, n = 24) => { for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2; seg({ x: x + Math.sin(a0) * r, z: z + Math.cos(a0) * r }, { x: x + Math.sin(a1) * r, z: z + Math.cos(a1) * r }, color); } };
    for (const t of P.things) if (!t.hidden) ring(t.pos.x, t.pos.z, P.BP[t.kind].r, t.built ? '#ffffff' : '#9fd4ff');
    for (const h of P.things) if (h.kind === 'house' && h.decor && P.roomOf(h)) {
      const room = P.roomOf(h); ring(h.pos.x, h.pos.z, room.r, '#ffe08a', 48);
      for (const o of P.obstacles(h)) {
        const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => { const lx = sx * o.hx, lz = sz * o.hz; return { x: o.x + lx * o.c + lz * o.s, z: o.z - lx * o.s + lz * o.c }; });
        for (let i = 0; i < 4; i++) seg(k[i], k[(i + 1) % 4], '#ff4d6d');
      }
    }
    for (const m of P.mice) {
      ring(m.pos.x, m.pos.z, P.MOUSE_R, '#7CFC9A', 12);
      let prev = m.pos; for (const q of (m.nav && m.nav.pts) || []) { seg(prev, q, '#7CFC9A'); prev = q; }
      if (m.act && m.act.goal) seg(prev, m.act.goal, '#2f8f4a');
    }
    for (const p of G.players) ring(p.pos.x, p.pos.z, P.T.reach, '#c9a7ff', 32);
    ov.geometry.dispose(); ov.geometry = new THREE.BufferGeometry();
    ov.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ov.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }

  /* checks every step: a mouse standing inside furniture, or a position that isn't a number */
  function check() {
    for (const m of P.mice) {
      if (!Number.isFinite(m.pos.x) || !Number.isFinite(m.pos.z)) note('nan', m);
      const a = m.act, asleep = a && a.kind === 'sleep' && a.phase === 'use';
      if (m.held || m.age === 'baby' || asleep) continue;
      const allow = a && a.thing && a.thing.item, h = P.houseAt(m.pos); if (!h) continue;
      for (const o of P.obstacles(h)) if (o.item !== allow && inside(m.pos, o, P.MOUSE_R * .6)) { note(m.nav && m.nav.out ? 'squeezing-past' : 'in-furniture', m, o.item.type); break; }
    }
  }
  const inside = (p, o, r) => { const rx = p.x - o.x, rz = p.z - o.z, lx = rx * o.c - rz * o.s, lz = rx * o.s + rz * o.c; return Math.abs(lx) < o.hx + r - .02 && Math.abs(lz) < o.hz + r - .02; };
  const seen = new Set();
  function note(kind, m, what = '') { const key = kind + m.id + what; if (seen.has(key)) return; seen.add(key); violations.push({ step: G.steps, kind, mouse: m.id, what, x: +m.pos.x.toFixed(2), z: +m.pos.z.toFixed(2), act: m.act && m.act.kind }); if (violations.length < 50) console.warn('QA', kind, 'mouse', m.id, what, 'step', G.steps); }

  /* scripted players: hold buttons for a number of steps, a stick, or a persona that plays on its own */
  const holds = [];
  const brng = mulberry32(SEED * 7 + 3);
  const PERSONAS = {
    // a small child: mashes buttons, wiggles the stick, holds things for a while (presses last 4 to 20 steps)
    masher(b, st) { if (--st.t <= 0) { st.t = 4 + Math.floor(brng() * 16); st.mx = brng() < .3 ? 0 : brng() * 2 - 1; st.mz = brng() < .3 ? 0 : brng() * 2 - 1; st.btn = ['a', 'a', 'b', 'x', 'y', null][Math.floor(brng() * 6)]; } b.mx = st.mx; b.mz = st.mz; for (const k of ['a', 'b', 'x', 'y']) b[k] = st.btn === k && st.t > 2; },
    // wanders the map, pressing A now and then
    wanderer(b, st) { if (--st.t <= 0) { st.t = 60 + Math.floor(brng() * 120); const a = brng() * Math.PI * 2; st.mx = Math.cos(a); st.mz = Math.sin(a); } b.mx = st.mx; b.mz = st.mz; b.a = st.t % 90 < 3; b.b = false; b.x = b.y = false; },
    idle(b) { b.mx = b.mz = 0; b.a = b.b = b.x = b.y = false; },
  };
  const poll0 = input.poll;
  input.poll = () => {
    for (let i = 0; i < 2; i++) { const b = input.bot[i]; if (bots[i]) bots[i].fn(b, bots[i].st); }
    for (let k = holds.length - 1; k >= 0; k--) { const h = holds[k]; input.bot[h.i][h.btn] = h.n > 0; if (h.n-- <= 0) holds.splice(k, 1); }
    if (replay) { const f = replay.frames[replay.k++]; if (f) f.forEach((s, i) => Object.assign(input.bot[i], s)); else replay = null; }
    poll0();
    if (rec) rec.frames.push(input.state.map(s => ({ mx: +s.mx.toFixed(3), mz: +s.mz.toFixed(3), a: s.a, b: s.b, x: s.x, y: s.y })));
  };
  G.onFrame(() => { check(); if (G.steps % 10 === 0) audit(); });
  // the books balance: the store, claims, plans, the larder, who holds what
  function audit() {
    const bad = (kind, what) => { const key = kind + what; if (seen.has(key)) return; seen.add(key); violations.push({ step: G.steps, kind, what }); console.warn('QA', kind, what, 'step', G.steps); };
    for (const k of P.MATS) { if (P.stock[k] < 0 || P.stock[k] > 20) bad('stock', k + ' ' + P.stock[k]); if (P.claim[k] < 0) bad('claim', k); if (P.gathering[k] < 0) bad('gathering', k); }
    for (const t of P.things) { if (t.have > t.cost) bad('overbuilt', t.kind); for (const k in t.got) if (t.got[k] > (t.need[k] || 0)) bad('got>need', t.kind + ' ' + k); if (t.food < 0) bad('food<0', t.kind); }
    for (const m of P.mice) { const a = m.act; if (a && a.thing && !a.thing.hidden && !P.things.includes(a.thing)) bad('act-on-removed', a.kind); if (m.held && !G.players.some(p => p.held && p.held.mouse === m)) bad('held-by-no-one', m.id); }
    for (const p of G.players) { if (p.held && p.held.thing && !P.things.includes(p.held.thing)) bad('holding-removed', p.i); if (p.inside && !P.things.includes(p.inside)) bad('inside-removed', p.i); }
  }

  /* the debug panel: a bug button bottom left, big enough for fingers */
  const css = document.createElement('style');
  css.textContent = `#qa{position:fixed;left:10px;bottom:10px;z-index:60;font:14px system-ui;color:#2b1d14}
  #qa .bug{width:48px;height:48px;border-radius:24px;border:3px solid #6b4a2b;background:#fbf3df;font-size:24px}
  #qa .pan{display:none;margin-top:6px;background:rgba(251,243,223,.96);border:3px solid #6b4a2b;border-radius:14px;padding:8px;max-width:min(94vw,440px)}
  #qa.open .pan{display:block} #qa button.b{min-width:44px;height:40px;margin:3px;border-radius:10px;border:2px solid #6b4a2b;background:#fff;font-size:15px}
  #qa button.on{background:#ffe08a} #qa select{height:40px;font-size:15px;margin:3px;max-width:100%} #qa .st{font:12px ui-monospace,monospace;white-space:pre-wrap;margin:4px}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'qa';
  root.innerHTML = `<button class="bug" type="button" aria-label="QA panel">🐞</button><div class="pan">
    <select class="sc">${Object.entries(SCENARIOS).map(([k, s]) => `<option value="${k}" ${k === name ? 'selected' : ''}>${k}: ${s.about}</option>`).join('')}</select><br>
    <button class="b" data-a="pause">⏸</button><button class="b" data-a="step">+1</button><button class="b" data-a="step60">+60</button>
    <button class="b" data-a="s1">1×</button><button class="b" data-a="s4">4×</button><button class="b" data-a="s16">16×</button><br>
    <button class="b" data-a="boxes">boxes</button><button class="b" data-a="night">night</button><button class="b" data-a="day">day</button><button class="b" data-a="weather">weather</button><br>
    <button class="b" data-a="mats">+materials</button><button class="b" data-a="mouse">+mouse</button><button class="b" data-a="bot">P2 masher</button><button class="b" data-a="copy">copy state</button>
    <div class="st"></div></div>`;
  document.body.appendChild(root);
  const $ = s => root.querySelector(s), st = $('.st');
  $('.bug').addEventListener('click', () => root.classList.toggle('open'));
  $('.sc').addEventListener('change', e => {
    const u = new URLSearchParams(params); u.set('scenario', e.target.value);
    if (viaUrl) { u.set('qa', ''); location.search = u.toString().replace('qa=&', 'qa&').replace(/qa=$/, 'qa'); return; }
    try { sessionStorage.setItem(KEY, u.toString()); } catch (err) {}
    location.reload();
  });
  const act = {
    pause: () => { G.paused = !G.paused; }, step: () => QA.advance(1), step60: () => QA.advance(60),
    s1: () => { G.speed = 1; }, s4: () => { G.speed = 4; }, s16: () => { G.speed = 16; },
    boxes: () => { ov.visible = !ov.visible; }, night: () => toHour(P, 21.5), day: () => toHour(P, 8),
    weather: () => { const w = ['sun', 'dry', 'rain']; P.weather = w[(w.indexOf(P.weather) + 1) % 3]; },
    mats: () => fill(P, 20), mouse: () => { const p = G.players[0] ? G.players[0].pos : { x: 0, z: 0 }; P.addMouse(new THREE.Vector3(p.x, 0, p.z + 1), { job: 'build', born: -9 }); },
    bot: () => QA.persona(1, bots[1] ? null : 'masher'), copy: () => { const s = JSON.stringify(QA.state()); try { navigator.clipboard.writeText(s); } catch (e) {} console.log(s); },
  };
  root.querySelectorAll('button.b').forEach(b => b.addEventListener('click', () => { act[b.dataset.a](); refresh(); }));
  function refresh() {
    $('[data-a=pause]').textContent = G.paused ? '▶' : '⏸';
    for (const k of [1, 4, 16]) $(`[data-a=s${k}]`).classList.toggle('on', G.speed === k);
    $('[data-a=boxes]').classList.toggle('on', ov.visible); $('[data-a=bot]').classList.toggle('on', !!bots[1]);
    st.textContent = `${name} seed ${SEED} step ${G.steps} ${P.hour().toFixed(1)}h ${P.weather}  mats ${P.MATS.map(k => k[0] + P.stock[k]).join(' ')}  mice ${P.mice.length}  problems ${violations.length}`;
  }
  G.onFrame(() => { if (ov.visible) drawBoxes(); if (G.steps % 30 === 0) refresh(); });
  G.onPausedFrame = () => { if (ov.visible) drawBoxes(); refresh(); };

  /* start: bots join if asked; the scenario runs as play begins */
  const onStart0 = G.onStart;
  G.onStart = () => { if (onStart0) onStart0(); sc.run(P, QA); refresh(); };
  const nb = +(params.get('bots') || 0);

  const QA = window.QA = {
    P, G, scenarios: SCENARIOS, name, seed: SEED, violations, log,
    // time
    pause(on = true) { G.paused = on; }, speed(n) { G.speed = n; },
    advance(n = 1) { G.advance(n); refresh(); return G.steps; },
    fast(seconds) { const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) G.step(1 / 60); },   // run without drawing
    hour(h) { toHour(P, h); },
    // players
    join(n = 2) { for (let i = 0; i < n; i++) input.joinBot(i); },
    begin() { G.begin(); },
    cursor(i, x, z) { const p = G.players[i]; if (p) { p.pos.set(x, 0, z); p.vel.set(0, 0, 0); } },
    stick(i, mx, mz) { input.bot[i].mx = mx; input.bot[i].mz = mz; },
    press(i, btn, steps = 3) { holds.push({ i, btn, n: steps }); },
    persona(i, kind) { bots[i] = kind ? { fn: PERSONAS[kind], st: { t: 0 } } : null; if (!kind) PERSONAS.idle(input.bot[i]); },
    // looking
    boxes(on = true) { ov.visible = on; if (on) drawBoxes(); },
    // recording the players' input each step, and playing it back through the scripted players
    record() { rec = { seed: SEED, scenario: name, frames: [] }; }, stopRecord() { const r = rec; rec = null; return r; },
    replay(r) { replay = { frames: r.frames, k: 0 }; },
    state() {
      const v = p => [+p.x.toFixed(2), +p.z.toFixed(2)];
      return { scenario: name, seed: SEED, step: G.steps, hour: +P.hour().toFixed(2), weather: P.weather, stock: { ...P.stock },
        players: G.players.map(p => ({ at: v(p.pos), inside: p.inside ? P.things.indexOf(p.inside) : null, held: p.held ? (p.held.decor ? p.held.decor.type : p.held.thing ? p.held.thing.kind : 'mouse') : null })),
        mice: P.mice.map(m => ({ id: m.id, age: m.age, at: v(m.pos), act: m.act && m.act.kind, phase: m.act && m.act.phase, mood: +m.mood.toFixed(2) })),
        things: P.things.filter(t => !t.hidden).map(t => ({ kind: t.kind, style: t.style, at: v(t.pos), built: t.built, have: t.have, cost: t.cost, decor: t.decor ? t.decor.map(d => [d.type, +d.x.toFixed(2), +d.z.toFixed(2), d.built]) : undefined })),
        problems: violations.length };
    },
  };
  if (sc.before) sc.before(P, QA);
  if (nb) { QA.join(nb); G.begin(); }
  refresh();
  return QA;
}
