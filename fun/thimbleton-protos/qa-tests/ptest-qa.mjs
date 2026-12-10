// QA mode in node: scenarios, scripted players, two players at once, and edge cases
globalThis.location = { search: '?qa&bots=2&seed=3' };
const { load, ok, done } = await import('./ptest-common.mjs');
const P = await load(process.env.LIFE || 'life3d.html'); const QA = window.QA, G = P.G, [A, B] = G.players;
const is3d = !!P.art.room;
const step = n => { for (let i = 0; i < n; i++) G.step(1 / 60); };
const tap = (i, btn) => { QA.press(i, btn, 3); step(5); };
const hold = (i, btn, s) => { QA.press(i, btn, Math.round(s * 60)); step(Math.round(s * 60) + 3); };
ok(QA && G.started && G.players.length === 2, 'QA mode starts two scripted players');
ok(Object.keys(QA.scenarios).length >= 8, 'there are scenarios to load');
const st = QA.state(); ok(st.mice.length === 4 && st.seed === 3, 'state() describes the world');

// two players grab the same mouse in the same step
const m = P.mice.find(q => !P.houseAt(q.pos)) || P.mice[0]; if (P.houseAt(m.pos)) m.pos.set(2, 0, 2);
P.G.step(1 / 60);
for (const p of G.players) { p.pos.set(m.pos.x, 0, m.pos.z + .3); p.vel.set(0, 0, 0); }
QA.press(0, 'a', 3); QA.press(1, 'a', 3); step(5);
ok(G.players.filter(p => p.held && p.held.mouse === m).length === 1 && m.held, 'two players pressing A on one mouse: one of them picks it up');
const holder = G.players.find(p => p.held && p.held.mouse === m);
tap(holder.i, 'a'); ok(!m.held && !holder.held, 'and puts it down again');

// the larder can't be binned by mashing B; holding B does it
const L = P.things.find(t => t.kind === 'larder' && t.built);
A.pos.set(L.pos.x, 0, L.pos.z + .2); tap(0, 'a');
ok(L.held === A, 'A picks up the larder');
tap(0, 'b'); tap(0, 'b'); tap(0, 'b');
ok(P.things.includes(L) && L.held === A, 'tapping B does not throw a built larder away');
hold(0, 'b', P.T.binHold + .2);
ok(!P.things.includes(L), 'holding B throws it away');
const L2 = P.addThing('larder', new G.THREE.Vector3(1, 0, -4), true); L2.food = 6; P.sync(L2);

// a plan can't go on top of something
A.pos.set(L2.pos.x, 0, L2.pos.z + 2.8); A.pal = P.PALETTE.indexOf('house'); step(2); const n0 = P.things.length; tap(0, 'a');
ok(P.things.length === n0 && !A.held, 'no house plan on top of the larder');
A.pos.set(-8, 0, 6); A.pal = P.PALETTE.indexOf('plot'); tap(0, 'a');
const plan = P.things[P.things.length - 1];
ok(plan.kind === 'plot' && !plan.built, 'a plan goes down on open ground');
// carry the plan onto the larder: it won't drop there
tap(0, 'a'); ok(plan.held === A, 'A picks the plan up');
A.pos.set(L2.pos.x, 0, L2.pos.z + .2); step(2); tap(0, 'a');
ok(plan.held === A, 'it will not drop onto the larder');
A.pos.set(-8, 0, 6); step(2); tap(0, 'a'); ok(!plan.held, 'it drops on open ground');

// delete a plan while mice bring things to it
for (const k of P.MATS) P.stock[k] = 6; P.markStock();
step(60 * 8);
const carrying = P.mice.filter(q => q.act && q.act.bp === plan).length, stock0 = { ...P.stock }, got0 = { ...plan.got };
A.pos.set(plan.pos.x, 0, plan.pos.z + .2); step(2); tap(0, 'a'); tap(0, 'b');
step(10);
ok(!P.things.includes(plan), 'a plan being built can be thrown away (' + carrying + ' mice were working on it)');
ok(P.mice.every(q => !q.act || (q.act.bp !== plan && q.act.thing !== plan)), 'no mouse keeps working on it');
ok(P.MATS.every(k => P.stock[k] >= 0 && P.claim[k] >= 0), 'the store and claims stay sane');

if (is3d) {
  // a home still being built can't be stepped into; A picks the plan up instead
  const hp = P.addThing('house', new G.THREE.Vector3(10, 0, 8), false, { style: 'pumpkin' });
  B.pos.set(hp.pos.x, 0, hp.pos.z + .3); step(2); tap(1, 'a');
  ok(!B.inside, 'A at a home under construction does not step inside');
  if (B.held) { B.pos.set(10, 0, 8); tap(1, 'a'); }
  // both players inside one home grab the same piece at once
  const h = P.things.find(t => t.kind === 'house' && t.built);
  B.pos.set(h.pos.x, 0, h.pos.z + 3); step(2); A.pos.set(h.pos.x, 0, h.pos.z + 3);
  P.enter(A, h); P.enter(B, h); step(2);
  const tb = h.decor.find(d => d.type === 'table');
  const tp = P.decorPos(tb); for (const p of [A, B]) p.pos.set(tp.x, 0, tp.z); step(1);
  QA.press(0, 'a', 3); QA.press(1, 'a', 3); step(5);
  ok(tb.held && [A, B].filter(p => p.held && p.held.decor === tb).length === 1, 'two players grabbing one table: one gets it');
  const who = [A, B].find(p => p.held && p.held.decor === tb), other = who === A ? B : A;
  // drop it onto a bed: refused
  const bed = h.decor.find(d => d.type === 'bed' && !d.held), bp = P.decorPos(bed);
  who.pos.set(bp.x, 0, bp.z); step(2); tap(who.i, 'a');
  ok(tb.held === who, 'a table will not drop on top of a bed');
  // somewhere open
  who.pos.set(h.pos.x + .1, 0, h.pos.z + 1.8); step(2); tap(who.i, 'a');
  ok(!tb.held, 'it drops in an open spot');
  // a new piece on top of another is refused
  const nd = h.decor.length; other.dpal = P.DECOR_LIST.indexOf('dresser'); other.pos.set(bp.x, 0, bp.z); step(2); tap(other.i, 'a');
  ok(h.decor.length === nd, 'no new dresser on top of the bed');
  // pick up a bed with a mouse asleep in it
  QA.hour(22); step(60 * 20);
  const sleeper = P.mice.find(q => q.act && q.act.kind === 'sleep' && q.act.phase === 'use' && q.act.thing && q.act.thing.item && q.act.thing.item.house === h);
  if (sleeper) {
    const sb = sleeper.act.thing.item, sp = P.decorPos(sb); who.pos.set(sp.x, 0, sp.z); step(2); tap(who.i, 'a');
    ok(sb.held === who && !(sleeper.act && sleeper.act.phase === 'use' && sleeper.act.thing && sleeper.act.thing.item === sb), 'picking up a bed wakes the mouse in it');
    const inBox = P.obstacles(h).some(o => P.pushOut(sleeper.pos.x, sleeper.pos.z, o, .1));
    ok(!inBox, 'and it stands clear of the furniture');
    tap(who.i, 'b'); ok(!h.decor.includes(sb), 'B throws the bed away');
    step(60 * 30); ok(P.mice.every(q => Number.isFinite(q.pos.x)), 'everyone is still somewhere');
  } else ok(false, 'a mouse was asleep in this home');
  P.leave(A); P.leave(B);
}
// looking into homes: resting the cursor over a home's floor steps in, pushing at the edge steps out; each half fades its own view
if (is3d) {
  QA.persona(0, 'idle'); QA.persona(1, 'idle');
  const h = P.things.filter(t => t.kind === 'house' && t.built)[1], r = P.roomOf(h).r;
  A.pos.set(h.pos.x, 0, h.pos.z + r + 1.2); B.pos.set(h.pos.x, 0, h.pos.z + 12); step(30);
  ok(h.see && h.see[0].amt > .9 && h.see[1].amt < .1, "player 1's cursor at the door: their half sees in, the other half doesn't");
  ok(!A.inside, 'standing by the door does not step in');
  A.pos.set(h.pos.x + .3, 0, h.pos.z + .2); step(Math.round(60 * (P.T.walkIn + 1)));
  ok(A.inside === h, 'resting over the floor steps inside');
  ok(h.see[0].amt >= 1, 'and that half has the front out of the way');
  QA.persona(0, null); QA.stick(0, 0, 1); step(Math.round(60 * (P.T.walkOut + 1.5))); QA.stick(0, 0, 0);
  ok(!A.inside, 'pushing out past the edge steps back out');
  step(60); ok(!A.inside, 'and does not step straight back in');
  A.pos.set(h.pos.x + 30, 0, h.pos.z + 12); step(60);
  ok(h.see[0].amt < .05, 'walking away makes the home whole again');
}
ok(QA.violations.filter(v => v.kind === 'nan').length === 0, 'no mouse lost its position');
// recording and replay give the same run
done();
