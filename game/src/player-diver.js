// TIDEBOUND · DEEP — the diver (see README).
// Pointer-lock look, a body that swims freely in open water and walks under gravity inside a dry room,
// a voxel ray for whatever is under the crosshair, and a shell pick held low on the right that swings
// when a block is struck. Hold the left button to mine — the face cracks in stages and gives way once
// the block's hardness has passed; right click sets a block from the hotbar against the aimed face.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, HOTBAR } from './block-registry.js';
import { PLAYER } from './config.js';

/**
 * Amanatides–Woo voxel walk from the eye outward: step to whichever cell boundary is nearest, and
 * return the first cell worth hitting along with the face that was crossed to reach it.
 */
export function raycastBlocks(world, origin, direction, maxDistance) {
  let vx = Math.floor(origin.x);
  let vy = Math.floor(origin.y);
  let vz = Math.floor(origin.z);

  const stepX = direction.x >= 0 ? 1 : -1;
  const stepY = direction.y >= 0 ? 1 : -1;
  const stepZ = direction.z >= 0 ? 1 : -1;

  const spanX = direction.x === 0 ? Infinity : Math.abs(1 / direction.x);
  const spanY = direction.y === 0 ? Infinity : Math.abs(1 / direction.y);
  const spanZ = direction.z === 0 ? Infinity : Math.abs(1 / direction.z);

  let edgeX = direction.x === 0
    ? Infinity
    : (stepX > 0 ? vx + 1 - origin.x : origin.x - vx) * spanX;
  let edgeY = direction.y === 0
    ? Infinity
    : (stepY > 0 ? vy + 1 - origin.y : origin.y - vy) * spanY;
  let edgeZ = direction.z === 0
    ? Infinity
    : (stepZ > 0 ? vz + 1 - origin.z : origin.z - vz) * spanZ;

  let normal = { x: 0, y: 0, z: 0 };
  let travelled = 0;

  while (travelled <= maxDistance) {
    if (world.isTargetable(vx, vy, vz)) {
      return { block: { x: vx, y: vy, z: vz }, normal, distance: travelled };
    }

    if (edgeX < edgeY && edgeX < edgeZ) {
      vx += stepX;
      travelled = edgeX;
      edgeX += spanX;
      normal = { x: -stepX, y: 0, z: 0 };
    } else if (edgeY < edgeZ) {
      vy += stepY;
      travelled = edgeY;
      edgeY += spanY;
      normal = { x: 0, y: -stepY, z: 0 };
    } else {
      vz += stepZ;
      travelled = edgeZ;
      edgeZ += spanZ;
      normal = { x: 0, y: 0, z: -stepZ };
    }
  }

  return null;
}

/** The first-person pick: a driftwood haft lashed to a nacre bar with two pointed shell tips. */
function buildShellPick() {
  const group = new THREE.Group();

  const wood = new THREE.MeshLambertMaterial({ color: 0xb3895c, emissive: 0x33200f });
  const nacre = new THREE.MeshLambertMaterial({ color: 0xffe7d9, emissive: 0x704238 });
  const nacrePink = new THREE.MeshLambertMaterial({ color: 0xf2c3b4, emissive: 0x5c2f2a });
  const pearl = new THREE.MeshLambertMaterial({ color: 0xeaffff, emissive: 0x9fc8cb });
  const coral = new THREE.MeshLambertMaterial({ color: 0xe08a6f, emissive: 0x3a1810 });

  // Haft, grip, and the coral lashing that holds the head on.
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.9, 7), wood);
  shaft.rotation.z = -0.16;
  shaft.position.set(0, -0.08, 0);
  group.add(shaft);

  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.17, 7),
    new THREE.MeshLambertMaterial({ color: 0x6d4d2c }),
  );
  grip.position.set(0.035, -0.42, 0);
  grip.rotation.z = -0.16;
  group.add(grip);

  const lashing = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.019, 5, 10), coral);
  lashing.position.set(0.02, 0.28, 0);
  lashing.rotation.x = Math.PI / 2;
  group.add(lashing);

  // The head sits as its own group so the whole assembly can tilt as one.
  const head = new THREE.Group();
  head.position.set(0.02, 0.36, 0);
  head.rotation.z = 0.08;

  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.15), nacre);
  bar.rotation.z = -0.06;
  head.add(bar);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.17), pearl);
  ridge.position.set(0, 0.065, 0);
  head.add(ridge);

  // A long point on the left, a short hooked lip on the right.
  const leftPick = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.4, 6), nacrePink);
  leftPick.rotation.z = Math.PI / 2 + 0.22;
  leftPick.position.set(-0.36, 0.03, 0);
  head.add(leftPick);

  const rightPick = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 6), nacre);
  rightPick.rotation.z = -Math.PI / 2 + 0.5;
  rightPick.position.set(0.34, -0.02, 0);
  head.add(rightPick);

  // Growth ribs across the head, and a pearl set into the face of it.
  for (let i = -1; i <= 1; i += 1) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.075, 0.165), nacrePink);
    rib.position.set(i * 0.11, 0.045, 0);
    head.add(rib);
  }

  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), pearl);
  gem.position.set(0, 0.02, 0.09);
  head.add(gem);

  group.add(head);
  group.scale.setScalar(0.44);
  return group;
}

const HALF_WIDTH = PLAYER.width / 2;

export class PlayerDiver {
  constructor(camera, dom, world) {
    this.camera = camera;
    this.dom = dom;
    this.world = world;

    this.position = new THREE.Vector3(world.spawn.x, world.spawn.y, world.spawn.z);
    this.velocity = new THREE.Vector3();
    this.yaw = world.spawn.yaw ?? 0;
    this.pitch = 0;

    this.enabled = false;
    this.locked = false;
    this.onGround = false;
    this.inWater = false;
    this.headInWater = false;
    this.headInAir = true;

    this.selected = 0;
    this.keys = new Set();
    this.edits = [];
    this.mining = null;
    this.lookSensitivity = 0.0022;

    this.onLockChange = null;
    this.onMining = null;

    this.walkPhase = 0;
    this.bob = 0;
    this.sway = 0;
    this.swing = 0;
    this.swingTimer = 0;

    this.hand = buildShellPick();
    this.hand.position.set(0.46, -0.44, -0.86);
    this.hand.rotation.set(0.16, -0.24, -0.1);
    this.handRest = this.hand.position.clone();
    camera.add(this.hand);

    this._bind();
    this.syncCamera();
  }

  _bind() {
    this.dom.addEventListener('click', () => {
      if (!this.enabled) return;
      if (!this.locked) this.dom.requestPointerLock?.();
    });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.dom;
      if (this.onLockChange) this.onLockChange(this.locked);
    });

    document.addEventListener('mousemove', (event) => {
      if (!this.locked || !this.enabled) return;
      this.yaw -= event.movementX * this.lookSensitivity;
      this.pitch -= event.movementY * this.lookSensitivity;
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));
    });

    this.dom.addEventListener('contextmenu', (event) => event.preventDefault());

    this.dom.addEventListener('mousedown', (event) => {
      if (!this.enabled || !this.locked) return;
      if (event.button === 0) {
        this.mining = { progress: 0, key: '' };
      } else if (event.button === 2) {
        this.queuePlace();
        this.swingNow();
      }
    });

    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.mining = null;
    });

    window.addEventListener('keydown', (event) => {
      this.keys.add(event.code);

      if (event.code.startsWith('Digit')) {
        const slot = Number(event.code.slice(5)) - 1;
        if (slot >= 0 && slot < HOTBAR.length) this.selected = slot;
      }
      if (event.code === 'KeyQ') {
        this.selected = (this.selected + HOTBAR.length - 1) % HOTBAR.length;
      }
      if (event.code === 'KeyE') {
        this.selected = (this.selected + 1) % HOTBAR.length;
      }
    });

    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    window.addEventListener('wheel', (event) => {
      if (!this.enabled) return;
      const direction = event.deltaY > 0 ? 1 : -1;
      this.selected = (this.selected + direction + HOTBAR.length) % HOTBAR.length;
    }, { passive: true });
  }

  swingNow() {
    this.swing = 1;
    this.swingTimer = 0.32;
  }

  queuePlace() {
    const hit = this.aimAt();
    if (hit) this.edits.push({ type: 'place', ...hit });
  }

  aimAt() {
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    return raycastBlocks(this.world, this.camera.position, look, PLAYER.reach);
  }

  consumeEdits() {
    if (this.edits.length === 0) return [];
    const queued = this.edits;
    this.edits = [];
    return queued;
  }

  teleport(x, y, z) {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.syncCamera();
  }

  /** Move one axis and undo it if the body would end up inside a block. Returns true when blocked. */
  _moveAxis(axis, amount) {
    if (amount === 0) return false;

    const pos = this.position;
    pos[axis] += amount;

    const fromX = Math.floor(pos.x - HALF_WIDTH);
    const toX = Math.floor(pos.x + HALF_WIDTH);
    const fromY = Math.floor(pos.y + 0.02);
    const toY = Math.floor(pos.y + PLAYER.height - 0.02);
    const fromZ = Math.floor(pos.z - HALF_WIDTH);
    const toZ = Math.floor(pos.z + HALF_WIDTH);

    for (let y = fromY; y <= toY; y += 1) {
      for (let z = fromZ; z <= toZ; z += 1) {
        for (let x = fromX; x <= toX; x += 1) {
          if (!this.world.isSolid(x, y, z)) continue;
          pos[axis] -= amount;
          return true;
        }
      }
    }
    return false;
  }

  _bodyFitsAt(spot) {
    const fromY = Math.floor(spot.y + 0.02);
    const toY = Math.floor(spot.y + PLAYER.height - 0.02);

    for (let y = fromY; y <= toY; y += 1) {
      for (let z = Math.floor(spot.z - HALF_WIDTH); z <= Math.floor(spot.z + HALF_WIDTH); z += 1) {
        for (let x = Math.floor(spot.x - HALF_WIDTH); x <= Math.floor(spot.x + HALF_WIDTH); x += 1) {
          if (this.world.isSolid(x, y, z)) return false;
        }
      }
    }
    return true;
  }

  update(dt, isWaterAt, isAirAt) {
    this.inWater = isWaterAt(this.position.x, this.position.y + 0.4, this.position.z);
    this.headInWater = isWaterAt(this.position.x, this.position.y + PLAYER.eye, this.position.z);
    this.headInAir = isAirAt(this.position.x, this.position.y + PLAYER.eye, this.position.z);

    const ahead = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0)
      - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const sideways = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0)
      - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const rise = this.keys.has('Space') ? 1 : 0;
    const sink = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyC') ? 1 : 0;
    const sprint = this.keys.has('ControlLeft') || this.keys.has('ControlRight');

    if (this.inWater) {
      // Swimming follows the camera's own forward, so looking down and pressing W dives.
      const look = this.camera.getWorldDirection(new THREE.Vector3());
      const right = new THREE.Vector3().crossVectors(look, new THREE.Vector3(0, 1, 0)).normalize();

      const wish = new THREE.Vector3()
        .addScaledVector(look, ahead)
        .addScaledVector(right, sideways)
        .add(new THREE.Vector3(0, rise - sink, 0));
      if (wish.lengthSq() > 0) wish.normalize();

      const speed = sprint ? PLAYER.swimSprint : PLAYER.swimSpeed;
      const ease = Math.min(1, dt * 6.5);
      this.velocity.x += (wish.x * speed - this.velocity.x) * ease;
      this.velocity.z += (wish.z * speed - this.velocity.z) * ease;
      this.velocity.y += (wish.y * speed * 0.9 - this.velocity.y) * ease;
      this.velocity.y -= PLAYER.swimGravity * dt;
      this.velocity.y = Math.max(this.velocity.y, -4.2);
    } else {
      // Dry land inside a sealed room: walk, fall, jump, and step up a single block.
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      let wishX = -sin * ahead + cos * sideways;
      let wishZ = -cos * ahead - sin * sideways;

      const span = Math.hypot(wishX, wishZ);
      if (span > 0) {
        wishX /= span;
        wishZ /= span;
      }

      const speed = sprint ? PLAYER.walkSpeed * 1.55 : PLAYER.walkSpeed;
      const ease = Math.min(1, dt * 13);
      this.velocity.x += (wishX * speed - this.velocity.x) * ease;
      this.velocity.z += (wishZ * speed - this.velocity.z) * ease;
      this.velocity.y -= PLAYER.gravity * dt;

      if (this.onGround && rise) {
        this.velocity.y = PLAYER.jump;
        this.onGround = false;
      }
    }

    const stepX = this.velocity.x * dt;
    const stepZ = this.velocity.z * dt;

    const bumpedX = this._moveAxis('x', stepX);
    const bumpedZ = this._moveAxis('z', stepZ);

    // A low lip of a block should not stop the diver: try lifting the body over it.
    if ((bumpedX || bumpedZ) && this.onGround) {
      const lifted = this.position.clone();
      lifted.y += 0.62;
      if (this._bodyFitsAt(lifted)) {
        const keepY = this.position.y;
        this.position.y = lifted.y;
        const stillStuck = this._moveAxis('x', stepX) || this._moveAxis('z', stepZ);
        if (stillStuck) this.position.y = keepY;
        else this.onGround = true;
      }
    }

    const fallingSpeed = this.velocity.y;
    const bumpedY = this._moveAxis('y', this.velocity.y * dt);
    if (bumpedY) {
      if (fallingSpeed < 0) this.onGround = true;
      this.velocity.y = 0;
    } else {
      this.onGround = false;
    }

    // Never leave the tank through the floor or the surface.
    if (this.position.y < 0.6) {
      this.position.y = 0.6;
      this.velocity.y = 0;
    }
    if (this.position.y > 63) {
      this.position.y = 63;
      this.velocity.y = Math.min(0, this.velocity.y);
    }

    // Head bob on foot, and the pick's idle sway and swing.
    const glide = Math.hypot(this.velocity.x, this.velocity.z);
    this.walkPhase += glide * dt * 2.1;

    const bobWanted = this.onGround
      ? Math.sin(this.walkPhase * 2) * Math.min(glide / 7, 1) * 0.04
      : 0;
    this.bob += (bobWanted - this.bob) * Math.min(1, dt * 10);

    this.sway += dt;
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    const swingWanted = this.swingTimer > 0
      ? Math.sin((1 - this.swingTimer / 0.32) * Math.PI)
      : 0;
    this.swing += (swingWanted - this.swing) * Math.min(1, dt * 22);

    this.hand.position.copy(this.handRest);
    this.hand.position.x += Math.sin(this.sway * 1.1) * 0.012;
    this.hand.position.y += Math.cos(this.sway * 1.4) * 0.012 - this.swing * 0.1 + this.bob * 0.25;
    this.hand.rotation.z = -0.12 - this.swing * 0.9;
    this.hand.rotation.x = 0.18 + this.swing * 0.55;

    this.syncCamera();
  }

  /** Advance a held mine. Returns the block under the pick and its crack 0..1, or null. */
  updateMining(dt) {
    if (!this.mining || !this.enabled) return null;

    const hit = this.aimAt();
    if (!hit) {
      this.mining = null;
      return null;
    }

    const id = this.world.get(hit.block.x, hit.block.y, hit.block.z);
    const block = BLOCKS[id];
    const key = `${hit.block.x},${hit.block.y},${hit.block.z}`;

    if (this.mining.key !== key) {
      this.mining.key = key;
      this.mining.progress = 0;
      this.mining.block = hit.block;
    }

    this.mining.progress += dt;
    const hardness = Math.max(0.12, block.hardness);

    if (this.mining.progress >= hardness) {
      this.edits.push({ type: 'break', block: hit.block, normal: hit.normal });
      this.mining.progress = 0;
      this.swingNow();
      return { block: hit.block, progress: 1 };
    }

    return { block: hit.block, progress: this.mining.progress / hardness };
  }

  syncCamera() {
    this.camera.position.set(
      this.position.x,
      this.position.y + PLAYER.eye + this.bob,
      this.position.z,
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /** Is this cell free of the body, so a block could be set there? */
  canPlaceAt(x, y, z) {
    if (!this.world.inBounds(x, y, z) || this.world.isSolid(x, y, z)) return false;

    const lowX = this.position.x - HALF_WIDTH;
    const highX = this.position.x + HALF_WIDTH;
    const lowY = this.position.y;
    const highY = this.position.y + PLAYER.height;
    const lowZ = this.position.z - HALF_WIDTH;
    const highZ = this.position.z + HALF_WIDTH;

    const overlaps = x + 1 > lowX && x < highX
      && y + 1 > lowY && y < highY
      && z + 1 > lowZ && z < highZ;
    return !overlaps;
  }

  get blockId() {
    return HOTBAR[this.selected];
  }
}
