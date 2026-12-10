import { load, ok, secs, press, done, twoPlayers } from './ptest-common.mjs';
const P = await load(process.env.LIFE || 'life.html');
const { G } = P;
ok(!G.view.halves(), 'one screen before anyone plays');
const c = await twoPlayers(P);
tick(2);
ok(G.view.halves(), 'two players: two halves side by side');
const [A, B] = G.players;
A.pos.set(-14, 0, -6); B.pos.set(12, 0, 8); secs(2);
const [c0, c1] = G.view.cams;
ok(Math.abs(c0.position.x - A.pos.x) < .5 && Math.abs(c1.position.x - B.pos.x) < .5, 'each half follows its own cursor');
ok(Math.abs(c0.aspect - (innerWidth / 2) / innerHeight) < 1e-6, 'each camera is shaped for half the screen');
G.R.renders = 0; G.R.targets.length = 0; tick(1);
ok(G.R.renders === 2 && G.R.targets.every(t => t === 'screen'), 'both halves drawn straight to the screen');
const ov = document.getElementById('ov');
ok(ov.classList.contains('halves') && ov.querySelector('.divider'), 'a divider sits between the halves');
// a mouse near player 1 has its bubble showing in the left half only
const m = P.mice[0]; m.pos.set(A.pos.x + 1, 0, A.pos.z); m.held = null;
G.bubble('test', m.g, '<b>x</b>'); tick(1);
const halves = ov.querySelectorAll('.ovh');
const shown = [...halves].map(h => [...h.querySelectorAll('.bub')].filter(e => e.innerHTML === '<b>x</b>').map(e => e.style.opacity));
ok(shown[0]?.[0] === '1' && shown[1]?.[0] === '0', 'a bubble shows in the half that can see it');
// bring both players together: both halves show it
B.pos.set(A.pos.x + 2, 0, A.pos.z + 1); secs(2); m.pos.set(A.pos.x + 1, 0, A.pos.z); tick(2);
const shown2 = [...halves].map(h => [...h.querySelectorAll('.bub')].filter(e => e.innerHTML === '<b>x</b>').map(e => e.style.opacity));
ok(shown2[0]?.[0] === '1' && shown2[1]?.[0] === '1', 'when both can see it, both halves show the bubble');
done();
