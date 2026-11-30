// The run and its rules. Breathable air exists only inside rooms the sea cannot enter; a deep current
// returns every two minutes and cracks the outside of whatever the diver built; pearls and treasure are
// the reason to leave home. Survive eight currents and the deep accepts you; run out of breath and it
// takes you.

import { AIR, BLOCKS, CLAM, CHEST, SHELL_PLATE, STARTING_BLOCKS } from './block-registry.js';
import {
  AIR as AIR_TUNING,
  CURRENT_SECONDS,
  HOUSE,
  PLAYER,
  SCORE,
  SEA_LEVEL,
  WIN_CURRENTS,
} from './config.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_LOST = 'lost';
export const MODE_WON = 'won';

// The dust a broken block throws, by block id.
const BLOCK_DUST = {
  1: [0.82, 0.74, 0.55],
  2: [0.82, 0.74, 0.55],
  3: [0.55, 0.52, 0.46],
  4: [0.24, 0.27, 0.31],
  5: [0.3, 0.4, 0.3],
  6: [0.68, 0.42, 0.44],
  7: [0.76, 0.6, 0.4],
  8: [0.6, 0.85, 0.85],
  9: [0.9, 0.8, 0.72],
  10: [0.78, 0.72, 0.76],
  11: [0.55, 0.4, 0.26],
  12: [0.32, 0.5, 0.28],
  13: [0.75, 0.5, 0.25],
  14: [0.3, 0.85, 0.75],
  15: [0.95, 0.75, 0.4],
  16: [0.85, 0.82, 0.72],
  17: [0.7, 0.45, 0.55],
  18: [0.5, 0.36, 0.2],
};

const BEST_KEY = 'tidebound-deep-best';

export function createGame({
  world,
  air,
  renderer,
  controls,
  audio,
  hud,
  title,
  particles,
  vents,
  clams,
  house,
  wreck,
  eel,
  seed,
}) {
  const game = {
    mode: MODE_TITLE,
    currents: 0,
    currentRemaining: CURRENT_SECONDS,
    air: 1,
    pearls: 0,
    treasures: 0,
    sealedCells: air.count,
    elapsed: 0,
    inventory: new Map(STARTING_BLOCKS),
    message: null,
    messageRemaining: 0,
    cracks: new Map(),
    mining: null,
    warningCooldown: 0,
    eelCooldown: 0,
    ventGlow: 0,
    lastSecond: -1,
    best: 0,
    flash: 0,
    vibration: 0,
    reachedWreck: false,
    combo: null,
    comboRemaining: 0,
    patchStreak: 0,
    // Counters for the dive log only: they never feed back into the rules.
    blocksMined: 0,
    blocksPlaced: 0,
    distance: 0,
  };

  try {
    game.best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    game.best = 0;
  }

  /** Sealed air, pearls and survived currents, at the values from the config. */
  function score() {
    const airPoints = game.sealedCells * SCORE.airCell;
    const pearlPoints = game.pearls * SCORE.pearl;
    const currentPoints = game.currents * SCORE.current;
    return airPoints + pearlPoints + currentPoints;
  }

  function say(kicker, text, seconds = 3.6, tone = 'normal') {
    game.message = { kicker, text, tone };
    game.messageRemaining = seconds;
  }

  function addBlock(id, count = 1) {
    game.inventory.set(id, (game.inventory.get(id) ?? 0) + count);
  }

  function takeBlock(id) {
    const have = game.inventory.get(id) ?? 0;
    if (have <= 0) return false;
    game.inventory.set(id, have - 1);
    return true;
  }

  function crackKey(x, y, z) {
    return `${x},${y},${z}`;
  }

  /** Redraw the crack decals: the house's damage, plus the block currently under the pick. */
  function refreshCracks() {
    const list = [...game.cracks.values()];

    if (game.mining && game.mining.progress > 0.08) {
      const b = game.mining.block;
      const stage = Math.max(1, Math.min(3, Math.ceil(game.mining.progress * 3)));
      list.push({ x: b.x, y: b.y, z: b.z, stage });
    }

    renderer.setCracks(list);
  }

  /** Re-run the flood and report what changed: a room filling with air, or a room flooding. */
  function recomputeAir() {
    const before = game.sealedCells;
    air.recompute();
    game.sealedCells = air.count;

    const delta = air.count - before;
    if (delta > 0) {
      say('ROOM SEALED', `+${delta} air cells · it is dry in here`, 4.2, 'good');
      audio.sealed();
      game.patchStreak = Math.min(9, game.patchStreak + 1);
      game.combo = game.patchStreak >= 2
        ? { text: 'PERFECT PATCH', count: game.patchStreak, bonus: delta * SCORE.airCell, tone: 'gold' }
        : { text: 'SEALED!', count: 1, bonus: delta * SCORE.airCell, tone: 'gold' };
      game.comboRemaining = 3.6;
    } else if (delta < 0) {
      game.patchStreak = 0;
      say('THE SEA IS IN', `${Math.abs(delta)} air cells lost to the water`, 4.2, 'bad');
      audio.flood();
    }

    return delta;
  }

  function dustOf(id) {
    return BLOCK_DUST[id] ?? [0.7, 0.7, 0.65];
  }

  function applyEdit(edit) {
    if (edit.type === 'break') {
      const { x, y, z } = edit.block;
      const id = world.get(x, y, z);
      if (id === AIR) return;

      const block = BLOCKS[id];
      world.set(x, y, z, AIR, true);
      game.blocksMined += 1;
      game.cracks.delete(crackKey(x, y, z));
      particles.puff(x + 0.5, y + 0.5, z + 0.5, dustOf(id), 14);

      if (block.collect === 'pearl') {
        game.pearls += 1;
        audio.pearl();
        say('PEARL', `A pearl in a giant clam · +${SCORE.pearl}`, 2.8, 'good');
      } else if (block.collect === 'treasure') {
        game.pearls += 3;
        game.treasures += 1;
        audio.treasure();
        say('SUNKEN TREASURE', '+3 pearls · the wreck keeps its promise', 3.6, 'good');
      } else if (id !== CLAM && id !== CHEST) {
        addBlock(id, 1);
        audio.breakBlock(id);
      }

      recomputeAir();
      refreshCracks();
      return;
    }

    // Placing: the new block goes into the cell the aimed face points at.
    const { x, y, z } = edit.block;
    const nx = x + edit.normal.x;
    const ny = y + edit.normal.y;
    const nz = z + edit.normal.z;
    const id = controls.blockId;

    if (!controls.canPlaceAt(nx, ny, nz)) return;
    if (!takeBlock(id)) {
      say('EMPTY POCKETS', 'Break some of this material first', 2.2, 'bad');
      return;
    }

    world.set(nx, ny, nz, id, true);
    game.blocksPlaced += 1;
    game.cracks.delete(crackKey(nx, ny, nz));
    audio.placeBlock(id);
    particles.puff(nx + 0.5, ny + 0.5, nz + 0.5, dustOf(id), 5);
    recomputeAir();
    refreshCracks();
  }

  /** One deep current: pick the exposed skin of the home and crack or break it, weakest first. */
  function applyCurrent() {
    game.currents += 1;
    game.currentRemaining = CURRENT_SECONDS;
    audio.current();
    game.vibration = 1;

    const candidates = [];
    const cx = HOUSE.x;
    const cz = HOUSE.z;
    const floor = HOUSE.floor;

    // The shell house's exposed skin: any solid block with rock on every side is never touched.
    for (let z = cz - 10; z <= cz + 20; z += 1) {
      for (let x = cx - 14; x <= cx + 14; x += 1) {
        for (let y = floor - 2; y <= floor + 16; y += 1) {
          const id = world.get(x, y, z);
          if (id === AIR || !BLOCKS[id].solid) continue;

          const buried = world.isOpaque(x + 1, y, z) && world.isOpaque(x - 1, y, z)
            && world.isOpaque(x, y + 1, z) && world.isOpaque(x, y - 1, z)
            && world.isOpaque(x, y, z + 1) && world.isOpaque(x, y, z - 1);
          if (buried) continue;

          const wet = air.isWater(x + 1, y, z) || air.isWater(x - 1, y, z)
            || air.isWater(x, y + 1, z) || air.isWater(x, y - 1, z)
            || air.isWater(x, y, z + 1) || air.isWater(x, y, z - 1);
          if (!wet) continue;

          candidates.push({ x, y, z, strength: BLOCKS[id].strength, id });
        }
      }
    }

    // Everything the diver has built or broken is fair game too.
    for (const at of world.edits) {
      const x = at % world.sizeX;
      const rest = Math.floor(at / world.sizeX);
      const z = rest % world.sizeZ;
      const y = Math.floor(rest / world.sizeZ);
      const id = world.get(x, y, z);
      if (id === AIR) continue;
      candidates.push({ x, y, z, strength: BLOCKS[id].strength, id });
    }

    // Weak blocks first, with a jitter so the current is never entirely predictable.
    candidates.sort((a, b) => a.strength - b.strength + (Math.random() - 0.5) * 1.8);

    const hits = Math.min(candidates.length, 7 + game.currents * 2);
    let broken = 0;

    for (let i = 0; i < hits; i += 1) {
      const spot = candidates[i];
      const key = crackKey(spot.x, spot.y, spot.z);
      const existing = game.cracks.get(key);
      const stage = (existing?.stage ?? 0) + 1;

      if (stage > spot.strength) {
        world.set(spot.x, spot.y, spot.z, AIR, true);
        game.cracks.delete(key);
        particles.puff(spot.x + 0.5, spot.y + 0.5, spot.z + 0.5, dustOf(spot.id), 18);
        broken += 1;
      } else {
        game.cracks.set(key, { x: spot.x, y: spot.y, z: spot.z, stage });
      }
    }

    if (broken > 0) {
      const before = game.sealedCells;
      recomputeAir();
      if (air.count < before) {
        say('WALL CRACKED', 'Your room is flooding — patch the shell!', 4.6, 'bad');
      } else {
        say('WALL CRACKED', `${broken} blocks gave way to the current`, 3.6, 'bad');
      }
    } else {
      say('DEEP CURRENT', 'Something on the shell is cracking. Patch it before the next one.', 4.4, 'bad');
    }

    refreshCracks();
    if (game.currents >= WIN_CURRENTS) finish(true);
  }

  function finish(won) {
    if (game.mode !== MODE_PLAY) return;

    game.mode = won ? MODE_WON : MODE_LOST;
    controls.enabled = false;
    if (document.pointerLockElement) document.exitPointerLock();

    if (won) audio.win();
    else audio.lose();

    const finalScore = score();
    if (finalScore > game.best) {
      game.best = finalScore;
      try {
        window.localStorage.setItem(BEST_KEY, String(finalScore));
      } catch {
        // The storage is blocked; this visit still counts.
      }
    }

    title.showEnd(won ? 'won' : 'lost', {
      score: finalScore,
      currents: game.currents,
      pearls: game.pearls,
      sealed: game.sealedCells,
    });
    hud.hide();
  }

  function start() {
    audio.ensure();
    game.mode = MODE_PLAY;
    controls.enabled = true;
    game.air = 1;
    game.currentRemaining = CURRENT_SECONDS;
    hud.show();
    title.hideAll();
    say(
      'THE REEF IS YOURS',
      'Break the driftwood hatch, seal it behind you: the room fills with air.',
      5.2,
      'normal',
    );
    controls.dom.requestPointerLock?.();
  }

  function pause() {
    if (game.mode !== MODE_PLAY) return;
    game.mode = MODE_PAUSED;
    controls.enabled = false;
    hud.hide();
    title.showPause();
  }

  function resume() {
    if (game.mode !== MODE_PAUSED) return;
    game.mode = MODE_PLAY;
    controls.enabled = true;
    title.hideAll();
    hud.show();
    controls.dom.requestPointerLock?.();
  }

  const ventList = vents ?? [];
  // Last eye position, for the swim distance the dive log keeps.
  let trackX = null;
  let trackY = 0;
  let trackZ = 0;

  function update(dt) {
    if (game.mode !== MODE_PLAY) return;

    game.elapsed += dt;
    controls.update(dt, (x, y, z) => air.isWater(x, y, z), (x, y, z) => air.isAir(x, y, z));

    if (trackX === null) {
      trackX = controls.position.x;
      trackY = controls.position.y;
      trackZ = controls.position.z;
    } else {
      game.distance += Math.hypot(
        controls.position.x - trackX,
        controls.position.y - trackY,
        controls.position.z - trackZ,
      );
      trackX = controls.position.x;
      trackY = controls.position.y;
      trackZ = controls.position.z;
    }

    for (const edit of controls.consumeEdits()) applyEdit(edit);
    game.mining = controls.updateMining(dt);
    if (game.mining) refreshCracks();

    // A vent refills breath while the diver is close to its column.
    let nearVent = false;
    for (const vent of ventList) {
      const near = Math.hypot(vent.x - controls.position.x, vent.z - controls.position.z) < AIR_TUNING.ventRadius
        && Math.abs(vent.y - controls.position.y) < 12;
      if (near) {
        nearVent = true;
        break;
      }
    }
    if (nearVent) game.air = Math.min(1, game.air + AIR_TUNING.ventRefill * dt);
    game.ventGlow = nearVent
      ? Math.min(1, game.ventGlow + dt * 3)
      : Math.max(0, game.ventGlow - dt * 2);

    // Breath: draining under water, refilling in dry air.
    const head = controls.headInWater;
    if (head) game.air = Math.max(0, game.air - dt / AIR_TUNING.seconds);
    else game.air = Math.min(1, game.air + dt / AIR_TUNING.refill);

    audio.setUnderwater(head);
    if (head && !game.wasHead) audio.splash();
    game.wasHead = head;

    game.warningCooldown = Math.max(0, game.warningCooldown - dt);
    if (head && game.air < 0.35 && game.warningCooldown <= 0) {
      audio.heartbeat();
      game.warningCooldown = 1.15;
    }

    if (game.air <= 0) {
      finish(false);
      return;
    }

    // The eel patrols the trench and bites anyone who comes too close.
    game.eelCooldown = Math.max(0, game.eelCooldown - dt);
    if (eel?.head && game.eelCooldown <= 0) {
      const reach = Math.hypot(
        eel.head.x - controls.position.x,
        eel.head.y - controls.position.y,
        eel.head.z - controls.position.z,
      );
      if (reach < 2.4) {
        game.air = Math.max(0, game.air - 0.2);
        game.eelCooldown = 4.5;
        game.vibration = Math.max(game.vibration, 0.8);
        audio.eelBite();
        say('THE EEL BITES', 'Air −20% — get out of the trench', 3.2, 'bad');
      }
    }

    // Closing on the wreck counts as finding it.
    if (!game.reachedWreck && wreck) {
      const awayWreck = Math.hypot(wreck.x - controls.position.x, wreck.z - controls.position.z);
      if (awayWreck < 14) {
        game.reachedWreck = true;
        say('THE WRECK', 'You found the drowned ship · the chests are yours to break', 4.4, 'good');
      }
    }

    // The current's clock, with two warnings as it closes.
    game.currentRemaining -= dt;
    const second = Math.ceil(game.currentRemaining);
    if (second !== game.lastSecond) {
      game.lastSecond = second;
      if (second === 10) say('THE WATER STIRS', 'Deep current in ten seconds', 2.6, 'bad');
      if (second === 3) audio.warning();
    }
    if (game.currentRemaining <= 0) {
      applyCurrent();
      if (game.mode !== MODE_PLAY) return;
    }

    game.vibration = Math.max(0, game.vibration - dt * 0.8);
    if (game.comboRemaining > 0) {
      game.comboRemaining -= dt;
      if (game.comboRemaining <= 0) game.combo = null;
    }
    if (game.messageRemaining > 0) {
      game.messageRemaining -= dt;
      if (game.messageRemaining <= 0) game.message = null;
    }
  }

  function heading() {
    let deg = ((-controls.yaw * 180) / Math.PI) % 360;
    if (deg < 0) deg += 360;
    return deg;
  }

  const ventPoints = ventList.map((vent) => ({ x: vent.x, z: vent.z }));
  const clamPoints = (clams ?? []).slice(0, 60).map((clam) => ({ x: clam.x, z: clam.z }));
  const SIDE_NAMES = { n: 'north', e: 'east', s: 'south', w: 'west' };

  /** Count the open cracks on each of the house's four sides. */
  function crackSides() {
    const sides = { n: 0, e: 0, s: 0, w: 0 };
    for (const crack of game.cracks.values()) {
      const dx = crack.x - house.x;
      const dz = crack.z - house.z;
      if (Math.abs(dx) >= Math.abs(dz)) sides[dx >= 0 ? 'e' : 'w'] += 1;
      else sides[dz >= 0 ? 's' : 'n'] += 1;
    }
    return sides;
  }

  function nearestVent() {
    let best = null;
    for (const vent of ventList) {
      const d = Math.hypot(vent.x - controls.position.x, vent.z - controls.position.z);
      if (!best || d < best.d) best = { d, vent };
    }
    return best;
  }

  function bearingWord(dx, dz) {
    const names = [
      'north', 'north-east', 'east', 'south-east',
      'south', 'south-west', 'west', 'north-west',
    ];
    const angle = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
    return names[Math.round(angle / 45) % 8];
  }

  function objectives() {
    const AIR_GOAL = 95;
    return [
      {
        id: 'seal',
        label: `Seal the shell house (${AIR_GOAL} air)`,
        progress: `${Math.min(game.sealedCells, AIR_GOAL)}/${AIR_GOAL}`,
        done: game.sealedCells >= AIR_GOAL,
        bonus: 200,
      },
      {
        id: 'pearls',
        label: 'Collect 10 pearls',
        progress: `${Math.min(game.pearls, 10)}/10`,
        done: game.pearls >= 10,
        bonus: 150,
      },
      {
        id: 'patch',
        label: 'Patch every crack before the current',
        progress: game.cracks.size > 0 ? `${game.cracks.size} open` : 'clear',
        done: game.cracks.size === 0,
        bonus: 300,
      },
      {
        id: 'wreck',
        label: 'Reach the wreck',
        progress: game.reachedWreck ? 'found' : '·',
        done: game.reachedWreck,
        bonus: 250,
      },
    ];
  }

  /** What Captain Barnacle says next, worst problem first. */
  function radioAdvice() {
    if (game.cracks.size > 0) {
      return 'The current cracked us. Patch that wall before the sea drinks the room.';
    }
    if (game.air < 0.35) {
      const near = nearestVent();
      if (near) {
        const headingText = bearingWord(near.vent.x - controls.position.x, near.vent.z - controls.position.z);
        return `Breath is thin, diver. The nearest vent is ${Math.round(near.d)} m ${headingText}.`;
      }
      return 'Breath is thin. Find a sealed room or a vent, and do it fast.';
    }
    if (game.currentRemaining < 20) {
      return `Current in ${Math.ceil(game.currentRemaining)} s! Get inside and seal the door behind you.`;
    }
    if (game.pearls < 10) {
      return 'Clams hide in the reef pockets and under the wreck shelf. Ten pearls makes a dive.';
    }
    if (game.sealedCells < 95) {
      return 'Shell plates make the tightest wall. Close every gap and the room fills with air.';
    }
    return 'That shell house is holding. Keep the shell stocked and we both see the next current.';
  }

  function decisionPrompt() {
    if (game.cracks.size === 0 && game.currentRemaining > 30) return null;

    const shell = game.inventory.get(SHELL_PLATE) ?? 0;
    const sides = crackSides();

    let worst = 'e';
    for (const key of ['n', 'e', 's', 'w']) {
      if (sides[key] > sides[worst]) worst = key;
    }

    const near = nearestVent();
    const ventText = near
      ? `<b>${Math.round(near.d)} m ${bearingWord(near.vent.x - controls.position.x, near.vent.z - controls.position.z)}</b>`
      : '<b>far</b>';

    const first = game.cracks.size > 0
      ? `Patch the ${SIDE_NAMES[worst]} wall`
      : 'Seal the nearest gap';

    return [
      `[1] ${first} <b>(${shell} shell plates)</b>`,
      `[2] Swim to the vent ${ventText}`,
    ];
  }

  function hudState() {
    const compass = heading();
    const sides = crackSides();

    // Each open crack on a side costs it sixteen percent of its integrity.
    const integrity = {};
    for (const key of ['n', 'e', 's', 'w']) {
      integrity[key] = Math.max(0, 100 - sides[key] * 16);
    }

    return {
      air: game.air,
      headInWater: controls.headInWater,
      headInAir: controls.headInAir,
      currents: game.currents,
      currentRemaining: game.currentRemaining,
      score: score(),
      pearls: game.pearls,
      treasures: game.treasures,
      sealedCells: game.sealedCells,
      depth: Math.max(0, Math.round(SEA_LEVEL - controls.position.y)),
      blocksMined: game.blocksMined,
      blocksPlaced: game.blocksPlaced,
      distance: game.distance,
      elapsed: game.elapsed,
      compass,
      selected: controls.selected,
      inventory: game.inventory,
      message: game.message,
      nearVent: game.ventGlow,
      cracks: game.cracks.size,
      best: game.best,
      dive: Math.min(WIN_CURRENTS, game.currents + 1),
      objectives: objectives(),
      objectivesKicker: game.currentRemaining <= 20
        ? 'THE CURRENT IS COMING'
        : 'SEAL THE HOUSE · SALVAGE THE REEF',
      house: integrity,
      radio: radioAdvice(),
      decision: decisionPrompt(),
      combo: game.combo,
      map: {
        player: { x: controls.position.x, z: controls.position.z, heading: compass },
        house: { x: house.x, z: house.z },
        wreck: wreck ? { x: wreck.x, z: wreck.z } : null,
        vents: ventPoints,
        clams: clamPoints,
      },
    };
  }

  function atmosphereState() {
    return {
      headInAir: controls.headInAir,
      eyeY: controls.position.y + PLAYER.eye,
      air: game.air,
      headInWater: controls.headInWater,
    };
  }

  return {
    game,
    start,
    pause,
    resume,
    update,
    applyEdit,
    applyCurrent,
    finish,
    score,
    hudState,
    atmosphereState,
    say,
    refreshCracks,
    mode: () => game.mode,
    setMining: (m) => {
      game.mining = m;
    },
  };
}
