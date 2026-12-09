// The greybox look for Hedgerow life: plain shapes, so the rules can be tried before the art.
// The rules live in life-game.js; this file only draws.
import { THREE, mat, shadowy, rand, COLORS } from './core.js';
const V = THREE.Vector3;

const GHOST = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .4, depthWrite: false });
const grp = (...k) => { const g = new THREE.Group(); k.forEach(c => g.add(c)); return g; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const box = (w, h, d, m, x = 0, y = 0, z = 0) => at(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z);
const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0) => at(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 20), m), x, y, z);
const sph = (r, m, x = 0, y = 0, z = 0) => at(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), m), x, y, z);
const MAKE = {
  plot: M => grp(box(2.8, .16, 2.8, M('#7a5230'), 0, .08, 0), ...[-.9, 0, .9].map(x => box(.35, .1, 2.6, M('#5e3d22'), x, .2, 0))),
  bed: M => grp(box(1.4, .35, 2, M('#8ec5ff'), 0, .3, 0), box(.9, .2, .5, M('#ffffff'), 0, .55, -.65)),
  house: M => grp(cyl(2.3, 2.5, 2.8, M('#9b6b43'), 0, 1.4, 0), cyl(2.2, 2.2, .1, M('#d2a679'), 0, 2.85, 0), box(1, 1.4, .2, M('#3b2a1e'), 0, .7, 2.35), sph(.6, M('#5fae5a'), .8, 3, -.4)),
  barrel: M => grp(cyl(.65, .6, 1.2, M('#8a6a4a'), 0, .6, 0), cyl(.68, .68, .12, M('#5a4030'), 0, .95, 0), cyl(.68, .68, .12, M('#5a4030'), 0, .25, 0)),
  larder: M => grp(box(2.2, 1.3, 1.5, M('#c8955a'), 0, .65, 0), box(2.4, .2, 1.7, M('#8a5a30'), 0, 1.35, 0)),
  bench: M => grp(box(2, .15, .6, M('#b07a4a'), 0, .5, 0), box(.15, .45, .5, M('#7a5230'), -.8, .22, 0), box(.15, .45, .5, M('#7a5230'), .8, .22, 0), box(2, .45, .1, M('#b07a4a'), 0, .8, -.27)),
  toy: M => { const t = new THREE.Mesh(new THREE.TorusGeometry(.42, .07, 8, 24), M('#ffffff')); t.rotation.x = Math.PI / 2; t.position.y = .45; return grp(sph(.45, M('#ff6b6b'), 0, .45, 0), t); },
  flower: M => grp(cyl(.05, .05, 1, M('#4f9a48'), 0, .5, 0), ...[0, 1, 2, 3, 4].map(k => sph(.2, M('#ff9ec7'), Math.cos(k * 1.26) * .28, 1.05, Math.sin(k * 1.26) * .28)), sph(.16, M('#ffd23f'), 0, 1.07, 0)),
  arch: M => { const a = new THREE.Mesh(new THREE.TorusGeometry(1.3, .14, 8, 28, Math.PI), M('#ffffff')); return grp(a, ...[.2, .7, 1.2, 1.7, 2.2, 2.7, 2.95].map(k => sph(.17, M('#ff9ec7'), Math.cos(k) * 1.3, Math.sin(k) * 1.3, .1))); },
  cradle: M => { const m = M('#e8c48a'); const bowl = new THREE.Mesh(new THREE.SphereGeometry(.7, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m); bowl.position.y = .7; if (m.side !== undefined) m.side = THREE.DoubleSide; const hood = new THREE.Mesh(new THREE.SphereGeometry(.7, 18, 10, 0, Math.PI, 0, Math.PI / 2), M('#ffd1dc')); hood.position.y = .7; hood.rotation.y = Math.PI / 2; return grp(bowl, hood); },
  blanket: M => grp(box(2.4, .05, 2.4, M('#e5484d'), 0, .03, 0), ...[[-.9, -.9], [.3, -.9], [-.3, -.3], [.9, -.3], [-.9, .3], [.3, .3], [-.3, .9], [.9, .9]].map(([x, z]) => box(.6, .06, .6, M('#ffffff'), x, .035, z))),
};
const SKY = { sun: new THREE.Color('#bfe0f5'), dry: new THREE.Color('#f1ddb0'), rain: new THREE.Color('#93a3b4') }, NIGHT = new THREE.Color('#26305a');
const GRASS = { sun: new THREE.Color('#b9d99a'), dry: new THREE.Color('#d8cf8c'), rain: new THREE.Color('#a4cf88') };
const CARRY = { twig: () => { const c = cyl(.06, .06, 1, mat('#9b6b43')); c.rotation.z = Math.PI / 2; return c; }, water: () => sph(.22, mat('#4aa3d8', { roughness: .2 })), crop: () => sph(.24, mat('#e8c547')), seed: () => sph(.12, mat('#c9a66b')),
  acorn: () => sph(.2, mat('#c9944e')), thread: () => cyl(.16, .16, .3, mat('#4d76b4')), petal: () => sph(.22, mat('#ee6d8a')) };
const HOUSE_C = { stump: '#9b6b43', teapot: '#7fa6d6', pumpkin: '#e07a2a', toadstool: '#d8473a' };

function init(G, { T, BP, woodpile, sources, store, MATS, MAT_COLOR }) {
  const { scene } = G;
  const hemi = scene.children.find(o => o.isHemisphereLight);
  /* the hedgerow */
  {
    const hedge = mat('#3f7d3a'), hedge2 = mat('#4f9248');
    for (let x = -21; x <= 21; x += 2.1) { const s = shadowy(sph(rand(1.5, 2.2), Math.random() < .5 ? hedge : hedge2, x, rand(.6, 1.2), -13.2 + rand(-.4, .4))); scene.add(s); }
    for (const [x, z, r, len] of [[-15, -10.5, .35, 4], [-7, -10.8, .3, 3.5], [8, -10.6, .32, 4]]) { const c = cyl(r, r * .7, len, mat('#7a5230'), x, r, z); c.rotation.z = Math.PI / 2 - .3; c.rotation.y = rand(-.4, .4); scene.add(shadowy(c)); }
    const path = mat('#e2cf9e');
    scene.add(at(box(32, .04, 1.6, path), -1, .02, 1), at(box(1.4, .04, 9, path), -12, .02, -3.5), at(box(1.4, .04, 9, path), -4, .02, -3.5));
    // the stream along the right edge
    const water = box(5, .05, 34, mat('#4aa3d8', { roughness: .25 }), 18, .03, 0); water.receiveShadow = true; scene.add(water);
    scene.add(at(box(.6, .12, 34, mat('#e8d8a8')), 15.6, .06, 0));
    // brambles round the star spot
    const bram = mat('#5b3f5e');
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; if (a > 5.2 || a < .3) continue; scene.add(shadowy(sph(rand(.7, 1.1), bram, -11 + Math.cos(a) * 4.2, .6, 8.5 + Math.sin(a) * 3.2))); }
  }
  // the woodpile
  const wp = new THREE.Group();
  for (let k = 0; k < 7; k++) { const l = cyl(.18, .18, 2.2, mat('#9b6b43'), (k % 3) * .38 - .38, .2 + Math.floor(k / 3) * .32, 0); l.rotation.z = Math.PI / 2; wp.add(l); }
  wp.position.copy(woodpile.pos); scene.add(shadowy(wp)); woodpile.g = wp;
  // the other things the mice gather: a heap of acorns, a big cotton reel, a patch of petals
  for (const s of sources) {
    if (s === woodpile) continue;
    const g = new THREE.Group(), m = mat(MAT_COLOR[s.mat]);
    if (s.mat === 'thread') g.add(cyl(.9, .9, .25, mat('#c99a62'), 0, .12, 0), cyl(.65, .65, 1.4, m, 0, .9, 0), cyl(.9, .9, .25, mat('#c99a62'), 0, 1.7, 0));
    else for (let k = 0; k < 9; k++) g.add(sph(s.mat === 'petal' ? .28 : .24, m, Math.cos(k * 2.4) * k * .1, .2 + (k < 3 ? .2 : 0), Math.sin(k * 2.4) * k * .1));
    g.position.copy(s.pos); scene.add(shadowy(g)); s.g = g;
  }
  // the store: a shed with heaps of what's in it
  const shed = grp(box(3, 1.8, 1.8, mat('#b07a4a'), 0, .9, -.4), box(3.3, .2, 2.2, mat('#8a5a30'), 0, 1.9, -.4));
  shed.position.copy(store.pos); scene.add(shadowy(shed));
  const heaps = MATS.map((k, i) => { const h = sph(.3, mat(MAT_COLOR[k]), -1.1 + i * .73, .2, .75); shed.add(h); return h; });
  // rain
  const RAIN_N = 320;
  const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(.04, .7, .04), new THREE.MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: .7 }), RAIN_N);
  rain.frustumCulled = false; scene.add(rain);
  const drops = Array.from({ length: RAIN_N }, () => new V(rand(-20, 20), rand(0, 16), rand(-14, 14)));
  const dum = new THREE.Object3D();

  return {
    store(stock) { MATS.forEach((k, i) => { heaps[i].visible = stock[k] > 0; heaps[i].scale.setScalar(.5 + Math.min(1, stock[k] / 10)); }); },
    thing(th) {
      const { kind } = th;
      th.real = shadowy(MAKE[kind](c => mat(c))); th.g.add(th.real);
      if (kind === 'house') th.real.children[0].material.color.set(HOUSE_C[th.style] || HOUSE_C.stump);
      if (kind === 'plot') {
        th.soil = th.real.children[0].material;
        th.cropMat = mat('#6fbf4a');
        th.crops = [];
        for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.2, .7, 6), th.cropMat); c.position.set((i % 3 - 1) * .9, .5, (Math.floor(i / 3) - 1) * .8); c.castShadow = true; th.real.add(c); th.crops.push(c); }
      }
      if (kind === 'larder') {
        th.sacks = [];
        const sm = mat('#e8c547');
        for (let i = 0; i < 16; i++) { const s = sph(.2, sm, (i % 4) * .45 - .67, 1.6 + Math.floor(i / 8) * .3, (Math.floor(i / 4) % 2) * .45 - .22); th.real.add(s); th.sacks.push(s); }
      }
      if (kind === 'barrel') { th.waterMesh = cyl(.56, .56, .05, mat('#4aa3d8', { roughness: .2 })); th.real.add(th.waterMesh); }
      if (!th.built) {
        th.ghost = MAKE[kind](() => GHOST); th.g.add(th.ghost);
        th.sticks = new THREE.Group();
        for (let i = 0; i < th.cost; i++) { const s = cyl(.07, .07, 1, mat('#9b6b43'), BP[kind].r + .4, .08 + i * .15, (i % 2) * .2 - .1); s.rotation.x = Math.PI / 2; s.visible = false; th.sticks.add(s); }
        th.g.add(th.sticks);
        th.real.visible = false;
      }
    },
    sync(th) {
      if (th.kind === 'plot') {
        th.crops.forEach(c => { c.visible = th.grow >= 0; c.scale.setScalar(.25 + .75 * Math.max(0, th.grow)); });
        th.cropMat.color.set(th.grow >= 1 ? '#e8c547' : th.water < .2 ? '#b4a85a' : '#6fbf4a');
        th.soil.color.set('#a2794e').lerp(new THREE.Color('#5a3a20'), th.water);
      }
      if (th.kind === 'larder') th.sacks.forEach((s, i) => s.visible = i < th.food);
      if (th.kind === 'barrel') { th.waterMesh.visible = th.water > 0; th.waterMesh.position.y = .2 + .85 * th.water / T.barrelMax; }
      if (th.sticks) th.sticks.children.forEach((s, i) => s.visible = i < th.have);
      if (!th.built) { th.real.visible = th.prog > 0; th.real.scale.setScalar(.2 + .8 * th.prog); }
    },
    weather({ weather, light, dt }) {
      scene.background.copy(NIGHT).lerp(SKY[weather], light);
      G.ground.material.color.lerp(GRASS[weather], Math.min(1, dt * .5));
      hemi.intensity = .45 + 1.15 * light; G.sun.intensity = .25 + 1.95 * light * (weather === 'rain' ? .55 : 1);
      rain.visible = weather === 'rain';
      if (rain.visible) for (let i = 0; i < RAIN_N; i++) { const p = drops[i]; p.y -= dt * 20; if (p.y < 0) p.y += 16; dum.position.copy(p); dum.updateMatrix(); rain.setMatrixAt(i, dum.matrix); }
      rain.instanceMatrix.needsUpdate = true;
    },
    mouse(m, o) {
      const fur = mat(m.color), pink = mat('#ff9fb0'), dark = mat('#2a2a33');
      m.g = new THREE.Group(); m.inner = new THREE.Group(); m.body = new THREE.Group(); m.g.add(m.inner); m.inner.add(m.body);
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.34, .55, 6, 12), fur); torso.rotation.x = Math.PI / 2; torso.position.y = .45;
      const tail = cyl(.045, .02, .9, pink, 0, .42, -.85); tail.rotation.x = -1.1;
      const earL = sph(.17, fur, -.21, .92, .42), earR = sph(.17, fur, .21, .92, .42); earL.scale.z = earR.scale.z = .45;
      m.body.add(torso, sph(.32, fur, 0, .62, .52), earL, earR, sph(.08, pink, 0, .58, .85), sph(.055, dark, -.13, .7, .77), sph(.055, dark, .13, .7, .77), tail);
      m.hat = at(new THREE.Group(), 0, .9, .5); m.body.add(m.hat);
      m.carry = at(new THREE.Group(), 0, 1.25, 0); m.body.add(m.carry);
      m.band = new THREE.Mesh(new THREE.TorusGeometry(.27, .06, 8, 20), mat('#ffd23f', { metalness: .4, roughness: .3 })); m.band.rotation.x = Math.PI / 2.4; m.band.position.set(0, .5, .38); m.band.visible = false; m.body.add(m.band);
      shadowy(m.body);
      m.disc = new THREE.Mesh(new THREE.CircleGeometry(.8, 24), new THREE.MeshBasicMaterial({ color: '#6ad46a', transparent: true, opacity: .55, depthWrite: false })); m.disc.rotation.x = -Math.PI / 2; m.disc.position.y = .04; m.g.add(m.disc);
      m.selRing = new THREE.Mesh(new THREE.RingGeometry(.95, 1.2, 28), new THREE.MeshBasicMaterial({ color: '#fff', depthWrite: false })); m.selRing.rotation.x = -Math.PI / 2; m.selRing.position.y = .05; m.selRing.visible = false; m.g.add(m.selRing);
      if (o.basket) { m.basket = grp(new THREE.Mesh(new THREE.SphereGeometry(.6, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#c98b3a', { side: THREE.DoubleSide }))); m.basket.children[0].position.y = .55; m.g.add(shadowy(m.basket)); }
    },
    hat(m) {
      m.hat.clear();
      if (m.age !== 'adult') return;
      if (m.job === 'farm') m.hat.add(cyl(.42, .42, .05, mat('#e8c96a')), cyl(.12, .24, .25, mat('#e8c96a'), 0, .14, 0));
      else m.hat.add(at(new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#e5484d')), 0, 0, 0), cyl(.34, .34, .04, mat('#e5484d'), 0, .02, .05));
      shadowy(m.hat);
    },
    carry(m, kind) { m.carry.clear(); if (kind) m.carry.add(CARRY[kind]()); },
    mood(m, c) { m.disc.visible = !!c; if (c) m.disc.material.color.set(c); },
    select(m, c) { m.selRing.visible = !!c; if (c) m.selRing.material.color.set(c); },
    married(m) { m.band.visible = true; },
    spot() {
      const g = new THREE.Group();
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(.55), mat('#ffd23f', { emissive: '#8a6a00', emissiveIntensity: .7 })); star.position.y = 1.8;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 6, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: .18, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 3;
      g.add(star, beam);
      return { g, star };
    },
    cursor(p) {
      p.body.visible = false;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(.34, .75, 16), mat(COLORS[p.i])); cone.rotation.x = Math.PI; cone.position.y = 1.4;
      p.cone = cone; p.model.add(cone);
      p.hand = new THREE.Group(); p.hand.position.y = 2.5; p.model.add(p.hand);
    },
    cursorFrame(p, t) { p.cone.position.y = 1.4 + Math.sin(t * 4 + p.i) * .12; },
  };
}
export default { init };
