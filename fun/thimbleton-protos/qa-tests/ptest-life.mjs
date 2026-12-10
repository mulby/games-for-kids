import { load, ok as ok0, secs, press, done, twoPlayers } from './ptest-common.mjs';
const P = await load(process.env.LIFE || 'life.html');
const { G, mice, things, runs, life, BP } = P;
const c = await twoPlayers(P);
const [P0, P1] = G.players;
const dump = () => console.log('   ', P.hour().toFixed(1), P.weather, 'food', P.totalFood(), 'runs', runs.map(r => `${r.s.id}:${r.cast.map(q => q.id)}:${r.phase}${r.asking ? '?' + r.s.steps[r.i].need : ''}`).join(' '), '\n    things', things.filter(t => !t.built).map(t => `${t.kind}${t.have}/${t.incoming}/${t.prog.toFixed(1)}`).join(' '), '\n    mice', mice.map(q => `${q.id}${q.age[0]}${q.job?.[0]}:${q.act?.kind}/${q.act?.task || ''}/${q.act?.phase}/${q.run?.s.id || ''} ${q.pos.x.toFixed(0)},${q.pos.z.toFixed(0)} n${Object.values(q.needs).map(v => v.toFixed(1)).join(',')}`).join('\n         '));
const ok = (c, m) => { ok0(c, m); if (!c) dump(); };
const put = (p, x, z) => { p.pos.set(x, 0, z); p.vel.set(0, 0, 0); };
const until = (f, s) => { let n = 0; while (!f() && n++ < s * 60) tick(1); return f(); };
const park = () => { put(P0, 14, 12); put(P1, 13, 12); };
park();
ok(mice.length === 4, 'four mice to start');
// 1. the starting blueprint gets built from twigs
const bp = things.find(t => t.kind === 'plot' && !t.built);
ok(until(() => bp.have > 0, 20), 'a builder carries a twig to the plan');
ok(until(() => bp.built, 40), 'the plan is built within about a minute');
// 2. place a bed plan with A
put(P0, 12, 9); mice.forEach(q => { if (Math.hypot(q.pos.x - 12, q.pos.z - 9) < 3) q.pos.set(-12, 0, 6); }); tick(2);
P0.pal = P.PALETTE.indexOf('bed');
const n0 = things.length; press(c.pad0, c.A0);
const bed = things[things.length - 1];
ok(things.length === n0 + 1 && bed.kind === 'bed' && !bed.built, 'A plans a bed where the cursor is');
park();
ok(until(() => bed.built, 60), 'the mice build it');
// 3. farming: plant, grow, harvest into the larder
const f0 = P.totalFood();
ok(until(() => things.some(t => t.kind === 'plot' && t.built && t.grow >= 0 && t !== things.find(q => q.kind === 'plot')), 30), 'a farmer plants the new plot');
let prevF = P.totalFood(), added = 0;
until(() => { const f = P.totalFood(); if (f > prevF) added += f - prevF; prevF = f; return added > 0; }, 120);
ok(added > 0, 'a harvest goes into the larder');
// 4. needs: mice eat and chat
let ate = false, chatted = false;
until(() => { for (const m of mice) { if (m.act?.kind === 'eat' && m.act.phase === 'use') ate = true; if (m.act?.kind === 'chat' && m.act.phase === 'use') chatted = true; } return ate && chatted; }, 120);
ok(ate, 'mice go eat from the larder');
ok(chatted, 'mice chat with each other');
// 5. weather: day 2 is dry, plots dry and someone fetches water
P.clock = P.T.dayLength * (1 - 7 / 24) + 1; // day 2, ~0:00
tick(2);
ok(P.weather === 'dry', 'day 2 is a dry spell');
ok(until(() => P.isNight() === false, 60), 'morning comes');
const plotW = things.filter(t => t.kind === 'plot' && t.built);
plotW.forEach(p => { p.grow = .3; p.water = .1; });
let fetched = false;
until(() => (fetched = fetched || mice.some(m => m.act?.task === 'water' && m.act.stage === 'pour')), 60);
ok(fetched, 'on a dry day a farmer carries water to the plot');
// 6. rain fills barrels
const barrel = P.addThing('barrel', { x: -2, z: 6 }, true);
P.clock = P.T.dayLength * (2 - 7 / 24) + P.T.dayLength * 9 / 24; tick(2);
ok(P.weather === 'rain', 'day 3 rains');
secs(5);
ok(barrel.water > 1, 'rain fills the barrel');
ok(plotW.every(p => p.water === 1), 'rain waters the plots');
// 7. night: mice sleep
P.clock = P.T.dayLength * (2 - 7 / 24) + P.T.dayLength * 22 / 24; tick(2);
ok(P.isNight(), 'night falls');
ok(until(() => mice.filter(m => m.act?.kind === 'sleep' && m.act.phase === 'use').length >= 3, 40), 'mice go to bed at night');
P.clock = P.T.dayLength * (3 - 7 / 24) + P.T.dayLength * 8 / 24; tick(2);
// 8. select a mouse with B and send it somewhere
const m0 = mice.find(q => !q.run && !P.houseAt(q.pos)) || mice[0];   // a mouse indoors is reached from inside the home
if (P.houseAt(m0.pos)) { m0.pos.set(2, 0, 2); P.G.step(1 / 60); }
put(P0, m0.pos.x, m0.pos.z + .3); tick(1);
let m = P.target(P0)?.mouse;
const tg0 = P.target(P0);
ok(m, 'the cursor finds the mouse');
press(c.pad0, c.B0);
m = P0.sel || m;
ok(P0.sel && P0.sel.selRing.visible, 'B chooses the mouse');
if (P0.sel !== m) console.log('    sel', P0.sel?.id, 'm', m.id, 'tg', tg0?.mouse?.id, tg0?.thing?.kind, P.target(P0)?.mouse?.id, m.pos.x, m.pos.z, P0.pos.x, P0.pos.z, P1.sel?.id);
put(P0, 4, 10.5); tick(1); press(c.pad0, c.B0);
const mGoal = m;
ok(!P0.sel, 'B again tells it where to go');
ok(until(() => Math.hypot(m.pos.x - 4, m.pos.z - 10.5) < 1, 15), 'it walks there');
// 9. pick a mouse up and put it down
const m2 = mice[1]; put(P1, m2.pos.x, m2.pos.z + .3); tick(1);
press(c.pad1, c.A1);
ok(m2.held === P1, 'A picks a mouse up');
put(P1, 0, 10); secs(.3); press(c.pad1, c.A1);
ok(!m2.held && Math.hypot(m2.pos.x, m2.pos.z - 10) < .5, 'A puts it down somewhere new');
// 10. storylines: sweethearts -> wedding -> moving in -> baby
const clearRuns = () => runs.slice().forEach(r => { [...r.cast, ...r.guests].forEach(q => q.run = null); runs.splice(runs.indexOf(r), 1); });
clearRuns();
ok(mice.some(q => mice.some(o => o !== q && P.friend(q, o) > 25)), 'mice make friends on their own');
// from here make it predictable: nobody else pairs up
P.T.friendNear = 0; P.T.friendChat = 0;
mice.forEach(q => { q.partner = null; q.married = false; q.band.visible = false; mice.forEach(o => o !== q && P.addFriend(q, o, -100)); });
const morning = () => { P.clock = Math.ceil(P.dayF()) * P.T.dayLength - P.T.dayLength * 7 / 24 + P.T.dayLength * 8 / 24; secs(1); };
morning();
const [a, b] = [mice[0], mice[2]];   // they live in different houses
P.addFriend(a, b, 100);
const bench = P.addThing('bench', { x: 2, z: 9 }, true);
ok(until(() => runs.some(r => r.s.id === 'sweethearts'), 10), 'close friends start the sweethearts story');
ok(until(() => a.partner === b, 30), 'they become sweethearts on the bench');
ok(until(() => runs.some(r => r.s.id === 'wedding' && r.asking), 10), 'the wedding story asks for an arch');
const arch = P.addThing('arch', { x: 6, z: 9 });
ok(until(() => arch.built, 90), 'the mice build the arch');
ok(until(() => a.married && b.married, 40), 'and get married under it');
if (a.home !== b.home || !a.home) {
  ok(until(() => runs.some(r => r.s.id === 'moving-in'), 10), 'married mice who live apart want a house');
  const house = P.addThing('house', { x: -12, z: 4 }, true);
  ok(until(() => a.home === house && b.home === house, 40), 'they move in together');
} else ok(!runs.some(r => r.s.id === 'moving-in'), 'already living together, so no moving-in story');
ok(until(() => runs.some(r => r.s.id === 'baby'), 10), 'then they wish for a baby');
P.addThing('cradle', { x: a.home.pos.x + 2.5, z: a.home.pos.z + 3 }, true);
morning();
const nm = mice.length;
ok(until(() => mice.length === nm + 1, 30), 'a baby arrives');
const baby = mice[mice.length - 1];
ok(baby.age === 'baby' && baby.parents.includes(a), 'the baby knows its parents');
P.clock += P.T.dayLength * 1.1; secs(1);
ok(baby.age === 'kid', 'the baby grows into a kid');
P.clock += P.T.dayLength * 2.1; secs(1);
ok(baby.age === 'adult' && baby.job, 'and into a grown-up with a job');
// 11. the star spot: the cursor wanders onto it
P.clock = Math.ceil(P.dayF()) * P.T.dayLength - P.T.dayLength * 7 / 24 + P.T.dayLength * 10 / 24; secs(1);
put(P1, -11, 8.5); 
ok(until(() => runs.some(r => r.s.id === 'picnic'), 5), 'wandering onto the star starts the picnic story');
P.addThing('blanket', { x: -11, z: 7 }, true);
ok(until(() => !runs.some(r => r.s.id === 'picnic'), 60), 'the picnic happens on the blanket');
ok(!P.spots[0].g.visible, 'the star goes away after');
// 12. a wish: choose a mouse, pick the heart, choose another
const w1 = P.addMouse({ x: 4, z: 6 }), w2 = P.addMouse({ x: 7, z: 6 });
ok(w1 && w2, 'two single mice to wish for');
clearRuns();
put(P0, w1.pos.x, w1.pos.z + .3); tick(1); press(c.pad0, c.B0);
ok(P0.sel === w1, 'choose the first mouse');
P0.wish = P.WISHES.indexOf('heart'); 
put(P0, w2.pos.x, w2.pos.z + .3); tick(1); press(c.pad0, c.B0);
ok(runs.some(r => r.s.wish && r.cast.includes(w1) && r.cast.includes(w2)), 'B on a second mouse with the heart makes a wish story');
ok(until(() => w1.married && w1.partner === w2, 120), 'the wish comes true (they marry)');
// 13. trash a planned thing
put(P0, 12, -6); tick(1); P0.pal = P.PALETTE.indexOf('toy'); press(c.pad0, c.A0);
const toy = things[things.length - 1];
mice.forEach(q => { if (Math.hypot(q.pos.x - 12, q.pos.z + 6) < 3) { q.pos.set(-12, 0, 6); } }); tick(1);
press(c.pad0, c.A0); ok(toy.held === P0, 'A picks up a plan');
press(c.pad0, c.B0); ok(!things.includes(toy), 'B throws it away');
// 14. long run, no errors
secs(60);
ok(mice.every(q => Number.isFinite(q.pos.x) && Number.isFinite(q.mood)), 'a minute later everything is still sane');
done();
