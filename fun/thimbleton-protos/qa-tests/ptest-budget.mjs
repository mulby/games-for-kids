import { load, ok, secs, done, twoPlayers } from './ptest-common.mjs';
const P = await load(process.env.LIFE || 'life3d.html');
const { G } = P; const THREE = G.THREE;
await twoPlayers(P); secs(1);
const [A, B] = G.players;
// finish every plan so all kinds show built
const kinds = Object.keys(P.BP); let i = 0;
for (const k of kinds) { P.addThing(k, new THREE.Vector3(-8 + i * 2.6, 0, 4), true); P.addThing(k, new THREE.Vector3(-8 + i * 2.6, 0, 9), false); i++; }
const plots = P.things.filter(t => t.kind === 'plot'); plots.forEach((t, j) => { t.grow = j % 3 === 0 ? 1 : j % 3 === 1 ? .4 : -1; t.water = (j % 2) * .8; P.art.sync(t); });
const lard = P.things.find(t => t.kind === 'larder' && t.built); if (lard) { lard.food = 12; P.art.sync(lard); }
const half = P.things.filter(t => !t.built); half.forEach((t, j) => { t.have = j % 3; t.prog = j % 2 ? .5 : 0; P.art.sync(t); });
secs(1);
console.log('things', (P.things || []).map(t => t.kind + (t.built ? '' : '?')).join(' '));
const frus = new THREE.Frustum(), M4 = new THREE.Matrix4(), sph = new THREE.Sphere();
function count(cam) {
  cam.updateMatrixWorld(); frus.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  G.scene.updateMatrixWorld(true);
  let d = 0, t = 0, h = 0, casters = 0; const big = [];
  G.scene.traverseVisible(o => {
    if (!(o.isMesh || o.isSprite || o.isLine || o.isPoints)) return;
    if (o.frustumCulled !== false && o.geometry) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (o.isSprite) sph.radius = Math.max(sph.radius, o.scale.x); if (!frus.intersectsSphere(sph)) return; }
    d++; if (o.userData.isHull) h++; if (o.castShadow) casters++;
    const g = o.geometry; if (o.isMesh && g) { const n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); t += n; if (n > 20000) big.push([o.type, Math.round(n)]); }
  });
  return { d, t: Math.round(t), h, casters, big };
}
const spots = [[-1, 6], [-12, -6], [-4, -6], [4, -8], [-11, 8.5], [12, 4], [0, 0], [-16, 10]];
let worst = 0;
for (const [x, z] of spots) { A.pos.set(x, 0, z); B.pos.set(-x * .5, 0, -z * .5); secs(2); const c = G.view.cams.map(count); worst = Math.max(worst, ...c.map(v => v.d)); console.log(`at ${x},${z}`, JSON.stringify(c[0]), '| other', c[1].d, c[1].t); }
let all = 0, tri = 0; G.scene.traverseVisible(o => { if (o.isMesh || o.isSprite || o.isLine || o.isPoints) { all++; const g = o.geometry; if (o.isMesh && g) tri += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
console.log('whole scene objects', all, 'tris', Math.round(tri), 'mice', P.mice.length);
ok(worst < 700, 'each view stays under 700 draws (worst ' + worst + ')');
ok(tri < 2.5e6, 'whole scene under 2.5M triangles (' + Math.round(tri) + ')');
done();
