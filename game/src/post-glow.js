// The last pass over the picture. The scene is rendered into an offscreen target, then one full-screen
// quad blends a cheap eight-tap bloom on top of it, grades the colours toward teal, warms everything
// inside a dry room, wobbles it a little like water and drops a vignette over the corners. No bloom
// library, no second scene: one shader.

import * as THREE from '../vendor/three.module.min.js';

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = `
  uniform sampler2D tDiffuse;
  uniform vec2 uTexel;
  uniform float uTime;
  uniform float uAir;
  uniform float uLowAir;
  varying vec2 vUv;

  // What is left of a sample after subtracting a threshold: only bright things glow.
  vec3 above(vec2 at, float cut) {
    vec3 sample3 = texture2D(tDiffuse, at).rgb;
    return max(sample3 - cut, 0.0);
  }

  void main() {
    vec3 shade = texture2D(tDiffuse, vUv).rgb;
    vec2 step2 = uTexel * 2.2;

    // Tight glow on lamps, lanterns, glow-ore and the sun.
    vec3 glow = vec3(0.0);
    glow += above(vUv + vec2(step2.x * 2.0, 0.0), 0.64) * 0.16;
    glow += above(vUv - vec2(step2.x * 2.0, 0.0), 0.64) * 0.16;
    glow += above(vUv + vec2(0.0, step2.y * 2.0), 0.64) * 0.16;
    glow += above(vUv - vec2(0.0, step2.y * 2.0), 0.64) * 0.16;
    glow += above(vUv + step2, 0.68) * 0.08;
    glow += above(vUv - step2, 0.68) * 0.08;
    glow += above(vUv + vec2(step2.x, -step2.y), 0.68) * 0.08;
    glow += above(vUv + vec2(-step2.x, step2.y), 0.68) * 0.08;
    // A wider, fainter halo, plus one long streak toward the surface.
    glow += above(vUv + vec2(step2.x * 5.0, step2.y * 2.0), 0.80) * 0.06;
    glow += above(vUv - vec2(step2.x * 5.0, step2.y * 2.0), 0.80) * 0.06;
    glow += above(vUv + vec2(0.0, step2.y * 6.0), 0.80) * 0.05;

    shade += glow * vec3(1.0, 0.94, 0.86);
    shade *= 1.04;

    // A soft shoulder so the sun and glow-ore never clip to flat white.
    shade = shade / (1.0 + max(shade - 0.80, 0.0) * 0.62);

    float luma = dot(shade, vec3(0.299, 0.587, 0.114));

    // Cool the shadows toward teal, then warm the highlights, less so inside dry air.
    vec3 graded = mix(shade, shade * vec3(0.68, 1.00, 1.08), 0.34);
    float warm = smoothstep(0.38, 0.92, luma);
    graded = mix(graded, graded * vec3(1.18, 1.05, 0.84), warm * (1.0 - uAir * 0.35) * 0.42);
    graded = mix(graded, graded * vec3(1.12, 1.03, 0.84), uAir * 0.8);

    // An S-curve around a low pivot gives the reef a deeper, richer look.
    graded = clamp((graded - 0.06) * 1.10 + 0.02, 0.0, 1.6);

    // Vignette, water wobble and a whisper of grain.
    float fromCentre = length(vUv - 0.5);
    float corner = smoothstep(0.92, 0.22, fromCentre);
    graded *= mix(0.58, 1.04, corner);
    graded.rb += sin(uTime * 1.3 + vUv.y * 24.0) * 0.0022 * (1.0 - uAir);
    float grain = fract(sin(dot(vUv * vec2(127.1, 311.7) + uTime, vec2(12.9898, 78.233))) * 43758.5453);
    graded += (grain - 0.5) * 0.012;

    // Breath running out pulls a red edge in from the corners.
    graded = mix(graded, graded * vec3(1.18, 0.82, 0.78), uLowAir * 0.55);

    gl_FragColor = vec4(graded, 1.0);
  }
`;

export function createPostFX(renderer, scene, camera) {
  const buffer = new THREE.Vector2();
  renderer.getDrawingBufferSize(buffer);

  const target = new THREE.WebGLRenderTarget(Math.max(2, buffer.x), Math.max(2, buffer.y), {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false,
  });
  target.texture.colorSpace = THREE.SRGBColorSpace;

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: target.texture },
      uTexel: { value: new THREE.Vector2(1 / buffer.x, 1 / buffer.y) },
      uTime: { value: 0 },
      uAir: { value: 0 },
      uLowAir: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader,
    fragmentShader,
  });
  quad.material = material;

  return {
    target,
    material,
    render(elapsed) {
      material.uniforms.uTime.value = elapsed;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCamera);
    },
    setSize(width, height) {
      const w = Math.max(2, width);
      const h = Math.max(2, height);
      target.setSize(w, h);
      material.uniforms.uTexel.value.set(1 / w, 1 / h);
    },
  };
}
