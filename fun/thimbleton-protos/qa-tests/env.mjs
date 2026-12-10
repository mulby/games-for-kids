// A pretend browser for running Thimbleton in node: a DOM, fake controllers, a clock we drive by hand.
import fs from 'node:fs';
import { parseHTML } from 'linkedom';

const REPO = new URL('../../../', import.meta.url).pathname.replace(/\/$/, '');
const html = fs.readFileSync(REPO + (process.env.PAGE || '/fun/thimbleton/index.html'), 'utf8');
const { window, document, HTMLElement } = parseHTML(html.replace(/<script type="module">[\s\S]*?<\/script>/, ''));

const listeners = {};
const G = globalThis;
G.window = G; G.document = document; G.HTMLElement = HTMLElement;
G.addEventListener = (t, f) => (listeners[t] = listeners[t] || []).push(f);
G.removeEventListener = () => {};
G.dispatch = (t, e) => (listeners[t] || []).forEach(f => f(e));
G.innerWidth = 1180; G.innerHeight = 820; G.devicePixelRatio = 2;
let now = 0;
Object.defineProperty(G, 'performance', { value: { now: () => now }, configurable: true });
const rafs = [];
G.requestAnimationFrame = f => { rafs.push(f); return rafs.length; };
G.tick = (n = 1, dt = 1000 / 60) => { for (let i = 0; i < n; i++) { now += dt; const fs = rafs.splice(0); fs.forEach(f => f(now)); timers(); } };
// setTimeout on the same fake clock
const tq = [];
G.setTimeout = (f, ms) => { tq.push({ f, at: now + (ms || 0) }); return tq.length; };
G.clearTimeout = () => {};
function timers() { for (const t of tq.slice()) if (t.at <= now) { tq.splice(tq.indexOf(t), 1); t.f(); } }
const store = {};
G.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => delete store[k] };
G.store = store;
// controllers
G.pads = [];
Object.defineProperty(G, 'navigator', { value: { getGamepads: () => G.pads, userAgent: 'node' }, configurable: true });
G.makePad = (index, id = 'Xbox Wireless Controller') => { const p = { index, id, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; G.pads[index] = p; return p; };
// voice and cards
G.spoken = [];
G.KidVoice = { speak: (t, o) => G.spoken.push([t, o && o.voice]), stop() {} };
G.collected = [];
G.GFKCards = { collect: c => { G.collected.push(c); return true; } };
// a canvas 2D context that draws nothing
const ctx = new Proxy({}, { get: (o, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : typeof k === 'string' && !(k in o) ? () => {} : o[k], set: (o, k, v) => { o[k] = v; return true; } });
const proto = Object.getPrototypeOf(document.createElement('canvas'));
proto.getContext = () => ctx;
Object.defineProperty(proto, 'width', { get() { return this._w || 300; }, set(v) { this._w = v; }, configurable: true });
Object.defineProperty(proto, 'height', { get() { return this._h || 150; }, set(v) { this._h = v; }, configurable: true });
G.Image = class { set src(v) { this._s = v; } };
G.document.hidden = false;
export { window, document };
globalThis.location ??= { search: '' };
