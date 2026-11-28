// First-person movement and the two hands: pointer-lock mouse look, WASD walking with an AABB body,
// jumping, swimming when the water is over your boots, a voxel ray for the block under the crosshair,
// and left/right clicks that queue a break or a place for the game to apply.

import * as THREE from '../vendor/three.module.min.js';
import { AIR, HOTBAR, PLAYER } from './config.js';

const KEY_FORWARD = new Set(['KeyW', 'ArrowUp']);
const KEY_BACK = new Set(['KeyS', 'ArrowDown']);
const KEY_LEFT = new Set(['KeyA', 'ArrowLeft']);
const KEY_RIGHT = new Set(['KeyD', 'ArrowRight']);

/** Walk the voxel grid from the eye until something solid is hit, and remember the face crossed. */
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
  let maxX = direction.x === 0 ? Infinity : ((stepX > 0 ? x + 1 - origin.x : origin.x - x) * deltaX);
  let maxY = direction.y === 0 ? Infinity : ((stepY > 0 ? y + 1 - origin.y : origin.y - y) * deltaY);
  let maxZ = direction.z === 0 ? Infinity : ((stepZ > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ);
  let normal = { x: 0, y: 0, z: 0 };
  let distance = 0;
  while (distance <= maxDistance) {
    if (world.isSolid(x, y, z)) return { block: { x, y, z }, normal, distance };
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

const HALF = PLAYER.width / 2;

export class PlayerControls {
  constructor(camera, domElement, world) {
    this.camera = camera;
    this.dom = domElement;
    this.world = world;
    this.position = new THREE.Vector3(world.spawn.x, world.spawn.y, world.spawn.z);
    this.velocity = new THREE.Vector3();
    this.yaw = -0.6;
    this.pitch = -0.08;
    this.onGround = false;
    this.inWater = false;
    this.headInWater = false;
    this.enabled = false;
    this.locked = false;
    this.selected = 0;
    this.edits = [];
    this.keys = new Set();
    this.lookAt = 0;
    this.walkPhase = 0;
    this.bob = 0;
    this.sensitivity = 0.0022;
    this.onLockChange = null;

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
      this.yaw -= event.movementX * this.sensitivity;
      this.pitch -= event.movementY * this.sensitivity;
      this.pitch = Math.max(-1.54, Math.min(1.54, this.pitch));
    });
    this.dom.addEventListener('contextmenu', (event) => event.preventDefault());
    this.dom.addEventListener('mousedown', (event) => {
      if (!this.enabled) return;
      if (!this.locked) return;
      if (event.button === 0) this.queueEdit('break');
      else if (event.button === 2) this.queueEdit('place');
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

  queueEdit(type) {
    const hit = raycastBlocks(this.world, this.camera.position, this.camera.getWorldDirection(new THREE.Vector3()), PLAYER.reach);
    if (hit) this.edits.push({ type, ...hit });
  }

  /** Aim at a block without holding a button; used by the screenshot scenes. */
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

  /** Axis-aligned body sweep: move one axis, and undo if a solid block is in the way. */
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
    const x0 = Math.floor(minX);
    const x1 = Math.floor(maxX);
    const y0 = Math.floor(minY);
    const y1 = Math.floor(maxY);
    const z0 = Math.floor(minZ);
    const z1 = Math.floor(maxZ);
    for (let y = y0; y <= y1; y += 1) {
      for (let z = z0; z <= z1; z += 1) {
        for (let x = x0; x <= x1; x += 1) {
          if (!this.world.isSolid(x, y, z)) continue;
          pos[axis] -= amount;
          return true;
        }
      }
    }
    return false;
  }

  _bodyFitsAt(pos) {
    const minX = Math.floor(pos.x - HALF);
    const maxX = Math.floor(pos.x + HALF);
    const minY = Math.floor(pos.y + 0.02);
    const maxY = Math.floor(pos.y + PLAYER.height - 0.02);
    const minZ = Math.floor(pos.z - HALF);
    const maxZ = Math.floor(pos.z + HALF);
    for (let y = minY; y <= maxY; y += 1) {
      for (let z = minZ; z <= maxZ; z += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          if (this.world.isSolid(x, y, z)) return false;
        }
      }
    }
    return true;
  }

  update(dt, isWaterAt) {
    const wasY = this.position.y;
    this.inWater = isWaterAt(this.position.x, this.position.y + 0.15, this.position.z);
    this.headInWater = isWaterAt(this.position.x, this.position.y + PLAYER.eye, this.position.z);

    const forward = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const strafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = (sprint ? PLAYER.sprint : PLAYER.speed) * (this.inWater ? 0.7 : 1);
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let wishX = -sin * forward + cos * strafe;
    let wishZ = -cos * forward - sin * strafe;
    const len = Math.hypot(wishX, wishZ);
    if (len > 0) {
      wishX /= len;
      wishZ /= len;
    }
    const accel = this.onGround || this.inWater ? 14 : 5;
    this.velocity.x += (wishX * speed - this.velocity.x) * Math.min(1, accel * dt);
    this.velocity.z += (wishZ * speed - this.velocity.z) * Math.min(1, accel * dt);

    if (this.inWater) {
      this.velocity.y -= PLAYER.swimGravity * dt;
      if (this.keys.has('Space')) this.velocity.y = PLAYER.swimUp;
      this.velocity.y = Math.max(this.velocity.y, -3.4);
    } else {
      this.velocity.y -= PLAYER.gravity * dt;
      if (this.onGround && this.keys.has('Space')) {
        this.velocity.y = PLAYER.jump;
        this.onGround = false;
      }
      this.velocity.y = Math.max(this.velocity.y, -32);
    }

    const dx = this.velocity.x * dt;
    const dz = this.velocity.z * dt;
    const blockedX = this._moveAxis('x', dx);
    const blockedZ = this._moveAxis('z', dz);
    if ((blockedX || blockedZ) && this.onGround) {
      // A small step up, so a one-block seawall does not stop a walk.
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
      if (falling > 0) this.velocity.y = 0;
      if (falling < 0) this.velocity.y = 0;
    } else {
      this.onGround = false;
    }
    if (this.position.y < 1) {
      this.position.y = 1;
      this.velocity.y = 0;
    }

    // A little head bob while walking and a camera that sits in the eyes.
    const horizontal = Math.hypot(this.velocity.x, this.velocity.z);
    this.walkPhase += horizontal * dt * 1.8;
    const bobTarget = this.onGround ? Math.sin(this.walkPhase * 2) * Math.min(horizontal / 7, 1) * 0.045 : 0;
    this.bob += (bobTarget - this.bob) * Math.min(1, dt * 10);
    this.syncCamera();
    this.lookAt = wasY;
  }

  syncCamera() {
    this.camera.position.set(this.position.x, this.position.y + PLAYER.eye + this.bob, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /** Is this cell free for the block being placed (not solid, not inside the player's body)? */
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

  isAirAt(x, y, z) {
    return this.world.get(Math.floor(x), Math.floor(y), Math.floor(z)) === AIR;
  }

  get forwardKeySets() {
    return { KEY_FORWARD, KEY_BACK, KEY_LEFT, KEY_RIGHT };
  }
}
