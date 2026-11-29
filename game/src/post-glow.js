// The final pass: render the whole scene into one offscreen texture, then blend a cheap eight-tap
// bloom over it, grade the colours toward teal, warm the picture inside dry rooms and darken the
// corners with a vignette. One full-screen triangle pair, one shader, no bloom library.

import * as THREE from '../vendor/three.module.min.js';

export function createPostFX(renderer, scene, camera) {
  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);
  const target = new THREE.WebGLRenderTarget(Math.max(2, size.x), Math.max(2, size.y), {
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
      uTexel: { value: new THREE.Vector2(1 / size.x, 1 / size.y) },
      uTime: { value: 0 },
      uAir: { value: 0 },
      uLowAir: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexel;
      uniform float uTime;
      uniform float uAir;
      uniform float uLowAir;
      varying vec2 vUv;

      vec3 bright(vec2 at, float cut) {
        vec3 c = texture2D(tDiffuse, at).rgb;
        return max(c - cut, 0.0);
      }

      void main() {
        vec3 col = texture2D(tDiffuse, vUv).rgb;
        vec2 t = uTexel * 2.2;
        // A tight glow on lamps, lanterns, glow-ore and the sun, plus a wider soft halo around them.
        vec3 bloom = bright(vUv + vec2(t.x * 2.0, 0.0), 0.64) * 0.16
          + bright(vUv - vec2(t.x * 2.0, 0.0), 0.64) * 0.16
          + bright(vUv + vec2(0.0, t.y * 2.0), 0.64) * 0.16
          + bright(vUv - vec2(0.0, t.y * 2.0), 0.64) * 0.16
          + bright(vUv + t, 0.68) * 0.08
          + bright(vUv - t, 0.68) * 0.08
          + bright(vUv + vec2(t.x, -t.y), 0.68) * 0.08
          + bright(vUv + vec2(-t.x, t.y), 0.68) * 0.08;
        bloom += bright(vUv + vec2(t.x * 5.0, t.y * 2.0), 0.80) * 0.06
          + bright(vUv - vec2(t.x * 5.0, t.y * 2.0), 0.80) * 0.06
          + bright(vUv + vec2(0.0, t.y * 6.0), 0.80) * 0.05;
        col += bloom * vec3(1.0, 0.94, 0.86);
        col *= 1.04;
        // A gentle shoulder keeps the sun and glow-ore from clipping to white.
        col = col / (1.0 + max(col - 0.80, 0.0) * 0.62);
        // Cinematic grade: teal shadows, warm golden highlights where the sun lands, more contrast.
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 graded = mix(col, col * vec3(0.68, 1.00, 1.08), 0.34);
        float warm = smoothstep(0.38, 0.92, luma);
        graded = mix(graded, graded * vec3(1.18, 1.05, 0.84), warm * (1.0 - uAir * 0.35) * 0.42);
        graded = mix(graded, graded * vec3(1.12, 1.03, 0.84), uAir * 0.8);
        // S-curve around a low pivot for a deeper, richer picture.
        graded = clamp((graded - 0.06) * 1.10 + 0.02, 0.0, 1.6);
        float d = length(vUv - 0.5);
        float vig = smoothstep(0.92, 0.22, d);
        graded *= mix(0.58, 1.04, vig);
        float wobble = sin(uTime * 1.3 + vUv.y * 24.0) * 0.0022 * (1.0 - uAir);
        graded.rb += wobble;
        float grain = fract(sin(dot(vUv * vec2(127.1, 311.7) + uTime, vec2(12.9898, 78.233))) * 43758.5453);
        graded += (grain - 0.5) * 0.012;
        // A red edge when the breath runs out.
        graded = mix(graded, graded * vec3(1.18, 0.82, 0.78), uLowAir * 0.55);
        gl_FragColor = vec4(graded, 1.0);
      }
    `,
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
      target.setSize(Math.max(2, width), Math.max(2, height));
      material.uniforms.uTexel.value.set(1 / Math.max(2, width), 1 / Math.max(2, height));
    },
  };
}
