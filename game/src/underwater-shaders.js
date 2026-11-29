// The underwater look, in shaders of our own: blue-green exponential fog that thickens with depth,
// animated caustics projected on every upward face, a wavy sea surface seen from below with the sun
// burning through it, shimmering water walls around sealed rooms, and the light shafts that fall from
// the surface. The block material carries per-vertex ambient occlusion in its colours and each block's
// own emission in a second attribute, so glow-ore and lantern jellies light themselves.

import * as THREE from '../vendor/three.module.min.js';

const CAUSTIC_GLSL = `
float causticPattern(vec2 p, float t) {
  vec2 q = p;
  float v = 0.0;
  for (int i = 0; i < 3; i++) {
    v += sin(q.x * 1.9 + t * 0.8 + float(i) * 1.7) * sin(q.y * 2.1 - t * 0.62 + float(i) * 2.3);
    q = q * 1.83 + vec2(1.7, 3.1);
  }
  return pow(clamp(1.0 - abs(v) * 0.17, 0.0, 1.0), 5.0);
}
`;

/** The shared uniforms every underwater material reads; the renderer updates them each frame. */
export function createUnderwaterUniforms() {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.32, 0.86, 0.4).normalize() },
    uFogColor: { value: new THREE.Color('#0f6f7a') },
    uFogDeep: { value: new THREE.Color('#071a2b') },
    uFogDensity: { value: 0.013 },
    uAirMix: { value: 0 },
    uCaustic: { value: 1 },
  };
}

/** The opaque shell material: atlas texture, baked AO colour, emission, caustics and exp2 fog. */
export function createBlockMaterial(atlas, uniforms, options = {}) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: atlas },
      uTime: uniforms.uTime,
      uSunDir: uniforms.uSunDir,
      uFogColor: uniforms.uFogColor,
      uFogDeep: uniforms.uFogDeep,
      uFogDensity: uniforms.uFogDensity,
      uAirMix: uniforms.uAirMix,
      uCaustic: uniforms.uCaustic,
      uOpacity: { value: options.opacity ?? 1 },
    },
    vertexColors: true,
    transparent: options.transparent ?? false,
    depthWrite: options.depthWrite ?? true,
    side: options.side ?? THREE.FrontSide,
    vertexShader: `
      attribute vec3 aEmit;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vWorld;
      varying vec3 vEmit;
      void main() {
        vUv = uv;
        vColor = color;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vEmit = aEmit;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uFogColor;
      uniform vec3 uFogDeep;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uFogDensity;
      uniform float uAirMix;
      uniform float uCaustic;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vWorld;
      varying vec3 vEmit;
      ${CAUSTIC_GLSL}
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.32) discard;
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 albedo = tex.rgb * vColor;
        float up = max(n.y, 0.0);
        float sun = 0.8 + 0.2 * max(dot(n, uSunDir), 0.0);
        vec3 waterLight = vec3(0.94, 1.0, 0.98);
        vec3 airLight = vec3(1.1, 1.02, 0.9);
        vec3 lightCol = mix(waterLight, airLight, uAirMix);
        float depthFade = clamp((56.0 - vWorld.y) / 34.0, 0.0, 1.0);
        float c = causticPattern(vWorld.xz * 0.55 + vWorld.y * 0.07, uTime);
        c *= smoothstep(0.15, 0.85, up) * (1.0 - uAirMix) * uCaustic;
        float ambient = 0.82 + 0.18 * up;
        vec3 col = albedo * (lightCol * (ambient + sun * 0.22) + vec3(0.07, 0.09, 0.09));
        col += albedo * vec3(0.55, 0.98, 0.92) * c * 2.1;
        // Warm golden sheen on the faces the sun reaches through the surface.
        float warmHit = pow(max(dot(n, uSunDir), 0.0), 5.0) * (1.0 - uAirMix);
        col += albedo * vec3(1.0, 0.82, 0.52) * warmHit * 0.34;
        col = mix(col, col * vec3(0.72, 0.90, 0.96), depthFade * 0.22);
        // Emissive blocks breathe a little and ignore the fog less.
        float pulse = 0.92 + 0.08 * sin(uTime * 2.1 + vWorld.x * 1.7 + vWorld.z);
        col += vEmit * pulse * 1.12;
        float dist = length(cameraPosition - vWorld);
        float fog = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        fog = clamp(fog, 0.0, 1.0);
        // Depth fog: ocean teal at the diver's shoulder, deep navy out over the reef.
        vec3 fogCol = mix(uFogColor, uFogDeep, clamp(dist / 58.0, 0.0, 1.0));
        col = mix(col, fogCol, fog);
        gl_FragColor = vec4(col, tex.a * uOpacity);
      }
    `,
  });
  return material;
}

/** Water: the sea's surface above, and the shimmering walls that line a sealed pocket. */
export function createWaterMaterial(uniforms, surface = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uSunDir: uniforms.uSunDir,
      uFogColor: uniforms.uFogColor,
      uFogDeep: uniforms.uFogDeep,
      uFogDensity: uniforms.uFogDensity,
      uAirMix: uniforms.uAirMix,
      uSurface: { value: surface ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFogDensity;
      uniform float uAirMix;
      uniform float uSurface;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform vec3 uFogDeep;
      varying vec3 vWorld;
      varying vec3 vNormal;
      ${CAUSTIC_GLSL}
      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float wave = sin(vWorld.x * 1.15 + uTime * 1.1) * sin(vWorld.z * 1.35 - uTime * 0.85);
        float wave2 = sin(vWorld.x * 0.6 - vWorld.z * 0.8 + uTime * 0.5);
        vec3 col = mix(vec3(0.06, 0.30, 0.35), vec3(0.16, 0.56, 0.58), 0.5 + 0.5 * wave2);
        float caustic = causticPattern(vWorld.xz * 0.7, uTime * 0.8) * max(n.y, 0.0);
        col += vec3(0.3, 0.75, 0.7) * caustic * 0.8;
        float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 2.2);
        col = mix(col, uFogColor * 1.2, fres * 0.35);
        if (uSurface > 0.5) {
          float sun = pow(max(dot(-viewDir, uSunDir), 0.0), 350.0);
          float halo = pow(max(dot(-viewDir, uSunDir), 0.0), 22.0);
          col += vec3(1.0, 0.96, 0.82) * sun * 2.4 + vec3(0.55, 0.85, 0.8) * halo * 0.25;
          col += vec3(0.10, 0.22, 0.2) * (0.5 + 0.5 * wave);
        }
        float alpha = mix(0.46, 0.82, fres);
        if (uSurface > 0.5) alpha = 0.66 + 0.22 * (0.5 + 0.5 * wave);
        float dist = length(cameraPosition - vWorld);
        float fog = 1.0 - exp(-pow(dist * uFogDensity * 0.7, 2.0));
        vec3 fogCol = mix(uFogColor, uFogDeep, clamp(dist / 58.0, 0.0, 1.0));
        col = mix(col, fogCol, clamp(fog, 0.0, 1.0) * 0.45);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/** The sea's surface: one large wavy plane at SEA_LEVEL, drawn from both sides. */
export function createSeaSurface(uniforms, seaLevel, size) {
  const geometry = new THREE.PlaneGeometry(size, size, 48, 48);
  geometry.rotateX(-Math.PI / 2);
  const material = createWaterMaterial(uniforms, true);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = seaLevel;
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}

/** A tapered column of additive light, crossed twice so it reads from any angle. */
function shaftGeometry(height, bottom, top) {
  const geometry = new THREE.BufferGeometry();
  const positions = [
    -bottom / 2, 0, 0, bottom / 2, 0, 0, top / 2, height, 0, -top / 2, height, 0,
  ];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

/**
 * The light shafts: a handful of tapered additive quads placed around a site, leaning with the sun.
 * They fade at top and bottom and drift sideways, so the reef is striped with moving light.
 */
export function createGodRays(uniforms, sites, seaLevel) {
  const group = new THREE.Group();
  const geometry = shaftGeometry(34, 2.4, 7.5);
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uSeed: { value: 0 } },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        float edge = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
        float bands = 0.55 + 0.45 * sin(vUv.x * 11.0 + uTime * 0.4 + uSeed * 3.1);
        float sway = 0.75 + 0.25 * sin(uTime * 0.6 + vUv.y * 4.0 + uSeed);
        float fade = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        float a = edge * bands * sway * fade * 0.17;
        gl_FragColor = vec4(vec3(0.72, 0.96, 0.88), a);
      }
    `,
  });
  let seed = 0;
  for (const site of sites) {
    for (let i = 0; i < site.count; i += 1) {
      const angle = (i / site.count) * Math.PI * 2 + site.offset;
      const radius = site.radius * (0.35 + ((i * 37) % 10) / 14);
      for (let cross = 0; cross < 2; cross += 1) {
        const mesh = new THREE.Mesh(geometry, material.clone());
        mesh.material.uniforms.uTime = uniforms.uTime;
        mesh.material.uniforms.uSeed = { value: seed * 1.7 };
        mesh.position.set(site.x + Math.cos(angle) * radius, seaLevel - 30, site.z + Math.sin(angle) * radius);
        mesh.rotation.y = angle + cross * Math.PI * 0.5;
        mesh.rotation.z = -0.16;
        mesh.renderOrder = 4;
        group.add(mesh);
      }
      seed += 1;
    }
  }
  return { group, update() {} };
}
