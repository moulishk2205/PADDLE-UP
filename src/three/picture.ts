import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
/** Turns the hall into the finished picture: smooth edges, light bleeding off the screens, film colour, a soft vignette and grain.
 *  Only the drawing of the hall itself is multisampled. Doing that on every later step as well once cost more than the hall did. */
export class Picture {
  /** Where the hall itself is drawn. */ readonly view = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }); private flat = new THREE.WebGLRenderTarget(16, 16, { depthBuffer: false }); private glow: UnrealBloomPass; private quad = new FullScreenQuad(); private grade: THREE.ShaderMaterial; private edges: THREE.ShaderMaterial;
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private cam: THREE.Camera, strength: number, threshold: number) {
    const g = this.glow = new UnrealBloomPass(new THREE.Vector2(16, 16), strength, .55, threshold); g.renderToScreen = true; g.blendMaterial.visible = false; (g as unknown as { _basic: THREE.Material })._basic.visible = false; // the glow is mixed in below, so its own two full-size copies are skipped
    const tone = r.toneMapping === THREE.ACESFilmicToneMapping ? "ACESFilmicToneMapping" : "NeutralToneMapping";
    this.grade = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { view: { value: this.view.texture }, glow: { value: g.renderTargetsHorizontal[0].texture }, toneMappingExposure: { value: r.toneMappingExposure }, t: { value: 0 }, k: { value: 1 } }, vertexShader: VERT, fragmentShader: `uniform sampler2D view, glow; uniform float t, k; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      #include <tonemapping_pars_fragment>
      void main(){ vec2 d = vUv - .5; float r = dot(d, d); vec2 o = d * r * .006 * k; vec3 c = vec3(texture2D(view, vUv - o).r, texture2D(view, vUv).g, texture2D(view, vUv + o).b) + texture2D(glow, vUv).rgb; c = sRGBTransferOETF(vec4(${tone}(c), 1.)).rgb; c *= 1. - r * .62 * k; c += (h(gl_FragCoord.xy + fract(t * 7.) * 517.) - .5) * .024 * k; gl_FragColor = vec4(c, 1.); }` });
    this.edges = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: THREE.UniformsUtils.clone(FXAAShader.uniforms), vertexShader: FXAAShader.vertexShader, fragmentShader: FXAAShader.fragmentShader });
  }
  setSize(w: number, h: number, ratio: number) { const x = Math.round(w * ratio), y = Math.round(h * ratio); this.view.setSize(x, y); this.flat.setSize(x, y); this.glow.setSize(x, y); this.edges.uniforms.resolution.value.set(1 / x, 1 / y); }
  /** k is how strong the film look is: a little more during the opening film. */
  render(t: number, k: number) {
    const r = this.r, u = this.grade.uniforms; r.setRenderTarget(this.view); r.render(this.scene, this.cam); this.glow.render(r, this.flat, this.view, 0, false); u.view.value = this.view.texture; u.t.value = t; u.k.value = k; u.toneMappingExposure.value = r.toneMappingExposure;
    this.quad.material = this.grade; r.setRenderTarget(this.flat); this.quad.render(r); this.edges.uniforms.tDiffuse.value = this.flat.texture; this.quad.material = this.edges; r.setRenderTarget(null); this.quad.render(r);
  }
  dispose() { this.view.dispose(); this.flat.dispose(); this.glow.dispose(); this.grade.dispose(); this.edges.dispose(); this.quad.dispose(); }
}
