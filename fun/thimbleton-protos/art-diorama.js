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
  for (const [hx, hz] of HOMES) if (Math.hypot(x - hx, z - hz) < 3.4 + m) return true;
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
/* ---------------- homes you can step into: a cutaway shell, open to the front (+z), with a roof the inside view hides ---------------- */
const ROOM_R = 2.45, ROOM_OPEN = 1.0, ROOM = { r: ROOM_R, open: ROOM_OPEN };
TX.ribs = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#e8832f'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(150,60,10,.35)'); gr.addColorStop(.5, 'rgba(255,190,110,.25)'); gr.addColorStop(1, 'rgba(150,60,10,.35)'); g.fillStyle = gr; g.fillRect(x, 0, 16, h); } });
TX.glaze = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#8fb3dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6f1e6'; for (let i = 0; i < 4; i++) { const x = 8 + i * 16; g.beginPath(); g.arc(x, 32, 5, 0, TAU); g.fill(); for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.26) * 6, 32 + Math.sin(k * 1.26) * 6, 2.4, 0, TAU); g.fill(); } } });
TX.stalk = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#efe3c6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(160,130,90,.25)'; g.lineWidth = 2; for (let x = 3; x < w; x += 7) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + Math.sin(x) * 2, h); g.stroke(); } });
// the outside wall turned on a lathe with the front cut away, the inside papered, a floor, and the cut edges
function shell(o) {
  const g = grp(null), roof = grp(g); roof.userData.live = true; g.roof = roof;
  // the front: the rest of the outside wall and a door. Whole from outside; a view that comes close sees through it
  const front = grp(g); front.userData.live = true; g.front = front;
  lathe(front, o.outer, o.wall, [0, 0, 0], 1, {}, 20, -ROOM_OPEN, 2 * ROOM_OPEN);
  const rAt = y => { const q = o.outer; for (let i = 1; i < q.length; i++) if (y <= q[i][1]) { const f = (y - q[i - 1][1]) / (q[i][1] - q[i - 1][1]); return q[i - 1][0] + (q[i][0] - q[i - 1][0]) * f; } return q[q.length - 1][0]; };
  const DOOR_H = 1.75, doorPts = []; for (let i = 0; i <= 8; i++) { const y = i / 8 * DOOR_H; doorPts.push([rAt(y) + .05, y]); }
  const dw = .62 / rAt(.9);
  lathe(front, doorPts, M('#7a4a2a'), [0, 0, 0], 1, { ol: 'fine' }, 8, -dw / 2, dw);
  const kr = rAt(.85) + .1; add(front, G.sph, M('#e0b84a'), [Math.sin(.12) * kr, .85, Math.cos(.12) * kr], .07, [0, 0, 0], { ol: false });
  for (const side of [-1, 1]) { const a = side * (dw / 2 + .02); tube(front, doorPts.map(([r, y]) => [Math.sin(a) * (r + .03), y, Math.cos(a) * (r + .03)]), .06, M('#5c3a22'), { ol: 'fine' }, 16, 6); }
  { const t = DOOR_H + .02, a0 = -dw / 2 - .04, n = 7; tube(front, Array.from({ length: n }, (_, i) => { const a = a0 + (dw + .08) * i / (n - 1), r = rAt(t) + .08, y = t + Math.sin(i / (n - 1) * PI) * .12; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), .06, M('#5c3a22'), { ol: 'fine' }, 12, 6); }
  lathe(g, o.outer, o.wall, [0, 0, 0], 1, {}, 56, ROOM_OPEN, TAU - 2 * ROOM_OPEN);
  lathe(g, [[ROOM_R, .05], [ROOM_R, o.H]], Mi('#ffffff', { map: tx(o.paper, 10, 3), side: THREE.BackSide, glow: .5 }), [0, 0, 0], 1, { ol: false, recv: false }, 48, ROOM_OPEN, TAU - 2 * ROOM_OPEN);
  lathe(g, [[ROOM_R - .02, .05], [ROOM_R - .02, .55]], Mi('#9a6a3a', { side: THREE.BackSide }), [0, 0, 0], 1, { ol: false, recv: false }, 48, ROOM_OPEN, TAU - 2 * ROOM_OPEN);
  const top = o.outer.filter(([, y]) => y <= o.H + .01);
  for (const phi of [ROOM_OPEN, TAU - ROOM_OPEN]) {
    const sh = new THREE.Shape(); sh.moveTo(ROOM_R, 0); for (const [r, y] of top) sh.lineTo(r, y); sh.lineTo(ROOM_R, o.H); sh.closePath();
    add(g, new THREE.ShapeGeometry(sh), o.cut, [0, 0, 0], 1, [0, phi - PI / 2, 0]);
  }
  add(g, new THREE.CircleGeometry(ROOM_R + .04, 48).rotateX(-PI / 2), Mi('#ffffff', { map: tx('floor', 3, 3) }), [0, .05, 0], 1, [0, 0, 0], { ol: false, recv: false, cast: false });
  lathe(g, [[ROOM_R + .04, .045], [ROOM_R + .04, .08], [ROOM_R + .24, .08], [ROOM_R + .27, .0]], M('#ffffff', { map: tx('woodPale', 3, 1) }), [0, 0, 0], 1, { ol: 'fine' }, 24, -ROOM_OPEN, 2 * ROOM_OPEN);
  return g;
}
const HOUSES = {
  stump() {
    const outer = [[3.1, 0], [2.8, .3], [2.66, .8], [2.6, 1.6], [2.63, 2.6], [2.6, 3.1]];
    const g = shell({ outer, H: 3.1, wall: M('#ffffff', { map: tx('bark', 7, 2) }), cut: M('#ffffff', { map: tx('endgrain', 1, 1), side: THREE.DoubleSide }), paper: 'sprig' });
    const r = g.roof;
    add(r, new THREE.CylinderGeometry(2.6, 2.6, .22, 56), [M('#ffffff', { map: tx('bark', 7, .3) }), M('#ffffff', { map: TX.rings }), M('#c99a62')], [0, 3.2, 0]);
    for (let i = 0; i < 4; i++) add(r, G.sph, M(i % 2 ? '#e8d8b8' : '#d9b07a'), [-1.2 + i * .25, 3.33, .4 - i * .3], [.34 - i * .05, .07, .26], [0, i, 0], { ol: 'fine' });
    for (let i = 0; i < 9; i++) { const a = i * .7 + 2; add(r, G.sph, M(i % 2 ? '#7c9a3e' : '#8fb158'), [Math.sin(a) * 2.2, 3.32, Math.cos(a) * 2.2], [.42, .12, .3], [0, a, 0], { ol: 'leaf' }); }
    rod(r, [1.1, 3.2, -1.2], [1.1, 4.1, -1.2], .2, M('#b9473a')); add(r, G.cyl, M('#8e3a30'), [1.1, 4.15, -1.2], [.27, .14, .27]);
    for (const a of [2.1, -2.2]) { const p = [Math.sin(a) * 2.62, 1.9, Math.cos(a) * 2.62]; add(g, new THREE.CircleGeometry(.4, 20), M('#fff3cc', { glow: .9 }), p, 1, [0, a, 0], { ol: false, cast: false }); add(g, new THREE.TorusGeometry(.42, .07, 8, 24), M('#8e5f36'), p, 1, [0, a, 0]); }
    return g;
  },
  teapot() {
    const outer = [[2.75, 0], [3.05, .4], [3.2, 1.3], [3.05, 2.3], [2.75, 2.85]];
    const glaze = M('#ffffff', { map: tx('glaze', 8, 2) });
    const g = shell({ outer, H: 2.85, wall: glaze, cut: M('#f6f1e6', { side: THREE.DoubleSide }), paper: 'stripes' });
    add(g, new THREE.TorusGeometry(3.08, .1, 8, 56, TAU - 2 * ROOM_OPEN).rotateX(PI / 2).rotateY(ROOM_OPEN - PI / 2), M('#f6f1e6'), [0, .35, 0]);
    // spout and handle on the sides
    tube(g, [[-2.95, .9, -.4], [-3.7, 1.4, -.5], [-4.1, 2.3, -.5], [-4.45, 3.0, -.5]], .32, M('#8fb3dc'), {}, 16, 12);
    add(g, G.cyl, M('#f6f1e6'), [-4.5, 3.08, -.5], [.36, .1, .36], [0, 0, .35]);
    add(g, new THREE.TorusGeometry(.95, .2, 10, 24, PI * 1.3), M('#8fb3dc'), [3.15, 1.6, -.6], 1, [0, PI / 2 + .2, -PI * .65]);
    const r = g.roof;
    lathe(r, [[2.95, 0], [2.85, .3], [2.2, .85], [1.1, 1.2], [.3, 1.3], [0, 1.3]], glaze, [0, 2.8, 0], 1, {}, 48);
    add(r, new THREE.TorusGeometry(2.92, .1, 8, 48).rotateX(PI / 2), M('#f6f1e6'), [0, 2.85, 0]);
    add(r, G.sph, M('#f6f1e6'), [0, 4.25, 0], [.34, .3, .34]); add(r, G.cyl, M('#8fb3dc'), [0, 4.05, 0], [.22, .12, .22]);
    return g;
  },
  pumpkin() {
    const outer = [[2.3, 0], [2.95, .35], [3.25, 1.2], [3.15, 2.1], [2.75, 2.65]];
    const skin = M('#ffffff', { map: tx('ribs', 12, 1) });
    const g = shell({ outer, H: 2.65, wall: skin, cut: M('#f6c36a', { side: THREE.DoubleSide }), paper: 'sprig' });
    const r = g.roof;
    lathe(r, [[2.78, 0], [2.6, .35], [1.9, .72], [.9, .9], [.35, .9], [0, .82]], skin, [0, 2.62, 0], 1, {}, 48);
    lathe(r, [[.3, 0], [.26, .6], [.36, .8], [.4, .86]], M('#6f7a34'), [0, 3.35, 0], 1, {}, 12);
    tube(r, [[.3, 3.9, 0], [.9, 4.2, .3], [1.4, 3.85, .6], [1.2, 3.5, 1.1], [.8, 3.55, 1.3]], .05, M('#6f8a3c'), { ol: 'fine' }, 20, 5);
    for (const [x, z, a] of [[-.9, .4, .6], [1.0, -.6, 2.4]]) add(r, G.sph, M('#6d9a38'), [x, 3.5, z], [.55, .08, .4], [0, a, .15], { ol: 'leaf' });
    // a lantern by the door
    lantern(g, [-2.1, 0, 2.6], 1);
    return g;
  },
  toadstool() {
    const outer = [[2.85, 0], [2.65, .4], [2.6, 1.5], [2.66, 2.4], [2.75, 2.75]];
    const g = shell({ outer, H: 2.75, wall: M('#ffffff', { map: tx('stalk', 6, 2) }), cut: M('#f6ead2', { side: THREE.DoubleSide }), paper: 'stripes' });
    const r = g.roof;
    const cap = [[4.1, 0], [3.95, .3], [3.4, 1.1], [2.4, 1.8], [1.2, 2.2], [0, 2.3]];
    lathe(r, cap, M('#d8473a'), [0, 2.75, 0], 1, {}, 48);
    add(r, new THREE.CircleGeometry(4.0, 48).rotateX(PI / 2), M('#f1e2c0', { side: THREE.DoubleSide }), [0, 2.76, 0], 1, [0, 0, 0], { ol: false });
    for (let i = 0; i < 16; i++) { // white spots on the cap
      const t = .15 + (i % 4) * .2 + R(0, .06), a = i * 2.39, k = Math.min(cap.length - 2, Math.floor(t * (cap.length - 1))), f = t * (cap.length - 1) - k;
      const rr2 = cap[k][0] + (cap[k + 1][0] - cap[k][0]) * f, yy = cap[k][1] + (cap[k + 1][1] - cap[k][1]) * f;
      add(r, G.sph, M('#fffaf0'), [Math.sin(a) * rr2, 2.75 + yy + .03, Math.cos(a) * rr2], [.3, .1, .3], [Math.cos(a) * (.6 - t * .5), 0, -Math.sin(a) * (.6 - t * .5)], { ol: 'fine', cast: false });
    }
    for (const a of [2.0, -2.1]) { const p = [Math.sin(a) * 2.63, 1.6, Math.cos(a) * 2.63]; add(g, new THREE.CircleGeometry(.36, 20), M('#fff3cc', { glow: .9 }), p, 1, [0, a, 0], { ol: false, cast: false }); add(g, new THREE.TorusGeometry(.38, .06, 8, 24), M('#c4473a'), p, 1, [0, a, 0]); }
    return g;
  },
};
// a home, frozen, with its roof on layer 1 so a view looking inside can hide it
// (the roof and the front are its two live parts: tagged so each home can fade them per view)
function buildHouse(style) {
  const src = (HOUSES[style] || HOUSES.stump)(), parts = [src.roof, src.front].filter(Boolean);
  parts.forEach((x, i) => { x.userData.fade = i ? 'front' : 'roof'; });
  const g = freeze(src);
  g.traverse(o => { if (o.userData.fade) o.traverse(c => c.layers.set(1)); });
  g.userData.frozen = true; return g;
}
// Each view sees a home's roof and front through its own copy: copy 0 on layer 4 (drawn by view 1 only),
// copy 1 on layer 3 (view 2 only), each with its own materials, so one player can look in while the other's view stays whole.
const FADE_MIN = { roof: .12, front: .1 };
function fadeCopies(real) {
  const parts = []; real.traverse(o => { if (o.userData.fade && o.parent && !o.parent.userData.fade) parts.push(o); });
  if (!parts.length) return null;
  const views = [0, 1].map(v => ({ v, amt: -1, mats: [], hulls: [], parts: [] }));
  for (const part of parts) {
    const copies = [part, part.clone()]; part.parent.add(copies[1]);
    copies.forEach((c, v) => {
      const fv = views[v]; fv.parts.push(c);
      c.traverse(o => {
        o.layers.set(v ? 3 : 4);
        if (!o.isMesh) return;
        if (o.userData.isHull) { fv.hulls.push(o); return; }
        const own = m => { const c = m.clone(); c.userData.min = FADE_MIN[part.userData.fade]; fv.mats.push({ m: c, o }); return c; };
        o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
        if (v) o.castShadow = false;
      });
    });
  }
  return views;
}

/* ---------------- furniture for inside a home: each faces +z, sized for a mouse indoors ---------------- */
const GING = ['gRed', 'gBlue', 'gGreen', 'gPink', 'gMustard'];
const TINTC = ['#d8473a', '#4f78b3', '#7c9a3e', '#ee8aa4', '#e0b84a'];
const PICS = TINTC.map((c, i) => canvasTex(64, 48, g => {
  g.fillStyle = ['#f7e3c8', '#bfe0f5', '#dcefc4', '#fbe3ea', '#fff0c0'][i]; g.fillRect(0, 0, 64, 48);
  if (i === 0) { g.fillStyle = '#5f8f34'; g.fillRect(31, 22, 3, 26); for (let k = 0; k < 5; k++) { g.fillStyle = c; g.beginPath(); g.arc(32 + Math.cos(k * 1.26) * 8, 18 + Math.sin(k * 1.26) * 8, 7, 0, TAU); g.fill(); } g.fillStyle = '#f2c53a'; g.beginPath(); g.arc(32, 18, 5, 0, TAU); g.fill(); }
  if (i === 1) { g.fillStyle = '#4f78b3'; g.fillRect(0, 30, 64, 18); g.fillStyle = '#8e5f36'; g.beginPath(); g.moveTo(18, 30); g.lineTo(46, 30); g.lineTo(40, 37); g.lineTo(24, 37); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(32, 8); g.lineTo(32, 28); g.lineTo(46, 28); g.fill(); }
  if (i === 2) { g.fillStyle = '#7c9a3e'; g.beginPath(); g.ellipse(18, 48, 30, 22, 0, 0, TAU); g.fill(); g.fillStyle = '#5f8f34'; g.beginPath(); g.ellipse(50, 50, 26, 18, 0, 0, TAU); g.fill(); g.fillStyle = '#f2c53a'; g.beginPath(); g.arc(48, 12, 6, 0, TAU); g.fill(); }
  if (i === 3) { g.fillStyle = c; g.beginPath(); g.moveTo(32, 40); g.bezierCurveTo(4, 22, 18, 2, 32, 16); g.bezierCurveTo(46, 2, 60, 22, 32, 40); g.fill(); }
  if (i === 4) { g.fillStyle = '#f2b13a'; g.beginPath(); g.arc(32, 24, 11, 0, TAU); g.fill(); g.strokeStyle = '#f2b13a'; g.lineWidth = 3; for (let k = 0; k < 10; k++) { const a = k * TAU / 10; g.beginPath(); g.moveTo(32 + Math.cos(a) * 14, 24 + Math.sin(a) * 14); g.lineTo(32 + Math.cos(a) * 20, 24 + Math.sin(a) * 20); g.stroke(); } }
}));
const DECO = {
  bed(t) {
    const g = grp(null), pale = Mi('#ffffff', { map: tx('woodPale') }), wd = Mi('#8e5f36');
    for (const [x, z, h] of [[-.5, -.74, .85], [.5, -.74, .85], [-.5, .74, .5], [.5, .74, .5]]) add(g, G.cyl, wd, [x, h / 2, z], [.055, h, .055]);
    add(g, G.box, pale, [0, .24, 0], [1.04, .12, 1.52]); add(g, G.box, Mi('#fbf4e6'), [0, .34, 0], [.96, .1, 1.44]);
    add(g, G.box, Mi('#ffffff', { map: tx(GING[t], 4, 4) }), [0, .41, .2], [1.03, .05, 1.06]);
    for (const x of [-.515, .515]) add(g, G.box, Mi('#ffffff', { map: tx(GING[t], 1, 2) }), [x, .31, .2], [.03, .2, 1.06], [0, 0, 0], { ol: 'fine' });
    add(g, G.sph, Mi('#fbf4e6'), [0, .45, -.5], [.34, .08, .17]);
    add(g, G.box, pale, [0, .64, -.75], [1.0, .42, .06]); add(g, G.box, pale, [0, .42, .75], [1.0, .2, .06]);
    add(g, heartGeo(.26), Mi(TINTC[t]), [0, .66, -.71], 1, [0, 0, 0], { ol: 'fine' });
    return g;
  },
  rug(t) {
    const g = grp(null);
    for (const [r, c, y] of [[1, TINTC[t], .07], [.72, '#f6ead2', .075], [.46, TINTC[t], .08], [.22, '#f6ead2', .085]]) add(g, new THREE.CircleGeometry(r, 32).rotateX(-PI / 2), Mi(c, { po: true }), [0, y, 0], [1, 1, .7], [0, 0, 0], { ol: false, cast: false, recv: false });
    return g;
  },
  table(t) {
    const g = grp(null), wd = Mi('#8e5f36');
    for (const [x, z] of [[-.4, -.25], [.4, -.25], [-.4, .25], [.4, .25]]) add(g, G.cyl, wd, [x, .3, z], [.04, .6, .04]);
    add(g, G.box, Mi('#ffffff', { map: tx('woodPale') }), [0, .61, 0], [1.0, .05, .66]);
    add(g, G.box, Mi('#ffffff', { map: tx(GING[t], 5, 4) }), [0, .645, 0], [1.08, .02, .74], [0, 0, 0], { ol: 'fine' });
    add(g, G.sph, Mi('#f6f1e6'), [-.2, .73, .05], [.14, .1, .14]); rod(g, [-.08, .73, .05], [.02, .8, .05], .02, Mi('#f6f1e6')); add(g, G.sphLo, Mi(TINTC[t]), [-.2, .84, .05], .04);
    add(g, G.cyl, Mi('#f6f1e6'), [.25, .67, -.1], [.18, .03, .18]); for (const [x, z] of [[.2, -.12], [.3, -.05], [.24, -.02]]) add(g, G.sphLo, Mi('#d9534a'), [x, .73, z], .05, [0, 0, 0], { ol: false });
    return g;
  },
  chair(t) {
    const g = grp(null), wd = Mi('#9a6a3a');
    for (const [x, z] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) add(g, G.cyl, wd, [x, .17, z], [.03, .34, .03]);
    add(g, G.box, Mi('#c99a62'), [0, .36, 0], [.5, .05, .48]);
    add(g, G.box, Mi('#ffffff', { map: tx(GING[t], 2, 2) }), [0, .41, .02], [.42, .06, .4], [0, 0, 0], { ol: 'fine' });
    for (const x of [-.2, .2]) rod(g, [x, .36, -.22], [x, .9, -.25], .03, wd);
    add(g, G.box, Mi('#c99a62'), [0, .78, -.24], [.46, .18, .04]);
    return g;
  },
  armchair(t) {
    const g = grp(null), cloth = Mi(TINTC[t]), wd = Mi('#7a4f2c');
    for (const [x, z] of [[-.38, -.3], [.38, -.3], [-.38, .3], [.38, .3]]) add(g, G.cyl, wd, [x, .06, z], [.04, .12, .04]);
    add(g, G.box, cloth, [0, .22, 0], [.86, .22, .72]);
    add(g, G.box, Mi('#ffffff', { map: tx(GING[t], 2, 2) }), [0, .37, .06], [.56, .1, .56], [0, 0, 0], { ol: 'fine' });
    add(g, G.box, cloth, [0, .62, -.3], [.86, .7, .16], [-.12, 0, 0]);
    for (const x of [-.37, .37]) add(g, G.box, cloth, [x, .45, .02], [.14, .26, .7]);
    add(g, G.sph, Mi('#fbf3df'), [.15, .55, -.15], [.16, .14, .07], [-.2, 0, .3], { ol: 'fine' });
    return g;
  },
  stove(t) {
    const g = grp(null), ironM = Mi('#4b4442', { glow: .25 });
    add(g, G.box, ironM, [0, .38, 0], [.8, .72, .55]); add(g, G.box, Mi('#2f2b2a', { glow: .2 }), [0, .76, 0], [.86, .06, .6]);
    add(g, G.box, M('#ff9a3c', { glow: 1.4 }), [-.13, .3, .28], [.3, .22, .02], [0, 0, 0], { ol: false });
    add(g, G.box, Mi('#6a625c'), [.22, .3, .28], [.22, .28, .02]);
    rod(g, [.24, .78, -.15], [.24, 2.4, -.15], .07, Mi('#3a3534'));
    add(g, G.sph, Mi(TINTC[t]), [-.15, .9, 0], [.13, .1, .13]); rod(g, [-.03, .9, 0], [.06, .98, 0], .02, Mi(TINTC[t]));
    tube(g, [[-.25, .96, 0], [-.15, 1.06, 0], [-.05, .96, 0]], .015, Mi('#2f2b2a'), {}, 10, 5);
    add(g, G.box, Mi('#ffffff', { map: tx(GING[t], 2, 2) }), [-.2, .52, .3], [.18, .22, .01], [0, 0, 0], { ol: 'fine' });
    const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glow, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .7, fog: false, color: '#ffb060' }));
    fire.position.set(-.13, .3, .45); fire.scale.setScalar(1.1); fire.userData.keep = true; g.add(fire);
    return g;
  },
  dresser(t) {
    const g = grp(null), dw = Mi('#ffffff', { map: tx('woodV', 2, 1) }), paint = Mi(TINTC[t]);
    add(g, G.box, dw, [0, .32, 0], [1.0, .64, .36]); add(g, G.box, dw, [0, 1.15, -.1], [.96, 1.0, .16]);
    for (const y of [.86, 1.2, 1.55]) add(g, G.box, Mi('#8e5f36'), [0, y, -.04], [1.0, .04, .26]);
    add(g, G.box, Mi('#7a4f2c'), [0, 1.67, -.06], [1.08, .06, .3]);
    for (const x of [-.24, .24]) { add(g, G.box, paint, [x, .33, .185], [.42, .5, .02]); add(g, G.sphLo, Mi('#c99a3e'), [x * .3, .36, .2], .03, [0, 0, 0], { ol: false }); }
    const plate = Mi('#ffffff', { map: TX.plate, glow: .3 });
    for (const y of [1.0, 1.35]) for (const x of [-.3, 0, .3]) add(g, new THREE.CircleGeometry(.12, 18), plate, [x, y, -.01], 1, [-.15, 0, 0], { ol: 'fine' });
    [-.32, -.08, .16, .36].forEach((x, i) => jar(g, [x, 1.57, -.04], TINTC[(t + i + 1) % 5], .7, true));
    return g;
  },
  lamp(t) {
    const g = grp(null);
    lathe(g, [[0, 0], [.22, .01], [.2, .05], [.05, .08]], Mi('#7a4f2c'), [0, 0, 0], 1, {}, 16);
    rod(g, [0, .05, 0], [0, 1.15, 0], .025, Mi('#7a4f2c'));
    lathe(g, [[.32, 0], [.15, .32], [.14, .34]], Mi(TINTC[t], { side: THREE.DoubleSide, glow: .7 }), [0, 1.05, 0], 1, {}, 20);
    add(g, G.sphLo, M('#fff3cc', { glow: 1.4 }), [0, 1.1, 0], .08, [0, 0, 0], { ol: false, cast: false });
    const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glow, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .8, fog: false })); l.position.set(0, 1.1, 0); l.scale.setScalar(1.5); l.userData.keep = true; g.add(l);
    return g;
  },
  plant(t) {
    const g = grp(null);
    lathe(g, [[.12, 0], [.2, .3], [.22, .32]], Mi(TINTC[t]), [0, 0, 0], 1, {}, 14);
    add(g, G.disc, Mi('#6b4a2b'), [0, .3, 0], .19, [0, 0, 0], { ol: false });
    for (let k = 0; k < 7; k++) { const a = k * 2.4; add(g, G.leaf, Mi(k % 2 ? '#6d9a38' : '#7fae3c'), [Math.cos(a) * .14, .5 + k * .05, Math.sin(a) * .14], [.09, .26, .05], [Math.sin(a) * .5, a, Math.cos(a) * .5], { ol: 'leaf' }); }
    for (let k = 0; k < 3; k++) add(g, G.sphLo, Mi(['#fbf3df', '#f6c945', TINTC[t]][k]), [Math.cos(k * 2.1) * .12, .82 + k * .04, Math.sin(k * 2.1) * .12], .06, [0, 0, 0], { ol: 'fine' });
    return g;
  },
  cradle(t) {
    const g = grp(null), rock = grp(g); rock.userData.rock = rock.userData.live = true;
    for (const z of [-.3, .3]) { const tt = new THREE.TorusGeometry(.42, .03, 6, 16, PI * .55); add(rock, tt, Mi('#8e5f36'), [0, .5, z], 1, [0, 0, PI + PI * .225]); }
    add(rock, new THREE.SphereGeometry(.38, 18, 10, 0, TAU, PI / 2, PI / 2), Mi('#ffffff', { map: tx('wicker', 5, 2), side: THREE.DoubleSide }), [0, .42, 0], [1, .8, 1.35]);
    add(rock, G.sph, Mi('#fbf4e6'), [0, .42, 0], [.34, .04, .46], [0, 0, 0], { ol: false });
    add(rock, new THREE.SphereGeometry(.39, 16, 8, 0, PI, 0, PI / 2), Mi('#ffffff', { map: tx(GING[t], 3, 3), side: THREE.DoubleSide }), [0, .42, -.22], [1, .9, .9], [0, -PI / 2, 0]);
    return g;
  },
  picture(t) {
    const o = grp(null), g = grp(o, [0, 1.55, 0]);
    add(g, G.box, Mi('#c99a3e'), [0, 0, .03], [.62, .5, .05]);
    add(g, G.box, Mi('#ffffff', { map: PICS[t], glow: .45 }), [0, 0, .06], [.52, .4, .01], [0, 0, 0], { ol: false });
    return o;
  },
  clock(t) {
    const g = grp(null), body = grp(g, [0, 1.6, 0]), wd = Mi(TINTC[t]);
    add(body, new THREE.CylinderGeometry(.3, .3, .1, 28), wd, [0, 0, .06], 1, [PI / 2, 0, 0]);
    add(body, new THREE.CircleGeometry(.24, 28), Mi('#fbf3df'), [0, 0, .115], 1, [0, 0, 0], { ol: false });
    add(body, G.box, Mi('#3b2a1e'), [0, .07, .12], [.03, .16, .01], [0, 0, 0], { ol: false }); add(body, G.box, Mi('#3b2a1e'), [.05, -.02, .12], [.12, .03, .01], [0, 0, .4], { ol: false });
    add(body, G.box, wd, [0, -.45, .05], [.22, .5, .08]);
    const pend = grp(body, [0, -.25, .1]); pend.userData.live = pend.userData.swing = true;
    rod(pend, [0, 0, 0], [0, -.3, 0], .012, Mi('#c99a3e'), { ol: false }); add(pend, G.cyl, Mi('#c99a3e'), [0, -.32, 0], [.06, .02, .06], [PI / 2, 0, 0], { ol: 'fine' });
    return g;
  },
};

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
const template = key => TPL[key] ||= key.startsWith('house:') ? buildHouse(key.slice(6)) : (g => g.userData.frozen ? g : freeze(g))(BUILD[key]());
const keyOf = th => th.kind === 'house' ? 'house:' + (th.style || 'stump') : th.kind;
const ghostMat = new THREE.MeshBasicMaterial({ color: '#a9dcff', map: tx('hatch', 3, 3), transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, fog: false });
function ghostOf(kind, tpl = template) {
  if (!GHOSTS[kind]) {
    const g = tpl(kind).clone(), drop = [];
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
let MATC = {};
// a pill over a plan: one dot for each piece of material it needs, filled as they arrive
function pillTex(list) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const n = Math.max(1, list.length), w = 60 + n * 58;
  t.draw = (got, prog) => {
    const g = c.getContext('2d'); g.clearRect(0, 0, 512, 128);
    g.fillStyle = '#fffaf0'; g.strokeStyle = '#6b4a2b'; g.lineWidth = 8; rr(g, 256 - w / 2, 14, w, 100, 50); g.fill(); g.stroke();
    const seen = {};
    list.forEach((k, i) => {
      const x = 256 - w / 2 + 59 + i * 58, col = MATC[k] || '#8a5a2e', full = (seen[k] = (seen[k] || 0) + 1) <= (got[k] || 0);
      g.beginPath(); g.arc(x, 62, 20, 0, TAU);
      if (full) { g.fillStyle = col; g.fill(); } else { g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 6; g.strokeStyle = col; g.stroke(); }
    });
    if (prog > 0) { g.fillStyle = 'rgba(111,178,90,.85)'; rr(g, 256 - w / 2 + 24, 98, (w - 48) * prog, 12, 6); g.fill(); }
    t.needsUpdate = true;
  };
  t.width = w; return t;
}
function makePill(list, y, s = 1) {
  const tex = pillTex(list), f = tex.width / 512, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, fog: false }));
  tex.repeat.set(f, 1); tex.offset.set((1 - f) / 2, 0); tex.draw({}, 0);
  sp.scale.set(f * 2.6 * 1.9 * s, .62 * s, 1); sp.center.set(.5, 0); sp.position.y = y; sp.renderOrder = 6; return sp;
}
const matList = need => Object.keys(MATC).flatMap(k => Array(need[k] || 0).fill(k));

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
  acorn() { const b = grp(null); for (const [x, z] of [[-.15, 0], [.15, .05], [0, -.15]]) { add(b, G.sph, M('#d9a35a'), [x, -.1, z], [.13, .16, .13]); add(b, G.hemi, M('#7a5232'), [x, -.02, z], [.14, .09, .14]); } return b; },
  thread() { const b = grp(null); for (const y of [-.25, .1]) add(b, G.cyl, M('#c99a62'), [0, y, 0], [.24, .05, .24]); add(b, G.cyl, M('#4d76b4'), [0, -.07, 0], [.17, .34, .17]); return b; },
  petal() { const b = grp(null); for (let i = 0; i < 5; i++) add(b, G.sph, M(i % 2 ? '#ee6d8a' : '#f49ab0'), [Math.cos(i * 1.26) * .16, -.1 + i * .03, Math.sin(i * 1.26) * .16], [.2, .05, .12], [0, i * 1.26, .3], { ol: 'fine' }); return b; },
};
const KIT = {}; const kit = (set, k) => (KIT[k] ||= freeze(set[k]())).clone();
const TOOL_FOR = { build: 'hammer', plant: 'hoe', harvest: 'basket', gather: 'basket' };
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
function init(game, { T, BP, BOUNDS, AGE, woodpile, sources = [], store, MAT_COLOR = {}, MATS = Object.keys(MAT_COLOR), DECOR = {} }) {
  const DECOR_WALL = it => !!(DECOR[it.type] && DECOR[it.type].wall);
  MATC = MAT_COLOR; const MATS_ORDER = MATS;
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
  sun.shadow.camera.layers.enable(1); sun.shadow.camera.layers.enable(4); // roofs and fronts: layer 1 in templates, layer 4 (view 1's copy) in homes, and still cast shadows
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
  const scattered = [];
  // sweep the grass and flowers off a patch (under a new home or the store)
  function clearGround(x, z, r) {
    const m = new THREE.Matrix4(), p = new V3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const im of scattered) { let hit = false; for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); p.setFromMatrixPosition(m); if (p.y < .7 && Math.hypot(p.x - x, p.z - z) < r) { im.setMatrixAt(i, zero); hit = true; } } if (hit) im.instanceMatrix.needsUpdate = true; }
  }
  function scatter(geom, mat, n, place, o = {}) {
    const im = new THREE.InstancedMesh(geom, mat, n), d = new THREE.Object3D(), c = new THREE.Color(); let k = 0; scattered.push(im);
    for (let i = 0; i < n * 6 && k < n; i++) { const r = place(d, c, k); if (!r) continue; d.updateMatrix(); im.setMatrixAt(k, d.matrix); if (o.colors) im.setColorAt(k, c); k++; }
    im.count = k; im.castShadow = !!o.cast; im.receiveShadow = o.recv ?? true; im.frustumCulled = false; world.add(im); return im;
  }
  const groundSpot = (d, xr = [-28, 26], zr = [-12, 17], m = 0) => { const x = R(...xr), z = R(...zr); if (blocked(x, z, m)) return null; d.position.set(x, heightAt(x, z), z); return d; };
  // flat pieces lying on the ground (grass tufts seen from above, fallen leaves) are decals: they don't write depth and
  // draw after the ground in a fixed order, so where two overlap one simply sits on the other instead of flickering
  const decal = (order, o = {}) => { const m = M('#ffffff', { po: true, ...o }).clone(); m.depthWrite = false; m.userData.order = order; return m; };
  const decalIM = im => { im.renderOrder = im.material.userData.order; im.castShadow = false; return im; };
  decalIM(scatter(G.discLo, decal(1), 2600, (d, c) => {
    if (!groundSpot(d, [-28, 26], [-12.5, 17])) return null; d.position.y += .012; d.rotation.set(0, R(0, PI), 0); const s = R(.14, .42); d.scale.set(s, 1, s * R(.3, .45));
    c.set(pick(['#c9b55e', '#5e7a34', '#8fa548', '#b8a24e', '#7c9a3e', '#d8c27a', '#a5b356', '#6f8f3a'])); return d;
  }, { colors: true }));
  { const parts = []; for (let i = 0; i < 5; i++) { const c = new THREE.ConeGeometry(.035, R(.32, .5), 4); c.translate(0, .2, 0); c.rotateZ(R(-.35, .35)); c.rotateX(R(-.3, .3)); c.translate(R(-.06, .06), 0, R(-.06, .06)); parts.push(c.toNonIndexed()); }
    const tg = mergeGeometries(parts);
    scatter(tg, M('#ffffff'), 2600, (d, c) => { if (!groundSpot(d, [-28, 26], [-12.5, 17])) return null; if (pathDist(d.position.x, d.position.z) < .55) return null; d.rotation.set(0, R(0, TAU), 0); d.scale.setScalar(R(.7, 1.4)); c.set(pick(['#6f9a3a', '#85ab45', '#5c8530', '#9db556', '#7aa040'])); return d; }, { colors: true }); }
  { const flowerAt = d => { if (!groundSpot(d, [-26, 24], [-11.5, 16])) return null; if (pathDist(d.position.x, d.position.z) < .6) return null; d.position.y += .13 + R(0, .04); return d; };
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
    decalIM(scatter(new THREE.CircleGeometry(.1, 7).rotateX(-PI / 2).scale(1, 1, .55), decal(2, { side: THREE.DoubleSide }), 260, (d, c) => { if (!groundSpot(d, [-26, 24], [-12, 16])) return null; d.position.y += .025; d.rotation.set(0, R(0, TAU), 0); c.set(pick(['#d98a3a', '#c4652f', '#e0b04a', '#9c5a2a', '#b8763a'])); return d; }, { colors: true }));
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
    const wp = woodpile.pos, g = grp(world, [wp.x, 0, wp.z]); woodpile.g = g;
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
  /* ----- where the other materials come from: an acorn heap, a cotton reel, a petal patch */
  const SRC_ART = {
    acorn(g) {
      for (let i = 0; i < 16; i++) { const a = i * 2.39, r = Math.sqrt(i) * .28, y = .14 + (i < 5 ? .18 : 0) + (i < 2 ? .16 : 0); const n = grp(g, [Math.cos(a) * r, y, Math.sin(a) * r], R(0, TAU)); n.rotation.z = R(-.6, .6);
        add(n, G.sph, M(pick(['#c9944e', '#d9a35a', '#b98444'])), [0, 0, 0], [.16, .2, .16]); add(n, G.hemi, M('#7a5232', { map: tx('hatch', 2, 2) }), [0, .08, 0], [.17, .12, .17]); add(n, G.cyl, M('#5e3e22'), [0, .2, 0], [.025, .06, .025], [0, 0, 0], { ol: false }); }
      for (const [x, z] of [[1.3, .4], [-1.1, .8], [.6, -1.1]]) add(g, G.hemi, M('#7a5232'), [x, .1, z], [.2, .12, .2], [PI, 0, 0], { ol: 'fine' });
      for (let i = 0; i < 6; i++) add(g, G.leaf, M(pick(['#d98a3a', '#c4652f', '#e0b04a'])), [R(-1.5, 1.5), .03 + i * .012, R(-1.2, 1.2)], [.35, .22, .05], [-PI / 2, 0, R(0, TAU)], { ol: 'fine' });
    },
    thread(g) {
      const reel = grp(g, [0, .55, 0], .3); reel.rotation.z = PI / 2;
      for (const y of [-.55, .55]) add(reel, G.cyl, M('#ffffff', { map: tx('woodPale', 2, 1) }), [0, y, 0], [.62, .12, .62]);
      add(reel, G.cyl, M('#4d76b4', { map: tx('stripes', 1, 8) }), [0, 0, 0], [.48, 1.0, .48]);
      add(reel, G.cyl, M('#3b2a1e'), [0, 0, 0], [.12, 1.3, .12], [0, 0, 0], { ol: false });
      tube(g, [[-.1, .9, .3], [.4, .3, .8], [1.1, .05, .9], [1.6, .04, .4]], .03, M('#4d76b4'), { ol: 'fine' }, 20, 6);
      const r2 = grp(g, [-1.1, 0, .5]); for (const y of [.05, .45]) add(r2, G.cyl, M('#c99a62'), [0, y, 0], [.3, .06, .3]); add(r2, G.cyl, M('#d8473a'), [0, .25, 0], [.22, .36, .22]);
    },
    petal(g) {
      for (const [x, z, h, c] of [[0, 0, 1.6, '#ee6d8a'], [.8, .4, 1.2, '#f49ab0'], [-.7, .5, 1.35, '#ee6d8a']]) {
        rod(g, [x, 0, z], [x + .05, h, z], .04, M('#6f9a3a'), { ol: 'fine' });
        add(g, G.leaf, M('#7c9a3e'), [x + .15, h * .4, z], [.4, .2, .05], [0, 0, -.5], { ol: 'leaf' });
        for (let k = 0; k < 6; k++) { const a = k * TAU / 6; add(g, G.sph, M(c), [x + .05 + Math.cos(a) * .28, h, z + Math.sin(a) * .28], [.26, .05, .14], [0, -a, .25], { ol: 'fine' }); }
        add(g, G.sph, M('#f2c53a'), [x + .05, h + .04, z], [.13, .08, .13], [0, 0, 0], { ol: 'fine' });
      }
      for (let i = 0; i < 12; i++) add(g, G.sph, M(pick(['#ee6d8a', '#f49ab0', '#f7c4d0'])), [R(-1.4, 1.4), .03 + i * .006, R(-.6, 1.4)], [.2, .025, .12], [0, R(0, TAU), 0], { ol: false });
    },
  };
  for (const src of sources) {
    if (src === woodpile || !SRC_ART[src.mat]) continue;
    const g = grp(world, [src.pos.x, 0, src.pos.z]); SRC_ART[src.mat](g); freeze(g); src.g = g;
    clearGround(src.pos.x, src.pos.z, 1.6);
  }
  /* ----- the store: a lean-to shed with a bay for each material */
  const storePiles = {};
  if (store) {
    const sp = store.pos, g = grp(world, [sp.x, 0, sp.z]), wood = M('#ffffff', { map: tx('woodV', 3, 1) }), dark = M('#ffffff', { map: tx('woodDark', 3, 1) });
    add(g, G.box, M('#ffffff', { map: tx('woodPale', 4, 1) }), [0, .12, 0], [4.4, .24, 1.9]);
    add(g, G.box, wood, [0, 1.05, -.9], [4.4, 1.9, .12]);
    for (const x of [-2.1, 2.1]) for (const z of [-.85, .85]) rod(g, [x, .2, z], [x, z < 0 ? 2.1 : 1.7, z], .07, dark);
    const roof = add(g, G.box, M('#ffffff', { map: tx('straw', 6, 2) }), [0, 2.0, 0], [4.9, .18, 2.4], [.2, 0, 0], { ol: 'ink' });
    add(g, G.box, M('#c4473a'), [0, 1.79, 1.17], [4.9, .1, .1], [.2, 0, 0], { ol: false });
    for (const x of [-1.1, 0, 1.1]) add(g, G.box, dark, [x, .45, 0], [.07, .4, 1.7], [0, 0, 0], { ol: 'fine' });
    MATS_ORDER.forEach((k, i) => { const x = -1.65 + i * 1.1; add(g, G.disc, M(MATC[k] || '#8a5a2e'), [x, 1.55, -.83], .17, [PI / 2, 0, 0], { ol: 'fine' }); });
    freeze(g); store.g = g;
    clearGround(sp.x, sp.z, 2.6);
    const geo = { twig: logGeo, acorn: new THREE.SphereGeometry(.15, 10, 8).scale(1, 1.2, 1), thread: new THREE.CylinderGeometry(.14, .14, .24, 12), petal: new THREE.SphereGeometry(.18, 10, 6).scale(1, .2, .65) };
    const mat = { twig: M('#ffffff', { map: tx('bark', 1, .5) }), acorn: M('#c9944e'), thread: M('#4d76b4'), petal: M('#ee6d8a') };
    MATS_ORDER.forEach((k, bi) => {
      const im = inked(geo[k], mat[k], 20, 'fine'), bx = -1.65 + bi * 1.1;
      for (let i = 0; i < 20; i++) { const layer = Math.floor(i / 6), j = i % 6, col = j % 2, row = Math.floor(j / 2);
        dummy.position.set(bx - .2 + col * .4 + (layer % 2) * .1, .34 + layer * .24, -.45 + row * .45); dummy.rotation.set(0, k === 'twig' ? .1 : i * 1.7, k === 'thread' ? PI / 2 : 0); dummy.scale.set(k === 'twig' ? 1 : 1, 1, k === 'twig' ? .42 : 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }
      im.setN(0); g.add(im); storePiles[k] = im;
    });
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
  const rocking = [], lamps = glows, swings = [], DTPL = {};
  const bob = [];
  let T0 = 0, slow = 0, frames = 0, dpr = 1.5;

  const hooks = {
    mouseH: 2.1,
    room: () => ROOM,
    // how far view v sees into a home: 0 whole, 1 as see-through as it goes, 2 gone (that player is inside)
    seeInto(th, v, amt) {
      const fv = th.fades && th.fades[v]; if (!fv || Math.abs(fv.amt - amt) < .004) return; fv.amt = amt;
      const gone = amt > 1.5, a = Math.min(1, amt), clear = a > .001;
      for (const c of fv.parts) c.visible = !gone;
      for (const h of fv.hulls) h.visible = a < .25;
      for (const { m, o } of fv.mats) {
        const op = 1 - a * (1 - m.userData.min);
        if (m.transparent !== clear) { m.transparent = clear; m.depthWrite = !clear; m.needsUpdate = true; }
        m.opacity = op; o.renderOrder = clear ? 5 : 0;
      }
    },
    store(stock) { for (const k in storePiles) storePiles[k].setN(Math.min(20, stock[k] || 0)); },
    decor(it, h) { it.g = new THREE.Group(); h.g.add(it.g); it.key = ''; hooks.decorSync(it); },
    decorSync(it) {
      const key = (it.built ? 'b' : 'p') + it.type + ':' + it.tint;
      if (key !== it.key) {
        it.key = key; it.g.clear(); it.pill = null;
        const tkey = it.type + ':' + it.tint;
        const tpl = k => DTPL[k] ||= (() => { const [ty, t] = k.split(':'); const g = freeze(DECO[ty](+t)); g.traverse(o => { if (o.isSprite) glows.push(o); }); return g; })();
        if (it.built) {
          const real = tpl(tkey).clone(); it.g.add(real);
          real.traverse(o => { if (o.userData.rock) rocking.push(o); if (o.userData.swing) swings.push(o); });
        } else {
          it.g.add(ghostOf('d:' + tkey, k => tpl(k.slice(2))));
          it.pill = makePill(matList(it.need || {}), DECOR_WALL(it) ? 2.2 : 1.3, .55); it.g.add(it.pill); it.pill.material.map.draw({}, 0);
        }
      }
      // rugs that overlap sit one on another, never in the same plane
      const lift = it.type === 'rug' && it.house ? Math.min(6, it.house.decor.filter(d => d.type === 'rug').indexOf(it)) * .018 : 0;
      it.g.position.set(it.x, (it.held ? .3 : 0) + Math.max(0, lift), it.z); it.g.rotation.y = it.rot || 0;
    },
    decorRemove(it) {
      if (!it.g) return;
      it.g.traverse(o => { let i = swings.indexOf(o); if (i >= 0) swings.splice(i, 1); i = rocking.indexOf(o); if (i >= 0) rocking.splice(i, 1); });
      it.g.parent?.remove(it.g); it.g = null;
    },
    thing(th) {
      const { kind } = th, key = keyOf(th);
      const real = template(key).clone(); th.real = real; th.g.add(real);
      if (kind === 'house') th.fades = fadeCopies(real);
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
        th.ghost = ghostOf(key); th.g.add(th.ghost);
        // the materials, piled beside the plan as they arrive, each in its own colour
        th.sticks = inked(logGeo, M('#ffffff', { map: tx('bark', 1, .5) }), Math.max(1, th.cost), 'fine');
        th.sticks.setN(0); th.g.add(th.sticks); th.stickKey = '';
        // a pill above the plan: one dot for each piece it needs
        const box = new THREE.Box3().setFromObject(th.ghost);
        th.pill = makePill(matList(th.need), Math.max(1.2, box.max.y - th.g.position.y) + .7); th.pillKey = ''; th.ghost.add(th.pill);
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
      if (th.sticks && th.stickKey !== th.have) {
        th.stickKey = th.have; const r = BP[th.kind].r; let i = 0;
        for (const k of Object.keys(MATC)) for (let j = 0; j < (th.got[k] || 0); j++, i++) {
          dummy.position.set(r + .45 + (i % 2) * .05, .08 + i * .16, (i % 2) * .18 - .09); dummy.rotation.set(0, (i % 2) * .3, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
          th.sticks.setMatrixAt(i, dummy.matrix); th.sticks.setColorAt(i, tc.set(MATC[k]).lerp(tn.set('#ffffff'), k === 'twig' ? .6 : .15));
        }
        th.sticks.setN(i); th.sticks.instanceMatrix.needsUpdate = true; if (th.sticks.instanceColor) th.sticks.instanceColor.needsUpdate = true;
      }
      if (th.pill) { const key = th.have + ':' + Math.round(th.prog * 12); if (key !== th.pillKey) { th.pillKey = key; th.pill.material.map.draw(th.got, th.prog); } }
      if (th.kind === 'house' && th.built && !th.cleared) { th.cleared = true; clearGround(th.pos.x, th.pos.z, 3.4); }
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
      if (LOADS[kind]) m.carry.add(kit(LOADS, kind));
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
      const loaded = !!LOADS[m.carryKind], task = a && a.task;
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
      swings.forEach((o, i) => { o.rotation.z = Math.sin(t * 2.6 + i) * .35; });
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
