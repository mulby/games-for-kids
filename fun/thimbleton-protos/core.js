// Shared greybox base for the Thimbleton mechanic prototypes.
//
// Plain shapes only. Two players, each a capsule with a head, in red and blue. One screen while they
// are close, a dynamic split once they wander apart. Controllers, the keyboard or touch.
// Juice lives here too: synth sounds, pops of confetti, ripples, floating icons, picture bubbles,
// squash and stretch, controller rumble. Each prototype page passes its own tunables, which a small
// gear button lets a grown-up change while playing (saved on this device).
import * as THREE from 'three';
export { THREE };
const V = THREE.Vector3;

export const COLORS = ['#e5484d', '#3d7bd6'];
export const rand = (a, b) => a + Math.random() * (b - a);
export const pickOne = a => a[Math.floor(Math.random() * a.length)];
export const clamp = THREE.MathUtils.clamp;

/* ---------------------------------------------------------------- sound */
let actx = null, out = null, noiseBuf = null;
function audio() {
  if (actx) return actx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { actx = new AC(); out = actx.createGain(); out.gain.value = .55; out.connect(actx.destination); } catch (e) { actx = null; }
  return actx;
}
export function unlockAudio() {
  const c = audio(); if (!c) return;
  if (c.state !== 'running') c.resume().catch(() => {});
  // iPad: a silent blip inside the tap is what really wakes the speaker
  try { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {}
}
const jit = (f, j = .05) => f * (1 + (Math.random() * 2 - 1) * j);
function tone(f, { to = null, t = .15, type = 'sine', vol = .25, at = 0, attack = .006 } = {}) {
  const c = audio(); if (!c || c.state !== 'running') return;
  const s = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s);
  if (to) o.frequency.exponentialRampToValueAtTime(to, s + t);
  g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + attack); g.gain.exponentialRampToValueAtTime(.0001, s + t);
  o.connect(g); g.connect(out); o.start(s); o.stop(s + t + .05);
}
function hiss({ t = .25, vol = .2, f = 1500, to = null, q = .8, at = 0, type = 'lowpass' } = {}) {
  const c = audio(); if (!c || c.state !== 'running') return;
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.currentTime + at, src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f, s); if (to) fl.frequency.exponentialRampToValueAtTime(to, s + t); fl.Q.value = q;
  g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.0001, s + t);
  src.connect(fl); fl.connect(g); g.connect(out); src.start(s); src.stop(s + t + .05);
}
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
export const sound = {
  step: () => hiss({ t: .05, vol: .035, f: 900 }),
  join: () => { tone(660, { t: .1, type: 'triangle', vol: .2 }); tone(990, { t: .2, type: 'triangle', vol: .2, at: .08 }); },
  pick: () => tone(jit(520), { to: 900, t: .12, type: 'triangle', vol: .22 }),
  drop: () => tone(jit(440), { to: 220, t: .14, type: 'triangle', vol: .18 }),
  pop: () => tone(jit(700), { to: 1500, t: .08, vol: .2 }),
  place: () => { tone(jit(190), { to: 90, t: .13, vol: .4 }); hiss({ t: .06, vol: .08, f: 2500 }); },
  turn: () => tone(jit(660), { t: .05, type: 'square', vol: .05 }),
  ding: (n = 0) => { const f = SCALE[n % SCALE.length] * 2; tone(f, { t: .5, vol: .17 }); tone(f * 2, { t: .25, vol: .04 }); },
  coin: () => { tone(988, { t: .08, type: 'square', vol: .07 }); tone(1319, { t: .32, type: 'square', vol: .07, at: .08 }); },
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { t: i === 3 ? .7 : .14, type: 'triangle', vol: .2, at: i * .1 })),
  hop: () => tone(jit(300), { to: 620, t: .12, vol: .15 }),
  hm: () => { tone(260, { to: 235, t: .16, type: 'triangle', vol: .11 }); tone(235, { to: 205, t: .2, type: 'triangle', vol: .11, at: .18 }); },
  whoosh: () => hiss({ t: .3, vol: .12, f: 400, to: 3000, type: 'bandpass', q: 1.5 }),
  shake: () => hiss({ t: .35, vol: .16, f: 1800, q: .5 }),
  plip: () => { tone(jit(900), { to: 420, t: .1, vol: .12 }); hiss({ t: .12, vol: .06, f: 3000 }); },
  nibble: () => tone(jit(1300), { to: 800, t: .05, vol: .13 }),
  plunk: () => { tone(220, { to: 80, t: .25, vol: .42 }); hiss({ t: .45, vol: .26, f: 2600, to: 400 }); },
  splash: () => { hiss({ t: .5, vol: .3, f: 4000, to: 600 }); tone(520, { to: 150, t: .2, vol: .14 }); },
  bloop: () => tone(jit(420), { to: 190, t: .22, vol: .14 }),
  bell: () => [0, .28].forEach(at => { tone(1319, { t: .7, vol: .11, at }); tone(1047, { t: .7, vol: .09, at: at + .13 }); }),
  heart: (n = 0) => { const f = SCALE[n % SCALE.length] * 1.5; tone(f, { t: .25, type: 'triangle', vol: .14 }); tone(f * 1.5, { t: .35, type: 'triangle', vol: .1, at: .07 }); },
};

/* ---------------------------------------------------------------- picture icons (no words needed) */
// Simple SVGs for picture bubbles and the counters at the top.
export function icon(shape, color = '#888', size = 44) {
  const s = `width="${size}" height="${size}" viewBox="0 0 40 40"`, st = `fill="${color}" stroke="rgba(0,0,0,.35)" stroke-width="2"`;
  switch (shape) {
    case 'ball': return `<svg ${s}><circle cx="20" cy="20" r="14" ${st}/><circle cx="15" cy="15" r="4" fill="#fff" opacity=".5"/></svg>`;
    case 'cube': return `<svg ${s}><rect x="7" y="7" width="26" height="26" rx="3" ${st}/></svg>`;
    case 'cone': return `<svg ${s}><path d="M20 5 L35 34 L5 34 Z" ${st} stroke-linejoin="round"/></svg>`;
    case 'can': return `<svg ${s}><rect x="11" y="4" width="18" height="32" rx="7" ${st}/></svg>`;
    case 'flat': return `<svg ${s}><rect x="3" y="15" width="34" height="10" rx="4" ${st}/></svg>`;
    case 'ring': return `<svg ${s}><circle cx="20" cy="20" r="12" fill="none" stroke="${color}" stroke-width="8"/></svg>`;
    case 'star': return `<svg ${s}><path d="M20 3 L25 15 L38 15 L27.5 23 L31.5 36 L20 28 L8.5 36 L12.5 23 L2 15 L15 15 Z" ${st} stroke-linejoin="round"/></svg>`;
    case 'heart': return `<svg ${s}><path d="M20 35 C 6 25 3 17 7 11 C 11 5 18 7 20 12 C 22 7 29 5 33 11 C 37 17 34 25 20 35 Z" ${st}/></svg>`;
    case 'fish': return `<svg ${s}><path d="M4 20 C 10 9 24 9 30 20 C 24 31 10 31 4 20 Z" ${st}/><path d="M29 20 L38 12 L38 28 Z" ${st}/><circle cx="11" cy="18" r="2" fill="#222"/></svg>`;
    case 'box': return `<svg ${s}><rect x="6" y="14" width="28" height="20" rx="2" ${st}/><rect x="4" y="9" width="32" height="7" rx="2" ${st}/><rect x="17" y="9" width="6" height="25" fill="#e5484d"/></svg>`;
    case 'swatch': return `<svg ${s}><path d="M8 26 C 4 16 12 5 22 6 C 33 7 37 17 32 26 C 28 34 12 35 8 26 Z" ${st}/></svg>`;
    case 'door': return `<svg ${s}><rect x="10" y="4" width="20" height="32" rx="3" ${st}/><circle cx="25" cy="21" r="2" fill="#222"/></svg>`;
    default: return `<svg ${s}><circle cx="20" cy="20" r="12" ${st}/></svg>`;
  }
}

/* ---------------------------------------------------------------- tunables */
// Each prototype keeps its numbers in one object at the top. A small gear in the corner changes them.
export function tunables(key, defaults) {
  let saved = {};
  // QA mode runs with the defaults, so a scenario plays the same on every device
  if (!globalThis.QA_DEFAULTS) try { saved = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) {}
  const T = { ...defaults };
  for (const k in defaults) if (k in saved && typeof saved[k] === typeof defaults[k]) T[k] = saved[k];
  Object.defineProperty(T, '_meta', { value: { key, defaults } });
  return T;
}
function tunePanel(T, root) {
  const { key, defaults } = T._meta;
  const gear = el('button', 'gear', '⚙'); gear.type = 'button'; gear.setAttribute('aria-label', 'Tuning');
  const panel = el('div', 'tune');
  const save = () => { try { localStorage.setItem(key, JSON.stringify(T)); } catch (e) {} };
  const rows = Object.keys(defaults).map(k => {
    const v = defaults[k];
    const row = el('label', 'trow', `<span>${k}</span>`);
    const inp = document.createElement('input');
    if (typeof v === 'boolean') { inp.type = 'checkbox'; inp.checked = T[k]; inp.addEventListener('change', () => { T[k] = inp.checked; save(); }); }
    else { inp.type = 'number'; inp.step = Math.abs(v) >= 10 ? '1' : Math.abs(v) >= 1 ? '0.1' : '0.01'; inp.value = T[k]; inp.addEventListener('change', () => { const n = parseFloat(inp.value); if (!isNaN(n)) { T[k] = n; save(); } }); }
    row.appendChild(inp); return row;
  });
  rows.forEach(r => panel.appendChild(r));
  const reset = el('button', 'treset', 'Reset to defaults'); reset.type = 'button';
  reset.addEventListener('click', () => { try { localStorage.removeItem(key); } catch (e) {} location.reload(); });
  panel.appendChild(reset);
  gear.addEventListener('click', e => { e.stopPropagation(); panel.classList.toggle('open'); });
  root.appendChild(gear); root.appendChild(panel);
}

/* ---------------------------------------------------------------- helpers */
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
export function mat(color, opts = {}) { return new THREE.MeshStandardMaterial({ color, roughness: .75, metalness: 0, ...opts }); }
export function shadowy(obj) { obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return obj; }

const CSS = `
html,body{margin:0;height:100%;overflow:hidden;background:#bfe0f5;font-family:ui-rounded,system-ui,-apple-system,sans-serif;-webkit-user-select:none;user-select:none;touch-action:none}
canvas{display:block}
#ov{position:fixed;inset:0;pointer-events:none;overflow:hidden}
.ovh{position:absolute;top:0;bottom:0;left:0;right:0;overflow:hidden}
#ov.halves .ovh{right:50%}#ov.halves .ovh+.ovh{left:50%;right:0}#ov:not(.halves) .ovh+.ovh{display:none}
.divider{display:none;position:absolute;top:0;bottom:0;left:50%;width:6px;margin-left:-3px;background:#fbf3df;box-shadow:0 0 6px rgba(0,0,0,.25)}#ov.halves .divider{display:block}
.bub{position:absolute;left:0;top:0;padding:6px 9px;background:#fff;border-radius:18px;box-shadow:0 4px 0 rgba(0,0,0,.15);display:flex;gap:4px;align-items:center;transform-origin:50% 100%;transition:opacity .2s;white-space:nowrap}
.bub:after{content:'';position:absolute;left:50%;bottom:-9px;margin-left:-9px;border:9px solid transparent;border-bottom:0;border-top-color:#fff}
.bub.pulse{animation:pulse .5s}
.bub.pop{animation:popin .35s cubic-bezier(.3,1.8,.5,1)}
.bub .pips{display:flex;gap:2px;margin-left:4px}
.bub .pip{width:9px;height:9px;border-radius:50%;background:#ddd}
.bub .pip.on{background:#ff6b8a}
@keyframes pulse{0%,100%{scale:1}30%{scale:1.25}60%{scale:.92}}
@keyframes popin{from{scale:.2}to{scale:1}}
.float{position:absolute;left:0;top:0;font-weight:800;font-size:28px;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.35);pointer-events:none;display:flex;align-items:center;gap:2px}
#hud{position:fixed;top:10px;left:50%;transform:translateX(-50%);display:flex;gap:10px;pointer-events:none}
.chip{background:rgba(255,255,255,.88);border-radius:22px;padding:4px 12px 4px 6px;display:flex;align-items:center;gap:4px;font-weight:800;font-size:26px;color:#333;box-shadow:0 3px 0 rgba(0,0,0,.12)}
.chip.bump{animation:glow .7s}
@keyframes glow{25%{background-color:#fff1a8}}
.chip .n{display:inline-block;min-width:1.4em;font-variant-numeric:tabular-nums}
#hud .side{position:absolute;left:100%;top:0;margin-left:10px;display:flex;gap:10px}
.chip.tap{pointer-events:auto;cursor:pointer;position:relative}
.chip.low{border-color:#c4473a!important;color:#c4473a!important;background:#fde3dc!important}
.chip .tip{position:absolute;top:calc(100% + 10px);left:50%;transform:translateX(-50%);background:#fffaf0;color:#5c3f24;border:3px solid #6b4a2b;border-radius:14px;padding:6px 12px;font-size:17px;font-weight:700;white-space:nowrap;box-shadow:0 3px 0 rgba(92,63,36,.25)}
#start{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:rgba(191,224,245,.82);z-index:5}
#start .logo{display:flex;gap:10px}
#start .slots{display:flex;gap:26px}
#start .slot{width:120px;height:120px;border-radius:28px;border:6px dashed #9bb;display:flex;align-items:center;justify-content:center;font-size:60px;opacity:.55;transition:all .2s}
#start .slot.on{opacity:1;border-style:solid;transform:scale(1.08)}
#start .go{width:150px;height:150px;border-radius:50%;border:0;background:#3cb371;color:#fff;font-size:70px;box-shadow:0 8px 0 #2a8a55;cursor:pointer}
#start .go:active{transform:translateY(5px);box-shadow:0 3px 0 #2a8a55}
#start .hint{font-size:17px;color:#456;text-align:center;max-width:520px;line-height:1.4}
.tpad{position:fixed;bottom:16px;display:flex;align-items:flex-end;gap:14px;z-index:3}
.tpad.p0{left:16px}.tpad.p1{right:16px;flex-direction:row-reverse}
.tstick{width:132px;height:132px;border-radius:50%;background:rgba(255,255,255,.35);border:4px solid var(--c);position:relative;touch-action:none}
.tstick .knob{position:absolute;left:36px;top:36px;width:60px;height:60px;border-radius:50%;background:var(--c);opacity:.85}
.tbtns{display:flex;gap:10px;align-items:flex-end}
.tbtns button{width:66px;height:66px;border-radius:50%;border:4px solid var(--c);background:rgba(255,255,255,.75);font-size:24px;font-weight:800;color:#333;touch-action:none}
.tbtns button.on{background:var(--c);color:#fff}
.tbtns button[data-k=a]{width:84px;height:84px;font-size:30px}
.join2{position:fixed;right:16px;bottom:16px;width:70px;height:70px;border-radius:50%;border:4px dashed ${COLORS[1]};background:rgba(255,255,255,.6);font-size:34px;color:${COLORS[1]};z-index:3}
.gear{position:fixed;top:8px;right:8px;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.55);font-size:22px;z-index:9;opacity:.6}
.tune{position:fixed;top:54px;right:8px;max-height:75vh;overflow:auto;background:rgba(255,255,255,.95);border-radius:12px;padding:10px;display:none;z-index:9;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.2)}
.tune.open{display:block}
.trow{display:flex;justify-content:space-between;gap:10px;align-items:center;margin:4px 0}
.trow input[type=number]{width:72px;font-size:15px}
.treset{margin-top:8px;width:100%}
.back{position:fixed;top:8px;left:8px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.55);display:flex;align-items:center;justify-content:center;font-size:24px;text-decoration:none;color:#333;z-index:9}
`;

/* ---------------------------------------------------------------- controls */
// The button a player presses to join becomes their A: right means a Nintendo layout, bottom the usual one.
// Keyboard: player 1 WASD with F=A G=B R=X T=Y; player 2 arrows with K=A L=B I=X O=Y.
const DEAD = .22;
const NINTENDO = /nintendo|joy-?con|pro controller|057e/i;
const LAYOUTS = { usual: { a: 0, b: 1, x: 2, y: 3 }, nintendo: { a: 1, b: 0, x: 3, y: 2 } };
const KEYSETS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', a: 'KeyF', b: 'KeyG', x: 'KeyR', y: 'KeyT' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'KeyK', b: 'KeyL', x: 'KeyI', y: 'KeyO' }
];
const BTN = ['a', 'b', 'x', 'y'];
function padList() { try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(Boolean); } catch (e) { return []; } }

function makeInput() {
  const keys = new Set();
  addEventListener('keydown', e => { if (KEYSETS.some(s => Object.values(s).includes(e.code))) e.preventDefault(); keys.add(e.code); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const slots = [null, null];
  const state = [0, 1].map(() => ({ mx: 0, mz: 0, a: false, b: false, x: false, y: false, aP: false, bP: false, xP: false, yP: false, any: false }));
  const touch = [0, 1].map(() => ({ mx: 0, mz: 0, a: false, b: false, x: false, y: false }));
  const bot = [0, 1].map(() => ({ mx: 0, mz: 0, a: false, b: false, x: false, y: false }));   // scripted players (QA mode)
  const prevPad = new Map();
  let onJoin = null;
  const claimed = (kind, id) => slots.some(s => s && s.kind === kind && s.id === id);
  function join(slot) {
    const i = slots.indexOf(null); if (i < 0) return -1;
    slot.skip = true; slots[i] = slot;
    if (onJoin) onJoin(i, slot);
    return i;
  }
  function poll() {
    const pads = padList();
    for (const p of pads) {
      const was = prevPad.get(p.index) || [], now = p.buttons.map(b => b.pressed);
      prevPad.set(p.index, now);
      if (claimed('pad', p.index)) continue;
      const fresh = [0, 1, 2, 3].find(i => now[i] && !was[i]);
      if (fresh == null) continue;
      join({ kind: 'pad', id: p.index, map: LAYOUTS[NINTENDO.test(p.id) || fresh === 1 ? 'nintendo' : 'usual'] });
    }
    KEYSETS.forEach((s, k) => { if (!claimed('keys', k) && keys.has(s.a)) join({ kind: 'keys', id: k }); });
    slots.forEach((s, i) => {
      const st = state[i], prev = { a: st.a, b: st.b, x: st.x, y: st.y };
      let mx = 0, mz = 0; const b = { a: false, b: false, x: false, y: false };
      if (s && s.kind === 'pad') {
        const p = pads.find(q => q.index === s.id);
        if (p) {
          mx = p.axes[0] || 0; mz = p.axes[1] || 0;
          const pr = n => !!(p.buttons[n] && p.buttons[n].pressed);
          if (pr(12)) mz = -1; if (pr(13)) mz = 1; if (pr(14)) mx = -1; if (pr(15)) mx = 1;
          for (const k of BTN) b[k] = pr(s.map[k]);
        }
      } else if (s && s.kind === 'keys') {
        const K = KEYSETS[s.id];
        mx = (keys.has(K.right) ? 1 : 0) - (keys.has(K.left) ? 1 : 0);
        mz = (keys.has(K.down) ? 1 : 0) - (keys.has(K.up) ? 1 : 0);
        for (const k of BTN) b[k] = keys.has(K[k]);
      } else if (s && s.kind === 'touch') {
        const t = touch[s.id]; mx = t.mx; mz = t.mz; for (const k of BTN) b[k] = t[k];
      } else if (s && s.kind === 'bot') {
        const t = bot[s.id]; mx = t.mx; mz = t.mz; for (const k of BTN) b[k] = t[k];
      }
      const len = Math.hypot(mx, mz);
      if (len < DEAD) { mx = 0; mz = 0; } else { const k = Math.min(1, (len - DEAD) / (1 - DEAD)) / len; mx *= k; mz *= k; }
      st.mx = mx; st.mz = mz;
      const skip = s && s.skip; if (skip) s.skip = false;
      for (const k of BTN) { st[k + 'P'] = !skip && b[k] && !prev[k]; st[k] = b[k]; }
      st.any = BTN.some(k => st[k + 'P']);
    });
  }
  function rumble(i, strong = .5, weak = .5, ms = 120) {
    const s = slots[i]; if (!s || s.kind !== 'pad') return;
    const p = padList().find(q => q.index === s.id), a = p && p.vibrationActuator;
    if (a && a.playEffect) try { a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {}); } catch (e) {}
  }
  // an on-screen stick and buttons for one player
  function touchPad(i, buttons) {
    const t = touch[i];
    const wrap = el('div', `tpad p${i}`); wrap.style.setProperty('--c', COLORS[i]);
    wrap.innerHTML = `<div class="tstick"><div class="knob"></div></div><div class="tbtns">${buttons.slice().reverse().map(k => `<button type="button" data-k="${k}">${k.toUpperCase()}</button>`).join('')}</div>`;
    const stick = wrap.querySelector('.tstick'), knob = wrap.querySelector('.knob');
    let sid = null, cx = 0, cy = 0;
    const move = e => {
      if (e.pointerId !== sid) return;
      let dx = (e.clientX - cx) / 55, dy = (e.clientY - cy) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      t.mx = dx; t.mz = dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`;
    };
    const end = e => { if (e.pointerId !== sid) return; sid = null; t.mx = t.mz = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerdown', e => { sid = e.pointerId; const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; try { stick.setPointerCapture(sid); } catch (er) {} move(e); });
    stick.addEventListener('pointermove', move); stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    wrap.querySelectorAll('button').forEach(btn => {
      const k = btn.dataset.k;
      btn.addEventListener('pointerdown', e => { e.preventDefault(); t[k] = true; btn.classList.add('on'); });
      const up = () => { t[k] = false; btn.classList.remove('on'); };
      btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('pointerleave', up);
    });
    return wrap;
  }
  return {
    poll, slots, state, rumble, touchPad, bot,
    joinBot(i) { return claimed('bot', i) ? -1 : join({ kind: 'bot', id: i }); },
    onJoin(fn) { onJoin = fn; },
    joinTouch() { const used = slots.filter(s => s && s.kind === 'touch').length; return join({ kind: 'touch', id: used }); },
  };
}

/* ---------------------------------------------------------------- camera: one screen, or split when apart */
// split: a distance (one shared screen until the players are that far apart, then a moving split),
// or 'fixed' (two halves side by side, each following its own player, whenever there are two players).
function makeView(R, scene, { split = 12, offset = [0, 16, 13], fov = 40, look = [0, 0, 0] } = {}) {
  const fixed = split === 'fixed';
  const OFFSET = new V(...offset), LOOK = new V(...look), lookAt = new V();
  const cams = [0, 1].map(() => new THREE.PerspectiveCamera(fov, 1, .5, 250));
  const aims = [new V(), new V()], smooth = [new V(), new V()];
  // a view can be pointed at one spot with its own offset (looking into a house); hide is a layer it stops drawing
  const focus = [null, null], offs = [OFFSET.clone(), OFFSET.clone()], looks = [LOOK.clone(), LOOK.clone()];
  for (const c of cams) c.layers.enable(1);
  // layer 3: drawn by view 2 only; layer 4: drawn by view 1 only (something in the way of one view, but not the other)
  cams[0].layers.enable(4); cams[1].layers.enable(3);
  let w = 1, h = 1, amt = 0, two = false, started = false;
  const n = new THREE.Vector2(1, 0);
  const rtOpts = { type: THREE.HalfFloatType, samples: R.capabilities.isWebGL2 ? 4 : 0, colorSpace: THREE.LinearSRGBColorSpace };
  const rts = [new THREE.WebGLRenderTarget(4, 4, rtOpts), new THREE.WebGLRenderTarget(4, 4, rtOpts)];
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { tA: { value: rts[0].texture }, tB: { value: rts[1].texture }, res: { value: new THREE.Vector2(1, 1) }, nrm: { value: n }, line: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tA, tB; uniform vec2 res, nrm; uniform float line; varying vec2 vUv;
      void main(){ vec2 p = (vUv - .5) * res; float d = dot(p, nrm);
        vec4 c = d > 0. ? texture2D(tB, vUv) : texture2D(tA, vUv);
        float band = 1. - smoothstep(2.5, 4.5, abs(d)); c.rgb = mix(c.rgb, vec3(1.4, 1.36, 1.26), band * line);
        gl_FragColor = c;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false
  }));
  quad.frustumCulled = false;
  const post = new THREE.Scene(); post.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let halves = false;
  function aspect() { for (const c of cams) { c.aspect = (halves ? w / 2 : w) / h; c.updateProjectionMatrix(); } }
  function resize(W, H, dpr) {
    w = W; h = H;
    aspect();
    for (const t of rts) t.setSize(Math.round(W * dpr), Math.round(H * dpr));
    quad.material.uniforms.res.value.set(W, H);
  }
  const mid = new V(), d = new V(), sa = new V(), sb = new V();
  function update(ps, dt) {
    two = ps.length > 1;
    if (fixed && two !== halves) { halves = two; aspect(); started = false; }
    if (!two) { aims[0].copy(ps[0]); aims[1].copy(ps[0]); amt = 0; }
    else if (fixed) { aims[0].copy(ps[0]); aims[1].copy(ps[1]); amt = 1; }
    else {
      d.subVectors(ps[1], ps[0]); d.y = 0;
      const dist = d.length();
      mid.addVectors(ps[0], ps[1]).multiplyScalar(.5);
      if (dist <= split) { aims[0].copy(mid); aims[1].copy(mid); }
      else { d.multiplyScalar(1 / dist); aims[0].copy(ps[0]).addScaledVector(d, split / 2); aims[1].copy(ps[1]).addScaledVector(d, -split / 2); }
      amt = clamp((dist - split) / 1.5, 0, 1);
    }
    const k = started ? 1 - Math.exp(-dt * 6) : 1, k2 = started ? 1 - Math.exp(-dt * 4) : 1; started = true;
    for (let i = 0; i < 2; i++) {
      const f = two ? focus[i] : focus[0] || focus[1];
      if (f) aims[i].copy(f.pos);
      offs[i].lerp(f && f.offset || OFFSET, k2); looks[i].lerp(f && f.look || LOOK, k2);
      if (f && f.hide != null) cams[i].layers.disable(f.hide); else cams[i].layers.enable(1);
      smooth[i].lerp(aims[i], k); smooth[i].y = 0;
      cams[i].position.copy(smooth[i]).add(offs[i]); cams[i].lookAt(lookAt.copy(smooth[i]).add(looks[i])); cams[i].updateMatrixWorld();
    }
    if (two && amt > 0 && !fixed) {
      sa.copy(ps[0]).project(cams[0]); sb.copy(ps[1]).project(cams[0]);
      n.set((sb.x - sa.x) * w, (sb.y - sa.y) * h); if (n.lengthSq() < 1e-6) n.set(1, 0); n.normalize();
    }
  }
  function render() {
    R.shadowMap.needsUpdate = true;
    if (!two || amt <= 0) { R.setRenderTarget(null); R.render(scene, cams[0]); return; }
    if (halves) {
      R.setRenderTarget(null); R.setScissorTest(true);
      for (let i = 0; i < 2; i++) { R.setViewport(i * w / 2, 0, w / 2, h); R.setScissor(i * w / 2, 0, w / 2, h); R.render(scene, cams[i]); R.shadowMap.needsUpdate = false; }
      R.setScissorTest(false); R.setViewport(0, 0, w, h);
      return;
    }
    for (let i = 0; i < 2; i++) { R.setRenderTarget(rts[i]); R.render(scene, cams[i]); R.shadowMap.needsUpdate = false; }
    R.setRenderTarget(null); quad.material.uniforms.line.value = amt; R.render(post, postCam);
  }
  const pv = new V();
  // Where world point v shows on screen (CSS px), and in which half. on=false when off screen.
  // In fixed halves: where v shows inside half i (CSS px relative to that half).
  function screenIn(i, v, out = {}) {
    pv.copy(v).project(cams[i]);
    const hw = w / 2;
    out.x = (pv.x + 1) / 2 * hw; out.y = (1 - pv.y) / 2 * h;
    out.on = pv.z <= 1 && out.x > -80 && out.x < hw + 80 && out.y > -80 && out.y < h + 80;
    return out;
  }
  function screen(v, out = {}) {
    if (halves) { for (let i = 0; i < 2; i++) { screenIn(i, v, out); if (out.on) { if (i) out.x += w / 2; out.cam = i; return out; } } return out; }
    for (let i = 0; i < (two && amt > 0 ? 2 : 1); i++) {
      pv.copy(v).project(cams[i]);
      if (pv.z > 1) continue;
      const x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * h;
      if (x < -80 || x > w + 80 || y < -80 || y > h + 80) continue;
      if (two && amt > 0) { const side = (x - w / 2) * n.x + (h / 2 - y) * n.y; if ((i === 0) !== (side <= 0)) continue; }
      out.x = x; out.y = y; out.cam = i; out.on = true; return out;
    }
    out.on = false; return out;
  }
  return { cams, update, render, resize, screen, screenIn, halves: () => halves, isSplit: () => two && amt > 0,
    focus: (i, f) => { focus[i] = f ? { pos: f.pos.clone(), offset: f.offset && new V(...f.offset), look: f.look && new V(...f.look), hide: f.hide } : null; } };
}

/* ---------------------------------------------------------------- the players */
function playerModel(i) {
  const g = new THREE.Group(), m = mat(COLORS[i]), dark = mat('#2a2a33');
  const bodyG = new THREE.Group(); g.add(bodyG);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.55, .55, 6, 14), m); body.position.y = .95;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.46, 18, 12), m); head.position.y = 1.9;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.15, .38, 10), dark); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.85, .55);
  const eyeG = new THREE.SphereGeometry(.07, 8, 6);
  const e1 = new THREE.Mesh(eyeG, dark), e2 = new THREE.Mesh(eyeG, dark); e1.position.set(-.17, 2.02, .4); e2.position.set(.17, 2.02, .4);
  bodyG.add(body, head, nose, e1, e2); shadowy(bodyG);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.75, .95, 28), new THREE.MeshBasicMaterial({ color: COLORS[i], transparent: true, opacity: .75 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .03; g.add(ring);
  const carry = new THREE.Group(); carry.position.y = 2.75; bodyG.add(carry);
  return { g, bodyG, carry };
}

/* ---------------------------------------------------------------- setup */
// opts: { title (an html picture for the start screen), tune (from tunables()), buttons (touch buttons),
//         ground, sky, split, offset, size: [w, d] of the ground, spawn: [[x,z],[x,z]], back (link) }
export function setup(opts = {}) {
  const style = el('style', null, CSS); document.head.appendChild(style);
  const R = new THREE.WebGLRenderer({ antialias: true });
  let maxDpr = opts.dpr || 2;
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  if (R.domElement) document.body.appendChild(R.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opts.sky || '#bfe0f5');
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a9a70', 1.6));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.2);
  sun.position.set(-12, 24, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 80 }); sun.shadow.bias = -.0005;
  scene.add(sun, sun.target);
  const [gw, gd] = opts.size || [70, 50];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(gw + 60, gd + 60), mat(opts.ground || '#b9d99a'));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const view = makeView(R, scene, { split: opts.split || 12, offset: opts.offset, fov: opts.fov, look: opts.look });
  const input = makeInput();
  const ov = el('div'); ov.id = 'ov'; document.body.appendChild(ov);
  // in fixed split, things over the world are drawn once per half, each half clipping its own
  const ovA = el('div', 'ovh'), ovB = el('div', 'ovh'), divider = el('div', 'divider');
  ov.append(ovA, ovB, divider);
  const hudEl = el('div'); hudEl.id = 'hud'; document.body.appendChild(hudEl);
  const hudSide = el('div', 'side'); hudEl.appendChild(hudSide);   // chips that come and go sit off to the right, so the others never shift
  if (opts.back) { const a = el('a', 'back', '‹'); a.href = opts.back; a.setAttribute('aria-label', 'Back'); document.body.appendChild(a); }
  if (opts.tune) tunePanel(opts.tune, document.body);
  addEventListener('pointerdown', unlockAudio); addEventListener('keydown', unlockAudio);
  const T = opts.tune || {};

  const G = {
    THREE, R, scene, view, input, sound, T, ground, sun,
    players: [], blockers: [], started: false, time: 0,
    constrain: null,                // optional fn(pos, player) that keeps a player where they may walk
    bounds: { x: gw / 2 - 1, z: gd / 2 - 1 },
  };

  /* ----- tweens */
  const tweens = [];
  G.tween = (dur, fn, done) => { const tw = { t: 0, dur, fn, done }; tweens.push(tw); fn(0); return tw; };
  G.after = (secs, fn) => G.tween(secs, () => {}, fn);
  G.squash = (obj, amt = .35, dur = .4) => {
    const base = obj.userData.base || (obj.userData.base = obj.scale.clone());
    if (obj.userData.sq) obj.userData.sq.dead = true;
    const h = { dead: false }; obj.userData.sq = h;
    G.tween(dur, t => { if (h.dead) return; const k = amt * Math.sin(t * Math.PI * 2.5) * (1 - t); obj.scale.set(base.x * (1 + k * .6), base.y * (1 - k), base.z * (1 + k * .6)); }, () => { if (!h.dead) obj.scale.copy(base); });
  };
  // throw obj along an arc from a to b (world), then call done
  G.arc = (obj, a, b, height = 2, dur = .45, done) => {
    const A = a.clone(), B = b.clone();
    G.tween(dur, t => { obj.position.lerpVectors(A, B, t); obj.position.y += Math.sin(t * Math.PI) * height; obj.rotation.y += .25; }, done);
  };
  G.hop = (obj, h = .8, dur = .35) => { const y0 = obj.position.y; G.tween(dur, t => { obj.position.y = y0 + Math.sin(t * Math.PI) * h; }, () => { obj.position.y = y0; G.squash(obj, .25, .3); }); };

  /* ----- confetti and sparkle pops */
  const MAXP = 500;
  const pMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.17, .17, .05), new THREE.MeshBasicMaterial({ color: '#fff' }), MAXP);
  pMesh.frustumCulled = false; scene.add(pMesh);
  const parts = Array.from({ length: MAXP }, () => ({ life: 0, max: 1, p: new V(), v: new V(), r: new V(), s: 1, g: 14 }));
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < MAXP; i++) { dummy.scale.setScalar(0); dummy.updateMatrix(); pMesh.setMatrixAt(i, dummy.matrix); pMesh.setColorAt(i, col.set('#fff')); }
  let pNext = 0;
  // colors: one color or a list. kind: 'pop' (quick burst) or 'confetti' (slow, floaty, lots)
  G.pop = (pos, colors = '#fff', n = 14, { speed = 5, up = 4, life = .8, size = 1, gravity = 14 } = {}) => {
    const list = Array.isArray(colors) ? colors : [colors];
    for (let k = 0; k < n; k++) {
      const q = parts[pNext], i = pNext; pNext = (pNext + 1) % MAXP;
      const a = Math.random() * Math.PI * 2, s = speed * (.4 + Math.random() * .6);
      q.p.copy(pos); q.v.set(Math.cos(a) * s, up * (.6 + Math.random() * .8), Math.sin(a) * s);
      q.r.set(rand(-8, 8), rand(-8, 8), rand(-8, 8)); q.life = q.max = life * (.7 + Math.random() * .6); q.s = size * (.7 + Math.random() * .6); q.g = gravity;
      pMesh.setColorAt(i, col.set(pickOne(list)));
    }
    pMesh.instanceColor.needsUpdate = true;
  };
  G.confetti = (pos, n = 60) => G.pop(pos, ['#ff6b8a', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff', '#fff'], n, { speed: 6, up: 9, life: 1.8, size: 1.2, gravity: 9 });
  function stepParts(dt) {
    for (let i = 0; i < MAXP; i++) {
      const q = parts[i];
      if (q.life <= 0) continue;
      q.life -= dt;
      q.v.y -= q.g * dt; q.v.multiplyScalar(1 - dt * .8); q.p.addScaledVector(q.v, dt);
      if (q.p.y < .05) { q.p.y = .05; q.v.y *= -.3; q.v.x *= .7; q.v.z *= .7; }
      dummy.position.copy(q.p); dummy.rotation.set(q.r.x * q.life, q.r.y * q.life, q.r.z * q.life);
      dummy.scale.setScalar(q.life > 0 ? q.s * Math.min(1, q.life / q.max * 2.5) : 0); dummy.updateMatrix(); pMesh.setMatrixAt(i, dummy.matrix);
    }
    pMesh.instanceMatrix.needsUpdate = true;
  }

  /* ----- expanding rings (ripples, landing thumps, a target marker) */
  const ringGeo = new THREE.RingGeometry(.8, 1, 40);
  const rings = [];
  G.ring = (pos, color = '#fff', size = 2, dur = .6, y = .06) => {
    let r = rings.find(q => !q.on);
    if (!r) { r = { m: new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })) }; r.m.rotation.x = -Math.PI / 2; scene.add(r.m); rings.push(r); }
    r.on = true; r.t = 0; r.dur = dur; r.size = size; r.m.visible = true; r.m.material.color.set(color); r.m.position.set(pos.x, y, pos.z);
  };
  function stepRings(dt) {
    for (const r of rings) {
      if (!r.on) continue;
      r.t += dt; const k = r.t / r.dur;
      if (k >= 1) { r.on = false; r.m.visible = false; continue; }
      r.m.scale.setScalar(.2 + r.size * (1 - Math.pow(1 - k, 3))); r.m.material.opacity = .9 * (1 - k);
    }
  }
  // one steady marker per player, under whatever their A would act on
  const marks = [0, 1].map(i => {
    const m = new THREE.Mesh(new THREE.RingGeometry(.85, 1.05, 36), new THREE.MeshBasicMaterial({ color: COLORS[i], transparent: true, opacity: .9, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m;
  });
  G.mark = (i, pos, size = 1) => {
    const m = marks[i]; if (!pos) { m.visible = false; return; }
    m.visible = true; m.position.set(pos.x, (pos.y || 0) + .07, pos.z); m.scale.setScalar(size * (1 + Math.sin(G.time * 8) * .08));
  };

  /* ----- things over the world: floating icons and picture bubbles */
  const floats = [], bubbles = new Map(), sp = {};
  G.float = (pos, html, { rise = 70, dur = 1.1, size = 28 } = {}) => {
    const e = el('div', 'float', html); e.style.fontSize = size + 'px'; ovA.appendChild(e);
    const e2 = e.cloneNode(true); ovB.appendChild(e2);
    floats.push({ e, e2, p: pos.clone(), t: 0, dur, rise });
  };
  // A bubble pinned above a world object. key: any id. html: picture contents. Returns the element.
  G.bubble = (key, obj, html, { lift = 3.2 } = {}) => {
    let b = bubbles.get(key);
    if (!html) { if (b) { b.e.remove(); b.e2.remove(); bubbles.delete(key); } return null; }
    if (!b) { b = { e: el('div', 'bub pop'), e2: el('div', 'bub pop'), obj, lift }; ovA.appendChild(b.e); ovB.appendChild(b.e2); bubbles.set(key, b); }
    else for (const e of [b.e, b.e2]) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
    b.obj = obj; b.lift = lift; b.e.innerHTML = b.e2.innerHTML = html;
    return b.e;
  };
  G.pulse = key => { const b = bubbles.get(key); if (!b) return; for (const e of [b.e, b.e2]) { e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse'); } };
  const wp = new V();
  function stepOverlay(dt) {
    const hv = view.halves();
    ov.classList.toggle('halves', hv);
    const at = (i, v) => hv ? view.screenIn(i, v, sp) : view.screen(v, sp);
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.t += dt;
      if (f.t >= f.dur) { f.e.remove(); f.e2.remove(); floats.splice(i, 1); continue; }
      const k = f.t / f.dur;
      for (let c = 0; c < (hv ? 2 : 1); c++) {
        const e = c ? f.e2 : f.e; at(c, f.p);
        e.style.opacity = sp.on ? String(1 - k * k) : '0';
        e.style.transform = `translate(${sp.x}px,${sp.y - f.rise * (1 - Math.pow(1 - k, 2))}px) translate(-50%,-50%) scale(${.6 + Math.min(1, k * 6) * .5})`;
      }
    }
    for (const b of bubbles.values()) {
      b.obj.getWorldPosition(wp); wp.y += b.lift;
      for (let c = 0; c < (hv ? 2 : 1); c++) {
        const e = c ? b.e2 : b.e; at(c, wp);
        e.style.opacity = sp.on ? '1' : '0';
        e.style.transform = `translate(${sp.x}px,${sp.y}px) translate(-50%,-100%)`;
      }
    }
  }

  /* ----- counters at the top */
  const chips = new Map();
  G.hudOff = key => { const c = chips.get(key); if (c) { c.remove(); chips.delete(key); } };
  // say: what the counter means, read out (and shown) when someone taps it, so it needs no reading. low: it turns red.
  // side: a chip that comes and goes, kept to the right of the steady ones. A change glows the chip; nothing moves.
  G.hud = (key, html, { say, low, side, quiet } = {}) => {
    let c = chips.get(key);
    if (!c) {
      c = el('div', 'chip'); c.v = el('span'); c.appendChild(c.v); if (side) hudSide.appendChild(c); else hudEl.insertBefore(c, hudSide); chips.set(key, c);
      c.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); if (c.say) G.explain(c, c.say); });
    }
    c.say = say; c.classList.toggle('tap', !!say); c.classList.toggle('low', !!low);
    if (c.v.innerHTML !== html) { c.v.innerHTML = html; if (!quiet) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } }
  };
  G.explain = (c, text) => {
    G.say(text);
    if (c.tip) c.tip.remove(); c.tip = el('div', 'tip'); c.tip.textContent = text; c.appendChild(c.tip);
    clearTimeout(c.tipT); c.tipT = setTimeout(() => { if (c.tip) { c.tip.remove(); c.tip = null; } }, 3500);
  };
  // the device's own voice, for words a player may not be able to read
  G.say = text => {
    try { const S = window.speechSynthesis; if (!S || !window.SpeechSynthesisUtterance) return; S.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = .95; u.pitch = 1.1; S.speak(u); } catch (e) {}
  };

  /* ----- players */
  const spawn = opts.spawn || [[-2, 2], [2, 2]];
  function addPlayer(i) {
    if (G.players.find(p => p.i === i)) return;
    const m = playerModel(i);
    const other = G.players[0];
    const pos = other ? other.pos.clone().add(new V(1.8, 0, 0)) : new V(spawn[i][0], 0, spawn[i][1]);
    const p = { i, pos, vel: new V(), face: new V(0, 0, 1), model: m.g, body: m.bodyG, carry: m.carry, st: input.state[i], lock: false, walk: 0, speed: 0 };
    m.g.position.copy(pos); scene.add(m.g);
    G.players.push(p); G.players.sort((a, b) => a.i - b.i);
    G.squash(m.bodyG, .4, .5); G.pop(pos.clone().setY(1), COLORS[i], 16);
    if (G.onPlayer) G.onPlayer(p);
  }
  G.rumble = (p, strong = .4, weak = .4, ms = 100) => input.rumble(p.i, strong, weak, ms);
  const tmp = new V();
  function movePlayers(dt) {
    const speed = T.speed || 7;
    for (const p of G.players) {
      const st = p.st;
      const want = p.lock ? tmp.set(0, 0, 0) : tmp.set(st.mx, 0, st.mz).multiplyScalar(speed * (p.speedK ?? 1));
      p.vel.lerp(want, 1 - Math.exp(-dt * 14));
      p.pos.addScaledVector(p.vel, dt);
      const sp2 = p.vel.length(); p.speed = sp2;
      if (sp2 > .4) { p.face.lerp(tmp.copy(p.vel).normalize(), 1 - Math.exp(-dt * 14)).normalize(); }
      for (const b of G.blockers) {
        const dx = p.pos.x - b.x, dz = p.pos.z - b.z, dd = Math.hypot(dx, dz), r = b.r + .6;
        if (dd < r && dd > 1e-4) { p.pos.x = b.x + dx / dd * r; p.pos.z = b.z + dz / dd * r; }
      }
      p.pos.x = clamp(p.pos.x, -G.bounds.x, G.bounds.x); p.pos.z = clamp(p.pos.z, -G.bounds.z, G.bounds.z);
      if (G.constrain) G.constrain(p.pos, p);
    }
    if (G.players.length === 2) {
      const [a, b] = G.players, dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, dd = Math.hypot(dx, dz);
      if (dd < 1.2 && dd > 1e-4) { const k = (1.2 - dd) / 2 / dd; a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k; }
    }
    for (const p of G.players) {
      p.model.position.set(p.pos.x, 0, p.pos.z);
      p.model.rotation.y = Math.atan2(p.face.x, p.face.z);
      if (p.speed > .5) { const ph0 = p.walk; p.walk += dt * p.speed * 2.2; if (!G.noSteps && Math.floor(ph0 / Math.PI) !== Math.floor(p.walk / Math.PI)) sound.step(); }
      else p.walk = 0;
      const bob = Math.abs(Math.sin(p.walk));
      p.body.position.y = bob * .22;
      p.body.rotation.z = Math.sin(p.walk) * .08;
    }
  }
  // the thing in front of a player that A would act on: list of {pos} (or a getter), within reach
  G.nearest = (p, list, reach = 2.2, posOf = o => o.pos) => {
    let best = null, bs = Infinity;
    for (const o of list) {
      const q = posOf(o); if (!q) continue;
      const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > reach) continue;
      const facing = d > 1e-3 ? (dx * p.face.x + dz * p.face.z) / d : 1;
      const s = d - facing * .8;
      if (s < bs) { bs = s; best = o; }
    }
    return best;
  };
  G.front = (p, dist = 1.6) => p.pos.clone().addScaledVector(p.face, dist);

  /* ----- start: press A on each controller, then play */
  const start = el('div'); start.id = 'start';
  start.innerHTML = `<div class="logo">${opts.title || ''}</div>
    <div class="slots"><div class="slot s0" style="border-color:${COLORS[0]};color:${COLORS[0]}">🎮</div><div class="slot s1" style="border-color:${COLORS[1]};color:${COLORS[1]}">🎮</div></div>
    <button class="go" type="button" aria-label="Play">▶</button>
    <div class="hint">Each player presses A on a controller to join, then press ▶ (or A again).<br>No controller? Tap ▶ to play on the screen. Keyboard: F joins player 1, K joins player 2.</div>`;
  document.body.appendChild(start);
  const touchButtons = opts.buttons || ['a', 'b'];
  let join2 = null;
  function showTouch(i) {
    document.body.appendChild(input.touchPad(i, touchButtons));
    if (i === 0 && !input.slots[1]) {
      join2 = el('button', 'join2', '+'); join2.type = 'button'; join2.setAttribute('aria-label', 'Add player 2');
      join2.addEventListener('click', () => { input.joinTouch(); });
      document.body.appendChild(join2);
    }
  }
  input.onJoin((i, slot) => {
    sound.join();
    const s = start.querySelector('.s' + i); if (s) { s.classList.add('on'); s.textContent = slot.kind === 'touch' ? '👆' : slot.kind === 'keys' ? '⌨️' : '🎮'; }
    if (slot.kind === 'touch') showTouch(i);
    if (i === 1 && join2) { join2.remove(); join2 = null; }
    if (G.started) addPlayer(i);
  });
  function begin() {
    if (G.started) return;
    unlockAudio();
    if (!input.slots[0] && !input.slots[1]) input.joinTouch();
    G.started = true; start.remove();
    input.slots.forEach((s, i) => { if (s) addPlayer(i); });
    sound.fanfare();
    if (G.onStart) G.onStart();
  }
  start.querySelector('.go').addEventListener('click', begin);
  G.begin = begin;

  /* ----- the loop */
  let W = 0, H = 0;
  function resize() {
    W = innerWidth; H = innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    R.setPixelRatio(dpr); R.setSize(W, H); view.resize(W, H, dpr);
  }
  addEventListener('resize', resize); resize();
  // a page can trim its resolution when frames run long
  G.setDpr = v => { maxDpr = v; resize(); };
  let last = performance.now();
  G.frames = [];
  G.onFrame = fn => G.frames.push(fn);
  const centers = [];
  // QA hooks: pause, speed up, a fixed step (so a run repeats exactly), and stepping by hand
  G.paused = false; G.speed = 1; G.fixedDt = 0; G.steps = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    if (G.fixedDt) dt = G.fixedDt;
    if (!G.paused) for (let i = 0; i < G.speed; i++) step(dt);
    else if (G.onPausedFrame) G.onPausedFrame(dt);
    view.render();
  }
  G.render = () => view.render();
  G.advance = (n = 1, dt = G.fixedDt || 1 / 60) => { for (let i = 0; i < n; i++) step(dt); view.render(); };
  function step(dt) {
    G.time += dt; G.steps++;
    input.poll();
    if (!G.started) {
      // a joined player pressing A again starts
      if (input.slots.some((s, i) => s && input.state[i].aP)) { begin(); for (const st of input.state) st.aP = st.any = false; }
    } else movePlayers(dt);
    for (const fn of G.frames) fn(dt, G.time);
    for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(k); if (k >= 1) { tweens.splice(i, 1); if (tw.done) tw.done(); } }
    stepParts(dt); stepRings(dt);
    centers.length = 0;
    if (G.players.length) for (const p of G.players) centers.push(p.pos); else centers.push(new V(0, 0, 0));
    view.update(centers, dt);
    if (G.sunFollow !== false) { sun.position.set(centers[0].x - 12, 24, centers[0].z + 10); sun.target.position.set(centers[0].x, 0, centers[0].z); }
    stepOverlay(dt);
  }
  G.step = step;
  requestAnimationFrame(frame);
  return G;
}
