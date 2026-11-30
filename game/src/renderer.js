// The three.js half of the game. One scene, one camera, a sky of teal fog, the block atlas everyone
// shares, a mesh per chunk for the opaque shell plus two more for glass and for the water walls of
// sealed rooms, the cracks a current leaves behind, the sea surface, the shafts of light, and the final
// glow-and-vignette pass.

import * as THREE from '../vendor/three.module.min.js';
import { SEA_LEVEL } from './config.js';
import { createBlockAtlas } from './block-textures.js';
import { buildChunkGeometry } from './chunk-mesher.js';
import {
  createBlockMaterial,
  createGodRays,
  createSeaSurface,
  createUnderwaterUniforms,
  createWaterMaterial,
} from './underwater-shaders.js';
import { createPostFX } from './post-glow.js';

/** A crack decal for one damage stage, painted as jagged strokes that split further each stage. */
function crackCanvas(stage) {
  const side = 32;
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, side, side);
  const coralInk = 'rgba(255, 132, 96, 0.95)';
  ctx.strokeStyle = coralInk;
  ctx.lineWidth = 1.5;

  const branches = 2 + stage * 2;
  for (let b = 0; b < branches; b += 1) {
    let x = 4 + ((b * 7) % 24);
    let y = 2 + ((b * 11) % 6);

    ctx.beginPath();
    ctx.moveTo(x, y);

    const steps = 4 + stage * 2;
    for (let s = 0; s < steps; s += 1) {
      // A wavering walk downward that never leaves the tile.
      x += ((b + s) % 3) - 1 + (s % 2 === 0 ? 1 : -1);
      y += 2 + ((b * 3 + s) % 3);
      ctx.lineTo(Math.max(1, Math.min(30, x)), Math.min(31, y));
    }

    // The dark line, then a pale highlight over the same path.
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 236, 200, 0.6)';
    ctx.lineWidth = 0.75;
    ctx.stroke();
    ctx.strokeStyle = coralInk;
    ctx.lineWidth = 1.5;
  }

  return canvas;
}

/** Build the scene, camera, lights, atlas and every chunk mesh for a world. */
export function createRenderer(canvas, world, air, fx) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x071a2b);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#071a2b');
  scene.fog = new THREE.FogExp2('#071a2b', 0.022);

  const camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.06, 700);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  // Sky and sea bounce, a warm sun from the upper left, and a cold fill from the deep.
  const hemi = new THREE.HemisphereLight('#9fe0e4', '#062028', 1.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe6b8', 1.35);
  sun.position.set(-40, 130, -30);
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#3f8fa0', 0.35);
  fill.position.set(-60, 20, -40);
  scene.add(fill);

  const uniforms = createUnderwaterUniforms();

  const atlasCanvas = createBlockAtlas();
  const atlas = new THREE.CanvasTexture(atlasCanvas);
  atlas.magFilter = THREE.NearestFilter;
  atlas.minFilter = THREE.NearestFilter;
  atlas.generateMipmaps = false;
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.wrapS = THREE.ClampToEdgeWrapping;
  atlas.wrapT = THREE.ClampToEdgeWrapping;

  const blockMaterial = createBlockMaterial(atlas, uniforms);
  const glassMaterial = createBlockMaterial(atlas, uniforms, {
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const waterMaterial = createWaterMaterial(uniforms, false);

  const chunkMeshes = new Map();

  function dropChunk(entry) {
    for (const mesh of [entry.solid, entry.glass, entry.water]) {
      if (!mesh) continue;
      scene.remove(mesh);
      mesh.geometry.dispose();
    }
  }

  function rebuildChunk(cx, cz) {
    const key = cx + cz * world.chunksX;
    const previous = chunkMeshes.get(key);
    if (previous) dropChunk(previous);

    const built = buildChunkGeometry(world, air, cx, cz);
    const entry = { solid: null, glass: null, water: null };

    if (built.solid) {
      entry.solid = new THREE.Mesh(built.solid, blockMaterial);
      entry.solid.matrixAutoUpdate = false;
      entry.solid.frustumCulled = true;
      scene.add(entry.solid);
    }

    if (built.glass) {
      entry.glass = new THREE.Mesh(built.glass, glassMaterial);
      entry.glass.matrixAutoUpdate = false;
      entry.glass.renderOrder = 1;
      entry.glass.frustumCulled = true;
      scene.add(entry.glass);
    }

    if (built.water) {
      entry.water = new THREE.Mesh(built.water, waterMaterial);
      entry.water.matrixAutoUpdate = false;
      entry.water.renderOrder = 2;
      entry.water.frustumCulled = true;
      scene.add(entry.water);
    }

    chunkMeshes.set(key, entry);
  }

  function rebuildAll() {
    for (const entry of chunkMeshes.values()) dropChunk(entry);
    chunkMeshes.clear();

    for (let cz = 0; cz < world.chunksZ; cz += 1) {
      for (let cx = 0; cx < world.chunksX; cx += 1) rebuildChunk(cx, cz);
    }

    world.dirty.clear();
    world.dirtyWater.clear();
  }

  function updateDirtyChunks() {
    for (const key of world.dirty) {
      rebuildChunk(key % world.chunksX, Math.floor(key / world.chunksX));
    }
    world.dirty.clear();
    // Anything marked only as a water change was rebuilt with its chunk above.
    world.dirtyWater.clear();
  }

  // ---- the surface, and the shafts coming through it ----
  const seaSurface = createSeaSurface(uniforms, SEA_LEVEL, 640);
  scene.add(seaSurface);

  const rays = createGodRays(uniforms, [
    { x: 70, z: 68, radius: 19, count: 16, offset: 0.2 },
    { x: 38, z: 58, radius: 16, count: 9, offset: 1.4 },
    { x: 118, z: 124, radius: 14, count: 7, offset: 2.2 },
  ], SEA_LEVEL);
  scene.add(rays.group);

  // ---- the block outline ----
  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
    new THREE.LineBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.85 }),
  );
  highlight.visible = false;
  scene.add(highlight);

  // ---- three crack overlays, one per damage stage ----
  const crackMeshes = [];
  for (let stage = 0; stage < 3; stage += 1) {
    const texture = new THREE.CanvasTexture(crackCanvas(stage + 1));
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;

    const material = new THREE.MeshBasicMaterial({
      map: texture,
      color: 0xffb08a,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), material, 220);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    crackMeshes.push(mesh);
  }
  const crackMatrix = new THREE.Matrix4();

  function setCracks(list) {
    const buckets = [[], [], []];
    for (const crack of list) {
      const stage = Math.max(0, Math.min(2, crack.stage - 1));
      buckets[stage].push(crack);
    }

    buckets.forEach((cracks, stage) => {
      const mesh = crackMeshes[stage];
      const count = Math.min(cracks.length, mesh.instanceMatrix.count);

      for (let i = 0; i < count; i += 1) {
        const { x, y, z } = cracks[i];
        crackMatrix.makeTranslation(x + 0.5, y + 0.5, z + 0.5);
        mesh.setMatrixAt(i, crackMatrix);
      }

      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  function setHighlight(block, normal) {
    if (!block) {
      highlight.visible = false;
      return;
    }

    highlight.visible = true;
    // Nudge the outline off the face so it does not z-fight with the block.
    const lift = 0.008;
    highlight.position.set(
      block.x + 0.5 + (normal?.x ?? 0) * lift,
      block.y + 0.5 + (normal?.y ?? 0) * lift,
      block.z + 0.5 + (normal?.z ?? 0) * lift,
    );
  }

  // ---- warm lamps the house hangs out of its portholes ----
  const lamps = (fx?.lamps ?? []).map((lamp) => {
    const light = new THREE.PointLight(lamp.color, lamp.intensity, lamp.distance, 2);
    light.position.set(lamp.x, lamp.y, lamp.z);
    scene.add(light);
    return light;
  });

  const post = createPostFX(renderer, scene, camera);

  function resize(width, height) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    const buffer = new THREE.Vector2();
    renderer.getDrawingBufferSize(buffer);
    post.setSize(buffer.x, buffer.y);
  }

  // Atmosphere state, eased rather than snapped so surfacing and diving feel like water moving.
  let airMix = 0;
  let lowAir = 0;
  let dip = 0;

  const waterFog = new THREE.Color('#0f6f7a');
  const airFog = new THREE.Color('#2a2620');
  const deepFog = new THREE.Color('#071a2b');
  const nearFog = new THREE.Color();
  const farFog = new THREE.Color();

  function updateAtmosphere(elapsed, dt, state) {
    uniforms.uTime.value = elapsed;

    const wanted = state.headInAir ? 1 : 0;
    airMix += (wanted - airMix) * Math.min(1, dt * 3.2);
    uniforms.uAirMix.value = airMix;

    // How far below the surface the eye is: the deeper, the thicker the water.
    const headDepth = Math.max(0, SEA_LEVEL - state.eyeY);
    dip = Math.min(1, headDepth / 18);
    const waterDensity = 0.010 + dip * 0.012;
    uniforms.uFogDensity.value = airMix > 0.5
      ? 0.012 * (1 - airMix) + 0.004 * airMix
      : waterDensity;

    nearFog.copy(waterFog).lerp(airFog, airMix);
    farFog.copy(deepFog).lerp(airFog, airMix);
    uniforms.uFogColor.value.copy(nearFog);
    uniforms.uFogDeep.value.copy(farFog);

    scene.fog.color.copy(farFog);
    scene.fog.density = airMix > 0.4
      ? 0.022 * (1 - airMix) + 0.012 * airMix
      : 0.018 + dip * 0.014;
    scene.background.copy(farFog);
    renderer.setClearColor(farFog);

    hemi.intensity = 1.85 * (1 - airMix * 0.5) + 0.32;
    sun.intensity = 1.5 * (1 - airMix * 0.4);

    post.material.uniforms.uAir.value = airMix;
    lowAir = state.air < 0.32 && !state.headInAir ? 1 : Math.max(0, lowAir - dt * 0.8);
    post.material.uniforms.uLowAir.value = lowAir;
  }

  function render(elapsed) {
    post.render(elapsed);
  }

  return {
    renderer,
    scene,
    camera,
    atlasCanvas,
    uniforms,
    blockMaterial,
    rebuildAll,
    updateDirtyChunks,
    setCracks,
    setHighlight,
    resize,
    updateAtmosphere,
    render,
    seaSurface,
  };
}
