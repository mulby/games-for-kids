// persona runs through QA mode in node: node --import ./register.mjs persona.mjs <persona> <seed> <days>
const [persona = 'masher', seed = '1', days = '3', scenario = 'start'] = process.argv.slice(2);
globalThis.location = { search: `?qa&bots=2&seed=${seed}&scenario=${scenario}` };
const { load } = await import('./ptest-common.mjs');
const P = await load(process.env.LIFE || 'life3d.html');
const QA = window.QA; const { G } = P;
const problems = [];
const bad = (k, x) => { if (problems.filter(p => p.k === k).length < 4) problems.push({ k, step: G.steps, day: +(P.dayF()).toFixed(2), ...x }); };
let inFrames = 0, awakeFrames = 0; const inWhy = {};
function invariants() {
  for (const m of P.mice) { const a = m.act; if (m.held || m.age === 'baby' || (a && a.kind === 'sleep' && a.phase === 'use')) continue; const h = P.houseAt(m.pos); if (!h) continue; awakeFrames++;
    const allow = a && a.thing && a.thing.item;
    for (const o of P.obstacles(h)) { if (o.item === allow) continue; const rx = m.pos.x - o.x, rz = m.pos.z - o.z, lx = rx * o.c - rz * o.s, lz = rx * o.s + rz * o.c; if (Math.abs(lx) < o.hx + .1 && Math.abs(lz) < o.hz + .1) { inFrames++; const k = (a ? a.kind + '/' + a.phase : '-') + (m.nav && m.nav.out ? ' squeeze' : ''); inWhy[k] = (inWhy[k] || 0) + 1; break; } } }
  for (const k of P.MATS) { if (P.stock[k] < 0 || P.stock[k] > 20) bad('stock', { k2: k, v: P.stock[k] }); if (P.claim[k] < 0) bad('claim<0', { k2: k, v: P.claim[k] }); if (P.gathering[k] < 0) bad('gathering<0', { k2: k }); }
  for (const t of P.things) { if (t.have > t.cost + 1e-6) bad('overbuilt', { kind: t.kind }); for (const k in t.got) if (t.got[k] > (t.need[k] || 0)) bad('got>need', { kind: t.kind, k2: k }); if (t.food < 0) bad('food<0', {}); if (!Number.isFinite(t.pos.x)) bad('thing nan', {}); }
  for (const m of P.mice) {
    if (!Number.isFinite(m.pos.x) || !Number.isFinite(m.pos.z)) bad('mouse nan', { id: m.id });
    const a = m.act; if (a && a.thing && !a.thing.hidden && !P.things.includes(a.thing)) bad('act on removed thing', { id: m.id, act: a.kind });
    if (m.held && !G.players.some(p => p.held && p.held.mouse === m)) bad('held by no one', { id: m.id });
  }
  for (const p of G.players) { if (p.held && p.held.thing && !P.things.includes(p.held.thing)) bad('holding removed thing', { i: p.i }); if (p.inside && !P.things.includes(p.inside)) bad('inside removed house', { i: p.i }); }
}
if (persona !== 'idle') { QA.persona(0, persona); QA.persona(1, persona); }
let err = null; const t0 = Date.now(), stepsPerDay = P.T.dayLength * 60, N = Math.round(+days * stepsPerDay);
const acts = {}; const TR = +process.env.TR || 0, TM = +process.env.TM || 1;
const trace = () => { const m = P.mice[TM - 1], h = P.houseAt(m.pos); console.log('TR', G.steps, m.act && m.act.kind, m.act && m.act.phase, m.pos.x.toFixed(2), m.pos.z.toFixed(2), h ? JSON.stringify(P.obstacles(h).map(o => [o.item.type, +o.x.toFixed(2), +o.z.toFixed(2)])) : '', JSON.stringify(m.nav && {out: m.nav.out, esc: m.esc, pts: m.nav.pts.map(p => [+p.x.toFixed(2), +p.z.toFixed(2)]), partial: m.nav.pts.partial}), m.act && m.act.goal && [m.act.goal.x.toFixed(2), m.act.goal.z.toFixed(2)], JSON.stringify(m.act && m.act.path), G.players.map(p => p.pos.x.toFixed(1) + ',' + p.pos.z.toFixed(1) + (p.inside ? ' in' : '') + (p.held ? ' ' + Object.keys(p.held)[0] : '')).join(' | ')); };
try { for (let s = 0; s < N; s++) { G.step(1 / 60); if (TR && G.steps > TR - 6 && G.steps < TR + 2) trace(); if (s % 10 === 0) invariants(); if (s % 60 === 0) for (const m of P.mice) { const k = (m.held ? 'held' : m.act ? m.act.kind : '-'); acts[k] = (acts[k] || 0) + 1; } } } catch (e) { err = e; }
const st = QA.state();
if (process.env.STATS) { for (const m of P.mice) console.log('M', m.id, JSON.stringify(m.needs), m.act && m.act.kind, m.held ? 'HELD' : '', m.home && m.home.style); console.log('ACTS', JSON.stringify(acts)); console.log('THINGS', JSON.stringify(st.things.map(t => t.kind + (t.built ? '' : '?')))); }
console.log(JSON.stringify({ persona, seed, days, scenario, secs: (Date.now() - t0) / 1000, err: err && (err.message + ' ' + err.stack.split('\n')[1]),
  mice: st.mice.length, ages: st.mice.reduce((o, m) => (o[m.age] = (o[m.age] || 0) + 1, o), {}), houses: st.things.filter(t => t.kind === 'house').map(t => t.style + (t.built ? '' : '(plan ' + t.have + '/' + t.cost + ')')).join(' '),
  things: st.things.length, decor: st.things.reduce((n, t) => n + (t.decor ? t.decor.length : 0), 0), stock: st.stock, food: P.totalFood(), hearts: P.hearts,
  moods: st.mice.map(m => m.mood).join(','), inside: inFrames + '/' + awakeFrames, inWhy, violations: QA.violations.slice(0, 6), problems }));
process.exit(0);
