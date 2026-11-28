// The run itself: the 90-second tide clock, the air meter, score and pearls, applying a break or a
// place (and letting the flood answer it), and the transitions between title, play, pause and the two
// endings. This is the file that knows the rules of TIDEBOUND.

import {
  AIR,
  BLOCKS,
  CACHE,
  HOTBAR,
  PEARL,
  PLAYER,
  SCORE,
  SEA_START,
  STARTING_BLOCKS,
  STEP,
  TIDE_SECONDS,
  WIN_TIDES,
} from './config.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_LOST = 'lost';
export const MODE_WON = 'won';

export function createGame({ world, flood, water, renderer, controls, audio, hud, title }) {
  const game = {
    mode: MODE_TITLE,
    tides: 0,
    seaLevel: SEA_START,
    tideRemaining: TIDE_SECONDS,
    air: 1,
    pearls: 0,
    caches: 0,
    elapsed: 0,
    inventory: new Map(STARTING_BLOCKS),
    message: null,
    messageRemaining: 0,
    warningCooldown: 0,
    splashCooldown: 0,
    wasInWater: false,
    lastTideSecond: -1,
    best: 0,
  };

  try {
    game.best = Number.parseInt(window.localStorage.getItem('tidebound-best') ?? '0', 10) || 0;
  } catch {
    game.best = 0;
  }

  function score() {
    return game.tides * SCORE.tide + game.pearls * SCORE.pearl;
  }

  function say(kicker, text, seconds = 3.4) {
    game.message = { kicker, text };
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

  /** The world answers a click: collect what breaks, spend what places, then re-flood. */
  function applyEdit(edit) {
    if (edit.type === 'break') {
      const { x, y, z } = edit.block;
      const id = world.get(x, y, z);
      if (id === AIR) return;
      world.set(x, y, z, AIR);
      if (id === PEARL) {
        game.pearls += 1;
        audio.pearl();
        say('PEARL FOUND', 'The sea pays for what you steal from it.', 2.4);
      } else if (id === CACHE) {
        game.pearls += 1;
        game.caches += 1;
        addBlock(HOTBAR[3], 4);
        audio.cache();
        say('DRIFTWOOD CACHE', '+1 pearl · +4 driftwood planks', 2.8);
      } else {
        addBlock(id, 1);
        audio.breakBlock();
      }
    } else {
      const { x, y, z } = edit.block;
      const nx = x + edit.normal.x;
      const ny = y + edit.normal.y;
      const nz = z + edit.normal.z;
      const id = controls.blockId;
      if (!controls.canPlaceAt(nx, ny, nz)) return;
      if (!takeBlock(id)) {
        say('EMPTY POCKETS', `Break more ${BLOCKS[id].name.toLowerCase()} first.`, 2);
        return;
      }
      world.set(nx, ny, nz, id);
      audio.placeBlock();
    }
    // Water is the world's answer: open a gap and it comes in, close one and it stays out.
    flood.recompute();
    water.rebuildAll();
  }

  function riseTide() {
    game.tides += 1;
    game.seaLevel += 1;
    game.tideRemaining = TIDE_SECONDS;
    flood.setSeaLevel(game.seaLevel);
    water.setSeaLevel(game.seaLevel);
    audio.tideHorn();
    if (game.tides >= WIN_TIDES) {
      finish(true);
      return;
    }
    say('THE TIDE RISES', `Sea level ${game.seaLevel} — the low ground is gone.`, 4.2);
  }

  function finish(won) {
    if (game.mode !== MODE_PLAY) return;
    game.mode = won ? MODE_WON : MODE_LOST;
    controls.enabled = false;
    renderer.setUnderwater(false);
    if (document.pointerLockElement) document.exitPointerLock();
    if (won) audio.win();
    else audio.lose();
    const finalScore = score();
    if (finalScore > game.best) {
      game.best = finalScore;
      try {
        window.localStorage.setItem('tidebound-best', String(finalScore));
      } catch {
        // Storage can be off; the run still counts this visit.
      }
    }
    title.showEnd(won ? 'won' : 'lost', { score: finalScore, tides: game.tides, pearls: game.pearls });
    hud.hide();
  }

  function start() {
    audio.ensure();
    game.mode = MODE_PLAY;
    controls.enabled = true;
    game.air = 1;
    game.tideRemaining = TIDE_SECONDS;
    hud.show();
    title.hideAll();
    say('THE ISLAND IS YOURS', 'Build sealed. Build tall. The first tide comes in 90 seconds.', 4.5);
    controls.dom.requestPointerLock?.();
  }

  function pause() {
    if (game.mode !== MODE_PLAY) return;
    game.mode = MODE_PAUSED;
    controls.enabled = false;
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

  function update(dt) {
    if (game.mode === MODE_PAUSED) return;
    if (game.mode !== MODE_PLAY) return;
    game.elapsed += dt;
    controls.update(dt, (x, y, z) => flood.isWaterAt(x, y, z));
    for (const edit of controls.consumeEdits()) applyEdit(edit);

    // Tide clock.
    game.tideRemaining -= dt;
    const second = Math.ceil(game.tideRemaining);
    if (second !== game.lastTideSecond) {
      game.lastTideSecond = second;
      if (second === 10) say('THE SEA STIRS', 'The tide turns in ten seconds.', 2.6);
      if (second === 3) audio.warning();
    }
    if (game.tideRemaining <= 0) riseTide();
    if (game.mode !== MODE_PLAY) return;

    // Air: only the head matters; the meter drains under water and fills in the open.
    const head = flood.isWaterAt(controls.position.x, controls.position.y + PLAYER.eye, controls.position.z);
    controls.headInWater = head;
    if (head) game.air = Math.max(0, game.air - dt / PLAYER.airSeconds);
    else game.air = Math.min(1, game.air + dt / 3.2);
    audio.setUnderwater(head);
    renderer.setUnderwater(head);
    if (head && !game.wasInWater) audio.splash();
    game.wasInWater = head;
    game.warningCooldown = Math.max(0, game.warningCooldown - dt);
    if (head && game.air < 0.36 && game.warningCooldown <= 0) {
      audio.warning();
      game.warningCooldown = 1.25;
    }
    if (game.air <= 0) finish(false);

    if (game.messageRemaining > 0) {
      game.messageRemaining -= dt;
      if (game.messageRemaining <= 0) game.message = null;
    }
  }

  function hudState() {
    return {
      tides: game.tides,
      tideRemaining: game.tideRemaining,
      seaLevel: game.seaLevel,
      score: score(),
      pearls: game.pearls,
      caches: game.caches,
      air: game.air,
      headInWater: controls.headInWater,
      selected: controls.selected,
      inventory: game.inventory,
      message: game.message,
    };
  }

  return { game, start, pause, resume, update, applyEdit, riseTide, finish, score, hudState, say, mode: () => game.mode };
}
