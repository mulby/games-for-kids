// Thimbleton controls: two Bluetooth controllers (or the keyboard, or touch) as two mice.
//
// Controllers label their face buttons differently. A Nintendo controller has A on the right,
// an Xbox or PlayStation one has its "yes" button at the bottom. So the button a player presses
// to join becomes their A: right means a Nintendo layout, bottom means the usual one.
// Safari only shows a controller to the page after one of its buttons is pressed.
//
// Keyboard, for testing at a desk:
//   mouse 1: WASD to walk, F = A, G = B, R = X, T = Y
//   mouse 2: arrow keys to walk, K = A, L = B, I = X, O = Y
// Touch (iPad with no controller): a stick on the left and A, B, X buttons on the right, for mouse 1.

const DEAD = .22;
const NINTENDO = /nintendo|joy-?con|pro controller|057e/i;
const LAYOUTS = {
  usual: { a: 0, b: 1, x: 2, y: 3 },
  nintendo: { a: 1, b: 0, x: 3, y: 2 }
};
const KEYSETS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', a: 'KeyF', b: 'KeyG', x: 'KeyR', y: 'KeyT' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'KeyK', b: 'KeyL', x: 'KeyI', y: 'KeyO' }
];
const BTN = ['a', 'b', 'x', 'y'];

export function makeInput() {
  const keys = new Set();
  addEventListener('keydown', e => { if (KEYSETS.some(s => Object.values(s).includes(e.code))) e.preventDefault(); keys.add(e.code); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // a slot is one player: { kind: 'pad', index, map } or { kind: 'keys', set } or { kind: 'touch' }
  const slots = [null, null];
  const state = [0, 1].map(() => ({ mx: 0, mz: 0, a: false, b: false, x: false, y: false, l: false, r: false, aP: false, bP: false, xP: false, yP: false, lP: false, rP: false, any: false }));
  const prevPad = new Map(); // pad index -> previous pressed buttons, for spotting a fresh press to join
  let joinListener = null;
  const touch = { mx: 0, mz: 0, a: false, b: false, x: false, y: false, used: false };

  function padList() { try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(Boolean); } catch (e) { return []; } }
  function claimed(kind, id) { return slots.some(s => s && s.kind === kind && (s.index === id || s.set === id)); }
  function join(slot) {
    const i = slots.indexOf(null);
    if (i < 0) return -1;
    slot.skip = true; // the press that joined doesn't also count as an A press in the game
    slots[i] = slot;
    if (joinListener) joinListener(i, slot);
    return i;
  }

  function poll() {
    const pads = padList();
    // new joiners: a controller pressing a face button, or a keyboard player pressing their A
    for (const p of pads) {
      const was = prevPad.get(p.index) || [];
      const now = p.buttons.map(b => b.pressed);
      prevPad.set(p.index, now);
      if (claimed('pad', p.index)) continue;
      const fresh = [0, 1, 2, 3].find(i => now[i] && !was[i]);
      if (fresh == null) continue;
      const nintendo = NINTENDO.test(p.id) || fresh === 1;
      join({ kind: 'pad', index: p.index, map: LAYOUTS[nintendo ? 'nintendo' : 'usual'], name: p.id });
    }
    KEYSETS.forEach((s, k) => { if (!claimed('keys', k) && keys.has(s.a)) join({ kind: 'keys', set: k }); });

    slots.forEach((s, i) => {
      const st = state[i], prev = { a: st.a, b: st.b, x: st.x, y: st.y, l: st.l, r: st.r };
      let mx = 0, mz = 0, b = { a: false, b: false, x: false, y: false, l: false, r: false };
      if (s && s.kind === 'pad') {
        const p = pads.find(q => q.index === s.index);
        if (p) {
          mx = p.axes[0] || 0; mz = p.axes[1] || 0;
          const pr = n => !!(p.buttons[n] && p.buttons[n].pressed);
          if (pr(12)) mz = -1; if (pr(13)) mz = 1; if (pr(14)) mx = -1; if (pr(15)) mx = 1;
          for (const k of BTN) b[k] = pr(s.map[k]);
          b.l = pr(4) || pr(6); b.r = pr(5) || pr(7);
        }
      } else if (s && s.kind === 'keys') {
        const K = KEYSETS[s.set];
        mx = (keys.has(K.right) ? 1 : 0) - (keys.has(K.left) ? 1 : 0);
        mz = (keys.has(K.down) ? 1 : 0) - (keys.has(K.up) ? 1 : 0);
        for (const k of BTN) b[k] = keys.has(K[k]);
      } else if (s && s.kind === 'touch') {
        mx = touch.mx; mz = touch.mz;
        for (const k of BTN) b[k] = touch[k];
      }
      const len = Math.hypot(mx, mz);
      if (len < DEAD) { mx = 0; mz = 0; }
      else { const k = Math.min(1, (len - DEAD) / (1 - DEAD)) / len; mx *= k; mz *= k; }
      st.mx = mx; st.mz = mz;
      const skip = s && s.skip; if (skip) s.skip = false;
      for (const k of [...BTN, 'l', 'r']) { st[k + 'P'] = !skip && b[k] && !prev[k]; st[k] = b[k]; }
      st.any = BTN.some(k => st[k + 'P']);
    });
    return state;
  }

  // On-screen stick and buttons for mouse 1, shown on a touch screen until a controller joins.
  function touchControls(root) {
    const wrap = document.createElement('div'); wrap.id = 'touchpad';
    wrap.innerHTML = `<div class="tstick"><div class="knob"></div></div>
      <div class="tbtns"><button data-k="x" type="button" aria-label="Turn">X</button><button data-k="b" type="button" aria-label="Drop">B</button><button data-k="a" type="button" aria-label="Do it">A</button><button data-k="y" type="button" aria-label="Call your buddy">Y</button></div>`;
    root.appendChild(wrap);
    const stick = wrap.querySelector('.tstick'), knob = wrap.querySelector('.knob');
    let sid = null, cx = 0, cy = 0;
    stick.addEventListener('pointerdown', e => { sid = e.pointerId; const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; stick.setPointerCapture(sid); move(e); });
    const move = e => {
      if (e.pointerId !== sid) return;
      let dx = (e.clientX - cx) / 60, dy = (e.clientY - cy) / 60; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      touch.mx = dx; touch.mz = dy; knob.style.transform = `translate(${dx * 50}px,${dy * 50}px)`;
    };
    const end = e => { if (e.pointerId !== sid) return; sid = null; touch.mx = touch.mz = 0; knob.style.transform = ''; };
    stick.addEventListener('pointermove', move); stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    wrap.querySelectorAll('button').forEach(btn => {
      const k = btn.dataset.k;
      btn.addEventListener('pointerdown', e => { e.preventDefault(); touch[k] = true; btn.classList.add('on'); });
      const up = () => { touch[k] = false; btn.classList.remove('on'); };
      btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('pointerleave', up);
    });
    return wrap;
  }

  return {
    poll, slots, state, touchControls,
    onJoin(fn) { joinListener = fn; },
    joinTouch() { if (!claimed('touch')) return join({ kind: 'touch' }); return -1; },
    hasPads: () => padList().length > 0,
    // the button labels to show for a player: a Nintendo pad's A is on the right, so the letters still match
    kindOf: i => slots[i] ? slots[i].kind : null
  };
}
