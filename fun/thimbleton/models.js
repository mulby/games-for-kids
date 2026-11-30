// Thimbleton models: the back garden, the found things the mice build with, and the neighbors.
// Built from the shared felt-toy kit (shared/toy3d.js). 1 unit is about half a mouse.
// Every found piece is modeled around its own center so the mesh lines up with its physics body.
import * as THREE from 'three';
import * as K from '../../shared/toy3d.js';

const { mat, ball, bead, capsule, lathe, tube, mesh, geo, freeze } = K;

const box = (m, [w, h, d], p = [0, 0, 0], r = [0, 0, 0]) => mesh(geo(`bx${w}/${h}/${d}`, () => new THREE.BoxGeometry(w, h, d)), m, p, 1, r);
const cyl = (m, rt, rb, h, p = [0, 0, 0], seg = 24, r = [0, 0, 0]) => mesh(geo(`cy${rt}/${rb}/${h}/${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m, p, 1, r);
function rbox(m, [w, h, d], p = [0, 0, 0], bev = .05) {
  bev = Math.min(bev, w / 3, h / 3, d / 3);
  const g = geo(`rb${w}/${h}/${d}/${bev}`, () => {
    const s = K.roundRectShape(w - bev * 2, h - bev * 2, bev * 1.5);
    const x = new THREE.ExtrudeGeometry(s, { depth: d - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 5 });
    x.translate(0, 0, -(d - bev * 2) / 2);
    return x;
  });
  return mesh(g, m, p);
}
// a small canvas texture, cached by key
const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

/* ------------------------------------------------------------------ the two mice */
// Same felt mouse family as Hazel's House, in a scarf so each player can tell which mouse is theirs.
export const PLAYER_COLORS = ['#e5484d', '#3d7bd6'];
export function playerMouse(i) {
  const fur = i ? '#b7a597' : '#cdbcae';
  const root = new THREE.Group();
  const body = new THREE.Group(); body.userData.live = true; root.add(body);
  const furM = mat(fur, { felt: true }), pink = mat('#f4b6c0', { felt: true }), scarf = mat(PLAYER_COLORS[i], { felt: true });
  for (const sx of [-1, 1]) {
    body.add(capsule(furM, [sx * .16, .12, 0], [sx * .16, .4, 0], .07));
    body.add(ball(furM, [sx * .17, .07, .1], [.11, .07, .18]));
  }
  body.add(lathe([[0, 1.2], [.22, 1.16], [.33, 1.0], [.44, .62], [.48, .34], [.46, .28], [0, .28]], furM, 26));
  body.add(ball(mat('#f3e6da', { felt: true }), [0, .7, .2], [.3, .36, .26]));
  body.add(mesh(geo('tscarf', () => new THREE.TorusGeometry(.22, .085, 8, 22)), scarf, [0, 1.16, 0], 1, [Math.PI / 2, 0, 0]));
  body.add(capsule(scarf, [.1, 1.1, .2], [.18, .8, .3], .07));
  const armL = new THREE.Group(); armL.position.set(-.27, 1.04, 0); armL.userData.live = true;
  armL.add(capsule(furM, [0, 0, 0], [-.12, -.4, .08], .055)); armL.add(bead(pink, [-.13, -.45, .09], .06));
  const armR = new THREE.Group(); armR.position.set(.27, 1.04, 0); armR.userData.live = true;
  armR.add(capsule(furM, [0, 0, 0], [.12, -.4, .08], .055)); armR.add(bead(pink, [.13, -.45, .09], .06));
  body.add(armL, armR);
  body.add(tube([[0, .35, -.42], [0, .2, -.8], [.15, .18, -1.15], [.35, .35, -1.3], [.45, .6, -1.2], [.38, .75, -1.05]], .028, pink, 24, 5));
  const head = new THREE.Group(); head.position.set(0, 1.5, 0); head.userData.live = true; body.add(head);
  head.add(ball(furM, [0, 0, 0], [.36, .34, .36]));
  head.add(ball(furM, [0, -.07, .3], [.2, .17, .3]));
  head.add(bead(mat('#e98a9c', { gloss: true }), [0, -.04, .6], .07));
  const ink = mat('#2b2230', { gloss: true }), shine = mat('#ffffff', { glow: .6 });
  for (const sx of [-1, 1]) {
    head.add(bead(ink, [sx * .15, .06, .3], [.045, .055, .03]));
    head.add(bead(shine, [sx * .15 + .015, .085, .325], .012));
    head.add(ball(furM, [sx * .3, .33, -.04], [.25, .25, .05], [0, sx * -.3, sx * -.25]));
    head.add(ball(pink, [sx * .3, .33, 0], [.18, .18, .03], [0, sx * -.3, sx * -.25]));
    head.add(bead(mat('#ff9fb3', { felt: true }), [sx * .2, -.1, .3], [.05, .03, .02]));
  }
  head.add(tube([[-.05, -.16, .48], [0, -.19, .5], [.05, -.16, .48]], .01, ink, 6, 3));
  // a little ring on the ground in the player's color, so each mouse is easy to spot in a crowd
  const ring = mesh(geo('pring', () => new THREE.RingGeometry(.62, .78, 32)), mat(PLAYER_COLORS[i], { basic: true, opacity: .55 }), [0, .03, 0], 1, [-Math.PI / 2, 0, 0]);
  ring.userData.noMerge = true; root.add(ring);
  Object.assign(root.userData, { body, head, armL, armR, t0: Math.random() * 10 });
  freeze(root);
  return root;
}
export function animateMouse(m, t, dt, { walk = 0, carry = false, hop = 0, wave = 0 } = {}) {
  const u = m.userData, k = t + u.t0;
  const hopY = hop > 0 ? Math.sin(hop * Math.PI) * 1.1 : 0;
  if (walk > .05) {
    u.body.position.y = Math.abs(Math.sin(k * 10)) * .1 * walk + hopY;
    u.body.rotation.z = Math.sin(k * 10) * .07 * walk;
  } else {
    u.body.position.y = Math.sin(k * 2) * .02 + hopY;
    u.body.rotation.z = Math.sin(k * 1.1) * .03;
  }
  if (carry) { u.armL.rotation.set(-2.7, 0, -.25); u.armR.rotation.set(-2.7, 0, .25); }
  else if (wave > 0) { u.armL.rotation.set(0, 0, 0); u.armR.rotation.set(-2.6 + Math.sin(k * 14) * .4, 0, .3); }
  else {
    const s = walk > .05 ? Math.sin(k * 10) * .5 * walk : Math.sin(k * 1.5) * .08;
    u.armL.rotation.set(s, 0, 0); u.armR.rotation.set(-s, 0, 0);
  }
  u.head.rotation.z = Math.sin(k * .8) * .08;
}

/* ------------------------------------------------------------------ found pieces */
// Each kind: physics shape (box [w,h,d] or cyl [r,h]), mass, whether it takes two mice to lift,
// the colors it comes in, and a builder for its model. 'roof' marks the pieces a house can be topped with.
const CARD_BACKS = { red: '#d8312a', blue: '#2f6fd0', yellow: '#f2b81f' };
function cardTex(color) {
  return canvasTex('card' + color, 256, 180, (x, w, h) => {
    x.fillStyle = '#fffaf0'; x.fillRect(0, 0, w, h);
    x.fillStyle = CARD_BACKS[color]; x.fillRect(12, 12, w - 24, h - 24);
    x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 3;
    for (let i = -h; i < w; i += 18) { x.beginPath(); x.moveTo(i, 12); x.lineTo(i + h, h - 12); x.stroke(); x.beginPath(); x.moveTo(i + h, 12); x.lineTo(i, h - 12); x.stroke(); }
    x.strokeStyle = '#fffaf0'; x.lineWidth = 6; x.strokeRect(20, 20, w - 40, h - 40);
  });
}
function matchTex(color) {
  return canvasTex('match' + color, 256, 128, (x, w, h) => {
    x.fillStyle = color; x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff4dc'; x.beginPath(); x.ellipse(w / 2, h / 2, 70, 40, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = color; x.beginPath(); x.ellipse(w / 2 - 6, h / 2 + 8, 14, 24, .3, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#5a2a14'; x.beginPath(); x.ellipse(w / 2 + 6, h / 2 - 14, 12, 12, 0, 0, Math.PI * 2); x.fill();
  });
}
const MATCH_COLORS = { red: '#c8372f', blue: '#2f6fd0', green: '#3c9a55' };

export const KINDS = {
  matchbox: { shape: ['box', 2.0, 1.0, 1.3], mass: 1, colors: Object.keys(MATCH_COLORS), make(color) {
    const g = new THREE.Group(), sleeve = mat('#f6e7c8', { rough: .9 }), drawer = mat('#e2c79a', { rough: .9 });
    g.add(rbox(sleeve, [2.0, 1.0, 1.3], [0, 0, 0], .04));
    g.add(rbox(drawer, [.5, .88, 1.18], [-1.02, 0, 0], .03));
    const lab = mesh(geo('mlab', () => new THREE.PlaneGeometry(1.5, .75)), new THREE.MeshStandardMaterial({ map: matchTex(MATCH_COLORS[color]), roughness: .85 }), [0, 0, .655]);
    const lab2 = lab.clone(); lab2.position.z = -.655; lab2.rotation.y = Math.PI;
    for (const sx of [-1, 1]) g.add(box(mat('#8a4b2c', { rough: 1 }), [2.0, .05, .3], [0, sx * .3, .66]));
    g.add(lab, lab2);
    return g;
  } },
  sugar: { shape: ['box', .9, .9, .9], mass: .5, colors: ['white'], make() {
    const g = new THREE.Group();
    g.add(rbox(mat('#fffdf7', { rough: .6 }), [.9, .9, .9], [0, 0, 0], .07));
    for (let i = 0; i < 10; i++) g.add(bead(mat('#ffffff', { glow: .4 }), [(Math.random() - .5) * .8, (Math.random() - .5) * .8, .46], .025));
    return g;
  } },
  domino: { shape: ['box', 2.0, .4, 1.0], mass: .8, colors: ['black'], make() {
    const g = new THREE.Group(), dot = mat('#fffaf0', { gloss: true });
    g.add(rbox(mat('#26222e', { gloss: true }), [2.0, .4, 1.0], [0, 0, 0], .06));
    g.add(box(mat('#d9c9a0'), [.04, .02, .8], [0, .205, 0]));
    for (const [x, z] of [[-.7, -.25], [-.5, 0], [-.3, .25], [.35, -.25], [.35, .25], [.7, -.25], [.7, .25]]) g.add(mesh(geo('dpip', () => new THREE.CircleGeometry(.08, 14)), dot, [x, .207, z], 1, [-Math.PI / 2, 0, 0]));
    return g;
  } },
  thimble: { shape: ['cyl', .45, .9], mass: .4, colors: ['silver'], make() {
    const g = new THREE.Group(), m = mat('#c9ced6', { metal: true });
    const l = lathe([[.45, -.45], [.44, .2], [.38, .38], [.22, .45], [0, .46]], m, 28); g.add(l);
    g.add(mesh(geo('thrim', () => new THREE.TorusGeometry(.45, .04, 6, 28)), m, [0, -.43, 0], 1, [Math.PI / 2, 0, 0]));
    const dm = mat('#8f96a1', { metal: true });
    for (let i = 0; i < 26; i++) { const a = i * 2.4, y = -.25 + (i % 5) * .13, r = .45 - Math.max(0, y - .15) * .6; g.add(bead(dm, [Math.sin(a) * r, y, Math.cos(a) * r], .03)); }
    return g;
  } },
  spool: { shape: ['cyl', .55, 1.0], mass: .5, colors: ['pink', 'green', 'gold'], make(color) {
    const thread = { pink: '#ef6f9a', green: '#4fae6a', gold: '#e9b23b' }[color];
    const g = new THREE.Group(), wood = mat('#d9a466', { rough: .8 });
    g.add(cyl(wood, .55, .55, .14, [0, .43, 0], 24)); g.add(cyl(wood, .55, .55, .14, [0, -.43, 0], 24));
    g.add(cyl(mat(thread, { felt: true }), .44, .44, .72, [0, 0, 0], 24));
    g.add(cyl(mat('#5a3a20'), .12, .12, 1.02, [0, 0, 0], 12));
    return g;
  } },
  cork: { shape: ['cyl', .32, .75], mass: .2, colors: ['tan'], make() {
    const g = new THREE.Group();
    g.add(cyl(mat('#c99a62', { rough: 1 }), .3, .32, .75, [0, 0, 0], 18));
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.3, y = (Math.random() - .5) * .6; g.add(bead(mat('#9c7244', { rough: 1 }), [Math.sin(a) * .31, y, Math.cos(a) * .31], .025)); }
    return g;
  } },
  button: { shape: ['cyl', .45, .14], mass: .1, colors: ['yellow', 'pink', 'blue'], make(color) {
    const c = { yellow: '#f4c430', pink: '#f28cb1', blue: '#5b9be0' }[color];
    const g = new THREE.Group();
    g.add(cyl(mat(c, { gloss: true }), .45, .45, .14, [0, 0, 0], 24));
    for (const [x, z] of [[-.1, -.1], [.1, -.1], [-.1, .1], [.1, .1]]) g.add(cyl(mat('#3a2f40'), .04, .04, .16, [x, 0, z], 8));
    return g;
  } },
  card: { shape: ['box', 2.8, .08, 2.0], mass: .3, colors: Object.keys(CARD_BACKS), roof: true, make(color) {
    const g = new THREE.Group();
    const face = new THREE.MeshStandardMaterial({ map: cardTex(color), roughness: .7 });
    const front = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: .7 });
    g.add(mesh(geo('cardb', () => new THREE.BoxGeometry(2.8, .08, 2.0)), [front, front, face, front, front, front]));
    return g;
  } },
  teacup: { shape: ['cyl', 1.05, 1.0], mass: 6, heavy: true, colors: ['rose'], make() {
    const g = new THREE.Group(), china = mat('#fbfbff', { gloss: true }), rose = mat('#f28cb1', { gloss: true });
    g.add(lathe([[.7, -.5], [.86, -.38], [1.0, -.05], [1.06, .48], [.98, .48], [.92, .05], [.8, -.32], [0, -.4]], china, 36));
    g.add(mesh(geo('cupband', () => new THREE.TorusGeometry(1.03, .035, 6, 36)), rose, [0, .36, 0], 1, [Math.PI / 2, 0, 0]));
    g.add(mesh(geo('cuphandle', () => new THREE.TorusGeometry(.32, .07, 8, 18, Math.PI * 1.4)), china, [1.12, .05, 0], 1, [0, 0, -Math.PI * .7]));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(bead(rose, [Math.cos(a) * 1.0, .1, Math.sin(a) * 1.0], .08)); }
    const water = mesh(geo('cupwater', () => new THREE.CircleGeometry(.92, 30)), mat('#7cc6f0', { gloss: true }), [0, .3, 0], 1, [-Math.PI / 2, 0, 0]);
    water.name = 'water'; water.visible = false; water.userData.noMerge = true; g.add(water);
    return g;
  } }
};
export const ROOF_COLORS = CARD_BACKS;
export function pieceModel(kind, color) {
  const g = KINDS[kind].make(color);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// A see-through outline of a piece, showing where it will land.
export function ghostModel(kind, color) {
  const s = KINDS[kind].shape, m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .32, depthWrite: false });
  const g = s[0] === 'box' ? new THREE.BoxGeometry(s[1], Math.max(.1, s[2]), s[3]) : new THREE.CylinderGeometry(s[1], s[1], s[2], 24);
  const x = new THREE.Mesh(g, m); x.renderOrder = 5;
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color, transparent: true, opacity: .9 }));
  x.add(e);
  return x;
}

/* ------------------------------------------------------------------ neighbors */
export function shrew() {
  const root = new THREE.Group();
  const body = new THREE.Group(); body.userData.live = true; root.add(body);
  const fur = mat('#8b76a3', { felt: true }), belly = mat('#e9dcf2', { felt: true }), pink = mat('#f4a3b8', { felt: true }), ink = mat('#231a2b', { gloss: true });
  body.add(ball(fur, [0, .55, 0], [.55, .5, .7]));
  body.add(ball(belly, [0, .45, .35], [.38, .32, .4]));
  const head = new THREE.Group(); head.position.set(0, .8, .55); head.userData.live = true; body.add(head);
  head.add(ball(fur, [0, 0, 0], [.34, .3, .36]));
  head.add(capsule(fur, [0, -.02, .2], [0, -.08, .62], .12));
  head.add(bead(pink, [0, -.08, .74], .08));
  for (const sx of [-1, 1]) {
    head.add(bead(ink, [sx * .16, .08, .25], [.05, .06, .04]));
    head.add(bead(mat('#fff', { glow: .6 }), [sx * .16 + .02, .1, .28], .015));
    head.add(ball(pink, [sx * .25, .25, -.05], [.12, .12, .04], [0, sx * -.4, 0]));
    body.add(ball(fur, [sx * .3, .12, .3], [.12, .08, .18]));
    body.add(ball(fur, [sx * .3, .12, -.35], [.12, .08, .18]));
  }
  body.add(tube([[0, .4, -.65], [0, .25, -1], [.1, .2, -1.3]], .05, pink, 12, 6));
  // a yellow scarf, his pride and joy
  body.add(mesh(geo('pipscarf', () => new THREE.TorusGeometry(.3, .08, 8, 22)), mat('#f4c430', { felt: true }), [0, .82, .35], 1, [Math.PI / 2.4, 0, 0]));
  const hat = new THREE.Group(); hat.userData.live = true; hat.position.set(0, .32, 0); hat.visible = false; head.add(hat);
  hat.add(cyl(mat('#f28cb1', { gloss: true }), .4, .4, .12, [0, 0, 0], 22));
  Object.assign(root.userData, { body, head, hat, t0: Math.random() * 10 });
  freeze(root);
  return root;
}
export function beetle() {
  const root = new THREE.Group();
  const body = new THREE.Group(); body.userData.live = true; root.add(body);
  const shell = mat('#2f9e8f', { gloss: true }), shell2 = mat('#46c1ae', { gloss: true }), dark = mat('#1d2a33', { gloss: true });
  body.add(ball(shell, [0, .55, -.05], [.62, .45, .75]));
  body.add(mesh(geo('bline', () => new THREE.BoxGeometry(.03, .5, 1.4)), dark, [0, .7, -.05]));
  for (const sx of [-1, 1]) for (const [z, r] of [[-.3, .09], [.15, .07], [.35, .06]]) body.add(bead(shell2, [sx * .3, .9, z], r));
  const head = new THREE.Group(); head.position.set(0, .6, .7); head.userData.live = true; body.add(head);
  head.add(ball(dark, [0, 0, 0], [.32, .28, .28]));
  for (const sx of [-1, 1]) {
    head.add(bead(mat('#fff', { glow: .5 }), [sx * .14, .08, .24], [.07, .08, .04]));
    head.add(bead(mat('#1a1420', { gloss: true }), [sx * .14, .08, .27], .035));
    head.add(tube([[sx * .08, .2, .1], [sx * .2, .55, .2], [sx * .35, .7, .1]], .02, dark, 8, 4));
    head.add(bead(mat('#f4c430', { glow: .4 }), [sx * .35, .7, .1], .05));
    for (const z of [-.4, 0, .35]) body.add(capsule(dark, [sx * .45, .4, z], [sx * .7, .05, z + .05], .04));
  }
  head.add(tube([[-.08, -.1, .25], [0, -.14, .28], [.08, -.1, .25]], .015, mat('#fff4e0'), 6, 3));
  Object.assign(root.userData, { body, head, t0: Math.random() * 10 });
  freeze(root);
  return root;
}
export function animateCritter(m, t, { walk = 0, happy = 0, swim = 0 } = {}) {
  const u = m.userData, k = t + u.t0;
  u.body.position.y = (walk > .05 ? Math.abs(Math.sin(k * 12)) * .08 : Math.sin(k * 2.2) * .02) + (happy > 0 ? Math.abs(Math.sin(k * 8)) * .35 * happy : 0) + swim * Math.sin(k * 2) * .05;
  u.body.rotation.z = swim ? Math.sin(k * 1.6) * .12 : Math.sin(k * 1.3) * .03;
  u.head.rotation.y = Math.sin(k * .7) * .3;
  u.head.rotation.x = Math.sin(k * 1.9) * .06;
}

/* ------------------------------------------------------------------ the garden */
export function signTexture(word) {
  return canvasTex('sign' + word, 512, 192, (x, w, h) => {
    x.fillStyle = '#e3b57a'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(120,70,30,.25)'; x.lineWidth = 3;
    for (let y = 20; y < h; y += 26) { x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + 6, w * .6, y - 6, w, y + 3); x.stroke(); }
    x.fillStyle = '#4a2a12'; x.font = '800 118px ui-rounded, "Arial Rounded MT Bold", Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(word, w / 2, h / 2 + 6);
  });
}
export function signpost(word, dir = 1) {
  const g = new THREE.Group(), wood = mat('#9a6a3c', { rough: .9 });
  g.add(box(wood, [.22, 3.0, .22], [0, 1.5, 0]));
  const board = new THREE.Group(); board.position.set(dir * .7, 2.5, 0); g.add(board);
  const shape = new THREE.Shape();
  shape.moveTo(-1.1, -.42); shape.lineTo(.9, -.42); shape.lineTo(1.25, 0); shape.lineTo(.9, .42); shape.lineTo(-1.1, .42); shape.lineTo(-1.1, -.42);
  const sg = new THREE.ExtrudeGeometry(shape, { depth: .12, bevelEnabled: false }); sg.translate(0, 0, -.06);
  const bm = mesh(sg, mat('#c89558', { rough: .9 })); if (dir < 0) bm.rotation.y = Math.PI; board.add(bm);
  const face = mesh(geo('signface', () => new THREE.PlaneGeometry(1.9, .72)), new THREE.MeshStandardMaterial({ map: signTexture(word), roughness: .9 }), [dir * -.06, 0, .065]);
  const back = face.clone(); back.position.z = -.065; back.rotation.y = Math.PI;
  board.add(face, back);
  g.userData.board = board;
  return g;
}
export function garden(scene) {
  const R = new THREE.Group(); scene.add(R);
  // lawn
  const lawn = mesh(new THREE.PlaneGeometry(140, 110, 1, 1), mat('#7cc36a', { felt: true }), [0, 0, 0], 1, [-Math.PI / 2, 0, 0]);
  lawn.receiveShadow = true; R.add(lawn);
  // a darker felt border so the play space reads as an island of lawn
  const rim = mesh(new THREE.RingGeometry(40, 70, 48), mat('#5aa652', { felt: true }), [0, .01, 0], [1, .75, 1], [-Math.PI / 2, 0, 0]);
  R.add(rim);
  // the house plot: a patch of dug soil with a little stake
  const plot = mesh(geo('plot', () => new THREE.CircleGeometry(4.6, 40)), mat('#a57446', { felt: true }), [0, .02, 0], 1, [-Math.PI / 2, 0, 0]);
  plot.receiveShadow = true; R.add(plot);
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; R.add(bead(mat('#8a5f38', { felt: true }), [Math.cos(a) * 4.7, .05, Math.sin(a) * 4.7], [.35, .12, .3])); }
  const stake = new THREE.Group(); stake.position.set(4.2, 0, -3.2); R.add(stake);
  stake.add(box(mat('#b98552'), [.16, 1.6, .16], [0, .8, 0]));
  stake.add(mesh(geo('flag', () => new THREE.PlaneGeometry(.8, .5)), mat('#f4c430', { felt: true, side: THREE.DoubleSide }), [.42, 1.35, 0]));
  // the fence along the back
  const plank = mat('#e9d7b8', { rough: .9 }), plank2 = mat('#d8c19c', { rough: .9 });
  for (let x = -46; x <= 46; x += 2.2) {
    R.add(rbox((Math.round(x / 2.2) % 2) ? plank : plank2, [2.0, 9 + Math.sin(x) * .6, .4], [x, 4.5, -26], .08));
  }
  R.add(box(mat('#c9ae86'), [94, .5, .3], [0, 6, -25.7])); R.add(box(mat('#c9ae86'), [94, .5, .3], [0, 2, -25.7]));
  // the shed wall, back left, with its door
  const shed = new THREE.Group(); shed.position.set(-30, 0, -20); R.add(shed);
  shed.add(rbox(mat('#6f8fb0', { rough: .9 }), [16, 11, 1], [0, 5.5, 0], .1));
  shed.add(rbox(mat('#55718f', { rough: .9 }), [5, 8, .4], [2, 4, .6], .08));
  shed.add(bead(mat('#e9b23b', { metal: true }), [3.9, 4, .9], .25));
  // flower stalks: big friendly shapes around the edge (and things to walk around)
  const flowers = [[-14, -16, '#ff8fb0'], [12, -17, '#f9d04a'], [26, 6, '#c49cff'], [-24, 10, '#ff9e6b'], [30, -14, '#ff8fb0'], [-36, -4, '#f9d04a'], [8, 18, '#c49cff'], [-10, 19, '#ff8fb0']];
  const blockers = [];
  for (const [x, z, c] of flowers) {
    const f = new THREE.Group(); f.position.set(x, 0, z); R.add(f);
    const h = 7 + Math.abs(Math.sin(x * z)) * 4;
    f.add(capsule(mat('#4f9a4a', { felt: true }), [0, 0, 0], [Math.sin(x) * .6, h, 0], .22));
    f.add(ball(mat('#5fae55', { felt: true }), [.8, h * .35, 0], [1.1, .25, .5], [0, 0, -.5]));
    const head = new THREE.Group(); head.position.set(Math.sin(x) * .6, h, 0); f.add(head);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; head.add(ball(mat(c, { felt: true }), [Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0], [.8, .8, .25])); }
    head.add(ball(mat('#f5c542', { felt: true }), [0, 0, .15], [.6, .6, .3]));
    head.rotation.x = -.5;
    blockers.push({ x, z, r: .7 });
  }
  // the puddle (the pond, for now) on the right
  const puddle = mesh(geo('puddle', () => new THREE.CircleGeometry(5, 40)), mat('#8fd0f2', { gloss: true }), [22, .03, -10], [1, .7, 1], [-Math.PI / 2, 0, 0]);
  R.add(puddle);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; R.add(ball(mat(i % 2 ? '#b8b0a6' : '#cfc8bd', { rough: .9 }), [22 + Math.cos(a) * 5.4, .2, -10 + Math.sin(a) * 3.9], [.6, .35, .5])); }
  // grass tufts, instanced
  const tuft = new THREE.ConeGeometry(.18, .8, 5); tuft.translate(0, .4, 0);
  const tm = new THREE.InstancedMesh(tuft, mat('#5fae55', { felt: true }), 420), d = new THREE.Object3D();
  let n = 0;
  for (let i = 0; i < 2000 && n < 420; i++) {
    const x = (Math.random() - .5) * 90, z = (Math.random() - .5) * 52;
    if (Math.hypot(x, z) < 6 || Math.hypot((x - 22) / 1.4, z + 10) < 5.5) continue;
    d.position.set(x, 0, z); d.rotation.set((Math.random() - .5) * .4, Math.random() * 6, (Math.random() - .5) * .4); d.scale.setScalar(.6 + Math.random() * .8); d.updateMatrix();
    tm.setMatrixAt(n++, d.matrix);
  }
  tm.count = n; R.add(tm);
  return { root: R, blockers, plot: { x: 0, z: 0, r: 4.6 }, puddle: { x: 22, z: -10 }, shed: { x: -24, z: -13 } };
}
