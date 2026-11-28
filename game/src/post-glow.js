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

      vec3 bright(vec2 at) {
        vec3 c = texture2D(tDiffuse, at).rgb;
        return max(c - 0.58, 0.0);
      }

      void main() {
        vec3 col = texture2D(tDiffuse, vUv).rgb;
        vec2 t = uTexel * 1.6;
        vec3 bloom = bright(vUv + vec2(t.x * 2.0, 0.0)) * 0.16
          + bright(vUv - vec2(t.x * 2.0, 0.0)) * 0.16
          + bright(vUv + vec2(0.0, t.y * 2.0)) * 0.16
          + bright(vUv - vec2(0.0, t.y * 2.0)) * 0.16
          + bright(vUv + t) * 0.09
          + bright(vUv - t) * 0.09
          + bright(vUv + vec2(t.x, -t.y)) * 0.09
          + bright(vUv + vec2(-t.x, t.y)) * 0.09;
        col += bloom;
        // A gentle shoulder keeps the sun and glow-ore from clipping to white.
        col *= 1.16;
        col = col / (1.0 + max(col - 0.92, 0.0) * 0.45);
        // Underwater grade: teal shadows, warm highlights.
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 graded = mix(col, luma * vec3(0.72, 1.02, 1.04), 0.24);
        graded.r *= 1.03;
        graded.b *= 1.04;
        graded = mix(graded, graded * vec3(1.10, 1.02, 0.86), uAir * 0.7);
        float d = length(vUv - 0.5);
        float vig = smoothstep(0.88, 0.24, d);
        graded *= mix(0.68, 1.05, vig);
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
