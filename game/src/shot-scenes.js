// Deterministic stages for the posters, chosen with ?shot=<scene>&seed=N. Each one puts the real game
// into a pose rather than faking a picture: the cover over the conch house, the sealed room seen from
// inside, the current cracking the shell, a drift above the trench, the drowned card and the title.
// It paints a few frames and only then sets window.__shotReady.

import { BLOCKS, AIR as EMPTY, GLOW_ORE } from './block-registry.js';
import { HOUSE, PLAYER, SEA_LEVEL } from './config.js';

/** Stand the diver at an eye position and look at a target, with the body settled. */
function placeDiver(ctx, eyeX, eyeY, eyeZ, lookX, lookY, lookZ) {
  const { controls } = ctx;
  controls.position.set(eyeX, eyeY - PLAYER.eye, eyeZ);

  const dx = lookX - eyeX;
  const dy = lookY - eyeY;
  const dz = lookZ - eyeZ;
  const length = Math.hypot(dx, dy, dz) || 1;

  controls.yaw = Math.atan2(-dx / length, -dz / length);
  controls.pitch = Math.asin(Math.max(-1, Math.min(1, dy / length)));
  controls.velocity.set(0, 0, 0);
  controls.syncCamera();
}

function hudState(ctx) {
  ctx.hud.update(ctx.api.hudState());
}

/** The dive log's totals for a poster: these are display counters, not rules. */
function poseLog(ctx, mined, placed, distance, seconds) {
  const { game } = ctx;
  game.blocksMined = mined;
  game.blocksPlaced = placed;
  game.distance = distance;
  game.elapsed = seconds;
}

/** A couple of earlier toasts under the live one, so the stack reads as a session in progress. */
function poseToasts(ctx, entries) {
  for (const [kicker, text, tone] of entries) ctx.hud.toast(kicker, text, tone, true);
}

/** Break the outside of the shell and let a little water in, without flooding the room behind it. */
function crackTheShell(ctx, wanted) {
  const { world, game, house } = ctx;
  const portholeZ = house.portholes?.[0]?.z ?? house.roomBox.z1 + 4;
  const outerZ = Math.round(portholeZ - 0.6);
  const middleX = Math.round(house.roomBox.x0 + (house.roomBox.x1 - house.roomBox.x0) / 2);
  const leaks = [];

  for (let y = house.roomBox.y0 + 1; y <= house.roomBox.y1 + 1 && leaks.length < wanted; y += 1) {
    for (let dx = -6; dx <= 6 && leaks.length < wanted; dx += 1) {
      const x = middleX + dx;
      const id = world.get(x, y, outerZ);
      if (id === EMPTY || !BLOCKS[id]?.solid) continue;

      const stage = 2 + (leaks.length % 2);
      game.cracks.set(`${x},${y},${outerZ}`, { x, y, z: outerZ, stage });
      leaks.push({ x, y, z: outerZ });
    }
  }

  ctx.api.refreshCracks();
  return leaks;
}

export function stageShot(name, ctx) {
  const { world, air, renderer, controls, game, hud, title, house } = ctx;

  const floor = HOUSE.floor;
  const cx = HOUSE.x;
  const cz = HOUSE.z;
  const box = house.roomBox;

  if (name === 'title') {
    game.mode = 'title';
    title.showTitle();
    hud.hide();
    // Low three-quarter angle: the lit shell behind the wordmark, light shafts from the left.
    placeDiver(ctx, cx + 3.0, floor + 9.0, cz + 27.0, cx, floor + 6.2, cz + 0.5);
    game.currents = 2;
    game.sealedCells = air.count;
    hudState(ctx);
  } else if (name === 'cover' || name === 'play' || name === 'house') {
    game.mode = 'paused';
    title.hideAll();
    hud.show();
    // Low and tipped up: the house fills half the frame while the school sweeps across its front.
    placeDiver(ctx, cx + 8.5, floor + 4.6, cz + 22.0, cx - 0.5, floor + 8.8, cz + 1.5);
    game.currents = 3;
    game.pearls = 7;
    game.currentRemaining = 26;
    game.air = 0.78;
    poseLog(ctx, 132, 48, 412, 538);
    game.combo = { text: 'PERFECT PATCH', count: 3, bonus: 120, tone: 'gold' };
    game.message = {
      kicker: '+1 PEARL',
      text: 'Giant clam opened · reef pocket raided',
      tone: 'good',
    };
    game.messageRemaining = 999;
    game.sealedCells = air.count;
    controls.headInWater = true;
    controls.headInAir = false;
    poseToasts(ctx, [
      ['DEEP CURRENT', 'Survived round 3 · +100 score', 'good'],
      ['SHELL HOUSE', 'All four walls above 92% · holding', 'normal'],
    ]);
    hudState(ctx);
  } else if (name === 'air' || name === 'sealed') {
    game.mode = 'paused';
    title.hideAll();
    hud.show();
    // The dry room from the back wall looking at the door: sponge bed right, shelf left, lantern
    // overhead, rug underfoot, sea through the porthole. A wide lens fits all of it.
    renderer.camera.fov = 100;
    renderer.camera.updateProjectionMatrix();
    placeDiver(
      ctx,
      box.x0 + 4.9, box.y0 + 1.55, box.z0 + 0.4,
      box.x0 + 4.6, box.y0 + 1.65, box.z1 + 1.2,
    );
    controls.headInWater = false;
    controls.headInAir = true;
    game.currents = 4;
    game.pearls = 9;
    game.currentRemaining = 38;
    game.air = 0.92;
    poseLog(ctx, 168, 64, 529, 712);
    game.sealedCells = air.count;
    game.message = {
      kicker: 'ROOM SEALED',
      text: `+${air.count} air cells · it is dry in here`,
      tone: 'good',
    };
    game.messageRemaining = 999;
    poseToasts(ctx, [
      ['SHELL PLATE', 'Four walls patched · 64 placed', 'normal'],
      ['PEARL', 'A pearl in a giant clam · +50', 'good'],
    ]);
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
    poseLog(ctx, 204, 71, 684, 846);
    game.sealedCells = air.count;
    game.message = {
      kicker: 'DEEP CURRENT!',
      text: 'The shell is cracking · patch the leaks',
      tone: 'bad',
    };
    game.messageRemaining = 999;
    poseToasts(ctx, [
      ['LOW BREATH', 'Air below 20% · find a vent', 'bad'],
      ['CRACK', 'North wall down to 0% integrity', 'bad'],
    ]);
    controls.headInWater = true;
    controls.headInAir = false;
    hudState(ctx);
  } else if (name === 'coral' || name === 'reef') {
    game.mode = 'paused';
    title.hideAll();
    hud.show();

    // Low over the reef apron, away from the house: coral heads, fans and the school in the light.
    const kx = cx - 17;
    const kz = cz + 12;
    const kfloor = world.surfaceY(kx, kz);
    placeDiver(
      ctx,
      kx, kfloor + 5.6, kz + 9.0,
      kx - 1.5, kfloor + 5.4, kz - 10.0,
    );
    game.currents = 4;
    game.pearls = 13;
    game.currentRemaining = 21;
    game.air = 0.63;
    poseLog(ctx, 289, 76, 1104, 1187);
    game.sealedCells = air.count;
    game.message = {
      kicker: 'CORAL GARDEN',
      text: 'Brain coral in bloom · the school drifts home',
      tone: 'good',
    };
    game.messageRemaining = 999;
    poseToasts(ctx, [
      ['DEEP CURRENT', 'Survived round 4 · +100 score', 'good'],
      ['PEARL', 'A pearl in a giant clam · +50', 'good'],
    ]);
    controls.headInWater = true;
    controls.headInAir = false;
    hudState(ctx);
  } else if (name === 'explore' || name === 'trench') {
    game.mode = 'paused';
    title.hideAll();
    hud.show();

    // Drop a pair of glow-ore lamps on the trench floor so the shot has something to read.
    const trenchX = 82;
    const trenchZ = 132;
    const trenchFloor = world.surfaceY(trenchX, trenchZ);
    for (let lamp = 0; lamp < 2; lamp += 1) {
      const gx = trenchX - 3 + Math.round(Math.sin(lamp * 2.4) * 2);
      const gz = trenchZ - 4 + Math.round(Math.cos(lamp * 1.7) * 2);
      const gy = world.surfaceY(gx, gz);
      if (gy > 4) world.set(gx, gy + 1, gz, GLOW_ORE, true);
    }
    air.recompute();
    renderer.rebuildAll();

    placeDiver(
      ctx,
      trenchX + 15, trenchFloor + 10.4, trenchZ + 15,
      trenchX + 7, trenchFloor + 7.6, trenchZ + 3,
    );
    game.currents = 5;
    game.pearls = 11;
    game.currentRemaining = 19;
    game.air = 0.24;
    poseLog(ctx, 246, 58, 913, 1024);
    game.sealedCells = air.count;
    game.message = {
      kicker: 'GLOW ORE',
      text: 'Trench floor lit · two veins in reach',
      tone: 'gold',
    };
    game.messageRemaining = 999;
    poseToasts(ctx, [
      ['PEARL', 'A pearl in a giant clam · +50', 'good'],
      ['KELP BED', 'Two kelp strands cut · +20 score', 'normal'],
    ]);
    controls.headInWater = true;
    controls.headInAir = false;
    hudState(ctx);
  } else if (name === 'lost' || name === 'gameover' || name === 'won') {
    const won = name === 'won';
    game.mode = won ? 'won' : 'lost';
    hud.hide();
    placeDiver(ctx, cx + 18, SEA_LEVEL - 8, cz + 24, cx, floor + 6, cz);
    game.pearls = won ? 16 : 11;
    game.currents = won ? 8 : 6;
    game.sealedCells = air.count;
    title.showEnd(won ? 'won' : 'lost', {
      score: won ? 4620 : 3180,
      currents: won ? 8 : 6,
      pearls: won ? 16 : 11,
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
    // Run the bubbles forward so the chimney, the vents, the leaks and the breath already rise.
    const eye = {
      x: controls.position.x,
      y: controls.position.y + PLAYER.eye,
      z: controls.position.z,
      headInWater: controls.headInWater,
    };
    for (let tick = 0; tick < 160; tick += 1) {
      ctx.particles.update(1 / 30, 2 + tick / 30, renderer.camera, eye);
    }
  }

  renderer.setHighlight(null, null);
  renderer.setCracks(game.cracks.size > 0 ? [...game.cracks.values()] : []);
  renderer.updateDirtyChunks();
  renderer.render(2);

  // Three paints, so shaders, textures and the UI all settle before the capture.
  requestAnimationFrame(() => {
    renderer.render(2.1);
    requestAnimationFrame(() => {
      renderer.render(2.2);
      window.__shotReady = true;
    });
  });
}
