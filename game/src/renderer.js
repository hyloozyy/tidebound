// The three.js side of the game: a warm tropical sky, sun and fog, one face-culled mesh per chunk,
// the block outline the player aims with, and a camera that follows the player's eyes.

import * as THREE from '../vendor/three.module.min.js';
import { createBlockAtlas } from './block-textures.js';

const SKY_TOP = new THREE.Color('#3f9ec9');
const SKY_HORIZON = new THREE.Color('#d9ecec');

function createSky() {
  const geometry = new THREE.SphereGeometry(480, 24, 16);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: SKY_TOP },
      horizonColor: { value: SKY_HORIZON },
      sunColor: { value: new THREE.Color('#fff3cd') },
      sunDir: { value: new THREE.Vector3(0.55, 0.55, 0.35).normalize() },
    },
    vertexShader: `
      varying vec3 vPosition;
      void main() {
        vPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      varying vec3 vPosition;
      void main() {
        vec3 dir = normalize(vPosition);
        float h = clamp(dir.y * 1.6 + 0.1, 0.0, 1.0);
        vec3 color = mix(horizonColor, topColor, pow(h, 0.8));
        float sun = pow(max(dot(dir, sunDir), 0.0), 700.0);
        color += sunColor * sun * 1.4;
        float haze = pow(max(dot(dir, sunDir), 0.0), 8.0);
        color += sunColor * haze * 0.1;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/** Set up the scene, camera, lights and the shared block atlas. */
export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(SKY_HORIZON);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY_HORIZON, 110, 320);
  const sky = createSky();
  scene.add(sky);

  const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.08, 1000);
  camera.rotation.order = 'YXZ';

  scene.add(new THREE.HemisphereLight(0xcdeef7, 0x6a5a42, 1.55));
  const sun = new THREE.DirectionalLight(0xfff1ce, 1.55);
  sun.position.set(70, 110, 45);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fd3e8, 0.35);
  fill.position.set(-60, 30, -50);
  scene.add(fill);

  const atlasCanvas = createBlockAtlas();
  const atlas = new THREE.CanvasTexture(atlasCanvas);
  atlas.magFilter = THREE.NearestFilter;
  atlas.minFilter = THREE.NearestFilter;
  atlas.generateMipmaps = false;
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.wrapS = THREE.ClampToEdgeWrapping;
  atlas.wrapT = THREE.ClampToEdgeWrapping;

  const blockMaterial = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
    new THREE.LineBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.9, depthTest: true }),
  );
  highlight.visible = false;
  scene.add(highlight);

  const chunkMeshes = new Map();
  let currentWorld = null;

  function rebuildChunk(cx, cz) {
    const key = cx + cz * currentWorld.chunksX;
    const old = chunkMeshes.get(key);
    if (old) {
      scene.remove(old);
      old.geometry.dispose();
      chunkMeshes.delete(key);
    }
    const geometry = currentWorld.buildChunkGeometry(cx, cz);
    if (!geometry) return;
    const mesh = new THREE.Mesh(geometry, blockMaterial);
    mesh.frustumCulled = true;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    chunkMeshes.set(key, mesh);
  }

  function setWorld(world) {
    for (const mesh of chunkMeshes.values()) {
      scene.remove(mesh);
      mesh.geometry.dispose();
    }
    chunkMeshes.clear();
    currentWorld = world;
    world.dirty.clear();
    for (let cz = 0; cz < world.chunksZ; cz += 1) {
      for (let cx = 0; cx < world.chunksX; cx += 1) rebuildChunk(cx, cz);
    }
  }

  /** Rebuild only the chunks a break or a place touched. */
  function updateDirtyChunks() {
    if (!currentWorld) return;
    for (const key of currentWorld.dirty) {
      rebuildChunk(key % currentWorld.chunksX, Math.floor(key / currentWorld.chunksX));
    }
    currentWorld.dirty.clear();
  }

  function setHighlight(block, normal) {
    if (!block) {
      highlight.visible = false;
      return;
    }
    highlight.visible = true;
    const push = 0.008;
    highlight.position.set(
      block.x + 0.5 + (normal?.x ?? 0) * push,
      block.y + 0.5 + (normal?.y ?? 0) * push,
      block.z + 0.5 + (normal?.z ?? 0) * push,
    );
  }

  function resize(width, height) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  let underwater = false;
  function setUnderwater(under) {
    if (under === underwater) return;
    underwater = under;
    sky.visible = !under;
    if (under) {
      scene.fog.color.setHex(0x1b5b68);
      scene.fog.near = 8;
      scene.fog.far = 80;
      renderer.setClearColor(0x1b5b68);
    } else {
      scene.fog.color.copy(SKY_HORIZON);
      scene.fog.near = 110;
      scene.fog.far = 320;
      renderer.setClearColor(SKY_HORIZON);
    }
  }

  function render() {
    renderer.render(scene, camera);
  }

  return {
    renderer,
    scene,
    camera,
    atlasCanvas,
    setWorld,
    updateDirtyChunks,
    setHighlight,
    resize,
    setUnderwater,
    render,
  };
}
