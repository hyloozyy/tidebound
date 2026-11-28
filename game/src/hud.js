// The in-game HUD: the tide clock and sea level, score and pearls, the air meter that only appears
// when your head goes under, and the block hotbar with the little painted swatches from the atlas.

import { BLOCKS, HOTBAR } from './config.js';
import { ATLAS_COLS, TILE_PX } from './block-textures.js';

function swatchDataURL(atlasCanvas, tile) {
  const canvas = document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 40;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const sx = (tile % ATLAS_COLS) * TILE_PX;
  const sy = Math.floor(tile / ATLAS_COLS) * TILE_PX;
  ctx.drawImage(atlasCanvas, sx, sy, TILE_PX, TILE_PX, 0, 0, 40, 40);
  return canvas.toDataURL();
}

function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createHud(atlasCanvas) {
  const root = document.getElementById('hud');
  const crosshair = document.getElementById('crosshair');
  const tideCount = document.getElementById('tide-count');
  const tideClock = document.getElementById('tide-clock');
  const seaLevel = document.getElementById('sea-level');
  const score = document.getElementById('score');
  const pearls = document.getElementById('pearls');
  const airWrap = document.getElementById('air-wrap');
  const airFill = document.getElementById('air-fill');
  const hotbarEl = document.getElementById('hotbar');
  const banner = document.getElementById('banner');
  const bannerKicker = banner.querySelector('.kicker');
  const bannerLine = banner.querySelector('.line');
  const underwater = document.getElementById('underwater');
  const lowAir = document.getElementById('lowair');

  const swatches = HOTBAR.map((id) => swatchDataURL(atlasCanvas, BLOCKS[id].tile));
  const slots = HOTBAR.map((id, index) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    const img = document.createElement('img');
    img.src = swatches[index];
    img.alt = BLOCKS[id].name;
    const key = document.createElement('div');
    key.className = 'key';
    key.textContent = String(index + 1);
    const count = document.createElement('div');
    count.className = 'count';
    slot.append(img, key, count);
    hotbarEl.appendChild(slot);
    return { slot, count, id };
  });

  let last = {};
  let bannerTimer = 0;

  function show() {
    root.classList.remove('hidden');
    crosshair.classList.remove('hidden');
  }

  function hide() {
    root.classList.add('hidden');
    crosshair.classList.add('hidden');
  }

  function update(state) {
    if (state.tides !== last.tides) {
      tideCount.textContent = String(state.tides);
      last.tides = state.tides;
    }
    const nextClock = `NEXT TIDE IN ${clock(state.tideRemaining)}`;
    if (nextClock !== last.clock) {
      tideClock.textContent = nextClock;
      tideClock.classList.toggle('soon', state.tideRemaining <= 10);
      last.clock = nextClock;
    }
    if (state.seaLevel !== last.seaLevel) {
      seaLevel.textContent = `SEA LEVEL ${state.seaLevel}`;
      last.seaLevel = state.seaLevel;
    }
    if (state.score !== last.score) {
      score.textContent = String(state.score).padStart(4, '0');
      last.score = state.score;
    }
    const pearlLine = `PEARLS ${state.pearls} · CACHES ${state.caches}`;
    if (pearlLine !== last.pearls) {
      pearls.textContent = pearlLine;
      last.pearls = pearlLine;
    }
    const airPercent = Math.round(state.air * 100);
    if (airPercent !== last.air) {
      airFill.style.width = `${airPercent}%`;
      airFill.classList.toggle('low', airPercent < 35);
      last.air = airPercent;
    }
    const wantAir = state.headInWater || state.air < 0.999;
    if (wantAir !== last.wantAir) {
      airWrap.classList.toggle('show', wantAir);
      last.wantAir = wantAir;
    }
    if (state.headInWater !== last.headInWater) {
      underwater.classList.toggle('show', state.headInWater);
      last.headInWater = state.headInWater;
    }
    const wantLow = state.air < 0.3 && state.headInWater;
    if (wantLow !== last.wantLow) {
      lowAir.classList.toggle('show', wantLow);
      last.wantLow = wantLow;
    }
    if (state.selected !== last.selected) {
      slots.forEach((entry, index) => entry.slot.classList.toggle('sel', index === state.selected));
      last.selected = state.selected;
    }
    slots.forEach((entry) => {
      const have = state.inventory.get(entry.id) ?? 0;
      if (have !== entry.lastCount) {
        entry.count.textContent = String(have);
        entry.lastCount = have;
      }
    });
    if (state.message !== last.message) {
      if (state.message) {
        bannerKicker.textContent = state.message.kicker;
        bannerLine.textContent = state.message.text;
        banner.classList.add('show');
      } else {
        banner.classList.remove('show');
      }
      last.message = state.message;
    }
  }

  return { show, hide, update };
}
