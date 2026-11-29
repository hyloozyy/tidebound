// Deterministic screenshot stages for ?shot=<scene>&seed=N. Each one puts the real game into a pose:
// the shell house on the reef at play, the sealed room seen from inside through a glass hatch, the
// trench with its glowing vents and jellyfish, and the drowned end card. Then it paints twice and sets
// window.__shotReady.

import { AIR, GLOW_ORE, SEA_GLASS, SHELL_PLATE } from './block-registry.js';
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

export function stageShot(name, ctx) {
  const { world, air, renderer, controls, game, hud, title, api } = ctx;
  const floor = HOUSE.floor;
  const cx = HOUSE.x;
  const cz = HOUSE.z;

  if (name === 'title') {
    game.mode = 'title';
    title.showTitle();
    hud.hide();
    placeDiver(ctx, cx + 12, floor + 9, cz + 18, cx, floor + 5.6, cz + 2);
    api.game.currents = 2;
    api.game.sealedCells = air.count;
    hudState(ctx);
  } else if (name === 'cover' || name === 'play' || name === 'house') {
    game.mode = 'paused';
    title.hideAll();
    hud.show();
    // Three-quarter view from the right: the whole conch, its spiral spire against the light shafts,
    // the garden and kelp at the sides, the school crossing the shaft behind it.
    placeDiver(ctx, cx + 10.0, floor + 9.6, cz + 20.0, cx + 1.2, floor + 7.8, cz + 1);
    api.game.currents = 3;
    api.game.pearls = 7;
    api.game.currentRemaining = 26;
    api.game.air = 0.78;
    api.game.combo = { text: 'PERFECT PATCH', count: 3, bonus: 120, tone: 'gold' };
    api.game.sealedCells = air.count;
    controls.headInWater = true;
    controls.headInAir = false;
    hudState(ctx);
  } else if (name === 'air' || name === 'sealed') {
    const box = ctx.house.roomBox;
    game.mode = 'paused';
    title.hideAll();
    hud.show();
    placeDiver(ctx, box.x0 + 0.9, box.y0 + 1.7, box.z1 - 0.5, box.x1 - 0.7, box.y0 + 1.3, box.z0 + 0.6);
    api.game.currents = 4;
    api.game.pearls = 9;
    api.game.currentRemaining = 38;
    api.game.air = 1;
    api.game.sealedCells = air.count;
    api.game.message = { kicker: 'ROOM SEALED', text: `+${air.count} air cells · it is dry in here`, tone: 'good' };
    api.game.messageRemaining = 999;
    controls.headInWater = false;
    controls.headInAir = true;
    hudState(ctx);
  } else if (name === 'explore' || name === 'trench' || name === 'kelp') {
    game.mode = 'paused';
    title.hideAll();
    hud.show();
    const trenchX = 82;
    const trenchZ = 132;
    const trenchFloor = world.surfaceY(trenchX, trenchZ);
    // A small vent outcrop for the shot, so the glow stays precious on the trench floor.
    for (let i = 0; i < 2; i += 1) {
      const gx = trenchX - 3 + Math.round(Math.sin(i * 2.4) * 2);
      const gz = trenchZ - 4 + Math.round(Math.cos(i * 1.7) * 2);
      const gy = world.surfaceY(gx, gz);
      if (gy > 4) world.set(gx, gy + 1, gz, GLOW_ORE, true);
    }
    air.recompute();
    renderer.rebuildAll();
    // Hover above the trench lip so the walls, the scattered vents and a jellyfish all read at scale.
    placeDiver(ctx, trenchX + 15, trenchFloor + 11.1, trenchZ + 15, trenchX - 4, trenchFloor + 8.1, trenchZ - 8);
    api.game.currents = 5;
    api.game.pearls = 11;
    api.game.currentRemaining = 19;
    api.game.air = 0.24;
    api.game.sealedCells = air.count;
    controls.headInWater = true;
    controls.headInAir = false;
    hudState(ctx);
  } else if (name === 'lost' || name === 'gameover' || name === 'won') {
    game.mode = name === 'won' ? 'won' : 'lost';
    hud.hide();
    placeDiver(ctx, cx + 18, SEA_LEVEL - 8, cz + 24, cx, floor + 6, cz);
    api.game.pearls = name === 'won' ? 16 : 11;
    api.game.currents = name === 'won' ? 8 : 6;
    api.game.sealedCells = air.count;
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
    air: api.game.air,
    headInWater: controls.headInWater,
  });
  if (ctx.particles) {
    // Warm the particle system up so the chimney, vents and breath already have bubbles in the air.
    const eye = { x: controls.position.x, y: controls.position.y + PLAYER.eye, z: controls.position.z, headInWater: controls.headInWater };
    for (let i = 0; i < 160; i += 1) ctx.particles.update(1 / 30, 2 + i / 30, renderer.camera, eye);
  }
  renderer.setHighlight(null, null);
  renderer.setCracks([]);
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
