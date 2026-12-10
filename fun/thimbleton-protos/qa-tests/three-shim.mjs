export * from '../../../shared/vendor/three.module.min.js';
export class WebGLRenderer {
  constructor() { this.capabilities = { isWebGL2: true, maxTextureSize: 8192 }; this.shadowMap = {}; this.domElement = document.createElement('canvas'); this.domElement.setPointerCapture = () => {}; this.renders = 0; this.targets = []; }
  setPixelRatio() {} setSize() {} setClearColor() {}
  setRenderTarget(t) { this.target = t; }
  setScissorTest(v) { this.scissor = v; } setScissor() {} setViewport(...a) { this.viewport = a; }
  render(scene, cam) { this.renders++; this.targets.push(this.target ? 'rt' : 'screen'); }
}
