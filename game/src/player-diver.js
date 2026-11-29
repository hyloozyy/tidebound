// TIDEBOUND DEEP — diver — see README
// The diver: pointer-lock look, a body that swims freely under water and walks with gravity inside a
// sealed room, a voxel ray for the block under the crosshair, and a shell pick held at the bottom
// right that swings when you mine or place. Hold the left button to mine: the block cracks in stages
// and gives way after its hardness. Right click sets a block from the hotbar.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, HOTBAR } from './block-registry.js';
import { PLAYER } from './config.js';

/** Walk the voxel grid from the eye until a targetable block is hit, remembering the face crossed. */
export function raycastBlocks(world, origin, direction, maxDistance) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const stepX = direction.x >= 0 ? 1 : -1;
  const stepY = direction.y >= 0 ? 1 : -1;
  const stepZ = direction.z >= 0 ? 1 : -1;
  const deltaX = direction.x === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = direction.y === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = direction.z === 0 ? Infinity : Math.abs(1 / direction.z);
  let maxX = direction.x === 0 ? Infinity : (stepX > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
  let maxY = direction.y === 0 ? Infinity : (stepY > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
  let maxZ = direction.z === 0 ? Infinity : (stepZ > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ;
  let normal = { x: 0, y: 0, z: 0 };
  let distance = 0;
  while (distance <= maxDistance) {
    if (world.isTargetable(x, y, z)) return { block: { x, y, z }, normal, distance };
    if (maxX < maxY && maxX < maxZ) {
      x += stepX;
      distance = maxX;
      maxX += deltaX;
      normal = { x: -stepX, y: 0, z: 0 };
    } else if (maxY < maxZ) {
      y += stepY;
      distance = maxY;
      maxY += deltaY;
      normal = { x: 0, y: -stepY, z: 0 };
    } else {
      z += stepZ;
      distance = maxZ;
      maxZ += deltaZ;
      normal = { x: 0, y: 0, z: -stepZ };
    }
  }
  return null;
}

function buildShellPick() {
  const group = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: 0xb3895c, emissive: 0x33200f });
  const nacre = new THREE.MeshLambertMaterial({ color: 0xffe7d9, emissive: 0x704238 });
  const nacrePink = new THREE.MeshLambertMaterial({ color: 0xf2c3b4, emissive: 0x5c2f2a });
  const pearl = new THREE.MeshLambertMaterial({ color: 0xeaffff, emissive: 0x9fc8cb });
  const coral = new THREE.MeshLambertMaterial({ color: 0xe08a6f, emissive: 0x3a1810 });

  // Driftwood haft, worn smooth, with a coral lashing where the head is bound on.
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.9, 7), wood);
  handle.rotation.z = -0.16;
  handle.position.set(0, -0.08, 0);
  group.add(handle);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.17, 7), new THREE.MeshLambertMaterial({ color: 0x6d4d2c }));
  grip.position.set(0.035, -0.42, 0);
  grip.rotation.z = -0.16;
  group.add(grip);
  const lash = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.019, 5, 10), coral);
  lash.position.set(0.02, 0.28, 0);
  lash.rotation.x = Math.PI / 2;
  group.add(lash);

  // The pick head: one curved nacre bar with a pearl ridge and two pointed tips.
  const head = new THREE.Group();
  head.position.set(0.02, 0.36, 0);
  head.rotation.z = 0.08;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.15), nacre);
  bar.rotation.z = -0.06;
  head.add(bar);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.17), pearl);
  ridge.position.set(0, 0.065, 0);
  head.add(ridge);
  // Left pick, a long curved point.
  const left = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.4, 6), nacrePink);
  left.rotation.z = Math.PI / 2 + 0.22;
  left.position.set(-0.36, 0.03, 0);
  head.add(left);
  // Right pick, hooked down like a shell's lip.
  const right = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 6), nacre);
  right.rotation.z = -Math.PI / 2 + 0.5;
  right.position.set(0.34, -0.02, 0);
  head.add(right);
  // Three raised growth ribs across the head and a pearl set in the middle.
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

const HALF = PLAYER.width / 2;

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
      if (event.code === 'KeyQ') this.selected = (this.selected + HOTBAR.length - 1) % HOTBAR.length;
      if (event.code === 'KeyE') this.selected = (this.selected + 1) % HOTBAR.length;
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('wheel', (event) => {
      if (!this.enabled) return;
      const delta = event.deltaY > 0 ? 1 : -1;
      this.selected = (this.selected + delta + HOTBAR.length) % HOTBAR.length;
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
    return raycastBlocks(this.world, this.camera.position, this.camera.getWorldDirection(new THREE.Vector3()), PLAYER.reach);
  }

  consumeEdits() {
    if (this.edits.length === 0) return [];
    const edits = this.edits;
    this.edits = [];
    return edits;
  }

  teleport(x, y, z) {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.syncCamera();
  }

  _moveAxis(axis, amount) {
    if (amount === 0) return false;
    const pos = this.position;
    pos[axis] += amount;
    const minX = pos.x - HALF;
    const maxX = pos.x + HALF;
    const minY = pos.y + 0.02;
    const maxY = pos.y + PLAYER.height - 0.02;
    const minZ = pos.z - HALF;
    const maxZ = pos.z + HALF;
    for (let y = Math.floor(minY); y <= Math.floor(maxY); y += 1) {
      for (let z = Math.floor(minZ); z <= Math.floor(maxZ); z += 1) {
        for (let x = Math.floor(minX); x <= Math.floor(maxX); x += 1) {
          if (!this.world.isSolid(x, y, z)) continue;
          pos[axis] -= amount;
          return true;
        }
      }
    }
    return false;
  }

  _bodyFitsAt(pos) {
    for (let y = Math.floor(pos.y + 0.02); y <= Math.floor(pos.y + PLAYER.height - 0.02); y += 1) {
      for (let z = Math.floor(pos.z - HALF); z <= Math.floor(pos.z + HALF); z += 1) {
        for (let x = Math.floor(pos.x - HALF); x <= Math.floor(pos.x + HALF); x += 1) {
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

    const forward = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const strafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const up = this.keys.has('Space') ? 1 : 0;
    const down = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyC') ? 1 : 0;
    const sprint = this.keys.has('ControlLeft') || this.keys.has('ControlRight');

    if (this.inWater) {
      // Swimming: the camera's own forward, so looking down and pressing W dives.
      const dir = this.camera.getWorldDirection(new THREE.Vector3());
      const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const wish = new THREE.Vector3()
        .addScaledVector(dir, forward)
        .addScaledVector(right, strafe)
        .add(new THREE.Vector3(0, up - down, 0));
      if (wish.lengthSq() > 0) wish.normalize();
      const speed = (sprint ? PLAYER.swimSprint : PLAYER.swimSpeed);
      const accel = Math.min(1, dt * 6.5);
      this.velocity.x += (wish.x * speed - this.velocity.x) * accel;
      this.velocity.z += (wish.z * speed - this.velocity.z) * accel;
      this.velocity.y += (wish.y * speed * 0.9 - this.velocity.y) * accel;
      this.velocity.y -= PLAYER.swimGravity * dt;
      this.velocity.y = Math.max(this.velocity.y, -4.2);
    } else {
      // Dry: walk inside a sealed room. Gravity, jump, a small step up.
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      let wishX = -sin * forward + cos * strafe;
      let wishZ = -cos * forward - sin * strafe;
      const len = Math.hypot(wishX, wishZ);
      if (len > 0) {
        wishX /= len;
        wishZ /= len;
      }
      const speed = sprint ? PLAYER.walkSpeed * 1.55 : PLAYER.walkSpeed;
      const accel = Math.min(1, dt * 13);
      this.velocity.x += (wishX * speed - this.velocity.x) * accel;
      this.velocity.z += (wishZ * speed - this.velocity.z) * accel;
      this.velocity.y -= PLAYER.gravity * dt;
      if (this.onGround && up) {
        this.velocity.y = PLAYER.jump;
        this.onGround = false;
      }
    }

    const dx = this.velocity.x * dt;
    const dz = this.velocity.z * dt;
    const blockedX = this._moveAxis('x', dx);
    const blockedZ = this._moveAxis('z', dz);
    if ((blockedX || blockedZ) && this.onGround) {
      const lift = this.position.clone();
      lift.y += 0.62;
      if (this._bodyFitsAt(lift)) {
        const before = this.position.y;
        this.position.y = lift.y;
        if (!this._moveAxis('x', dx) && !this._moveAxis('z', dz)) this.onGround = true;
        else this.position.y = before;
      }
    }
    const falling = this.velocity.y;
    const blockedY = this._moveAxis('y', this.velocity.y * dt);
    if (blockedY) {
      if (falling < 0) this.onGround = true;
      this.velocity.y = 0;
    } else {
      this.onGround = false;
    }
    if (this.position.y < 0.6) {
      this.position.y = 0.6;
      this.velocity.y = 0;
    }
    if (this.position.y > 63) {
      this.position.y = 63;
      this.velocity.y = Math.min(0, this.velocity.y);
    }

    // Head bob and the pick's idle sway.
    const horizontal = Math.hypot(this.velocity.x, this.velocity.z);
    this.walkPhase += horizontal * dt * 2.1;
    const bobTarget = this.onGround ? Math.sin(this.walkPhase * 2) * Math.min(horizontal / 7, 1) * 0.04 : 0;
    this.bob += (bobTarget - this.bob) * Math.min(1, dt * 10);
    this.sway += dt;
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    const swingTarget = this.swingTimer > 0 ? Math.sin((1 - this.swingTimer / 0.32) * Math.PI) : 0;
    this.swing += (swingTarget - this.swing) * Math.min(1, dt * 22);
    this.hand.position.copy(this.handRest);
    this.hand.position.x += Math.sin(this.sway * 1.1) * 0.012;
    this.hand.position.y += Math.cos(this.sway * 1.4) * 0.012 - this.swing * 0.1 + this.bob * 0.25;
    this.hand.rotation.z = -0.12 - this.swing * 0.9;
    this.hand.rotation.x = 0.18 + this.swing * 0.55;
    this.syncCamera();
  }

  /** Track a held mine against the aimed block; returns a fractional crack 0..1 and the block. */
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
    this.camera.position.set(this.position.x, this.position.y + PLAYER.eye + this.bob, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  canPlaceAt(x, y, z) {
    if (!this.world.inBounds(x, y, z) || this.world.isSolid(x, y, z)) return false;
    const minX = this.position.x - HALF;
    const maxX = this.position.x + HALF;
    const minY = this.position.y;
    const maxY = this.position.y + PLAYER.height;
    const minZ = this.position.z - HALF;
    const maxZ = this.position.z + HALF;
    return !(x + 1 > minX && x < maxX && y + 1 > minY && y < maxY && z + 1 > minZ && z < maxZ);
  }

  get blockId() {
    return HOTBAR[this.selected];
  }
}
