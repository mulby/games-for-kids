// Thimbleton's dynamic split screen.
//
// Both cameras always look the same way. While the two mice are close, both cameras aim at the
// point between them, so it is one ordinary screen. Once they are farther apart than SPLIT, each
// camera slides off toward its own mouse (camera A aims at mouse A plus half of SPLIT toward B),
// and the screen is cut through its middle at right angles to the line from A to B, each half
// drawn by its own camera. At exactly SPLIT the two aims meet, so the cut opens without a jump.
// Each half is drawn to its own picture and a small shader picks, for every pixel, which picture
// it shows, then adds the tone mapping and colors the screen normally does, and the dividing line.
import * as THREE from 'three';

export const SPLIT = 10;          // world units apart before the screen splits
const OFFSET = new THREE.Vector3(0, 16.5, 14.5);
const FOV = 40;

export function makeView(R, scene, colors) {
  const cams = [0, 1].map(() => new THREE.PerspectiveCamera(FOV, 1, .5, 220));
  const aims = [new THREE.Vector3(), new THREE.Vector3()];
  const smooth = [new THREE.Vector3(), new THREE.Vector3()];
  let w = 1, h = 1, split = 0, n = new THREE.Vector2(1, 0), started = false, two = false, pulse = [0, 0];
  const rtOpts = { type: THREE.HalfFloatType, samples: R.capabilities.isWebGL2 ? 4 : 0, colorSpace: THREE.LinearSRGBColorSpace };
  const rts = [new THREE.WebGLRenderTarget(4, 4, rtOpts), new THREE.WebGLRenderTarget(4, 4, rtOpts)];
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {
      tA: { value: rts[0].texture }, tB: { value: rts[1].texture },
      res: { value: new THREE.Vector2(1, 1) }, nrm: { value: n }, line: { value: 0 }, px: { value: 1 },
      colA: { value: new THREE.Color(colors[0]) }, colB: { value: new THREE.Color(colors[1]) }, pulse: { value: new THREE.Vector2() }
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D tA, tB; uniform vec2 res, nrm, pulse; uniform float line, px; uniform vec3 colA, colB;
      varying vec2 vUv;
      void main(){
        vec2 p = (vUv - .5) * res;
        float d = dot(p, nrm);
        vec4 c = d > 0. ? texture2D(tB, vUv) : texture2D(tA, vUv);
        // the dividing line: a soft cream band, tinted for a moment when a mouse calls from that side
        float band = 1. - smoothstep(2.5 * px, 4.5 * px, abs(d));
        vec3 lc = mix(vec3(1., .97, .9), d > 0. ? colB : colA, max(pulse.x * step(d, 0.), pulse.y * step(0., d)) * .8);
        c.rgb = mix(c.rgb, lc * 1.4, band * line);
        gl_FragColor = c;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false
  }));
  quad.frustumCulled = false;
  const post = new THREE.Scene(); post.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function resize(W, H, dpr) {
    w = W; h = H;
    for (const c of cams) { c.aspect = W / H; c.updateProjectionMatrix(); }
    for (const t of rts) t.setSize(Math.round(W * dpr), Math.round(H * dpr));
    quad.material.uniforms.res.value.set(W, H);
    quad.material.uniforms.px.value = 1;
  }

  const tmp = new THREE.Vector3(), d = new THREE.Vector3(), sa = new THREE.Vector3(), sb = new THREE.Vector3();
  // ps: the mice's positions (one or two). Call every frame before render().
  function update(ps, dt) {
    two = ps.length > 1;
    if (!two) { aims[0].copy(ps[0]); aims[1].copy(ps[0]); split = 0; }
    else {
      d.subVectors(ps[1], ps[0]); d.y = 0;
      const dist = d.length();
      tmp.addVectors(ps[0], ps[1]).multiplyScalar(.5);
      if (dist <= SPLIT) { aims[0].copy(tmp); aims[1].copy(tmp); }
      else {
        d.multiplyScalar(1 / dist);
        aims[0].copy(ps[0]).addScaledVector(d, SPLIT / 2);
        aims[1].copy(ps[1]).addScaledVector(d, -SPLIT / 2);
      }
      split = THREE.MathUtils.clamp((dist - SPLIT) / 1.5, 0, 1);
    }
    // ease both aims the same way, so they stay together while merged
    const k = started ? 1 - Math.exp(-dt * 6) : 1; started = true;
    for (let i = 0; i < 2; i++) {
      smooth[i].lerp(aims[i], k); smooth[i].y = 0;
      cams[i].position.copy(smooth[i]).add(OFFSET); cams[i].lookAt(smooth[i]);
      cams[i].updateMatrixWorld();
    }
    if (two && split > 0) {
      // which way the cut faces on screen: the screen direction from mouse A to mouse B
      sa.copy(ps[0]).project(cams[0]); sb.copy(ps[1]).project(cams[0]);
      n.set((sb.x - sa.x) * w, (sb.y - sa.y) * h);
      if (n.lengthSq() < 1e-6) n.set(1, 0); n.normalize();
    }
    pulse[0] = Math.max(0, pulse[0] - dt * 1.5); pulse[1] = Math.max(0, pulse[1] - dt * 1.5);
    quad.material.uniforms.pulse.value.set(pulse[0], pulse[1]);
  }

  function render() {
    R.shadowMap.needsUpdate = true;
    // Merged: one camera straight to the screen. The two aims are equal there, so it looks the same.
    if (!two || split <= 0) { R.setRenderTarget(null); R.render(scene, cams[0]); return; }
    for (let i = 0; i < 2; i++) { R.setRenderTarget(rts[i]); R.render(scene, cams[i]); R.shadowMap.needsUpdate = false; }
    R.setRenderTarget(null);
    quad.material.uniforms.line.value = split;
    R.render(post, postCam);
  }

  // Which camera shows the world point v, and where on screen (CSS px). Hidden if neither does.
  const pv = new THREE.Vector3();
  function screen(v, out = {}) {
    for (let i = 0; i < (two && split > 0 ? 2 : 1); i++) {
      pv.copy(v).project(cams[i]);
      if (pv.z > 1) continue;
      const x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * h;
      if (x < -60 || x > w + 60 || y < -60 || y > h + 60) continue;
      if (two && split > 0) {
        const side = (x - w / 2) * n.x + (h / 2 - y) * n.y; // n is in up-is-positive screen units
        if ((i === 0) !== (side <= 0)) continue;
      }
      out.x = x; out.y = y; out.cam = i; out.on = true;
      return out;
    }
    out.on = false;
    return out;
  }
  // which half of the screen belongs to player i (for placing their own notes): a point inside it
  function halfCenter(i, out = {}) {
    if (!two || split <= 0) { out.x = w / 2; out.y = h / 2; return out; }
    const s = i === 0 ? -1 : 1;
    out.x = w / 2 + s * n.x * w * .25; out.y = h / 2 - s * n.y * h * .25;
    return out;
  }
  return { cams, update, render, resize, screen, halfCenter, isSplit: () => two && split > 0, splitAmount: () => split, ping(i) { pulse[i] = 1; } };
}
