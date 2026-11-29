// Deterministic screenshot stages for ?shot=<scene>&seed=N. Each one puts the real game into a pose:
// the hero shot of the conch house, the dry sealed room from the inside, a deep current cracking
// the shell, the drift over the trench with its vents and jellyfish, the drowned end card, and the
// title screen. Then it paints twice and sets window.__shotReady.

import { BLOCKS, AIR as AIR_BLOCK, GLOW_ORE } from './block-registry.js';
import { HOUSE, PLAYER, SEA_LEVEL } from './config.js';

function placeDiver(ctx, eyeX, eyeY, eyeZ, tx, ty, tz) {
  const { controls } = ctx;
  controls.position.set(eyeX, eyeY - PLAYER.eye, eyeZ);
  const dir = { x: tx - eyeX, y: ty - eyeY, z: tz - eyeZ };
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  controls.yaw = Math.atan2(-dir.x / len, -dir.z / len);
  controls.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y / len)));
  controls.velocity.set(0, 0, 0);
  controls.syncCamera();
}

function hudState(ctx) {
  ctx.hud.update(ctx.api.hudState());
}

/** Crack the exposed shell and stream a little water out of it, without flooding the sealed room. */
function crackTheShell(ctx, count) {
  const { world, game, house } = ctx;
  const outerZ = Math.round((house.portholes?.[0]?.z ?? house.roomBox.z1 + 4) - 0.6);
  const leaks = [];
  for (let y = house.roomBox.y0 + 1; y <= house.roomBox.y1 + 1 && leaks.length < count; y += 1) {
    for (let dx = -6; dx <= 6 && leaks.length < count; dx += 1) {
      const x = Math.round(house.roomBox.x0 + (house.roomBox.x1 - house.roomBox.x0) / 2) + dx;
      const id = world.get(x, y, outerZ);
      if (id === AIR_BLOCK || !BLOCKS[id]?.solid) continue;
      const stage = 2 + (leaks.length % 2);
      game.cracks.set(`${x},${y},${outerZ}`, { x, y, z: outerZ, stage });
      leaks.push({ x, y, z: outerZ });
    }
  }
  ctx.api.refreshCracks();
  return leaks;
}

export function stageShot(name, ctx) {
  const { world, air, renderer, controls, game, hud, title, api, house } = ctx;
  const floor = HOUSE.floor;
  const cx = HOUSE.x;
  const cz = HOUSE.z;
  const box = house.roomBox;

  if (name === 'title') {
    game.mode = 'title';
    title.showTitle();
    hud.hide();
    // A low three-quarter view, the lit shell behind the wordmark and light shafts from the left.
    placeDiver(ctx, cx + 3.0, floor + 9.0, cz + 27.0, cx, floor + 6.2, cz + 0.5);
    game.currents = 2;
    game.sealedCells = air.count;
    hudState(ctx);
  } else if (name === 'cover' || name === 'play' || name === 'house') {
    game.mode = 'paused';
    title.hideAll();
    hud.show();
    // Low and slightly upward: the conch house fills half the frame, the light shafts break from the
    // upper left and the school sweeps across its front.
    placeDiver(ctx, cx + 8.5, floor + 4.6, cz + 22.0, cx - 0.5, floor + 8.8, cz + 1.5);
    game.currents = 3;
    game.pearls = 7;
    game.currentRemaining = 26;
    game.air = 0.78;
    game.combo = { text: 'PERFECT PATCH', count: 3, bonus: 120, tone: 'gold' };
    game.sealedCells = air.count;
    controls.headInWater = true;
    controls.headInAir = false;
    hudState(ctx);
  } else if (name === 'air' || name === 'sealed') {
    game.mode = 'paused';
    title.hideAll();
    hud.show();
    // Inside the sealed room, against the back wall looking at the door: the sponge bed on the right,
    // the driftwood shelf on the left, the lantern overhead, the rug underfoot and the blue sea
    // through the front-wall porthole. A wide lens fits the whole dry room.
    renderer.camera.fov = 100;
    renderer.camera.updateProjectionMatrix();
    placeDiver(ctx, box.x0 + 4.9, box.y0 + 1.55, box.z0 + 0.4, box.x0 + 4.6, box.y0 + 1.65, box.z1 + 1.2);
    controls.headInWater = false;
    controls.headInAir = true;
    game.currents = 4;
    game.pearls = 9;
    game.currentRemaining = 38;
    game.air = 0.92;
    game.sealedCells = air.count;
    game.message = { kicker: 'ROOM SEALED', text: `+${air.count} air cells · it is dry in here`, tone: 'good' };
    game.messageRemaining = 999;
    hudState(ctx);
  } else if (name === 'danger' || name === 'current') {
    game.mode = 'paused';
    title.hideAll();
    hud.show();
    const leaks = crackTheShell(ctx, 11);
    for (const leak of leaks.slice(0, 4)) {
      ctx.particles?.bubbleStream(leak.x + 0.5, leak.y + 0.6, leak.z + 0.7, 5);
    }
    placeDiver(ctx, cx + 7.4, floor + 5.4, cz + 16.5, cx - 1.0, floor + 7.2, cz + 4.2);
    game.currents = 5;
    game.pearls = 9;
    game.currentRemaining = 3;
    game.air = 0.19;
    game.sealedCells = air.count;
    game.message = { kicker: 'DEEP CURRENT!', text: 'The shell is cracking · patch the leaks', tone: 'bad' };
    game.messageRemaining = 999;
    controls.headInWater = true;
    controls.headInAir = false;
    hudState(ctx);
  } else if (name === 'explore' || name === 'trench' || name === 'kelp') {
    game.mode = 'paused';
    title.hideAll();
    hud.show();
    const trenchX = 82;
    const trenchZ = 132;
    const trenchFloor = world.surfaceY(trenchX, trenchZ);
    for (let i = 0; i < 2; i += 1) {
      const gx = trenchX - 3 + Math.round(Math.sin(i * 2.4) * 2);
      const gz = trenchZ - 4 + Math.round(Math.cos(i * 1.7) * 2);
      const gy = world.surfaceY(gx, gz);
      if (gy > 4) world.set(gx, gy + 1, gz, GLOW_ORE, true);
    }
    air.recompute();
    renderer.rebuildAll();
    placeDiver(ctx, trenchX + 15, trenchFloor + 11.1, trenchZ + 15, trenchX - 4, trenchFloor + 8.1, trenchZ - 8);
    game.currents = 5;
    game.pearls = 11;
    game.currentRemaining = 19;
    game.air = 0.24;
    game.sealedCells = air.count;
    controls.headInWater = true;
    controls.headInAir = false;
    hudState(ctx);
  } else if (name === 'lost' || name === 'gameover' || name === 'won') {
    game.mode = name === 'won' ? 'won' : 'lost';
    hud.hide();
    placeDiver(ctx, cx + 18, SEA_LEVEL - 8, cz + 24, cx, floor + 6, cz);
    game.pearls = name === 'won' ? 16 : 11;
    game.currents = name === 'won' ? 8 : 6;
    game.sealedCells = air.count;
    title.showEnd(name === 'won' ? 'won' : 'lost', {
      score: name === 'won' ? 4620 : 3180,
      currents: name === 'won' ? 8 : 6,
      pearls: name === 'won' ? 16 : 11,
      sealed: air.count,
    });
  }

  renderer.updateAtmosphere(0, 0.016, {
    headInAir: controls.headInAir,
    eyeY: controls.position.y + PLAYER.eye,
    air: game.air,
    headInWater: controls.headInWater,
  });
  if (ctx.particles) {
    // Warm the particle system up so the chimney, vents, leaks and breath already have bubbles rising.
    const eye = { x: controls.position.x, y: controls.position.y + PLAYER.eye, z: controls.position.z, headInWater: controls.headInWater };
    for (let i = 0; i < 160; i += 1) ctx.particles.update(1 / 30, 2 + i / 30, renderer.camera, eye);
  }
  renderer.setHighlight(null, null);
  renderer.setCracks(game.cracks.size > 0 ? [...game.cracks.values()] : []);
  renderer.updateDirtyChunks();
  renderer.render(2);
  requestAnimationFrame(() => {
    renderer.render(2.1);
    requestAnimationFrame(() => {
      renderer.render(2.2);
      window.__shotReady = true;
    });
  });
}
