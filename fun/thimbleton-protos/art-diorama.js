// The toy-diorama look for Hedgerow life (life3d.html). Game rules live in life-game.js;
// this module only draws. The kit (toon materials, ink outlines, painted textures, props, the stump home)
// is shared with look3d.html and copied in by src-diorama/build.py, so edit look3d.html and src-diorama/tail.js, then rebuild.
import * as THREE from 'three';
import { mergeGeometries } from 'three/bgu';
import { COLORS } from './core.js';
const V3 = THREE.Vector3, PI = Math.PI, TAU = PI * 2;
/* ---------------- random ---------------- */
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry(7), trnd = mulberry(99);
const R = (a, b) => a + (b - a) * rnd(), TR = (a, b) => a + (b - a) * trnd();
const pick = a => a[Math.floor(rnd() * a.length)], tpick = a => a[Math.floor(trnd() * a.length)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const shade = (c, l) => new THREE.Color(c).offsetHSL(0, 0, l).getStyle();
function hash2(a, b) { let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
function noise2(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
const fbm = (x, z) => noise2(x * .15, z * .15) * .6 + noise2(x * .45 + 9, z * .45) * .3 + noise2(x * 1.2, z * 1.2 + 4) * .1;
function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (o.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/* ---------------- toon materials + ink outlines ---------------- */
const grad = new THREE.DataTexture(new Uint8Array([92, 150, 208, 255]), 4, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.generateMipmaps = false; grad.needsUpdate = true;
const mcache = new Map();
function M(color, o = {}) {
  const key = color + '|' + (o.map ? o.map.uuid : '') + '|' + JSON.stringify({ ...o, map: 0 });
  if (mcache.has(key)) return mcache.get(key);
  let m;
  if (o.basic) m = new THREE.MeshBasicMaterial({ color, map: o.map || null, transparent: o.opacity != null || !!o.alphaMap, opacity: o.opacity ?? 1, depthWrite: o.opacity == null, side: o.side ?? THREE.FrontSide, fog: o.fog ?? true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });
  else {
    m = new THREE.MeshToonMaterial({ color, gradientMap: grad, map: o.map || null, side: o.side ?? THREE.FrontSide, vertexColors: !!o.vc, transparent: o.opacity != null, opacity: o.opacity ?? 1, alphaTest: o.alphaTest ?? 0 });
    if (o.glow) { m.emissive = new THREE.Color(o.glowColor || color); m.emissiveIntensity = o.glow; if (o.map && o.glowMap !== false) m.emissiveMap = o.map; }
    if (o.po) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
  }
  mcache.set(key, m);
  return m;
}
// inside a lit room: the same colour, lifted by lamplight
const Mi = (color, o = {}) => M(color, { ...o, glow: o.glow ?? .42, glowColor: o.glowColor ?? color });

function outlineMat(color, w) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { color: { value: new THREE.Color(color) }, w: { value: w } }]),
    vertexShader: `attribute vec3 onrm; uniform float w;
#include <common>
#include <fog_pars_vertex>
void main(){
  vec4 p0 = vec4(position, 1.0); vec3 n0 = onrm;
#ifdef USE_INSTANCING
  p0 = instanceMatrix * p0; n0 = mat3(instanceMatrix) * n0;
#endif
  vec4 mvPosition = modelViewMatrix * p0;
  vec3 n = normalize(normalMatrix * n0);
  mvPosition.xyz += n * w * clamp(-mvPosition.z / 26.0, .55, 1.9);
  gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 color;
#include <common>
#include <fog_pars_fragment>
void main(){
  gl_FragColor = vec4(color, 1.0);
#include <colorspace_fragment>
#include <fog_fragment>
}`,
    side: THREE.BackSide, fog: true,
  });
}
const OL = { ink: outlineMat('#3d2a19', .026), fine: outlineMat('#3d2a19', .014), leaf: outlineMat('#33421c', .03), cream: outlineMat('#fbf3df', .075) };
function smoothNormals(g) {
  if (g.attributes.onrm || !g.attributes.normal) return;
  const p = g.attributes.position, n = g.attributes.normal, cnt = p.count, acc = new Map(), keys = new Array(cnt);
  for (let i = 0; i < cnt; i++) {
    const k = Math.round(p.getX(i) * 400) + ',' + Math.round(p.getY(i) * 400) + ',' + Math.round(p.getZ(i) * 400);
    keys[i] = k; let a = acc.get(k); if (!a) acc.set(k, a = [0, 0, 0]);
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
  }
  const out = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) { const a = acc.get(keys[i]); const l = Math.hypot(a[0], a[1], a[2]) || 1; out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; }
  g.setAttribute('onrm', new THREE.BufferAttribute(out, 3));
}
function hull(m, kind = 'ink') {
  smoothNormals(m.geometry);
  const h = new THREE.Mesh(m.geometry, OL[kind]); h.castShadow = h.receiveShadow = false; h.raycast = () => {}; h.userData.isHull = true;
  m.add(h); return h;
}

/* ---------------- geometry helpers ---------------- */
const G = {
  sph: new THREE.SphereGeometry(1, 16, 12), sphLo: new THREE.SphereGeometry(1, 10, 8), ico: new THREE.IcosahedronGeometry(1, 0), ico1: new THREE.IcosahedronGeometry(1, 1), leaf: new THREE.OctahedronGeometry(1, 0), hemi: new THREE.SphereGeometry(1, 18, 8, 0, TAU, 0, PI / 2),
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 20), cylLo: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 16), disc: new THREE.CircleGeometry(1, 24).rotateX(-PI / 2), discLo: new THREE.CircleGeometry(1, 9).rotateX(-PI / 2),
};
function mesh(g, m, p = [0, 0, 0], s = 1, r = [0, 0, 0], o = {}) {
  const x = new THREE.Mesh(g, m);
  x.position.set(...p); Array.isArray(s) ? x.scale.set(...s) : x.scale.setScalar(s); x.rotation.set(...r);
  x.castShadow = o.cast ?? true; x.receiveShadow = o.recv ?? true;
  if (o.ol !== false) x.userData.ol = o.ol || 'ink';
  return x;
}
const add = (par, g, m, p, s, r, o) => { const x = mesh(g, m, p, s, r, o); par.add(x); return x; };
function rod(par, a, b, rad, m, o = {}) {
  const A = new V3(...a), B = new V3(...b), x = mesh(o.lo ? G.cylLo : G.cyl, m, [0, 0, 0], 1, [0, 0, 0], o);
  x.position.copy(A).add(B).multiplyScalar(.5); x.scale.set(rad, A.distanceTo(B), rad);
  x.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()); par.add(x); return x;
}
function tube(par, pts, rad, m, o = {}, seg = 24, radial = 8) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)));
  const x = mesh(new THREE.TubeGeometry(c, seg, rad, radial, false), m, [0, 0, 0], 1, [0, 0, 0], o); par.add(x); return x;
}
function lathe(par, pts, m, p, s = 1, o = {}, seg = 28, phi0 = 0, phiL = TAU) {
  const x = mesh(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), seg, phi0, phiL), m, p, s, [0, 0, 0], o); par.add(x); return x;
}
const grp = (par, p = [0, 0, 0], ry = 0) => { const g = new THREE.Group(); g.position.set(...p); g.rotation.y = ry; par && par.add(g); return g; };

const vcCache = new Map();
function vcMat(side, glow) {
  const k = side + '|' + glow; if (vcCache.has(k)) return vcCache.get(k);
  const m = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: grad, vertexColors: true, side });
  if (glow) { m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = glow; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor;'); }; m.customProgramCacheKey = () => 'vcglow'; }
  vcCache.set(k, m); return m;
}
// merge static meshes by material (keeps draw calls low on iPad), then ink them
function freeze(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), groups = new Map(), victims = [], lives = [];
  (function walk(o) {
    for (const c of o.children) {
      if (c.userData.live) { lives.push(c); continue; }
      if (c.isMesh && Array.isArray(c.material) && !c.userData.isHull) { if (c.userData.ol && !c.children.some(h => h.userData.isHull)) hull(c, c.userData.ol); continue; }
      if (c.isMesh && !c.isInstancedMesh && !c.userData.keep && !c.userData.isHull) {
        const m0 = c.material, plain = m0.isMeshToonMaterial && !m0.map && !m0.transparent && !m0.vertexColors && !m0.polygonOffset;
        // plain colours share one material per glow level: the colour rides in the vertices, so a whole mouse is a few draws
        const glow = plain ? m0.emissiveIntensity * (m0.emissive.r + m0.emissive.g + m0.emissive.b > 0 ? 1 : 0) : 0;
        const mat = plain ? vcMat(m0.side, glow) : m0;
        const k = mat.uuid + '|' + (c.userData.ol || '') + '|' + c.castShadow + c.receiveShadow;
        if (!groups.has(k)) groups.set(k, { m: mat, ol: c.userData.ol, cast: c.castShadow, recv: c.receiveShadow, g: [] });
        let g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (!g.attributes.normal) g.computeVertexNormals();
        if (plain) { const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([m0.color.r, m0.color.g, m0.color.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld));
        groups.get(k).g.push(g); victims.push(c);
      }
      walk(c);
    }
  })(root);
  for (const v of victims) { while (v.children.length) { const ch = v.children[0]; if (ch.userData.isHull) v.remove(ch); else root.attach(ch); } v.parent.remove(v); }
  const hulls = {};
  for (const { m, ol, cast, recv, g } of groups.values()) {
    const merged = g.length === 1 ? g[0] : mergeGeometries(g, false);
    const x = new THREE.Mesh(merged, m); x.castShadow = cast; x.receiveShadow = recv;
    if (m.transparent) x.renderOrder = 2;
    root.add(x);
    if (ol) { smoothNormals(merged); const hg = new THREE.BufferGeometry(); hg.setAttribute('position', merged.attributes.position); hg.setAttribute('onrm', merged.attributes.onrm); (hulls[ol] ||= []).push(hg); }
  }
  for (const [kind, list] of Object.entries(hulls)) { // one ink pass per kind, whatever the colours
    const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
    const h = new THREE.Mesh(geo, OL[kind]); h.castShadow = h.receiveShadow = false; h.raycast = () => {}; h.userData.isHull = true; root.add(h);
  }
  lives.forEach(l => freeze(l));
  root.userData.frozen = true;
  return root;
}
/* ---------------- painted textures ---------------- */
const TX = {};
function tx(name, rx = 1, ry = rx) { const t = TX[name].clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; }
const ging = (a, b) => canvasTex(32, 32, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.globalAlpha = .55; g.fillStyle = b; g.fillRect(0, 0, w / 2, h); g.fillRect(0, 0, w, h / 2); g.globalAlpha = 1; });
TX.gRed = ging('#fbf1e0', '#c4473a'); TX.gBlue = ging('#f6f1e6', '#4d76b4'); TX.gGreen = ging('#f4f0de', '#6f9440'); TX.gPink = ging('#fbf1ea', '#e38fa0'); TX.gMustard = ging('#fbf3dc', '#d9a531');
function planks(base, vertical = false, n = 4) {
  return canvasTex(128, 128, (g, w, h) => {
    if (vertical) g.setTransform(0, 1, 1, 0, 0, 0);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const y = i * h / n; g.fillStyle = shade(base, TR(-.05, .05)); g.fillRect(0, y + 1, w, h / n - 2);
      g.lineWidth = 1;
      for (let k = 0; k < 5; k++) {
        g.strokeStyle = `rgba(70,40,15,${TR(.12, .26)})`; g.beginPath(); let yy = y + TR(4, h / n - 4); g.moveTo(0, yy);
        for (let x = 0; x <= w; x += 16) g.lineTo(x, yy += TR(-1.5, 1.5)); g.stroke();
      }
      g.fillStyle = 'rgba(55,32,12,.6)'; g.fillRect(0, y, w, 2);
      g.fillStyle = 'rgba(40,25,10,.55)'; g.beginPath(); g.arc(6, y + h / n / 2, 1.6, 0, TAU); g.arc(w - 6, y + h / n / 2, 1.6, 0, TAU); g.fill();
    }
  });
}
TX.wood = planks('#b98552'); TX.woodV = planks('#b98552', true); TX.woodDark = planks('#8e5f36'); TX.floor = planks('#c4935c', false, 5);
TX.woodRed = planks('#b9473a', true, 3); TX.woodGran = planks('#bf9258', true, 5); TX.woodPale = planks('#d2ab78');
TX.bark = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#6e4829'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const x0 = TR(0, w), dark = trnd() < .6; g.strokeStyle = dark ? 'rgba(58,34,17,.6)' : 'rgba(150,104,64,.45)'; g.lineWidth = dark ? TR(2, 6) : TR(1, 2.5);
    g.beginPath(); let x = x0; g.moveTo(x, -10); for (let y = 0; y <= h + 10; y += 20) g.lineTo(x += TR(-3, 3), y); g.stroke();
  }
  for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(50,30,14,.5)'; g.lineWidth = 1.5; const x = TR(0, w), y = TR(0, h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + TR(4, 10), y + TR(-2, 2)); g.stroke(); }
});
TX.rings = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#ddae70'; g.fillRect(0, 0, w, h);
  for (let r = 118; r > 4; r -= TR(6, 11)) {
    g.strokeStyle = `rgba(160,104,52,${TR(.35, .6)})`; g.lineWidth = TR(1.2, 2.4); g.beginPath();
    for (let a = 0; a <= TAU + .01; a += .2) { const rr = r + Math.sin(a * 3 + r) * 1.5; g.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); } g.stroke();
  }
  g.fillStyle = '#a8713a'; g.beginPath(); g.arc(128, 128, 5, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(120,70,30,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(128, 128); g.lineTo(220, 96); g.stroke();
  g.strokeStyle = '#6b4529'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 124, 0, TAU); g.stroke();
});
TX.straw = canvasTex(64, 128, (g, w, h) => {
  g.fillStyle = '#e2bd62'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 170; i++) { g.strokeStyle = tpick(['#f4d987', '#c9983c', '#efcd70', '#b8893a', '#fbe3a0']); g.globalAlpha = .75; g.lineWidth = TR(.8, 1.8); const x = TR(0, w), y = TR(-20, h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + TR(-2, 2), y + TR(18, 60)); g.stroke(); }
  g.globalAlpha = 1;
});
TX.sprig = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#f5ead0'; g.fillRect(0, 0, w, h);
  for (const [x, y] of [[16, 18], [48, 50]]) {
    g.strokeStyle = '#7e9a4e'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 5, y + 6); g.quadraticCurveTo(x, y, x + 4, y - 6); g.stroke();
    g.fillStyle = '#93ad5c'; g.beginPath(); g.ellipse(x - 3, y + 1, 3, 1.6, -.6, 0, TAU); g.ellipse(x + 3, y - 1, 3, 1.6, .7, 0, TAU); g.fill();
    g.fillStyle = '#e48b8f'; g.beginPath(); g.arc(x + 4, y - 7, 2.6, 0, TAU); g.fill();
  }
});
TX.stripes = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#efd2c6'; g.fillRect(0, 0, w, h); g.fillStyle = '#fbefe2';
  for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 6, h);
  g.fillStyle = '#d27a86'; for (let y = 8; y < h; y += 16) { g.beginPath(); g.arc(11, y, 2.2, 0, TAU); g.arc(27, y + 8, 2.2, 0, TAU); g.arc(43, y, 2.2, 0, TAU); g.arc(59, y + 8, 2.2, 0, TAU); g.fill(); }
});
TX.wicker = canvasTex(64, 32, (g, w, h) => {
  g.fillStyle = '#7d532c'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { g.fillStyle = (r + c) % 2 ? '#c89656' : '#b07f45'; const x = c * 14 + (r % 2) * 7 - 4, y = r * 8; g.beginPath(); g.roundRect ? g.roundRect(x, y + 1, 12, 6, 3) : g.rect(x, y + 1, 12, 6); g.fill(); }
});
TX.soil = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#5c3b24'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) { g.fillStyle = tpick(['#7a5236', '#3e2717', '#8a6544', '#4c301c']); g.fillRect(TR(0, w), TR(0, h), TR(1, 3), TR(1, 3)); }
});
TX.spots = canvasTex(128, 64, (g, w, h) => {
  g.fillStyle = '#c9392f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6e6';
  for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(TR(0, w), TR(4, 34), TR(3, 6), TR(2, 4), 0, 0, TAU); g.fill(); }
});
TX.water = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#8cc4c3'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i++) {
    g.strokeStyle = trnd() < .6 ? 'rgba(220,244,236,.55)' : 'rgba(90,150,160,.35)'; g.lineWidth = TR(1, 2.5);
    const y = TR(0, h), x = TR(-20, w); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 10, y - 3, x + 20, y + 3, x + TR(30, 50), y); g.stroke();
  }
});
TX.dimple = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#d2cbbd'; g.fillRect(0, 0, w, h);
  for (let y = 4; y < h; y += 8) for (let x = (y / 8 % 2) * 4 + 2; x < w; x += 8) { g.fillStyle = '#9d968a'; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); g.fillStyle = '#efe9dc'; g.beginPath(); g.arc(x - .6, y - .8, .8, 0, TAU); g.fill(); }
});
TX.plate = canvasTex(64, 64, (g) => {
  g.fillStyle = '#f7f1e4'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#4f78b3'; g.lineWidth = 6; g.beginPath(); g.arc(32, 32, 27, 0, TAU); g.stroke();
  g.fillStyle = '#4f78b3'; for (let a = 0; a < TAU; a += TAU / 6) { g.beginPath(); g.arc(32 + Math.cos(a) * 11, 32 + Math.sin(a) * 11, 2.4, 0, TAU); g.fill(); }
}, { repeat: false });
TX.braid = canvasTex(128, 128, (g) => {
  const cols = ['#c4473a', '#e8c46a', '#7c9a3e', '#4f78b3', '#d9a37a', '#e38fa0'];
  for (let r = 64, i = 0; r > 0; r -= 6, i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(64, 64, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(70,40,20,.35)'; g.lineWidth = 1; g.stroke(); }
}, { repeat: false });
TX.quilt = canvasTex(128, 128, (g) => {
  const cols = ['#c4473a', '#e8c46a', '#7c9a3e', '#4f78b3', '#e8a4a0', '#f4e8cc', '#9b6bb0', '#d9a531'];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const c = tpick(cols); g.fillStyle = c; g.fillRect(x * 32, y * 32, 32, 32);
    if (trnd() < .45) { g.fillStyle = 'rgba(255,250,235,.55)'; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if ((a + b) % 2) g.fillRect(x * 32 + a * 8, y * 32 + b * 8, 8, 8); }
    else if (trnd() < .5) { g.fillStyle = 'rgba(255,250,235,.8)'; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { g.beginPath(); g.arc(x * 32 + 6 + a * 10, y * 32 + 6 + b * 10, 2, 0, TAU); g.fill(); } }
  }
  g.strokeStyle = '#fff8e8'; g.setLineDash([3, 3]); g.lineWidth = 1.5;
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 128); g.moveTo(0, i * 32); g.lineTo(128, i * 32); g.stroke(); }
});
TX.burlap = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#bb9c6c'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(130,100,60,.55)'; g.lineWidth = 1;
  for (let i = 0; i < w; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
});
TX.staves = planks('#9a6a3a', true, 6);
TX.picture = canvasTex(64, 48, (g) => {
  g.fillStyle = '#f6d79a'; g.fillRect(0, 0, 64, 48); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(46, 14, 7, 0, TAU); g.fill();
  g.fillStyle = '#8fa548'; g.beginPath(); g.moveTo(0, 34); g.quadraticCurveTo(20, 18, 40, 32); g.quadraticCurveTo(54, 26, 64, 30); g.lineTo(64, 48); g.lineTo(0, 48); g.fill();
  g.fillStyle = '#5f7d34'; g.beginPath(); g.moveTo(0, 42); g.quadraticCurveTo(30, 30, 64, 44); g.lineTo(64, 48); g.lineTo(0, 48); g.fill();
}, { repeat: false });
TX.endgrain = canvasTex(64, 128, (g, w, h) => {
  g.fillStyle = '#dcae74'; g.fillRect(0, 0, w, h);
  for (let x = 4; x < w; x += TR(4, 8)) { g.strokeStyle = `rgba(170,112,58,${TR(.3, .55)})`; g.lineWidth = TR(1, 2); g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) g.lineTo(x + TR(-1, 1), y); g.stroke(); }
  g.fillStyle = '#6e4829'; g.fillRect(w - 7, 0, 7, h);
});
TX.hatch = canvasTex(64, 64, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3;
  for (let i = -w; i < w * 2; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, h); g.stroke(); }
});
TX.petals = canvasTex(128, 128, (g) => {
  g.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; g.save(); g.translate(64, 64); g.rotate(a); g.fillStyle = i % 2 ? '#f2b630' : '#f7c94a'; g.beginPath(); g.ellipse(0, -40, 8, 22, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(160,90,10,.5)'; g.lineWidth = 1.5; g.stroke(); g.restore(); }
}, { repeat: false });
const radial = (stops, size = 128) => canvasTex(size, size, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, { repeat: false });
TX.glow = radial([[0, 'rgba(255,240,200,1)'], [.35, 'rgba(255,205,120,.55)'], [1, 'rgba(255,190,90,0)']]);
TX.sun = radial([[0, 'rgba(255,252,236,1)'], [.12, 'rgba(255,246,214,1)'], [.3, 'rgba(255,226,160,.5)'], [1, 'rgba(255,214,140,0)']], 256);
TX.puff = radial([[0, 'rgba(255,255,255,.9)'], [.6, 'rgba(250,244,232,.6)'], [1, 'rgba(250,244,232,0)']], 64);
TX.shaft = canvasTex(32, 128, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,240,200,0)'); gr.addColorStop(.25, 'rgba(255,236,190,.9)'); gr.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h); const sg = g.createLinearGradient(0, 0, w, 0); sg.addColorStop(0, 'rgba(0,0,0,1)'); sg.addColorStop(.5, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = sg; g.fillRect(0, 0, w, h);
}, { repeat: false });

/* ---------------- picture bubbles (no words) ---------------- */
const ICON = {
  jar(g) { g.fillStyle = '#e3922f'; g.strokeStyle = '#6b3a12'; g.lineWidth = 6; rr(g, -34, -22, 68, 70, 18); g.fill(); g.stroke(); g.fillStyle = '#e9564a'; rr(g, -40, -40, 80, 24, 10); g.fill(); g.stroke(); g.strokeStyle = '#fff'; g.setLineDash([7, 6]); g.lineWidth = 4; g.beginPath(); g.moveTo(-34, -28); g.lineTo(34, -28); g.stroke(); g.setLineDash([]); g.strokeStyle = '#ffd48a'; g.lineWidth = 7; g.beginPath(); g.moveTo(-18, -8); g.quadraticCurveTo(-20, 18, -10, 34); g.stroke(); },
  heart(g, x = 0, y = 4, s = 1, c = '#ee6d8a') { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; g.strokeStyle = '#8f2a44'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 40); g.bezierCurveTo(-58, 2, -44, -46, 0, -20); g.bezierCurveTo(44, -46, 58, 2, 0, 40); g.fill(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-28, -14); g.quadraticCurveTo(-22, -26, -10, -24); g.stroke(); g.restore(); },
  hearts(g) { ICON.heart(g, -20, 10, .7); ICON.heart(g, 22, -8, .62, '#f48aa0'); },
  moon(g) { g.fillStyle = '#f6c945'; g.strokeStyle = '#8a6514'; g.lineWidth = 6; g.beginPath(); g.arc(0, 4, 42, .6, TAU - .6 + .01, false); g.arc(22, -10, 34, TAU - 1.3, 1.65, true); g.closePath(); g.fill(); g.stroke(); star(g, 30, -30, 13, '#f6c945'); },
  starhouse(g) { star(g, -32, -18, 24, '#f6c945'); house(g, 16, 10, 1); },
  house(g) { house(g, 0, 6, 1.3); },
  ball(g) { const cs = ['#d8473a', '#f6c945', '#3d7fd0', '#7c9a3e']; for (let i = 0; i < 4; i++) { g.fillStyle = cs[i]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 42, i * TAU / 4 + .4, (i + 1) * TAU / 4 + .4); g.fill(); } g.strokeStyle = '#5a3a1e'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 42, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(-16, -18, 10, 6, -.6, 0, TAU); g.fill(); },
  ringheart(g) { g.strokeStyle = '#e0a82a'; g.lineWidth = 12; g.beginPath(); g.arc(-22, 8, 26, 0, TAU); g.stroke(); g.strokeStyle = '#7a5410'; g.lineWidth = 3; g.beginPath(); g.arc(-22, 8, 32, 0, TAU); g.arc(-22, 8, 20, 0, TAU); g.stroke(); g.fillStyle = '#bfe9ff'; g.beginPath(); g.moveTo(-22, -30); g.lineTo(-12, -18); g.lineTo(-22, -10); g.lineTo(-32, -18); g.fill(); ICON.heart(g, 26, 4, .55); },
  sprout(g) { g.fillStyle = '#6b4226'; rr(g, -40, 14, 80, 26, 8); g.fill(); g.fillStyle = '#e8822f'; g.beginPath(); g.moveTo(-6, 16); g.lineTo(6, 16); g.lineTo(0, 40); g.fill(); g.strokeStyle = '#5c8a2e'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -16); g.stroke(); g.fillStyle = '#7fae3c'; g.beginPath(); g.ellipse(-16, -22, 18, 9, -.5, 0, TAU); g.ellipse(16, -26, 18, 9, .5, 0, TAU); g.fill(); },
  cradle(g) { g.strokeStyle = '#6b4226'; g.lineWidth = 7; g.beginPath(); g.arc(0, -20, 56, .6, PI - .6); g.stroke(); g.fillStyle = '#c89656'; g.beginPath(); g.ellipse(0, 6, 40, 22, 0, 0, PI); g.fill(); g.stroke(); g.fillStyle = '#f2ddc0'; g.beginPath(); g.arc(-12, 0, 14, 0, TAU); g.fill(); g.fillStyle = '#e8a4a0'; g.beginPath(); g.arc(14, -4, 16, PI, TAU); g.fill(); },
  arch(g) { g.strokeStyle = '#6b8a3a'; g.lineWidth = 9; g.beginPath(); g.arc(0, 14, 38, PI, TAU); g.lineTo(38, 44); g.moveTo(-38, 14); g.lineTo(-38, 44); g.stroke(); for (const [x, y, c] of [[-38, 0, '#ee6d8a'], [-26, -22, '#fbf3df'], [0, -26, '#ee6d8a'], [26, -22, '#f6c945'], [38, 0, '#ee6d8a'], [-38, 28, '#fbf3df'], [38, 28, '#f6c945']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); g.strokeStyle = '#8f2a44'; g.lineWidth = 2; g.stroke(); } },
  barrel(g) { g.fillStyle = '#a8713a'; g.strokeStyle = '#4a2c12'; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 10, 30, 36, 0, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-30, -6); g.lineTo(30, -6); g.moveTo(-30, 24); g.lineTo(30, 24); g.stroke(); g.fillStyle = '#5ab0e6'; g.beginPath(); g.moveTo(0, -46); g.quadraticCurveTo(14, -28, 0, -22); g.quadraticCurveTo(-14, -28, 0, -46); g.fill(); },
};
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function star(g, x, y, r, c) { g.fillStyle = c; g.strokeStyle = '#8a6514'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr2 = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.closePath(); g.fill(); g.stroke(); }
function house(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#f4e3c2'; g.strokeStyle = '#5a3a1e'; g.lineWidth = 5; g.fillRect(-24, -6, 48, 36); g.strokeRect(-24, -6, 48, 36); g.fillStyle = '#c9472f'; g.beginPath(); g.moveTo(-32, -4); g.lineTo(0, -32); g.lineTo(32, -4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#8a5a2e'; rr(g, -7, 10, 14, 20, 6); g.fill(); g.restore(); }
const bubbleCache = {};
function bubbleTex(icon, border = '#6b4a2b', tail = true) {
  const k = icon + border + tail; if (bubbleCache[k]) return bubbleCache[k];
  return bubbleCache[k] = canvasTex(256, 256, (g) => {
    g.translate(128, 120);
    if (tail) { g.fillStyle = '#fffaf0'; g.strokeStyle = border; g.lineWidth = 5; for (const [x, y, r] of [[-46, 92, 12], [-64, 116, 7]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); } }
    g.fillStyle = '#fffaf0'; g.strokeStyle = border; g.lineWidth = border === '#6b4a2b' ? 8 : 11; g.beginPath(); g.arc(0, 0, 84, 0, TAU); g.fill(); g.stroke();
    g.lineJoin = 'round'; ICON[icon](g);
  }, { repeat: false });
}
function bubble(icon, scale = .95, border) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex(icon, border), depthWrite: false, fog: false }));
  s.scale.setScalar(scale); s.renderOrder = 5; return s;
}
/* ---------------- props kit ---------------- */
const wood = M('#ffffff', { map: tx('wood') }), woodDark = M('#ffffff', { map: tx('woodDark') }), twig = M('#7b5634'), iron = M('#4b4442'), cream = M('#f6ead2'), brass = M('#d6a63c');
const terracotta = M('#c4693c'), stone = M('#b0a690'), stoneDark = M('#8f8778');
function jar(par, p, c, s = 1, inside = false) {
  const g = grp(par, p); const MM = inside ? Mi : M;
  add(g, G.cyl, MM(c), [0, .1 * s, 0], [.085 * s, .2 * s, .085 * s]);
  add(g, G.cyl, MM('#f4e6c8'), [0, .215 * s, 0], [.098 * s, .04 * s, .098 * s]);
  add(g, G.sphLo, MM('#f4e6c8'), [0, .245 * s, 0], [.04 * s, .03 * s, .04 * s], [0, 0, 0], { ol: false });
  return g;
}
const JARC = ['#d98a2b', '#b8402f', '#7c9a3e', '#7a3d5c', '#e3b23c', '#c46a3a'];
function pumpkin(par, p, s = 1, ry = 0) {
  const g = new THREE.SphereGeometry(1, 24, 14), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), a = Math.atan2(z, x), k = 1 + .07 * Math.cos(a * 8); q.setXYZ(i, x * k, q.getY(i) * .72, z * k); }
  g.computeVertexNormals();
  const x = add(par, g, M('#e1802e'), [p[0], p[1] + .26 * s, p[2]], .36 * s, [0, ry, 0]);
  add(par, G.cyl, M('#6b7a2e'), [p[0], p[1] + .5 * s, p[2]], [.04 * s, .14 * s, .04 * s], [.2, 0, .1]);
  return x;
}
function cabbage(par, p, s = 1) {
  add(par, G.sph, M('#b9d07a'), [p[0], p[1] + .2 * s, p[2]], [.22 * s, .2 * s, .22 * s]);
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + R(-.2, .2); add(par, G.sph, M(i % 2 ? '#7fa24a' : '#8fb158'), [p[0] + Math.cos(a) * .2 * s, p[1] + .16 * s, p[2] + Math.sin(a) * .2 * s], [.22 * s, .05 * s, .16 * s], [0, -a, .55], { ol: 'fine' }); }
}
function carrotTop(par, p, s = 1) {
  add(par, G.sphLo, M('#e8822f'), [p[0], p[1] + .02, p[2]], [.06 * s, .04 * s, .06 * s], [0, 0, 0], { ol: false });
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + R(0, 1); add(par, G.cone, M(i % 2 ? '#5f8f2e' : '#78a83c'), [p[0] + Math.cos(a) * .05, p[1] + .16 * s, p[2] + Math.sin(a) * .05], [.04 * s, .3 * s, .04 * s], [Math.sin(a) * .35, 0, -Math.cos(a) * .35], { ol: 'fine' }); }
}
function basket(par, p, fill, s = 1) {
  const g = grp(par, p);
  lathe(g, [[.2, 0], [.26, .05], [.3, .24], [.32, .28]], M('#ffffff', { map: tx('wicker', 4, 1.4), side: THREE.DoubleSide }), [0, 0, 0], s);
  rod(g, [-.28 * s, .26 * s, 0], [.28 * s, .26 * s, 0], .02 * s, M('#a8773f'), { ol: 'fine' });
  tube(g, [[-.28 * s, .26 * s, 0], [0, .6 * s, 0], [.28 * s, .26 * s, 0]], .025 * s, M('#a8773f'), { ol: 'fine' }, 12, 5);
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; const pp = [Math.cos(a) * .13 * s, .26 * s, Math.sin(a) * .13 * s]; if (fill === 'apple') add(g, G.sphLo, M(i % 2 ? '#c8402f' : '#d9a531'), pp, .09 * s, [0, 0, 0], { ol: 'fine' }); else if (fill === 'carrot') add(g, G.cone, M('#e8822f'), pp, [.05 * s, .3 * s, .05 * s], [R(-.6, .6), 0, R(-.6, .6)], { ol: 'fine' }); else add(g, G.sph, M('#9bbd5e'), pp, .1 * s, [0, 0, 0], { ol: 'fine' }); }
  return g;
}
function lantern(par, p, glowScale = 1) {
  const g = grp(par, p);
  add(g, G.box, iron, [0, .18, 0], [.2, .03, .2]); add(g, G.box, iron, [0, -.02, 0], [.22, .04, .22]);
  add(g, G.cyl, M('#ffd27a', { glow: 1.1 }), [0, .08, 0], [.08, .18, .08], [0, 0, 0], { ol: false, cast: false });
  for (const [x, z] of [[-.09, -.09], [.09, -.09], [-.09, .09], [.09, .09]]) rod(g, [x, -.02, z], [x, .18, z], .012, iron, { ol: false });
  add(g, G.cone, iron, [0, .27, 0], [.15, .14, .15]);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glow, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .8, fog: false }));
  s.position.set(0, .08, 0); s.scale.setScalar(1.1 * glowScale); s.userData.keep = true; g.add(s); glows.push(s);
  return g;
}
const glows = [];
function lampPost(par, p) {
  const g = grp(par, p); const y = heightAt(p[0], p[2]); g.position.y = y;
  tube(g, [[0, 0, 0], [.05, .8, 0], [-.04, 1.5, 0], [.1, 2.0, 0], [.35, 2.15, 0]], .05, twig, {}, 16, 6);
  rod(g, [.32, 2.15, 0], [.32, 1.95, 0], .01, iron, { ol: false });
  lantern(g, [.32, 1.72, 0]);
  return g;
}
const OPEN = 1.02, RI = 2.62, H = 6.0;
const wallAt = (phi, r, y = 0) => [r * Math.sin(phi), y, r * Math.cos(phi)];
const faceIn = phi => phi + PI;

/* ================================================================ Hedgerow life, laid out as a diorama */
const streamX = z => 18.3 + .7 * Math.sin(z * .21 + .6);
const HOMES = [[-12, -8.5], [-4, -8.5]];
const STAR = [-11, 8.5];
const PATHS = [
  [[-20, 1.3], [-12, 1], [-4, .7], [3, 1.2], [9, .8], [15.9, 1.1]],
  [[-12, -6.4], [-12.3, -3.2], [-12, 1]],
  [[-4, -6.4], [-3.7, -3], [-4, .7]],
  [[3, 1.2], [3.7, -3.5], [4.6, -8.6]],
];
function distSeg(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
function pathDist(x, z) { let d = 99; for (const p of PATHS) for (let i = 1; i < p.length; i++) d = Math.min(d, distSeg(x, z, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1])); return d; }
// the play area is flat (the mice walk at y = 0); the land rises to the hedge and dips to the stream
function heightAt(x, z) {
  const qx = Math.max(-19.5 - x, x - 15.6, 0), qz = Math.max(-11.7 - z, z - 13.6, 0);
  let y = (fbm(x, z) - .5) * .6 * smooth(0, 3, Math.hypot(qx, qz));
  y += smooth(-11.7, -15.5, z) * 1.7;
  const d = Math.abs(x - streamX(z)); y -= (1 - smooth(1.3, 2.5, d)) * .8;
  return y;
}
function blocked(x, z, m = 0) {
  if (Math.abs(x - streamX(z)) < 1.9 + m) return true;
  for (const [hx, hz] of HOMES) if (Math.hypot(x - hx, z - hz) < 2.6 + m) return true;
  if (Math.abs(x - 5) < 1.8 + m && Math.abs(z + 10) < 1 + m) return true;
  return false;
}

/* ---------------- things the mice build: one toy model per blueprint ---------------- */
const ripeM = M('#8fb045');
TX.top = canvasTex(16, 128, (g, w, h) => { const cs = ['#d8473a', '#fbf3df', '#f2c53a', '#3d7fd0', '#fbf3df', '#7c9a3e', '#d8473a', '#f2c53a']; cs.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * h / cs.length, w, h / cs.length + 1); }); });
function heartGeo(s = 1, depth = .05) {
  const h = new THREE.Shape(); h.moveTo(0, -.5 * s); h.bezierCurveTo(-.75 * s, -.05 * s, -.55 * s, .55 * s, 0, .22 * s); h.bezierCurveTo(.55 * s, .55 * s, .75 * s, -.05 * s, 0, -.5 * s);
  return new THREE.ExtrudeGeometry(h, { depth, bevelEnabled: true, bevelSize: .02 * s, bevelThickness: .02 * s, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -depth / 2);
}
function starGeo(r = .55, depth = .22) {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, rr = i % 2 ? r * .45 : r; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2 }).translate(0, 0, -depth / 2);
}
function buildStump() {
  const stump = grp(null), stumpLive = [];
  {
  const st = stump, bark = M('#ffffff', { map: tx('bark', 7, 2) }), cut = M('#ffffff', { map: tx('endgrain', 1, 1), side: THREE.DoubleSide });
  const outer = [[3.9, 0], [3.4, .35], [3.12, .9], [3.0, 1.8], [3.03, 3.4], [2.98, 5.2], [2.95, H]];
  lathe(st, outer, bark, [0, 0, 0], 1, {}, 56, OPEN, TAU - 2 * OPEN);
  // painted walls inside: sprig paper below, rose stripes above
  lathe(st, [[RI, .1], [RI, 3.0]], Mi('#ffffff', { map: tx('sprig', 10, 3), side: THREE.BackSide, glow: .5 }), [0, 0, 0], 1, { ol: false, recv: false }, 48, OPEN, TAU - 2 * OPEN);
  lathe(st, [[RI, 3.24], [RI, H - .05]], Mi('#ffffff', { map: tx('stripes', 12, 3), side: THREE.BackSide, glow: .5 }), [0, 0, 0], 1, { ol: false, recv: false }, 48, OPEN, TAU - 2 * OPEN);
  lathe(st, [[RI - .01, 2.98], [RI - .01, 3.26]], Mi('#9a6a3a', { side: THREE.BackSide }), [0, 0, 0], 1, { ol: false, recv: false }, 48, OPEN, TAU - 2 * OPEN);
  // the two cut faces of the wall
  for (const phi of [OPEN, TAU - OPEN]) {
    const sh = new THREE.Shape(); sh.moveTo(RI, 0); for (const [r, y] of outer) sh.lineTo(r, y); sh.lineTo(RI, H); sh.closePath();
    const g = new THREE.ShapeGeometry(sh); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - RI) / 1.3, p.getY(i) / H);
    add(st, g, cut, [0, 0, 0], 1, [0, phi - PI / 2, 0]);
  }
  // roof deck with growth rings, floors and ceiling
  const deck = new THREE.CircleGeometry(2.97, 56, OPEN - PI / 2, TAU - 2 * OPEN); deck.rotateX(-PI / 2);
  add(st, deck, M('#ffffff', { map: TX.rings, side: THREE.DoubleSide }), [0, H, 0]);
  const deckUnder = deck.clone(); add(st, deckUnder, Mi('#c99a62', { side: THREE.DoubleSide }), [0, H - .2, 0], 1, [0, 0, 0], { ol: false, recv: false });
  const slab = new THREE.CylinderGeometry(RI, RI, .24, 56, 1, false, OPEN, TAU - 2 * OPEN);
  add(st, slab, [Mi('#9a6a3a'), Mi('#ffffff', { map: tx('floor', 3, 3) }), Mi('#c99a62')], [0, 3.1, 0], 1, [0, 0, 0], { recv: false });
  const fl = new THREE.CircleGeometry(RI, 56, OPEN - PI / 2, TAU - 2 * OPEN); fl.rotateX(-PI / 2);
  add(st, fl, Mi('#ffffff', { map: tx('floor', 3, 3) }), [0, .1, 0], 1, [0, 0, 0], { ol: false, recv: false });
  for (const phi of [OPEN, TAU - OPEN]) for (const [y, h] of [[3.1, .24], [H - .1, .2], [.05, .1]]) { const b = add(st, G.box, cut, [Math.sin(phi) * RI / 2, y, Math.cos(phi) * RI / 2], [.06, h, RI], [0, phi, 0]); }

  /* ground floor: the kitchen */
  const KF = .1;
  { const g = grp(st, wallAt(PI + .55, 2.05, KF), faceIn(PI + .55)); // range
    add(g, G.box, Mi('#4b4442', { glow: .25 }), [0, .52, 0], [1.1, 1.0, .7]); add(g, G.box, Mi('#2f2b2a', { glow: .2 }), [0, 1.05, 0], [1.16, .07, .76]);
    add(g, G.box, M('#ff9a3c', { glow: 1.4 }), [-.18, .42, .36], [.42, .3, .02], [0, 0, 0], { ol: false });
    add(g, G.box, Mi('#6a625c'), [.3, .42, .36], [.3, .38, .02]); add(g, G.sphLo, brass, [.3, .44, .38], .03, [0, 0, 0], { ol: false });
    rod(g, [.32, 1.08, -.18], [.32, 2.98, -.18], .09, Mi('#3a3534'));
    add(g, G.sph, Mi('#4f78b3'), [-.2, 1.22, 0], [.17, .14, .17]); rod(g, [-.05, 1.22, 0], [.05, 1.32, 0], .025, Mi('#4f78b3'));
    tube(g, [[-.33, 1.3, 0], [-.2, 1.42, 0], [-.07, 1.3, 0]], .02, Mi('#2f2b2a'), {}, 10, 5);
    rod(g, [-.55, .85, .38], [.55, .85, .38], .02, brass, { ol: false });
    add(g, G.box, Mi('#ffffff', { map: tx('gRed', 3, 3) }), [-.25, .7, .39], [.22, .3, .01], [0, 0, 0], { ol: 'fine' });
    const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glow, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .7, fog: false, color: '#ffb060' }));
    fire.position.set(-.18, .42, .55); fire.scale.setScalar(1.3); fire.userData.keep = true; g.add(fire); glows.push(fire);
  }
  for (const [k, a] of [[0, PI + 1.0], [1, PI + 1.18]]) { const p = wallAt(a, 2.5, KF + 1.75 - k * .15); const g = grp(st, p, faceIn(a)); add(g, G.cyl, Mi('#c87a3a'), [0, 0, 0], [.17, .04, .17], [PI / 2, 0, 0]); add(g, G.box, Mi('#6b4226'), [0, .27, 0], [.04, .3, .03]); }
  { const g = grp(st, wallAt(PI - .02, 2.36, KF), faceIn(PI - .02)); // dresser
    const dw = M('#ffffff', { map: tx('woodV', 2, 1), glow: .42 });
    add(g, G.box, dw, [0, .45, 0], [1.3, .9, .46]); add(g, G.box, dw, [0, 1.62, -.13], [1.26, 1.45, .2]);
    for (const y of [1.25, 1.75, 2.25]) add(g, G.box, Mi('#8e5f36'), [0, y, -.05], [1.3, .05, .34]);
    add(g, G.box, Mi('#7a4f2c'), [0, 2.38, -.08], [1.4, .08, .38]);
    for (const x of [-.32, .32]) { add(g, G.box, Mi('#c99a62'), [x, .45, .235], [.56, .74, .02]); add(g, G.sphLo, brass, [x * .3, .5, .26], .035, [0, 0, 0], { ol: false }); }
    const plate = Mi('#ffffff', { map: TX.plate, glow: .3 });
    for (const y of [1.48, 1.98]) for (const x of [-.4, 0, .4]) add(g, new THREE.CircleGeometry(.17, 20), plate, [x, y, -.02], 1, [-.15, 0, 0], { ol: 'fine' });
    for (const x of [-.45, -.1, .2, .48]) { const c = pick(['#4f78b3', '#e8c46a', '#c4473a', '#f4e6c8']); lathe(g, [[0, 0], [.08, .01], [.09, .1], [.06, .18], [.07, .22]], Mi(c), [x, 1.28, .02], 1, { ol: 'fine' }, 12); }
    for (let i = 0; i < 5; i++) jar(g, [-.5 + i * .25, 2.29, .0], JARC[i], .9, true);
  }
  { const g = grp(st, wallAt(PI - .78, 2.52, KF), faceIn(PI - .78)); // shelves of jars
    for (const y of [1.45, 2.05]) { add(g, G.box, Mi('#8e5f36'), [0, y, 0], [.95, .05, .26]); for (let i = 0; i < 4; i++) jar(g, [-.33 + i * .22, y + .03, 0], JARC[(i + (y > 2 ? 2 : 0)) % JARC.length], 1, true); }
    for (const [x, y] of [[-.4, 1.45], [.4, 1.45], [-.4, 2.05], [.4, 2.05]]) add(g, G.box, Mi('#6b4226'), [x, y - .1, -.08], [.04, .18, .1]);
    // strings of onions and herbs
    for (let i = 0; i < 5; i++) add(g, G.sphLo, Mi('#d9a85a'), [.55, 2.4 - i * .14, .02], .06, [0, 0, 0], { ol: 'fine' });
    for (let i = 0; i < 3; i++) add(g, G.cone, Mi('#7c9a3e'), [-.55 + i * .1, 2.42, .03], [.05, .22, .05], [PI, 0, 0], { ol: 'fine' });
  }
  { const g = grp(st, [.15, KF, -.45]); // table and chairs
    for (const [x, z] of [[-.55, -.32], [.55, -.32], [-.55, .32], [.55, .32]]) add(g, G.cyl, Mi('#8e5f36'), [x, .38, z], [.04, .76, .04]);
    add(g, G.box, Mi('#ffffff', { map: tx('woodPale') }), [0, .77, 0], [1.3, .06, .82]);
    add(g, G.box, Mi('#ffffff', { map: tx('gRed', 6, 4), glow: .45 }), [0, .81, 0], [1.38, .025, .9], [0, 0, 0], { ol: 'fine' });
    add(g, G.sph, Mi('#e8c46a'), [-.25, .93, .05], [.17, .12, .17]); rod(g, [-.12, .95, .05], [-.0, 1.03, .05], .025, Mi('#e8c46a')); add(g, G.sphLo, Mi('#e8c46a'), [-.25, 1.06, .05], .05);
    add(g, G.sph, Mi('#d39a55'), [.25, .9, -.08], [.24, .1, .12], [0, .3, 0]);
    for (const [x, z] of [[.42, .22], [-.48, -.2]]) { add(g, G.cyl, Mi('#f4e6c8'), [x, .87, z], [.06, .1, .06]); }
    add(g, new THREE.CircleGeometry(1, 28).rotateX(-PI / 2), Mi('#ffffff', { map: TX.braid, glow: .35 }), [0, .015, .1], [1.2, 1, .85], [0, 0, 0], { ol: false, cast: false });
    for (const [x, ry] of [[-.95, PI / 2], [1.05, -PI / 2]]) { const c = grp(g, [x, 0, 0], ry); for (const [a, b] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) add(c, G.cyl, Mi('#8e5f36'), [a, .22, b], [.03, .44, .03]); add(c, G.box, Mi('#c99a62'), [0, .46, 0], [.42, .05, .42]); add(c, G.box, Mi('#c99a62'), [0, .78, -.19], [.42, .58, .05]); add(c, G.box, Mi('#ffffff', { map: tx('gGreen', 2, 2) }), [0, .5, 0], [.34, .05, .34], [0, 0, 0], { ol: 'fine' }); }
  }
  basket(st, [1.25, KF, -1.55], 'carrot', .9);
  { const l = lantern(st, [.1, 2.35, -.5], 1.4); rod(st, [.1, 2.65, -.5], [.1, 2.98, -.5], .01, iron, { ol: false }); }
  { const a = PI - 1.38, p = wallAt(a, 2.15, KF); const g = grp(st, p, faceIn(a) + .2); // ladder up
    for (const x of [-.25, .25]) rod(g, [x, 0, .35], [x, 3.25, -.12], .045, M('#9a6a3a', { glow: .3 }));
    for (let i = 1; i < 7; i++) { const t = i / 7; rod(g, [-.25, t * 3.25, .35 - t * .47], [.25, t * 3.25, .35 - t * .47], .03, M('#b98552', { glow: .3 })); }
  }
  /* upper floor: the bedroom */
  const UF = 3.22;
  { const a = PI + .5, g = grp(st, wallAt(a, 1.6, UF), faceIn(a)); // bed with patchwork quilt
    const bw = Mi('#9a6a3a');
    add(g, G.box, bw, [0, .22, 0], [1.05, .26, 1.7]); add(g, G.box, bw, [0, .52, -.86], [1.1, 1.0, .08]); add(g, G.box, bw, [0, .38, .86], [1.1, .6, .08]);
    for (const x of [-.53, .53]) for (const z of [-.86, .86]) add(g, G.sphLo, Mi('#7a4f2c'), [x, z < 0 ? 1.06 : .72, z], .07);
    add(g, G.box, Mi('#f4ead6'), [0, .42, 0], [.95, .14, 1.62]);
    add(g, G.box, Mi('#ffffff', { map: TX.quilt, glow: .5 }), [0, .53, .22], [1.02, .1, 1.18], [0, 0, 0], { ol: 'fine' });
    add(g, G.box, Mi('#ffffff', { map: TX.quilt, glow: .5 }), [-.52, .36, .22], [.04, .32, 1.18], [0, 0, 0], { ol: false });
    add(g, G.box, Mi('#ffffff', { map: TX.quilt, glow: .5 }), [.52, .36, .22], [.04, .32, 1.18], [0, 0, 0], { ol: false });
    add(g, G.sph, Mi('#fbf4e6'), [0, .58, -.55], [.36, .1, .2]);
    add(g, G.sph, Mi('#ffffff', { map: TX.quilt }), [0, .62, .15], [.32, .12, .45], [0, 0, 0], { ol: 'fine' }); // the sleeper under the quilt
  }
  { const a = PI - .24, g = grp(st, wallAt(a, 1.9, UF), faceIn(a)); // cradle
    const rock = grp(g, [0, 0, 0]); rock.userData.live = true; stumpLive.push(rock);
    for (const z of [-.3, .3]) { const t = new THREE.TorusGeometry(.42, .03, 6, 16, PI * .55); add(rock, t, Mi('#8e5f36'), [0, .5, z], 1, [0, 0, PI + PI * .225]); }
    const bowl = new THREE.SphereGeometry(.38, 18, 10, 0, TAU, PI / 2, PI / 2);
    add(rock, bowl, Mi('#ffffff', { map: tx('wicker', 5, 2), side: THREE.DoubleSide }), [0, .42, 0], [1, .8, 1.35]);
    add(rock, G.sph, Mi('#fbf4e6'), [0, .42, 0], [.34, .04, .46], [0, 0, 0], { ol: false });
    add(rock, G.sph, Mi('#ffffff', { map: tx('gPink', 3, 3) }), [0, .46, .08], [.27, .08, .3], [0, 0, 0], { ol: 'fine' });
    rock.userData.rock = true;
  }
  { const a = PI - .82; const p = wallAt(a, 2.57, UF + 1.45); const g = grp(st, p, faceIn(a)); // round window
    add(g, new THREE.CircleGeometry(.36, 24), M('#fff3cc', { glow: 1.0 }), [0, 0, -.01], 1, [0, 0, 0], { ol: false, cast: false });
    add(g, new THREE.TorusGeometry(.38, .055, 8, 28), Mi('#8e5f36'), [0, 0, 0]);
    add(g, G.box, Mi('#8e5f36'), [0, 0, .01], [.04, .72, .03]); add(g, G.box, Mi('#8e5f36'), [0, 0, .01], [.72, .04, .03]);
    for (const x of [-.4, .4]) add(g, G.box, Mi('#ffffff', { map: tx('gBlue', 2, 2) }), [x, .02, .04], [.2, .78, .02], [0, 0, x > 0 ? -.12 : .12], { ol: 'fine' });
    add(g, G.box, Mi('#8e5f36'), [0, -.42, .08], [.9, .05, .18]);
    const pot = grp(g, [.2, -.4, .1]); lathe(pot, [[.06, 0], [.08, .1], [.09, .12]], Mi('#c4693c'), [0, 0, 0], 1, {}, 10); for (let i = 0; i < 3; i++) add(pot, G.sphLo, Mi(['#e38fa0', '#f6c945', '#fff6e6'][i]), [-.04 + i * .04, .17 + (i % 2) * .03, 0], .045, [0, 0, 0], { ol: 'fine' });
  }
  { const a = PI - 1.32, g = grp(st, wallAt(a, 2.3, UF), faceIn(a)); // bookshelf
    add(g, G.box, Mi('#ffffff', { map: tx('woodV') }), [0, .7, -.1], [.62, 1.4, .06]);
    for (const x of [-.3, .3]) add(g, G.box, Mi('#8e5f36'), [x, .7, 0], [.04, 1.4, .3]);
    for (const y of [0, .45, .9, 1.38]) add(g, G.box, Mi('#8e5f36'), [0, y + .02, 0], [.62, .04, .3]);
    for (const y of [.06, .51, .96]) { let x = -.25; while (x < .23) { const w = R(.04, .07), h = R(.22, .34); add(g, G.box, Mi(pick(['#c4473a', '#4f78b3', '#7c9a3e', '#e8c46a', '#9b6bb0', '#c46a3a'])), [x + w / 2, y + h / 2, .02], [w, h, .22], [0, 0, R(-.06, .06)], { ol: 'fine' }); x += w + .01; } }
  }
  { const a = PI + .08, p = wallAt(a, 2.58, UF + 1.6); const g = grp(st, p, faceIn(a)); // picture
    add(g, G.box, Mi('#c99a3e'), [0, 0, 0], [.5, .4, .04]); add(g, G.box, Mi('#ffffff', { map: TX.picture, glow: .4 }), [0, 0, .025], [.42, .32, .01], [0, 0, 0], { ol: false });
  }
  { const a = PI + 1.08, g = grp(st, wallAt(a, 2.15, UF), faceIn(a)); // side table + candle
    for (const [x, z] of [[-.18, -.14], [.18, -.14], [-.18, .14], [.18, .14]]) add(g, G.cyl, Mi('#8e5f36'), [x, .3, z], [.03, .6, .03]);
    add(g, G.cyl, Mi('#c99a62'), [0, .62, 0], [.3, .04, .24]);
    add(g, G.cyl, Mi('#f6ead2'), [.05, .74, 0], [.035, .2, .035]); add(g, G.sphLo, M('#ffc25a', { glow: 1.6 }), [.05, .88, 0], [.03, .06, .03], [0, 0, 0], { ol: false, cast: false });
    const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glow, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .85, fog: false })); c.position.set(.05, .88, 0); c.scale.setScalar(.9); c.userData.keep = true; g.add(c); glows.push(c);
    for (let i = 0; i < 3; i++) add(g, G.box, Mi(['#4f78b3', '#c4473a', '#e8c46a'][i]), [-.1, .67 + i * .045, 0], [.16, .04, .12], [0, i * .3, 0], { ol: 'fine' });
  }
  add(st, new THREE.CircleGeometry(1, 28).rotateX(-PI / 2), Mi('#ffffff', { map: TX.braid, glow: .35 }), [.3, UF + .01, -.1], [.85, 1, .6], [0, .4, 0], { ol: false, cast: false });
  { // bunting around the bedroom wall
    const cols = ['#c4473a', '#e8c46a', '#4f78b3', '#7c9a3e', '#e38fa0'];
    for (let i = 0, a = PI - 1.7; a < PI + 1.7; a += .2, i++) { const sag = Math.sin((a - (PI - 1.7)) / 3.4 * PI * 6) * .05; const p = wallAt(a, 2.5, UF + 2.35 - Math.abs(sag)); const tri = new THREE.ConeGeometry(.08, .16, 3); add(st, tri, Mi(cols[i % 5]), p, 1, [PI, faceIn(a), 0], { ol: false, cast: false }); }
  }
  /* outside: door, windows, fungus steps, roots, moss and ivy */
  { const a = 1.82, g = grp(st, wallAt(a, 2.99, 0), a);
    const sh = new THREE.Shape(); sh.moveTo(-.45, 0); sh.lineTo(-.45, 1.05); sh.absarc(0, 1.05, .45, PI, 0, true); sh.lineTo(.45, 0); sh.closePath();
    const dg = new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 });
    const uv = dg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.1 + .5, uv.getY(i) * .66);
    add(g, dg, M('#ffffff', { map: TX.woodRed }), [0, .05, -.02]);
    const fr = new THREE.Shape(); fr.moveTo(-.6, 0); fr.lineTo(-.6, 1.05); fr.absarc(0, 1.05, .6, PI, 0, true); fr.lineTo(.6, 0); fr.lineTo(.48, 0); fr.lineTo(.48, 1.05); fr.absarc(0, 1.05, .48, 0, PI, false); fr.lineTo(-.48, 0); fr.closePath();
    add(g, new THREE.ExtrudeGeometry(fr, { depth: .12, bevelEnabled: false }), M('#8e6a44'), [0, .02, -.05]);
    for (const y of [.35, 1.0]) add(g, G.box, iron, [-.12, y, .1], [.5, .05, .02], [0, 0, 0], { ol: false });
    add(g, G.sphLo, brass, [.28, .65, .14], .05, [0, 0, 0], { ol: false });
    add(g, G.cyl, stone, [0, .04, .45], [.55, .08, .32], [0, 0, 0]);
    lantern(g, [.8, 1.55, .25]); rod(g, [.8, 1.85, .25], [.8, 1.85, -.05], .03, iron, { ol: false });
    // a little boot-scraper and flower pot by the door
    lathe(g, [[.12, 0], [.16, .2], [.18, .24]], terracotta, [-.8, 0, .35], 1, {}, 12);
    for (let i = 0; i < 4; i++) add(g, G.sphLo, M(['#e38fa0', '#f6c945', '#fff6e6', '#c98ad6'][i]), [-.8 + R(-.1, .1), .32 + R(0, .1), .35 + R(-.08, .08)], .06, [0, 0, 0], { ol: 'fine' });
  }
  for (const [a, y, r] of [[2.4, 3.9, .34], [-2.05, 2.6, .3], [-2.6, 4.6, .26]]) { const g = grp(st, wallAt(a, 3.02, y), a);
    add(g, new THREE.CircleGeometry(r, 24), M('#ffe7a8', { glow: .9 }), [0, 0, 0], 1, [0, 0, 0], { ol: false, cast: false });
    add(g, new THREE.TorusGeometry(r + .02, .05, 8, 26), M('#8e5f36'), [0, 0, .02]);
    add(g, G.box, M('#8e5f36'), [0, 0, .03], [.04, r * 2, .03]); add(g, G.box, M('#8e5f36'), [0, 0, .03], [r * 2, .04, .03]);
    add(g, G.box, M('#ffffff', { map: tx('wood') }), [0, -r - .1, .1], [r * 2.4, .14, .2]);
    for (let i = 0; i < 5; i++) add(g, G.sphLo, M(['#e38fa0', '#f6c945', '#fff6e6', '#c4473a', '#c98ad6'][i]), [-r + i * r * .5, -r + .04, .12], .07, [0, 0, 0], { ol: 'fine' });
  }
  for (let i = 0; i < 7; i++) { const a = -1.25 - i * .23, y = .75 + i * .78; // bracket-fungus steps
    add(st, new THREE.CylinderGeometry(.58, .5, .13, 20, 1, false, a - PI / 2, PI), M(i % 2 ? '#e3c58e' : '#ead2a0'), [0, y, 0], 1, [0, 0, 0]);
    const g = new THREE.CylinderGeometry(.62, .62, .13, 20, 1, false, a - PI / 2, PI); g.translate(Math.sin(a) * 2.92, 0, Math.cos(a) * 2.92);
  }
  // (fungus half-discs sit against the bark)
  st.children.slice(-7).forEach((m, i) => { const a = -1.25 - i * .23; m.position.x = Math.sin(a) * 2.95; m.position.z = Math.cos(a) * 2.95; });
  for (const a of [-2.5, -1.45, 1.28, 2.25, 3.05, -.6 + TAU]) { if (Math.abs(((a % TAU) + TAU) % TAU) < OPEN || TAU - ((a % TAU + TAU) % TAU) < OPEN) continue; // roots
    const d = [Math.sin(a), Math.cos(a)];
    tube(st, [[d[0] * 2.9, .9, d[1] * 2.9], [d[0] * 3.6, .45, d[1] * 3.6], [d[0] * 4.3, .08, d[1] * 4.3], [d[0] * 4.8, -.05, d[1] * 4.8]], .26, bark, {}, 16, 8);
  }
  for (let i = 0; i < 16; i++) { const a = OPEN + .1 + i * (TAU - 2 * OPEN - .2) / 15; add(st, G.sph, M(pick(['#7c9a3e', '#8fae4c', '#6b8a36'])), [Math.sin(a) * 2.85, H + .04, Math.cos(a) * 2.85], [R(.25, .4), R(.08, .14), R(.2, .3)], [0, R(0, TAU), 0], { ol: 'leaf' }); }
  { // ivy up the left cut edge
    const a = TAU - OPEN - .06, pts = []; for (let i = 0; i <= 8; i++) { const y = i * .72; pts.push([Math.sin(a) * (3.05 + Math.sin(i) * .05), y, Math.cos(a) * (3.05) + .1]); }
    tube(st, pts, .03, M('#5b6e2f'), { ol: false }, 30, 5);
    for (let i = 0; i < 30; i++) { const y = R(.3, 5.6), aa = a + R(-.12, .05); add(st, G.sphLo, M(pick(['#4f7a2c', '#5f8f34', '#3f6626'])), [Math.sin(aa) * 3.12, y, Math.cos(aa) * 3.12 + .1], [.13, .1, .03], [0, aa, R(0, TAU)], { ol: 'leaf' }); }
  }
  /* on the roof: railing, flag, bunting, thimble chimney, pots */
  const rail = M('#9a6a3a');
  for (let a = OPEN + .14; a < TAU - OPEN - .1; a += .3) rod(st, [Math.sin(a) * 2.78, H, Math.cos(a) * 2.78], [Math.sin(a) * 2.78, H + .62, Math.cos(a) * 2.78], .04, rail);
  for (const y of [.36, .62]) { const t = new THREE.TorusGeometry(2.78, .035, 6, 64, TAU - 2 * (OPEN + .14)); t.rotateX(-PI / 2); add(st, t, rail, [0, H + y, 0], 1, [0, OPEN + .14 - PI / 2, 0]); }
  { const pole = [Math.sin(PI + .55) * 2.35, H, Math.cos(PI + .55) * 2.35];
    rod(st, pole, [pole[0], H + 2.1, pole[2]], .035, M('#7a4f2c'));
    const fl = new THREE.Shape(); fl.moveTo(0, 0); fl.lineTo(.62, -.17); fl.lineTo(0, -.36); fl.closePath();
    const flag = add(st, new THREE.ShapeGeometry(fl), M('#f0bf3a', { side: THREE.DoubleSide }), [pole[0], H + 2.06, pole[2]], 1, [0, .5, 0]); flag.userData.keep = true; flag.userData.flag = true; stumpLive.push(flag);
    const ends = [[Math.sin(PI - 1.0) * 2.78, H + .62, Math.cos(PI - 1.0) * 2.78], [Math.sin(PI + 1.6) * 2.78, H + .62, Math.cos(PI + 1.6) * 2.78]];
    const cols = ['#c4473a', '#e8c46a', '#4f78b3', '#7c9a3e', '#e38fa0', '#fbf3df'];
    for (const e of ends) { const top = new V3(pole[0], H + 1.95, pole[2]), end = new V3(...e); const n = 7; const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = top.clone().lerp(end, t); p.y -= Math.sin(t * PI) * .35; pts.push(p); }
      tube(st, pts.map(p => p.toArray()), .012, M('#5c3f24'), { ol: false, cast: false }, 16, 4);
      for (let i = 1; i < n; i++) { const tri = new THREE.ConeGeometry(.12, .24, 3); add(st, tri, M(cols[i % cols.length]), [pts[i].x, pts[i].y - .13, pts[i].z], 1, [PI, R(0, TAU), 0], { ol: 'fine', cast: false }); } }
  }
  { const a = PI - .45, p = wallAt(a, 1.85, H); // thimble chimney
    lathe(st, [[.36, 0], [.36, .08], [.33, .55], [.3, .68], [.22, .76], [.0, .79]], M('#ffffff', { map: tx('dimple', 8, 3) }), p, 1, {}, 24);
    add(st, new THREE.TorusGeometry(.36, .04, 8, 24).rotateX(PI / 2), M('#bdb6a8'), [p[0], .06 + H, p[2]]);
  }
  for (const [a, r] of [[PI + 1.25, 2.1], [PI - 1.35, 2.2]]) { const p = wallAt(a, r, H); lathe(st, [[.16, 0], [.22, .26], [.25, .3]], terracotta, p, 1, {}, 12); for (let i = 0; i < 5; i++) add(st, G.sphLo, M(pick(['#e38fa0', '#f6c945', '#c4473a', '#fff6e6'])), [p[0] + R(-.15, .15), H + .38 + R(0, .15), p[2] + R(-.15, .15)], .08, [0, 0, 0], { ol: 'fine' }); add(st, G.sph, M('#6f9a3a'), [p[0], H + .32, p[2]], [.22, .08, .22], [0, 0, 0], { ol: 'leaf' }); }
  { const p = wallAt(PI + .15, 1.2, H); const g = grp(st, p, .6); lathe(g, [[0, 0], [.18, .01], [.2, .3], [.16, .34]], M('#6f8fa8'), [0, 0, 0], 1, {}, 16); rod(g, [.15, .2, 0], [.42, .38, 0], .025, M('#6f8fa8')); tube(g, [[-.16, .3, 0], [0, .46, 0], [.16, .3, 0]], .02, M('#5d7a90'), {}, 10, 5); }
  freeze(stump);
  stumpLive.forEach(o => o.parent && o.parent !== stump && 0);
}
  return stump;
}
const BUILD = {
  plot() { // a bed edged with woven wattle; soil and crops are added per plot
    const g = grp(null), w = 2.8, d = 2.8;
    for (const [x, z, sx, sz] of [[0, -d / 2, w, .1], [0, d / 2, w, .1], [-w / 2, 0, .1, d], [w / 2, 0, .1, d]]) add(g, G.box, M('#ffffff', { map: tx('wicker', Math.max(sx, sz) * 2.2, 1.6) }), [x, .2, z], [sx, .4, sz]);
    for (let i = 0; i <= 7; i++) { const t = i / 7; for (const [x, z] of [[-w / 2 + t * w, -d / 2], [-w / 2 + t * w, d / 2], [-w / 2, -d / 2 + t * d], [w / 2, -d / 2 + t * d]]) add(g, G.cylLo, twig, [x, .26, z], [.045, .52, .045], [0, 0, 0], { ol: 'fine' }); }
    return g;
  },
  bed() {
    const g = grp(null), pale = M('#ffffff', { map: tx('woodPale') }), quilt = M('#ffffff', { map: TX.quilt });
    for (const [x, z, h] of [[-.62, -.92, 1.05], [.62, -.92, 1.05], [-.62, .92, .62], [.62, .92, .62]]) add(g, G.cyl, woodDark, [x, h / 2, z], [.07, h, .07]);
    add(g, G.box, pale, [0, .3, 0], [1.3, .14, 1.9]);
    add(g, G.box, M('#fbf4e6'), [0, .42, 0], [1.2, .12, 1.8]);
    add(g, G.box, quilt, [0, .5, .25], [1.28, .06, 1.3]);
    for (const x of [-.64, .64]) add(g, G.box, quilt, [x, .38, .25], [.04, .24, 1.3], [0, 0, 0], { ol: 'fine' });
    add(g, G.sph, M('#fbf4e6'), [0, .55, -.6], [.42, .1, .22]);
    add(g, G.box, pale, [0, .78, -.93], [1.24, .5, .07]);
    add(g, G.box, pale, [0, .5, .93], [1.24, .24, .07]);
    add(g, heartGeo(.32), M('#ee6d8a'), [0, .8, -.88], 1, [0, 0, 0], { ol: 'fine' });
    return g;
  },
  house() { const g = grp(null), s = buildStump(); s.scale.setScalar(.62); g.add(s); g.userData.frozen = true; return g; },
  barrel() {
    const b = grp(null), staves = M('#ffffff', { map: tx('staves', 4, 1), side: THREE.DoubleSide });
    lathe(b, [[.42, 0], [.5, .4], [.5, .55], [.42, 1.0]], staves, [0, 0, 0], 1.2, {}, 24);
    for (const yy of [.12, .5, .88]) add(b, new THREE.TorusGeometry(yy === .5 ? .51 : .46, .03, 6, 26).rotateX(PI / 2), iron, [0, yy * 1.2, 0], 1.2, [0, 0, 0], { ol: false });
    add(b, G.disc, M('#3a2a1c'), [0, .06, 0], .48, [0, 0, 0], { ol: false, cast: false });
    // a little spout and a leaf-gutter
    rod(b, [.5, .25, .2], [.72, .22, .3], .04, M('#c99a62'));
    tube(b, [[-.2, 1.25, -.1], [-.05, 1.5, -.35], [.2, 1.7, -.7]], .05, M('#7fa24a'), { ol: 'leaf' }, 12, 6);
    return b;
  },
  larder() { // a little food store on staddle stones
    const g = grp(null), s = grp(g); s.scale.setScalar(.75);
    for (const x of [-1.15, 1.15]) for (const z of [-.82, .82]) { add(s, G.cyl, stone, [x, .3, z], [.14, .6, .14]); lathe(s, [[0, 0], [.34, .02], [.36, .1], [.25, .2], [0, .22]], M('#c3b79c'), [x, .55, z], 1, {}, 16); }
    add(s, G.box, M('#ffffff', { map: tx('woodPale', 2, 1) }), [0, .86, 0], [2.95, .16, 2.25]);
    const wv = M('#ffffff', { map: tx('woodGran', 2, 1) });
    add(s, G.box, wv, [0, 1.7, -.98], [2.7, 1.55, .1]);
    for (const x of [-1.3, 1.3]) add(s, G.box, wv, [x, 1.7, 0], [.1, 1.55, 2.0]);
    for (const x of [-1.3, 1.3]) add(s, G.box, woodDark, [x, 1.7, .98], [.12, 1.6, .12]);
    add(s, G.box, woodDark, [0, 2.48, .98], [2.75, .1, .12]);
    add(s, G.box, woodDark, [0, 1.62, -.68], [2.5, .05, .5]);
    lathe(s, [[2.12, 0], [2.0, .25], [1.6, .78], [.98, 1.28], [.38, 1.62], [0, 1.72]], M('#ffffff', { map: tx('straw', 9, 1) }), [0, 2.42, 0], [1, 1, .85], {}, 32);
    add(s, new THREE.TorusGeometry(2.08, .14, 8, 40).rotateX(PI / 2), M('#ffffff', { map: tx('straw', 20, 1) }), [0, 2.45, 0], [1, 1, .85]);
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; add(s, G.sphLo, M('#d9ad52'), [Math.cos(a) * 2.12, 2.3, Math.sin(a) * 2.12 * .85], [.2, .12, .2], [0, -a, 0], { ol: 'fine' }); }
    add(s, G.sphLo, M('#c99a3e'), [0, 4.18, 0], .14); rod(s, [0, 4.1, 0], [0, 4.45, 0], .04, M('#8e5f36')); add(s, G.sph, M('#f0bf3a'), [0, 4.5, 0], .1);
    const sign = add(s, new THREE.CylinderGeometry(.32, .32, .05, 24), [M('#8e5f36'), M('#ffffff', { map: bubbleTex('sprout', '#6b4a2b', false) }), M('#8e5f36')], [0, 2.18, 1.12], 1, [PI / 2, 0, 0]);
    const lad = grp(s, [.9, 0, 1.6]); for (const x of [-.22, .22]) rod(lad, [x, 0, .35], [x, 1.0, -.45], .04, M('#9a6a3a')); for (let i = 1; i < 4; i++) { const t = i / 4; rod(lad, [-.22, t, .35 - t * .8], [.22, t, .35 - t * .8], .03, M('#b98552')); }
    return g;
  },
  bench() {
    const g = grp(null), b = grp(g); b.scale.setScalar(1.15);
    for (const x of [-.65, .65]) add(b, G.cyl, M('#ffffff', { map: tx('bark', 1, .5) }), [x, .22, 0], [.12, .44, .12]);
    add(b, G.box, M('#ffffff', { map: tx('woodPale') }), [0, .48, 0], [1.7, .08, .44]); add(b, G.box, M('#ffffff', { map: tx('woodPale') }), [0, .85, -.2], [1.7, .26, .06], [-.12, 0, 0]);
    for (const x of [-.65, .65]) rod(b, [x, .48, -.2], [x, .98, -.24], .035, woodDark);
    return g;
  },
  toy() { // a spinning top
    const g = grp(null);
    lathe(g, [[0, 0], [.1, .06], [.36, .32], [.42, .42], [.36, .5], [.12, .6], [.06, .62], [.06, .86], [0, .9]], M('#ffffff', { map: TX.top }), [0, 0, 0], 1, {}, 24);
    add(g, G.sphLo, M('#d8473a'), [0, .9, 0], .07, [0, 0, 0], { ol: 'fine' });
    return g;
  },
  flower() { // foxgloves with a daisy skirt
    const g = grp(null);
    for (const [x, z, h] of [[0, 0, 1.5], [-.22, .12, 1.15], [.2, .14, 1.25]]) {
      rod(g, [x, 0, z], [x, h, z], .03, M('#5f7d34'), { ol: false });
      for (let k = 0; k < 9; k++) { const a = k * 2.4; add(g, G.cone, M(k % 3 ? '#d77fae' : '#c56a9e'), [x + Math.cos(a) * .12, h * .5 + k * h * .055, z + Math.sin(a) * .12 + .05], [.075, .17, .075], [PI + .3, a, 0], { ol: 'fine' }); }
    }
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6; add(g, G.sph, M(k % 2 ? '#6d9a38' : '#7fae3c'), [Math.cos(a) * .25, .06, Math.sin(a) * .25], [.22, .04, .1], [0, -a, .2], { ol: 'leaf' }); }
    for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + .3; add(g, new THREE.CircleGeometry(.08, 10).rotateX(-PI / 2), M('#fffaf0', { side: THREE.DoubleSide }), [Math.cos(a) * .4, .14, Math.sin(a) * .4], 1, [0, 0, 0], { ol: 'fine', cast: false }); add(g, G.ico, M('#f4c430'), [Math.cos(a) * .4, .15, Math.sin(a) * .4], [.035, .02, .035], [0, 0, 0], { ol: false, cast: false }); }
    return g;
  },
  arch() { // bent hazel with roses, for weddings
    const g = grp(null), r = 1.25, y0 = 1.2;
    const pts = []; for (let i = 0; i <= 18; i++) { const a = PI * i / 18; pts.push([Math.cos(a) * r, y0 + Math.sin(a) * r, 0]); }
    for (const sx of [-1, 1]) rod(g, [sx * r, 0, 0], [sx * r, y0, 0], .07, twig);
    tube(g, pts, .07, twig, {}, 40, 6);
    tube(g, pts.map((p, i) => [p[0] * 1.02, p[1] + Math.sin(i * 1.7) * .05, Math.cos(i * 1.7) * .07]), .035, M('#8e6a44'), { ol: 'fine' }, 40, 5);
    const all = [...[0, .2, .4, .6, .8, 1].flatMap(t => [[-r, t * y0, 0], [r, t * y0, 0]]), ...pts];
    all.forEach((p, i) => {
      add(g, G.leaf, M(i % 2 ? '#6d9a38' : '#7fae3c'), [p[0] + R(-.08, .08), p[1] + R(-.05, .05), .1], [.16, .1, .05], [R(0, 1), R(0, 1), R(0, TAU)], { ol: 'leaf' });
      if (i % 2 === 0) add(g, G.sph, M(i % 4 ? '#f2b6c4' : '#fbf3df'), [p[0], p[1], .14], [.12, .12, .07], [0, 0, 0], { ol: 'fine' });
    });
    for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) add(g, G.box, M(k ? '#ee6d8a' : '#fbf3df'), [sx * (r - .15) + k * .08 * sx, y0 + .55 - k * .12, .12], [.06, .6, .02], [0, 0, sx * .15], { ol: 'fine' });
    return g;
  },
  cradle() {
    const g = grp(null), rock = grp(g); rock.userData.rock = rock.userData.live = true;
    for (const z of [-.45, .45]) { const t = new THREE.TorusGeometry(.62, .045, 6, 16, PI * .55); add(rock, t, M('#8e5f36'), [0, .72, z], 1, [0, 0, PI + PI * .225]); }
    const bowl = new THREE.SphereGeometry(.55, 18, 10, 0, TAU, PI / 2, PI / 2);
    add(rock, bowl, M('#ffffff', { map: tx('wicker', 5, 2), side: THREE.DoubleSide }), [0, .62, 0], [1, .8, 1.3]);
    add(rock, new THREE.TorusGeometry(.55, .045, 6, 28).rotateX(PI / 2), M('#c99a62'), [0, .62, 0], [1, 1, 1.3]);
    add(rock, G.sph, M('#fbf4e6'), [0, .56, 0], [.48, .05, .64], [0, 0, 0], { ol: false });
    add(rock, new THREE.SphereGeometry(.56, 16, 8, 0, PI, 0, PI / 2), M('#ffffff', { map: tx('gPink', 3, 3), side: THREE.DoubleSide }), [0, .6, -.3], [1, .9, .9], [0, -PI / 2, 0]);
    add(rock, G.sph, M('#fbf4e6'), [0, .66, -.42], [.26, .07, .14]);
    return g;
  },
  blanket() { // a picnic cloth with tea
    const g = grp(null), cream = M('#f6ead2');
    add(g, G.box, M('#ffffff', { map: tx('gRed', 10, 10) }), [0, .015, 0], [2.4, .03, 2.4], [0, 0, 0], { ol: 'fine', cast: false });
    add(g, G.sph, M('#4f78b3'), [-.55, .2, -.6], [.22, .18, .22]); rod(g, [-.36, .2, -.6], [-.22, .32, -.6], .03, M('#4f78b3')); add(g, G.sphLo, M('#4f78b3'), [-.55, .4, -.6], .06);
    for (const [x, z] of [[.2, -.5], [.5, -.1], [-.2, .2]]) add(g, G.cyl, cream, [x, .07, z], [.08, .12, .08]);
    add(g, G.cyl, cream, [.4, .03, .5], [.3, .02, .3]); add(g, G.box, M('#f2d9a8'), [.4, .12, .5], [.24, .16, .14], [0, .4, 0]); add(g, G.box, M('#ee6d8a'), [.4, .21, .5], [.24, .04, .14], [0, .4, 0], { ol: false });
    basket(g, [-.75, 0, .55], 'apple', .9);
    return g;
  },
};
const RIPE = {
  pumpkin() { const g = grp(null); for (let i = 0; i < 9; i++) pumpkin(g, [(i % 3 - 1) * .85 + .12, 0, (Math.floor(i / 3) - 1) * .85 + .1], .62, i); return g; },
  cabbage() { const g = grp(null); for (let i = 0; i < 9; i++) cabbage(g, [(i % 3 - 1) * .85, 0, (Math.floor(i / 3) - 1) * .85], .95); return g; },
  carrot() { const g = grp(null); for (let i = 0; i < 9; i++) for (const dx of [-.15, .15]) add(g, G.cone, M('#e8822f'), [(i % 3 - 1) * .85 + dx, .1, (Math.floor(i / 3) - 1) * .85 + .2], [.08, .3, .08], [PI, 0, 0], { ol: 'fine' }); return g; },
};
const CROPS = Object.keys(RIPE);
const TPL = {}, GHOSTS = {}, RIPES = {};
const template = (kind) => TPL[kind] ||= (g => g.userData.frozen ? g : freeze(g))(BUILD[kind]());
const ghostMat = new THREE.MeshBasicMaterial({ color: '#a9dcff', map: tx('hatch', 3, 3), transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, fog: false });
function ghostOf(kind) {
  if (!GHOSTS[kind]) {
    const g = template(kind).clone(), drop = [];
    g.traverse(o => { if (o.userData.isHull || o.isSprite || o.isLight || o.isLine || o.isPoints) drop.push(o); else if (o.isMesh) { o.material = ghostMat; o.castShadow = o.receiveShadow = false; o.renderOrder = 4; } });
    drop.forEach(o => o.parent.remove(o));
    GHOSTS[kind] = g;
  }
  return GHOSTS[kind].clone();
}
// an InstancedMesh with an ink hull that shares its matrices; show the first n with setN
function inked(geo, mat, n, kind = 'ink') {
  const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
  smoothNormals(geo);
  const h = new THREE.InstancedMesh(geo, OL[kind], n); h.instanceMatrix = im.instanceMatrix; h.frustumCulled = false; h.userData.isHull = true; im.add(h);
  im.setN = k => { im.count = h.count = k; im.visible = k > 0; };
  return im;
}
const sproutGeo = mergeGeometries([0, 1, 2, 3, 4].map(k => new THREE.ConeGeometry(.07, .55, 5).translate(0, .27, 0).rotateX(.4).rotateY(k * TAU / 5).toNonIndexed()));
const sackGeo = new THREE.SphereGeometry(1, 12, 9).scale(1, 1.15, 1);
const logGeo = new THREE.CylinderGeometry(.08, .08, 1.1, 8).rotateX(PI / 2);
// where food sacks sit in the larder (larder space, before its .75 scale)
const SACKS = [];
for (let i = 0; i < 16; i++) { const shelf = i >= 10, j = shelf ? i - 10 : i; SACKS.push(shelf ? [-.95 + j * .38, 1.62 + .2, -.68] : [-.95 + (j % 5) * .45 + (j >= 5 ? .2 : 0), .94 + .24, j >= 5 ? .45 : -.1]); }
const dummy = new THREE.Object3D();
function pillTex(th, cost) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.draw = (have, prog) => {
    const g = c.getContext('2d'); g.clearRect(0, 0, 512, 128);
    const n = Math.max(1, cost), w = 130 + n * 62;
    g.fillStyle = '#fffaf0'; g.strokeStyle = '#6b4a2b'; g.lineWidth = 8; rr(g, 256 - w / 2, 14, w, 100, 50); g.fill(); g.stroke();
    const x0 = 256 - w / 2 + 34;
    g.strokeStyle = '#7b5634'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, 86); g.lineTo(x0 + 56, 44); g.moveTo(x0 + 26, 66); g.lineTo(x0 + 32, 44); g.stroke();
    for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x0 + 100 + i * 62, 64, 20, 0, TAU); if (i < have || cost === 0) { g.fillStyle = '#8a5a2e'; g.fill(); } else { g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#8a5a2e'; g.stroke(); } }
    if (prog > 0) { g.fillStyle = 'rgba(111,178,90,.85)'; rr(g, 256 - w / 2 + 24, 98, (w - 48) * prog, 12, 6); g.fill(); }
    t.needsUpdate = true;
  };
  return t;
}

/* ---------------- the mice ---------------- */
const PINK = '#e7a39c';
const OUTFIT = [{ kind: 'smock', topTex: 'gBlue' }, { kind: 'dress', topTex: 'gRed' }, { kind: 'overalls', top: '#c4473a' }, { kind: 'apron', top: '#7c9a3e' },
  { kind: 'dress', topTex: 'gPink' }, { kind: 'smock', topTex: 'gMustard' }, { kind: 'overalls', top: '#e8c46a' }, { kind: 'apron', topTex: 'gGreen' }];
const TOOLS = {
  hammer() { const T = grp(null); rod(T, [0, 0, 0], [0, 0, .35], .025, M('#c99a62')); add(T, G.box, M('#7a7a7a'), [0, 0, .38], [.16, .08, .08]); return T; },
  hoe() { const T = grp(null); rod(T, [0, -.5, .1], [0, .6, -.1], .025, M('#c99a62')); add(T, G.box, M('#8c8c8c'), [0, -.52, .2], [.05, .06, .22]); return T; },
  can() { const T = grp(null); lathe(T, [[0, 0], [.13, .01], [.14, .2], [.11, .24]], M('#5d8aa8'), [0, -.1, .1], 1, {}, 14); rod(T, [.1, 0, .1], [.32, .14, .2], .02, M('#5d8aa8')); add(T, G.disc, M('#6fb2c4'), [0, .12, .1], .11, [0, 0, 0], { ol: false }); return T; },
  basket() { const T = grp(null); basket(T, [0, -.3, .1], 'carrot', .6); return T; },
  seed() { const T = grp(null); add(T, G.sph, M('#ffffff', { map: tx('burlap', 1, 1) }), [0, -.1, .08], [.1, .13, .1]); add(T, G.cyl, M('#9e7b4f'), [0, .03, .08], [.04, .03, .04], [0, 0, 0], { ol: false }); return T; },
};
const LOADS = {
  twig() { const b = grp(null); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = (i % 3) * .05; rod(b, [Math.cos(a) * r - .55, Math.sin(a) * r, 0], [Math.cos(a) * r + .55, Math.sin(a) * r, (i % 2 - .5) * .06], .03, twig, { ol: 'fine', lo: true }); } add(b, new THREE.TorusGeometry(.13, .025, 6, 12), M('#d9b26a'), [0, 0, 0], 1, [0, PI / 2, 0], { ol: false }); return b; },
  crop() { const b = grp(null); pumpkin(b, [0, -.2, 0], .7); return b; },
};
const KIT = {}; const kit = (set, k) => (KIT[k] ||= freeze(set[k]())).clone();
const TOOL_FOR = { build: 'hammer', plant: 'hoe', harvest: 'basket' };
const HATS = {
  straw(h) { add(h, G.cyl, M('#ffffff', { map: tx('straw', 6, 1) }), [0, .26, 0], [.36, .025, .36], [.08, 0, 0]); add(h, G.cyl, M('#ffffff', { map: tx('straw', 4, 1) }), [0, .34, -.01], [.18, .14, .18], [.08, 0, 0]); add(h, G.cyl, M('#c4473a'), [0, .29, -.005], [.185, .04, .185], [.08, 0, 0], { ol: false }); },
  cap(h) { add(h, G.hemi, M('#d8473a'), [0, .18, -.02], [.25, .2, .25], [-.15, 0, 0]); add(h, G.cyl, M('#d8473a'), [0, .2, .2], [.16, .02, .12], [-.15, 0, 0]); add(h, G.sphLo, M('#fbf3df'), [0, .39, -.04], .03, [0, 0, 0], { ol: false }); },
  bonnet(h) { add(h, G.sph, M('#fbf3df'), [0, .12, -.06], [.28, .27, .26]); add(h, new THREE.TorusGeometry(.24, .04, 6, 20), M('#f4c7d0'), [0, .1, .06], 1, [0, 0, 0], { ol: 'fine' }); },
  bow(h) { for (const sx of [-1, 1]) add(h, G.sphLo, M('#ee6d8a'), [.2 + sx * .07, .36, -.02], [.07, .05, .03], [0, 0, sx * .4], { ol: 'fine' }); },
};
function mouseModel(m) {
  const o = m.age === 'baby' ? { kind: 'smock', top: '#fbf3df' } : OUTFIT[m.id % OUTFIT.length];
  const root = new THREE.Group(), body = grp(root);
  const furC = m.color, fm = M(furC), lm = M(shade(furC, .07)), pm = M(PINK), cm = o.topTex ? M('#ffffff', { map: tx(o.topTex, 4, 3) }) : M(o.top);
  if (o.kind === 'dress') lathe(body, [[.0, .06], [.38, .08], [.35, .3], [.27, .55], [.2, .66]], cm, [0, 0, 0], 1, {}, 20);
  add(body, G.sph, cm, [0, .5, 0], [.3, .36, .27]);
  if (o.kind === 'overalls') { add(body, G.sph, M('#4d6fa6'), [0, .4, .015], [.31, .28, .275]); for (const x of [-.12, .12]) add(body, G.box, M('#4d6fa6'), [x, .68, .2], [.06, .22, .04], [-.3, 0, 0], { ol: false }); add(body, G.box, M('#4d6fa6'), [0, .56, .25], [.22, .14, .04], [-.2, 0, 0], { ol: false }); }
  if (o.kind === 'apron') add(body, G.box, M('#fbf3df'), [0, .42, .24], [.34, .34, .03], [-.12, 0, 0], { ol: 'fine' });
  for (const sx of [-1, 1]) add(body, G.sphLo, pm, [sx * .12, .05, .09], [.09, .055, .14]);
  tube(body, [[0, .24, -.22], [.04, .12, -.48], [.22, .08, -.66], [.38, .2, -.66], [.4, .36, -.55]], .028, pm, { ol: 'fine' }, 20, 6);
  const head = grp(root, [0, .9, 0]); head.userData.live = true;
  add(head, G.sph, fm, [0, .06, 0], [.26, .25, .25]);
  add(head, G.sph, lm, [0, -.01, .19], [.13, .11, .15]);
  add(head, G.sphLo, M('#b9585a'), [0, .02, .34], .045, [0, 0, 0], { ol: false, cast: false });
  const eyes = grp(head, [0, .1, 0]); eyes.userData.live = true;
  for (const sx of [-1, 1]) {
    add(eyes, G.sphLo, M('#2b1d14'), [sx * .1, 0, .2], [.042, .048, .042], [0, 0, 0], { ol: false, cast: false });
    add(eyes, G.sphLo, M('#ffffff', { glow: 1 }), [sx * .1 + .014, .018, .236], .013, [0, 0, 0], { ol: false, cast: false });
    add(head, G.sphLo, M('#f0a29a'), [sx * .15, -.03, .17], [.05, .032, .02], [0, 0, 0], { ol: false, cast: false });
    add(head, G.sph, fm, [sx * .21, .26, -.04], [.15, .15, .045], [0, sx * -.2, sx * -.3]);
    add(head, G.sph, pm, [sx * .205, .255, -.012], [.1, .1, .03], [0, sx * -.2, sx * -.3], { ol: false });
  }
  const hat = grp(head); hat.userData.live = true;
  if (m.age === 'baby') HATS.bonnet(hat); else if (o.kind === 'dress' && m.id % 2) HATS.bow(hat);
  const arm = sx => { const a = grp(root, [sx * .25, .7, 0]); a.userData.live = true; rod(a, [0, 0, 0], [sx * .1, -.3, .07], .065, cm); add(a, G.sphLo, pm, [sx * .11, -.33, .08], .07); return a; };
  const armL = arm(-1), armR = arm(1);
  const tool = grp(armR, [.11, -.33, .08]); tool.userData.live = true;
  const load = grp(root, [0, 1.42, 0]); load.userData.live = true;
  const band = add(root, heartGeo(.17, .04), M('#ee6d8a', { glow: .25 }), [0, .62, .29], 1, [-.15, 0, 0], { ol: 'fine', cast: false }); band.userData.keep = true; hull(band, 'fine'); band.visible = false;
  freeze(body); freeze(head); freeze(armL); freeze(armR);
  return { root, body, head, eyes, hat, armL, armR, tool, load, band, outfit: o };
}

/* ================================================================ init: the scene, then the hooks the rules call */
function init(game, { T, BP, BOUNDS, AGE, woodpile }) {
  const { scene, R: renderer } = game;
  const world = grp(scene);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  game.ground.visible = false;
  game.sunFollow = false;
  const FOG = new THREE.Color('#eed39d');
  scene.fog = new THREE.Fog(FOG.clone(), 34, 92);
  const skyC = document.createElement('canvas'); skyC.width = 4; skyC.height = 256;
  const skyT = new THREE.CanvasTexture(skyC); skyT.colorSpace = THREE.SRGBColorSpace; scene.background = skyT;
  const hemi = scene.children.find(o => o.isHemisphereLight);
  hemi.color.set('#fff0d2'); hemi.groundColor.set('#8f8b4c'); hemi.intensity = 1.35;
  const sun = game.sun;
  sun.color.set('#ffd9a2'); sun.intensity = 2.15;
  sun.position.set(-17, 20, 11); sun.target.position.set(-1, 0, -1);
  const big = (renderer.capabilities.maxTextureSize || 4096) >= 8192;
  sun.shadow.mapSize.set(big ? 4096 : 2048, big ? 4096 : 2048);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 22, bottom: -20, near: 1, far: 72 }); sun.shadow.camera.updateProjectionMatrix?.();
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 3;
  const rim = new THREE.DirectionalLight('#ffe39a', .9); rim.position.set(-6, 7, -18); scene.add(rim);

  /* ----- the ground, painted in its vertex colours */
  const groundMat = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: grad, vertexColors: true });
  {
    const g = new THREE.PlaneGeometry(110, 80, 150, 110); g.rotateX(-PI / 2); g.translate(-1, 0, -2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    const G1 = new THREE.Color('#93a64b'), G2 = new THREE.Color('#6a8a37'), OCH = new THREE.Color('#bdb062'), DIRT = new THREE.Color('#b99c64'), MUD = new THREE.Color('#9c8656'), BED = new THREE.Color('#7f9a8e'), DARK = new THREE.Color('#566e2c'), BRAM = new THREE.Color('#5d6a30');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, heightAt(x, z));
      c.lerpColors(G1, G2, smooth(.3, .75, fbm(x * 2.2, z * 2.2)));
      c.lerp(OCH, smooth(.56, .78, noise2(x * .22 + 40, z * .22)) * .7);
      c.lerp(DARK, smooth(-10, -13.5, z) * .55);
      const pdv = pathDist(x, z); if (pdv < .8) c.lerp(DIRT, Math.pow(1 - pdv / .8, .6) * .85);
      const sd = Math.abs(x - streamX(z)); if (sd < 2.3) c.lerp(sd < 1.3 ? BED : MUD, sd < 1.3 ? .9 : (1 - (sd - 1.3)) * .8);
      const st = Math.hypot((x - STAR[0]) / 4.2, (z - STAR[1]) / 3.2); if (st < 1.25 && st > .75) c.lerp(BRAM, .5);
      for (const [hx, hz] of HOMES) { const d = Math.hypot(x - hx, z - hz); if (d < 3.2) c.lerp(DIRT, (1 - d / 3.2) * .5); }
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const ground = new THREE.Mesh(g, groundMat); ground.receiveShadow = true; world.add(ground);
  }
  function scatter(geom, mat, n, place, o = {}) {
    const im = new THREE.InstancedMesh(geom, mat, n), d = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
    for (let i = 0; i < n * 6 && k < n; i++) { const r = place(d, c, k); if (!r) continue; d.updateMatrix(); im.setMatrixAt(k, d.matrix); if (o.colors) im.setColorAt(k, c); k++; }
    im.count = k; im.castShadow = !!o.cast; im.receiveShadow = o.recv ?? true; im.frustumCulled = false; world.add(im); return im;
  }
  const groundSpot = (d, xr = [-28, 26], zr = [-12, 17], m = 0) => { const x = R(...xr), z = R(...zr); if (blocked(x, z, m)) return null; d.position.set(x, heightAt(x, z), z); return d; };
  scatter(G.discLo, M('#ffffff', { po: true }), 2600, (d, c) => {
    if (!groundSpot(d, [-28, 26], [-12.5, 17])) return null; d.position.y += .02; d.rotation.set(0, R(0, PI), 0); const s = R(.14, .42); d.scale.set(s, 1, s * R(.3, .45));
    c.set(pick(['#c9b55e', '#5e7a34', '#8fa548', '#b8a24e', '#7c9a3e', '#d8c27a', '#a5b356', '#6f8f3a'])); return d;
  }, { colors: true });
  { const parts = []; for (let i = 0; i < 5; i++) { const c = new THREE.ConeGeometry(.035, R(.32, .5), 4); c.translate(0, .2, 0); c.rotateZ(R(-.35, .35)); c.rotateX(R(-.3, .3)); c.translate(R(-.06, .06), 0, R(-.06, .06)); parts.push(c.toNonIndexed()); }
    const tg = mergeGeometries(parts);
    scatter(tg, M('#ffffff'), 2600, (d, c) => { if (!groundSpot(d, [-28, 26], [-12.5, 17])) return null; if (pathDist(d.position.x, d.position.z) < .55) return null; d.rotation.set(0, R(0, TAU), 0); d.scale.setScalar(R(.7, 1.4)); c.set(pick(['#6f9a3a', '#85ab45', '#5c8530', '#9db556', '#7aa040'])); return d; }, { colors: true }); }
  { const flowerAt = d => { if (!groundSpot(d, [-26, 24], [-11.5, 16])) return null; if (pathDist(d.position.x, d.position.z) < .6) return null; d.position.y += .13; return d; };
    const daisyPos = [];
    scatter(new THREE.CircleGeometry(.1, 10).rotateX(-PI / 2), M('#fffaf0', { side: THREE.DoubleSide }), 520, d => { if (!flowerAt(d)) return null; d.rotation.set(R(-.3, .3), 0, R(-.3, .3)); daisyPos.push(d.position.clone()); return d; });
    let di = 0; scatter(G.ico, M('#f4c430'), daisyPos.length, d => { const p = daisyPos[di++]; if (!p) return null; d.position.copy(p).y += .015; d.scale.set(.04, .025, .04); return d; });
    scatter(new THREE.CylinderGeometry(.06, .025, .07, 6, 1, true), M('#f2c53a', { side: THREE.DoubleSide }), 360, d => flowerAt(d));
    scatter(new THREE.CircleGeometry(.07, 7).rotateX(-PI / 2), M('#ffffff', { side: THREE.DoubleSide }), 260, (d, c) => { if (!flowerAt(d)) return null; c.set(pick(['#e98fa6', '#c98ad6', '#f2a7b7', '#8fb3e6'])); return d; }, { colors: true });
    const clover = mergeGeometries([0, 1, 2].map(i => new THREE.CircleGeometry(.07, 8).rotateX(-PI / 2).translate(Math.cos(i * TAU / 3) * .06, 0, Math.sin(i * TAU / 3) * .06)));
    scatter(clover, M('#4f7a2c'), 420, d => { if (!groundSpot(d, [-26, 24], [-11.5, 16])) return null; d.position.y += .05; d.rotation.y = R(0, TAU); return d; });
    scatter(G.ico1, M('#ffffff'), 420, (d, c) => {
      let x, z; if (rnd() < .45) { z = R(-12, 17); x = streamX(z) + pick([-1, 1]) * R(1.2, 2.1); } else { if (!groundSpot(d, [-26, 24], [-11.5, 16])) return null; x = d.position.x; z = d.position.z; }
      d.position.set(x, heightAt(x, z) + .02, z); const s = R(.06, .2); d.scale.set(s * R(1, 1.5), s * .5, s); d.rotation.y = R(0, TAU); c.set(pick(['#b9b09a', '#a39c8c', '#cfc3a5', '#8f8a7c', '#c4ad86'])); return d;
    }, { colors: true, cast: true });
    scatter(new THREE.CircleGeometry(.1, 7).rotateX(-PI / 2).scale(1, 1, .55), M('#ffffff', { side: THREE.DoubleSide, po: true }), 260, (d, c) => { if (!groundSpot(d, [-26, 24], [-12, 16])) return null; d.position.y += .03; d.rotation.set(R(-.2, .2), R(0, TAU), 0); c.set(pick(['#d98a3a', '#c4652f', '#e0b04a', '#9c5a2a', '#b8763a'])); return d; }, { colors: true });
    const acornPos = [];
    scatter(G.ico1, M('#c9944e'), 70, d => { if (!groundSpot(d, [-22, 20], [-11, 14])) return null; d.position.y += .07; d.scale.set(.06, .08, .06); acornPos.push(d.position.clone()); return d; }, { cast: true });
    let ai = 0; scatter(G.hemi, M('#7a5232'), acornPos.length, d => { const p = acornPos[ai++]; if (!p) return null; d.position.copy(p).y += .03; d.scale.set(.065, .045, .065); return d; });
  }
  const blobGeo = (() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i), k = 1 + (noise2(v.x * 2 + 5, v.y * 2 + v.z) - .5) * .28; p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); return g; })();
  /* ----- the hedgerow along the back */
  {
    const hedge = grp(world), blobs = [];
    for (let x = -36; x <= 36; x += R(1.6, 2.4)) for (let row = 0; row < 2; row++) {
      const z = row ? R(-16.4, -15.2) : R(-13.8, -12.8), r = row ? R(2.4, 3.4) : R(1.7, 2.5), y = heightAt(x, z) + (row ? R(2.4, 3.6) : R(1.1, 2.0));
      add(hedge, blobGeo, M(pick(row ? ['#587a31', '#4d6d2b', '#62833a'] : ['#6c8b3a', '#5f7f34', '#78964a', '#56772f'])), [x, y, z], [r * R(1, 1.3), r, r * .8], [0, R(0, TAU), 0], { ol: 'leaf' });
      blobs.push({ x, y, z, r, row });
    }
    const onSkin = (d, filter) => { const b = pick(blobs); if (filter && !filter(b)) return null; const dir = new V3(R(-1, 1), R(-.2, 1), R(.2, 1)).normalize(); d.position.set(b.x + dir.x * b.r * 1.1, b.y + dir.y * b.r * .98, b.z + dir.z * b.r * .82); if (d.position.y < heightAt(d.position.x, d.position.z) + .2) return null; d.lookAt(d.position.clone().add(dir)); return d; };
    scatter(G.leaf, M('#ffffff'), 3200, (d, c) => { if (!onSkin(d)) return null; d.scale.set(R(.16, .26), R(.1, .16), .05); d.rotateZ(R(0, TAU)); c.set(pick(['#7fa04a', '#94b356', '#6d8f3c', '#a9bf62', '#5f8034', '#b5c46a'])); return d; }, { colors: true });
    scatter(G.ico, M('#ffffff'), 520, (d, c) => { if (!onSkin(d, b => b.row === 0)) return null; d.scale.setScalar(R(.07, .1)); c.set(pick(['#c8362f', '#b02a2a', '#3d2340', '#4a2a4e', '#d8452f'])); return d; }, { colors: true });
    const rose = mergeGeometries([0, 1, 2, 3, 4].map(i => new THREE.CircleGeometry(.09, 8).translate(Math.cos(i * TAU / 5) * .09, Math.sin(i * TAU / 5) * .09, 0)));
    const roseAt = []; scatter(rose, M('#f2b6c4', { side: THREE.DoubleSide }), 110, d => { if (!onSkin(d, b => b.row === 0)) return null; roseAt.push(d.position.clone()); return d; });
    let ri = 0; scatter(G.ico, M('#f3c33c'), roseAt.length, d => { const p = roseAt[ri++]; if (!p) return null; d.position.copy(p).add(new V3(0, 0, .03)); d.scale.setScalar(.045); return d; });
    const cane = M('#6e3d48');
    for (let x = -32; x < 32; x += R(3.5, 5.5)) {
      const z = -12.2, y0 = heightAt(x, z), h = R(2.4, 3.4), w = R(1.8, 2.6);
      tube(hedge, [[x, y0, z - .6], [x + w * .2, y0 + h * .8, z + .1], [x + w * .55, y0 + h, z + .4], [x + w * .9, y0 + h * .6, z + .55], [x + w, y0 + .3, z + .45]], .055, cane, { ol: 'fine', cast: false }, 20, 5);
    }
    for (let i = 0; i < 22; i++) {
      const x = R(-30, 28), z = R(-12, -11.3), y0 = heightAt(x, z); if (blocked(x, z, .8)) continue;
      if (i % 2) { rod(hedge, [x, y0, z], [x, y0 + 2.2, z], .03, M('#5f7d34'), { ol: false }); for (let k = 0; k < 9; k++) { const a = k * 2.4; add(hedge, G.cone, M(k % 3 ? '#d77fae' : '#c56a9e'), [x + Math.cos(a) * .12, y0 + 1.1 + k * .12, z + Math.sin(a) * .12 + .05], [.07, .16, .07], [PI + .3, a, 0], { ol: 'fine' }); } }
      else { rod(hedge, [x, y0, z], [x, y0 + 1.6, z], .025, M('#6f8a3c'), { ol: false }); for (let k = 0; k < 7; k++) add(hedge, G.sphLo, M('#fbf6e8'), [x + R(-.25, .25), y0 + 1.6 + R(-.05, .1), z + R(-.2, .2)], [.12, .06, .12], [0, 0, 0], { ol: 'fine' }); }
    }
    freeze(hedge);
    const far = grp(world);
    for (let x = -64; x <= 64; x += R(4, 7)) { const z = R(-34, -25), r = R(4, 7.5); add(far, blobGeo, M(pick(['#8f9d60', '#a3a565', '#b9ab6c', '#97a45f'])), [x, r * .6 + R(0, 2), z], [r * 1.2, r, r], [0, R(0, TAU), 0], { ol: false, cast: false }); }
    freeze(far);
  }
  /* ----- brambles round the star spot, open to the path on the north side, low at the front so the camera sees in */
  {
    const b = grp(world), dots = [];
    for (let k = 0; k < 15; k++) {
      const a = 5.26 + k / 14 * 5.18, x = STAR[0] + Math.cos(a) * 4.2, z = STAR[1] + Math.sin(a) * 3.2, r = R(.75, 1.05) * (Math.sin(a) > .4 ? .72 : 1);
      add(b, blobGeo, M(pick(['#4f6a2c', '#5a7232', '#465f28'])), [x, r * .55, z], [r * 1.15, r * .85, r], [0, R(0, TAU), 0], { ol: 'leaf' });
      for (let j = 0; j < 6; j++) { const t = R(0, TAU); dots.push([x + Math.cos(t) * r * .95, r * .55 + R(-.1, .5), z + Math.sin(t) * r * .8, j % 3]); }
      if (k % 3 === 0) tube(b, [[x, .1, z], [x + .3, 1.5, z + .3], [x + .9, 1.7, z + .6], [x + 1.4, .4, z + .5]], .045, M('#6e3d48'), { ol: 'fine', cast: false }, 14, 5);
    }
    dots.forEach(([x, y, z, j]) => add(b, G.ico, M(['#3d2340', '#b02a2a', '#fbf6e8'][j]), [x, y, z], j === 2 ? .09 : .08, [0, 0, 0], { ol: false, cast: false }));
    freeze(b);
  }
  /* ----- the stream on the right */
  let streamTex;
  {
    const n = 90, z0 = -16, z1 = 22, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, x = streamX(z); pos.push(x - 1.5, -.3, z, x + 1.5, -.3, z); uv.push(0, i / 6, 1, i / 6); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    streamTex = tx('water', 1.5, 1);
    const w = new THREE.Mesh(g, M('#ffffff', { map: streamTex, opacity: .9 })); w.receiveShadow = true; world.add(w);
    const sg = grp(world);
    for (const z of [-4.5, -3.6, -2.7, -1.8]) add(sg, G.sph, M('#b7ad97'), [streamX(z) + (z + 3.1) * 1.1, -.2, z * .5 - 1.2], [.34, .14, .28], [0, R(0, TAU), 0]);
    for (let i = 0; i < 14; i++) { const z = R(-12, 18), x = streamX(z) + R(-.9, .9); add(sg, new THREE.CircleGeometry(.24, 16, .4, TAU - .5).rotateX(-PI / 2), M(pick(['#5f8f34', '#6d9a38'])), [x, -.27, z], 1, [0, R(0, TAU), 0], { ol: 'leaf', cast: false }); }
    for (const z of [2.2, 7.5, -6]) add(sg, G.sphLo, M('#fff0f4'), [streamX(z) + .5, -.23, z], [.09, .06, .09], [0, 0, 0], { ol: 'fine' });
    for (let i = 0; i < 20; i++) { const z = R(-12, 18), x = streamX(z) + pick([-1, 1]) * R(1.5, 2.0), y = heightAt(x, z), h = R(1.1, 1.9);
      rod(sg, [x, y, z], [x + R(-.1, .1), y + h, z], .02, M('#6f8a3c'), { ol: false });
      if (i % 2) add(sg, G.cyl, M('#6b4226'), [x, y + h - .2, z], [.05, .3, .05]); }
    freeze(sg);
  }
  /* ----- the woodpile, where builders fetch twigs */
  {
    const wp = woodpile.pos, g = grp(world, [wp.x, 0, wp.z]);
    const logM = [M('#ffffff', { map: tx('bark', 2, 1) }), M('#ffffff', { map: TX.rings }), M('#ffffff', { map: TX.rings })];
    const lg = new THREE.CylinderGeometry(.34, .34, 2.0, 20);
    for (let row = 0; row < 3; row++) { const n = 3 - row; for (let i = 0; i < n; i++) add(g, lg, logM, [(i - (n - 1) / 2) * .7 + R(-.03, .03), .34 + row * .6, -.3 + R(-.06, .06)], 1, [PI / 2, 0, R(0, TAU)]); }
    for (const x of [-1.4, 1.4]) rod(g, [x, 0, -.3], [x, 1.0, -.3], .06, twig);
    const blk = add(g, new THREE.CylinderGeometry(.4, .44, .46, 20), logM, [2.1, .23, .5]);
    const ax = grp(g, [2.1, .48, .5], .4); rod(ax, [0, 0, 0], [.1, .75, .22], .035, M('#c99a62')); add(ax, G.box, M('#8c8c8c'), [0, .03, -.05], [.05, .22, .34], [-.3, 0, 0]);
    for (let i = 0; i < 9; i++) add(g, G.box, M('#d9b07a'), [R(-1.2, 2.6), .03, R(.2, 1.4)], [R(.08, .16), .03, R(.04, .08)], [0, R(0, TAU), 0], { ol: 'fine' });
    for (const [x, z] of [[-1.9, .6], [-.6, 1.0]]) { const b = grp(g, [x, 0, z], R(0, PI)); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = (i % 3) * .06; rod(b, [Math.cos(a) * r - .6, .14 + Math.sin(a) * r, 0], [Math.cos(a) * r + .6, .14 + Math.sin(a) * r, (i % 2 - .5) * .08], .035, twig, { ol: 'fine', lo: true }); } add(b, new THREE.TorusGeometry(.17, .03, 6, 14), M('#d9b26a'), [0, .16, 0], 1, [0, PI / 2, 0], { ol: false }); }
    freeze(g);
  }
  /* ----- lamps along the path, an old oak and a mossy log at the edges */
  for (const p of [[-8, 0, 2.1], [.4, 0, 2.2], [11, 0, -.2], [-15.4, 0, -.6]]) freeze(lampPost(world, p));
  {
    const g = grp(world, [-24, heightAt(-24, -5), -5]), bark = M('#ffffff', { map: tx('bark', 5, 3) });
    lathe(g, [[3.2, 0], [2.3, .5], [1.8, 1.5], [1.7, 5], [1.9, 9], [2.6, 12]], bark, [0, 0, 0], 1, {}, 32);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .3; tube(g, [[Math.cos(a) * 1.4, 1.2, Math.sin(a) * 1.4], [Math.cos(a) * 2.6, .4, Math.sin(a) * 2.6], [Math.cos(a) * 3.6, .05, Math.sin(a) * 3.6]], .32, bark, {}, 12, 8); }
    add(g, blobGeo, M('#62833a'), [0, 15, 0], [7, 5, 6], [0, 0, 0], { ol: 'leaf' });
    for (let i = 0; i < 4; i++) add(g, G.sph, M(pick(['#e8d8b8', '#d9b07a'])), [R(-1, 1), .9 + i * .25, 1.7], [.3 - i * .04, .06, .22], [0, 0, 0], { ol: 'fine' });
    freeze(g);
    const l = grp(world, [-21.5, 0, 9], .4);
    add(l, new THREE.CylinderGeometry(.6, .7, 5, 20), [M('#ffffff', { map: tx('bark', 3, 1) }), M('#ffffff', { map: TX.rings }), M('#ffffff', { map: TX.rings })], [0, .55, 0], 1, [0, 0, PI / 2]);
    for (let i = 0; i < 8; i++) add(l, G.sph, M(pick(['#7c9a3e', '#8fb158'])), [R(-2.2, 2.2), 1.05, R(-.3, .3)], [R(.3, .6), .14, R(.25, .4)], [0, R(0, TAU), 0], { ol: 'leaf' });
    for (let i = 0; i < 5; i++) { const x = R(-1.8, 1.8); add(l, G.cyl, M('#f2e6cc'), [x, 1.2, .55], [.05, .2, .05], [0, 0, 0], { ol: 'fine' }); add(l, G.hemi, M('#d8473a'), [x, 1.3, .55], [.16, .12, .16], [0, 0, 0], { ol: 'fine' }); }
    freeze(l);
  }
  /* ----- sun, light shafts, motes */
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.sun, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .95 }));
  sunSprite.position.set(-34, 34, -84); sunSprite.scale.setScalar(46); world.add(sunSprite);
  const shafts = [];
  for (const [x, z, w] of [[-15, -9, 4.5], [-6, -8, 3.2], [3, -9, 5], [12, -8, 3.6], [-22, -10, 3]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 30), new THREE.MeshBasicMaterial({ map: TX.shaft, transparent: true, opacity: .13, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: '#ffe3a8', side: THREE.DoubleSide }));
    m.position.set(x, 9, z); m.rotation.set(0, 0, -.55); m.renderOrder = 3; world.add(m); shafts.push(m);
  }
  const motes = (() => {
    const n = 220, pos = new Float32Array(n * 3), base = [];
    for (let i = 0; i < n; i++) { const x = R(-22, 20), y = R(.4, 6), z = R(-11, 12); base.push([x, y, z, R(0, TAU)]); pos.set([x, y, z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ map: TX.glow, size: .12, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff0c0', opacity: .8 }));
    p.userData.base = base; p.frustumCulled = false; world.add(p); return p;
  })();
  /* ----- rain */
  const RAIN_N = 420, rain = new THREE.InstancedMesh(new THREE.BoxGeometry(.025, .6, .025), new THREE.MeshBasicMaterial({ color: '#dfeefa', transparent: true, opacity: .55, depthWrite: false }), RAIN_N);
  rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const drops = Array.from({ length: RAIN_N }, () => new V3(R(-22, 20), R(0, 14), R(-14, 16)));

  /* ----- painterly paper over each half */
  const ov = document.getElementById('ov');
  const fxHalves = [0, 1].map(i => { const d = document.createElement('div'); d.className = 'fxh ' + (i ? 'r' : 'l'); d.innerHTML = '<div class="fx warm"></div><div class="fx brush"></div><div class="fx grain"></div><div class="tilt top"></div><div class="tilt bot"></div><div class="fx vig"></div>'; document.body.insertBefore(d, ov); return d; });
  if (new URLSearchParams(location.search).get('fx') === '0') document.body.classList.add('noFx');

  /* ----- weather and the time of day */
  const PAL = {
    sun: { top: '#efb874', mid: '#f7d79f', low: '#eed39d', hemi: 1.35, sun: 2.15, sunC: '#ffd9a2', tint: '#ffffff' },
    dry: { top: '#f2c27a', mid: '#fae3b0', low: '#f4e0b0', hemi: 1.45, sun: 2.45, sunC: '#ffe2a8', tint: '#f6e2a6' },
    rain: { top: '#8f9ba7', mid: '#b5bdc1', low: '#c6c7b9', hemi: 1.15, sun: .85, sunC: '#dfe6ee', tint: '#cfdac8' },
    night: { top: '#1b2346', mid: '#2c3866', low: '#3b4570', hemi: .5, sun: .3, sunC: '#9fb2ff', tint: '#b9c4e6' },
  };
  const cur = { top: new THREE.Color(PAL.sun.top), mid: new THREE.Color(PAL.sun.mid), low: new THREE.Color(PAL.sun.low), sunC: new THREE.Color(PAL.sun.sunC), tint: new THREE.Color('#ffffff'), hemi: 1.35, sun: 2.15, light: 1, rain: 0 };
  const tc = new THREE.Color(), tn = new THREE.Color();
  let skyKey = '';
  function drawSky() {
    const key = cur.top.getHexString() + cur.mid.getHexString() + cur.low.getHexString(); if (key === skyKey) return; skyKey = key;
    const g = skyC.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#' + cur.top.getHexString()); gr.addColorStop(.4, '#' + cur.mid.getHexString()); gr.addColorStop(1, '#' + cur.low.getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyT.needsUpdate = true;
  }
  drawSky();

  /* ----- what moves on its own */
  const rocking = [], lamps = glows.slice();
  const bob = [];
  let T0 = 0, slow = 0, frames = 0, dpr = 1.5;

  const hooks = {
    mouseH: 2.1,
    thing(th) {
      const { kind } = th;
      const real = template(kind).clone(); th.real = real; th.g.add(real);
      real.traverse(o => { if (o.userData.rock || o.userData.flag) rocking.push(o); });
      if (kind === 'plot') {
        th.soilMat = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: grad, map: tx('soil', 2, 2) });
        add(real, G.box, th.soilMat, [0, .3, 0], [2.68, .1, 2.68], [0, 0, 0], { ol: false });
        th.sproutMat = new THREE.MeshToonMaterial({ color: '#78a83c', gradientMap: grad });
        th.sprouts = inked(sproutGeo, th.sproutMat, 9, 'leaf'); th.sprouts.position.y = .35; real.add(th.sprouts); th.sprouts.setN(0); th.sproutS = -1;
        const crop = CROPS[th.id % CROPS.length];
        th.ripe = (RIPES[crop] ||= freeze(RIPE[crop]())).clone(); th.ripe.position.y = .35; th.ripe.visible = false; real.add(th.ripe);
      }
      if (kind === 'larder') {
        th.sacks = inked(sackGeo, M('#ffffff', { map: tx('burlap', 2, 2) }), 16, 'fine'); th.sacks.scale.setScalar(.75);
        SACKS.forEach((p, i) => { dummy.position.set(...p); dummy.rotation.set(0, i * 1.3, 0); dummy.scale.set(.2, .2, .2); dummy.updateMatrix(); th.sacks.setMatrixAt(i, dummy.matrix); });
        real.add(th.sacks); th.sacks.setN(0);
      }
      if (kind === 'barrel') { th.waterMesh = add(real, G.disc, M('#6fb2c4', { glow: .15 }), [0, .2, 0], .52, [0, 0, 0], { ol: false, cast: false }); th.waterMesh.visible = false; }
      if (!th.built) {
        th.ghost = ghostOf(kind); th.g.add(th.ghost);
        const r = BP[kind].r, cost = BP[kind].cost;
        th.sticks = inked(logGeo, M('#ffffff', { map: tx('bark', 1, .5) }), Math.max(1, cost), 'fine');
        for (let i = 0; i < cost; i++) { dummy.position.set(r + .45 + (i % 2) * .05, .08 + i * .16, (i % 2) * .18 - .09); dummy.rotation.set(0, (i % 2) * .3, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); th.sticks.setMatrixAt(i, dummy.matrix); }
        th.sticks.setN(0); th.g.add(th.sticks);
        // a pill above the plan: one dot for each twig it needs
        th.pill = new THREE.Sprite(new THREE.SpriteMaterial({ map: pillTex(th, cost), depthWrite: false, fog: false })); th.pill.material.map.draw(0, 0); th.pillKey = '';
        const box = new THREE.Box3().setFromObject(th.ghost); th.pill.position.y = Math.max(1.2, box.max.y - th.g.position.y) + .7;
        const n = Math.max(1, cost); th.pill.scale.set((130 + n * 62) / 512 * 2.6 * 1.9, .62, 1); th.pill.center.set(.5, 0);
        th.pill.material.map.repeat.set((130 + n * 62) / 512, 1); th.pill.material.map.offset.set((1 - (130 + n * 62) / 512) / 2, 0);
        th.pill.renderOrder = 6; th.ghost.add(th.pill);
        real.visible = false;
      }
      hooks.sync(th);
    },
    sync(th) {
      if (th.kind === 'plot') {
        const s = th.grow >= 0 ? .25 + .75 * Math.max(0, th.grow) : 0;
        if (Math.abs(s - th.sproutS) > .01) {
          th.sproutS = s; th.sprouts.setN(s > 0 ? 9 : 0);
          for (let i = 0; i < 9; i++) { dummy.position.set((i % 3 - 1) * .85, 0, (Math.floor(i / 3) - 1) * .85); dummy.rotation.set(0, i * 1.1, 0); dummy.scale.set(s, s * (.9 + (i % 3) * .1), s); dummy.updateMatrix(); th.sprouts.setMatrixAt(i, dummy.matrix); }
          th.sprouts.instanceMatrix.needsUpdate = true;
        }
        th.ripe.visible = th.grow >= 1;
        th.sproutMat.color.set(th.grow >= 1 ? '#8fb045' : th.water < .2 ? '#b4a85a' : '#78a83c');
        th.soilMat.color.set('#f4e2c6').lerp(tc.set('#8a6650'), th.water);
      }
      if (th.kind === 'larder') th.sacks.setN(Math.min(16, th.food));
      if (th.kind === 'barrel') { th.waterMesh.visible = th.water > 0; th.waterMesh.position.y = .15 + .95 * th.water / T.barrelMax; }
      if (th.sticks) th.sticks.setN(Math.min(th.have, BP[th.kind].cost));
      if (th.pill) { const key = th.have + ':' + Math.round(th.prog * 12); if (key !== th.pillKey) { th.pillKey = key; th.pill.material.map.draw(th.have, th.prog); } }
      if (!th.built) { th.real.visible = th.prog > 0; th.real.scale.setScalar(.2 + .8 * th.prog); }
    },
    weather({ weather, light, dt }) {
      const P = PAL[weather] || PAL.sun, N = PAL.night, k = 1 - Math.exp(-dt * 1.2);
      for (const key of ['top', 'mid', 'low', 'sunC', 'tint']) { tc.set(N[key]).lerp(tn.set(P[key]), light); cur[key].lerp(tc, dt ? k : 1); }
      cur.hemi += (N.hemi + (P.hemi - N.hemi) * light - cur.hemi) * (dt ? k : 1);
      cur.sun += (N.sun + (P.sun - N.sun) * light - cur.sun) * (dt ? k : 1);
      cur.light += (light - cur.light) * (dt ? k : 1); cur.rain += ((weather === 'rain' ? 1 : 0) - cur.rain) * (dt ? k : 1);
      hemi.intensity = cur.hemi; sun.intensity = cur.sun; sun.color.copy(cur.sunC); rim.intensity = .9 * cur.light * (1 - cur.rain * .7);
      groundMat.color.copy(cur.tint);
      scene.fog.color.copy(cur.low);
      drawSky();
      sunSprite.material.opacity = .95 * cur.light * (1 - cur.rain);
      const sh = .13 * cur.light * (1 - cur.rain) * (weather === 'dry' ? 1.4 : 1); shafts.forEach(s => s.material.opacity = sh); shafts.forEach(s => s.visible = sh > .005);
      motes.material.opacity = .8 * (1 - cur.rain);
      rain.visible = cur.rain > .05;
      if (rain.visible) { rain.material.opacity = .55 * cur.rain; for (let i = 0; i < RAIN_N; i++) { const p = drops[i]; p.y -= dt * 18; if (p.y < 0) p.y += 14; dummy.position.copy(p); dummy.rotation.set(0, 0, .12); dummy.scale.setScalar(1); dummy.updateMatrix(); rain.setMatrixAt(i, dummy.matrix); } rain.instanceMatrix.needsUpdate = true; }
    },
    mouse(m, o) {
      m.g = new THREE.Group(); m.inner = grp(m.g); m.body = grp(m.inner);
      const v = mouseModel(m); m.body.add(v.root); m.v = v; v.t0 = R(0, 10); v.blink = R(1, 5); v.shownTool = null;
      m.hat = v.hat; m.carry = v.load; m.band = v.band;
      // mood ring: unlit, with a cream cut-out edge
      const ring = grp(m.g, [0, .03, 0]); m.ring = ring;
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(.5, .08, 6, 36).rotateX(PI / 2).scale(1, .25, 1), M('#fbf3df', { basic: true })); ring.add(r1);
      m.ringC = new THREE.MeshBasicMaterial({ color: '#7bd36a' });
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(.5, .045, 6, 36).rotateX(PI / 2).scale(1, .25, 1), m.ringC); r2.position.y = .015; ring.add(r2);
      // chosen: a dashed ring in the chooser's colour
      m.selRing = grp(m.g, [0, .04, 0]); m.selRing.visible = false; m.selC = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; const d = new THREE.Mesh(G.box, m.selC); d.position.set(Math.cos(a) * .82, 0, Math.sin(a) * .82); d.scale.set(.1, .04, .26); d.rotation.y = -a; m.selRing.add(d); }
      if (o.basket) { m.basket = grp(m.g); lathe(m.basket, [[.3, 0], [.45, .06], [.55, .32], [.58, .38]], M('#ffffff', { map: tx('wicker', 5, 1.4), side: THREE.DoubleSide }), [0, 0, 0], 1, {}, 20); add(m.basket, G.disc, M('#fbf4e6'), [0, .24, 0], .48, [0, 0, 0], { ol: false }); freeze(m.basket); }
    },
    hat(m) {
      const h = m.v.hat; h.clear();
      if (m.age === 'baby') HATS.bonnet(h);
      else if (m.age === 'adult' && m.job === 'farm') HATS.straw(h);
      else if (m.age === 'adult') HATS.cap(h);
      else if (m.v.outfit.kind === 'dress') HATS.bow(h);
      freeze(h);
    },
    carry(m, kind) {
      m.carryKind = kind || null; m.carry.clear();
      if (kind === 'twig' || kind === 'crop') m.carry.add(kit(LOADS, kind));
    },
    mood(m, c) { m.ring.visible = !!c; if (c) m.ringC.color.set(c === '#6ad46a' ? '#7bd36a' : c === '#ffd23f' ? '#f2cf3a' : '#6fb3ef'); },
    select(m, c) { m.selRing.visible = !!c; if (c) m.selC.color.set(c); },
    married(m) { m.band.visible = true; },
    animate(m, dt, t) {
      const v = m.v, k = t + v.t0, pose = m.pose, a = m.act;
      m.ring.scale.setScalar(AGE[m.age] / 1.15);
      if (m.basket) m.basket.visible = true;
      const asleep = pose === 'lie';
      v.blink -= dt; let ey = 1; if (v.blink < 0) { ey = .1; if (v.blink < -.12) v.blink = R(2, 5); }
      v.eyes.scale.y = asleep ? .08 : ey;
      v.head.rotation.set(asleep ? .2 : 0, asleep ? 0 : Math.sin(k * .6) * .25, Math.sin(k * .9) * .06);
      let lx = 0, lz = -.05, rx = 0, rz = .05;
      const loaded = m.carryKind === 'twig' || m.carryKind === 'crop', task = a && a.task;
      if (m.held) { lz = -1.6 - Math.sin(t * 16) * .6; rz = 1.6 + Math.sin(t * 16) * .6; }
      else if (loaded) { lz = -2.5; rz = 2.5; }
      else if (pose === 'work') {
        if (task === 'build') { rx = -1.2 - Math.max(0, Math.sin(k * 7)) * 1.1; lx = -.4; }
        else if (task === 'plant' || task === 'harvest') { const s = Math.sin(k * 3.2); rx = lx = -.6 + s * .6; }
        else if (task === 'water') rx = -.9 + Math.sin(k * 1.3) * .15;
        else { rx = -1 + Math.sin(k * 5) * .3; lx = -1 - Math.sin(k * 5) * .3; }
      }
      else if (pose === 'eat') rx = -1.9 + Math.sin(k * 10) * .2;
      else if (pose === 'talk') { rz = .5 + Math.abs(Math.sin(k * 3)) * .6; rx = -.4; }
      else if (pose === 'dance' || pose === 'hop') { const s = Math.abs(Math.sin(k * 6)); lz = -2.2 - s * .5; rz = 2.2 + s * .5; }
      else if (asleep) { lz = -.2; rz = .2; }
      else if (m.moving) { lx = Math.sin(k * 12) * .55; rx = -Math.sin(k * 12) * .55; }
      v.armL.rotation.set(lx, 0, lz); v.armR.rotation.set(rx, 0, rz);
      const tool = m.carryKind === 'water' ? 'can' : m.carryKind === 'seed' ? 'seed' : pose === 'work' && !loaded ? TOOL_FOR[task] || null : null;
      if (tool !== v.shownTool) { v.shownTool = tool; v.tool.clear(); if (tool) v.tool.add(kit(TOOLS, tool)); }
      v.body.scale.y = asleep ? 1 : 1 + Math.sin(k * 2.4) * .02;
    },
    spot() {
      const g = new THREE.Group();
      const star = grp(g, [0, 1.8, 0]);
      const s = add(star, starGeo(), M('#f6c945', { glow: .45 }), [0, 0, 0], 1, [0, 0, 0], { ol: false });
      hull(s, 'cream'); hull(s, 'ink').material = outlineMat('#3d2a19', .1);
      for (const [x, y, z] of [[-.9, .4, .2], [.8, .8, -.1], [.5, -.5, .3], [-.6, -.7, -.2]]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glow, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: '#ffe28a' })); sp.position.set(x, y, z); sp.scale.setScalar(.45); star.add(sp); }
      for (const ry of [0, PI / 2]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7), new THREE.MeshBasicMaterial({ map: TX.shaft, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: '#ffe28a', side: THREE.DoubleSide })); b.position.y = 3.2; b.rotation.y = ry; b.renderOrder = 3; g.add(b); }
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.1, .07, 6, 40).rotateX(PI / 2).scale(1, .3, 1), M('#fbf3df', { basic: true, opacity: .9 })); halo.position.y = .04; g.add(halo);
      return { g, star };
    },
    cursor(p) {
      p.body.visible = false;
      p.model.children.forEach(c => { if (c.isMesh && c.geometry.type === 'RingGeometry') c.visible = false; });
      const color = COLORS[p.i];
      const g = grp(p.model);
      const cone = add(g, new THREE.ConeGeometry(.4, 1.0, 28), M(color), [0, 1.5, 0], 1, [PI, 0, 0], { ol: false });
      hull(cone, 'cream'); hull(cone, 'ink').material = outlineMat('#3d2a19', .1); p.cone = cone;
      add(cone, G.sph, M(shade(color, .2)), [-.13, -.36, -.2], [.1, .05, .06], [0, 0, 0], { ol: false, cast: false });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(0, .95, 0), new V3(0, .05, 0)]), new THREE.LineDashedMaterial({ color, dashSize: .1, gapSize: .07 })); line.computeLineDistances(); g.add(line);
      const ringPts = []; for (let k = 0; k <= 40; k++) { const a = k / 40 * TAU; ringPts.push(new V3(Math.cos(a) * .6, .05, Math.sin(a) * .6)); }
      const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineDashedMaterial({ color, dashSize: .16, gapSize: .1 })); ring.computeLineDistances(); g.add(ring); p.dash = ring;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(.6, .06, 6, 40).rotateX(PI / 2), M('#fbf3df', { basic: true, opacity: .9 })); halo.position.y = .03; halo.scale.y = .3; g.add(halo);
      p.hand = new THREE.Group(); p.hand.position.y = 2.5; p.model.add(p.hand);
    },
    cursorFrame(p, t) { p.cone.position.y = 1.5 + Math.sin(t * 2.2 + p.i) * .1; p.cone.rotation.y = t * .8; p.dash.rotation.y = -t * .5; },
    frame(dt, t) {
      T0 = t;
      // twinkle the lamps, brighter at night
      const night = 1 - cur.light;
      lamps.forEach((g, i) => { g.material.opacity = (.3 + .7 * night) * (.72 + Math.sin(t * 7 + i * 2.1) * .06 + Math.sin(t * 13 + i) * .04); });
      rocking.forEach(o => { if (o.userData.rock) o.rotation.z = Math.sin(t * 1.4) * .12; if (o.userData.flag) o.rotation.y = .5 + Math.sin(t * 2.3) * .25; });
      ghostMat.opacity = .4 + Math.sin(t * 2) * .07;
      if (streamTex) streamTex.offset.y = -t * .08;
      { const p = motes.geometry.attributes.position, b = motes.userData.base; for (let i = 0; i < b.length; i++) { const [x, y, z, ph] = b[i]; p.setXYZ(i, x + Math.sin(t * .3 + ph) * .4, y + Math.sin(t * .5 + ph * 2) * .3, z); } p.needsUpdate = true; }
      const two = game.view.halves(); document.body.classList.toggle('one', !two);
      // keep it smooth on an iPad: trim resolution if frames run long
      if (++frames > 60 && dt > 0) { slow = dt > .026 ? slow + dt : Math.max(0, slow - dt * .5); if (slow > 2 && dpr > 1) { dpr = Math.max(1, dpr - .25); game.setDpr(dpr); slow = 0; } }
    },
  };
  return hooks;
}

export default { setup: { offset: [0, 15.5, 22], look: [0, 1.6, -1.5], fov: 33, dpr: 1.5, ground: '#93a64b' }, init };
