import { load, ok, secs, press, done, twoPlayers } from './ptest-common.mjs';
const P = await load(process.env.LIFE || 'life3d.html');
const { G, mice, things, stock, sources, DECOR_LIST } = P;
const c = await twoPlayers(P);
const [P0, P1] = G.players;
const put = (p, x, z) => { p.pos.set(x, 0, z); p.vel.set(0, 0, 0); };
const until = (f, s) => { let n = 0; while (!f() && n++ < s * 60) tick(1); return f(); };
put(P1, 14, 12);
const homes = things.filter(t => t.kind === 'house');
ok(homes.length === 2 && homes[0].style !== homes[1].style, 'two homes of different styles to start');
ok(homes.every(h => h.decor.length >= 6 && h.decor.every(d => d.built)), 'each home starts furnished');
ok(sources.length === 4 && sources.every(s => s.g), 'four places to gather materials, each drawn');
ok(P.store.g && P.art.room, 'a store shed, and homes you can step into');
// gathering: shake a source with A
put(P0, sources[3].pos.x, sources[3].pos.z + .6); tick(2);
const pet0 = stock.petal; press(c.pad0, c.A0); tick(2);
ok(stock.petal === pet0 + 1, 'A by the petal patch shakes a petal into the store');
// mice gather when the store runs low
for (const k of P.MATS) stock[k] = 0;
const base = { ...stock }; let gathered = false;
until(() => (gathered = P.MATS.some(k => stock[k] > base[k])), 60);
ok(gathered, 'mice gather materials into the store on their own');
// plan a teapot house; it waits for materials then is built
for (const k of P.MATS) stock[k] = 6;
put(P0, 9, 9); tick(2);
P0.pal = P.PALETTE.indexOf('teapot'); press(c.pad0, c.A0);
const tp = things[things.length - 1];
ok(tp.kind === 'house' && tp.style === 'teapot' && !tp.built, 'A plans a teapot house');
put(P0, 14, 12);
ok(until(() => tp.built, 120), 'the mice build the teapot house');
ok(tp.fades && tp.fades[0].parts.length === 2 && tp.fades[0].parts.every(o => o.layers.mask === 1 << 4) && tp.fades[1].parts.every(o => o.layers.mask === 1 << 3),
  'its roof and front come in one copy per view, so each half can see in on its own');
// go inside
const h = homes[0];
put(P0, h.pos.x, h.pos.z + P.art.room(h).r + .5); tick(2);
press(c.pad0, c.A0); tick(2);
ok(P0.inside === h, 'A at a home\'s door steps inside');
ok(P0.speedK < 1, 'inside, the cursor moves gently');
// pick an empty spot and place a rug
for (const k of P.MATS) stock[k] = 10;
put(P0, h.pos.x + 1.3, h.pos.z + 1.2); tick(2);
P0.dpal = DECOR_LIST.indexOf('rug'); P0.held = null;
const nd = h.decor.length, thread0 = stock.thread;
// clear anything right here so A places, not picks up
for (const d of [...h.decor]) if (Math.hypot(P.decorPos(d).x - P0.pos.x, P.decorPos(d).z - P0.pos.z) < 1.2) P.removeDecor(d);
const nd2 = h.decor.length;
press(c.pad0, c.A0); tick(2);
const rug = h.decor[h.decor.length - 1];
ok(h.decor.length === nd2 + 1 && rug.type === 'rug' && rug.built, 'A places a rug, made straight from the store');
ok(rug.g && rug.g.parent === h.g, 'the rug is drawn inside the home');
// pick it up, move, turn, recolour, drop
press(c.pad0, c.A0); tick(1);
ok(P0.held && P0.held.decor === rug, 'A picks the rug up again');
const r0 = rug.rot, t0 = rug.tint;
press(c.pad0, c.X0); tick(1);
ok(Math.abs(rug.rot - r0 - Math.PI / 4) < 1e-6, 'X turns it');
press(c.pad0, c.Y0); tick(1);
ok(rug.tint === (t0 + 1) % P.TINTS.length, 'Y changes its colour');
const x0 = rug.x; put(P0, h.pos.x - 1, h.pos.z + .5); tick(2);
ok(Math.abs(rug.x - x0) > 1, 'it follows the cursor');
press(c.pad0, c.A0); tick(1);
ok(!P0.held && !rug.held, 'A puts it down');
// wall things snap to the wall
P0.dpal = DECOR_LIST.indexOf('picture'); put(P0, h.pos.x, h.pos.z - 1.6); tick(2);
for (const d of [...h.decor]) if (Math.hypot(P.decorPos(d).x - P0.pos.x, P.decorPos(d).z - P0.pos.z) < 1) P.removeDecor(d);
press(c.pad0, c.A0); tick(1);
const pic = h.decor[h.decor.length - 1];
ok(pic.type === 'picture' && Math.abs(Math.hypot(pic.x, pic.z) - (P.art.room(h).r - .1)) < .01, 'a picture hangs on the wall');
// not enough materials: it waits as an outline, then gets made
for (const k of P.MATS) stock[k] = 0;
P0.dpal = DECOR_LIST.indexOf('chair'); put(P0, h.pos.x + .4, h.pos.z + 1.6); tick(2);
for (const d of [...h.decor]) if (Math.hypot(P.decorPos(d).x - P0.pos.x, P.decorPos(d).z - P0.pos.z) < 1) P.removeDecor(d);
for (const k of P.MATS) stock[k] = 0;   // a mouse may have just brought something in
press(c.pad0, c.A0); tick(1);
const ch = h.decor[h.decor.length - 1];
ok(ch.type === 'chair' && !ch.built, 'with an empty store the chair waits as an outline');
ok(until(() => ch.built, 90), 'once the mice gather enough, the chair is made');
// remove with B while holding, refunds
put(P0, P.decorPos(ch).x, P.decorPos(ch).z); tick(2);
press(c.pad0, c.A0); tick(1);
const tw = stock.twig;
ok(P0.held && P0.held.decor === ch, 'A picks the chair up');
press(c.pad0, c.B0); tick(1);
ok(!h.decor.includes(ch) && stock.twig >= Math.min(20, tw + 1) && !ch.g, 'B throws it away and the twig goes back to the store');
press(c.pad0, c.B0); tick(2);
ok(!P0.inside, 'B again steps back outside');
// mice sleep in the beds indoors
P.clock = P.T.dayLength * (22 / 24) + 1; tick(2);
let indoor = false;
until(() => (indoor = mice.some(m => m.act?.kind === 'sleep' && m.act.phase === 'use' && m.act.thing?.inside)), 90);
ok(indoor, 'at night a mouse sleeps in a bed inside a home');
secs(10);
ok(mice.every(m => Number.isFinite(m.pos.x)), 'everything still sane');
done();
