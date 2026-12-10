import fs from 'node:fs';
import './env.mjs';
export const REPO = new URL('../../../', import.meta.url).pathname.replace(/\/$/, '');
export async function load(page) {
  const src = fs.readFileSync(REPO + '/fun/thimbleton-protos/' + page, 'utf8').match(/<script type="module">([\s\S]*?)<\/script>/)[1]
    .replaceAll("'./", `'${REPO}/fun/thimbleton-protos/`);
  const f = new URL('./p-' + page.replace('.html', '.mjs'), import.meta.url);
  fs.writeFileSync(f, src);
  await import(f.href);
  return window.__proto;
}
let fails = 0, passes = 0;
export const ok = (c, msg) => { if (c) { passes++; console.log('  ok  ', msg); } else { fails++; console.log('  FAIL', msg); } };
export const secs = s => tick(Math.round(s * 60));
export const press = (pad, b) => { pad.buttons[b].pressed = true; tick(2); pad.buttons[b].pressed = false; tick(1); };
export const done = () => { console.log(`\n${passes} passed, ${fails} failed`); process.exit(fails ? 1 : 0); };
export async function twoPlayers(P) {
  const pad0 = makePad(0, 'Pro Controller (STANDARD GAMEPAD Vendor: 057e)'); // A = 1
  const pad1 = makePad(1, 'Xbox Wireless Controller');                       // A = 0
  tick(2); press(pad0, 1); press(pad1, 0);
  ok(P.G.input.slots[0] && P.G.input.slots[1], 'two controllers join');
  ok(!P.G.started, 'joining does not start yet');
  press(pad0, 1);
  ok(P.G.started && P.G.players.length === 2, 'A again starts with both players');
  return { pad0, pad1, A0: 1, B0: 0, X0: 3, Y0: 2, A1: 0, B1: 1, X1: 2, Y1: 3 };
}
