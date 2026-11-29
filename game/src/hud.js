// The in-game HUD: depth and the current clock, score, pearls and sealed air cells, a compass ribbon,
// the breath meter made of bubbles, the hotbar with painted block icons and counts, and the popups that
// tell you when a room seals or a wall gives way.

import { BLOCKS, HOTBAR } from './block-registry.js';
import { tileIcon } from './block-textures.js';
import { logoMarkup } from './logo.js';

const BUBBLES = 12;
const COMPASS_PX_PER_DEG = 2.6;

function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function compassName(heading) {
  const names = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return names[Math.round(heading / 22.5) % 16];
}

export function createHud(atlasCanvas) {
  const root = document.getElementById('hud');
  const crosshair = document.getElementById('crosshair');
  const depthEl = document.getElementById('depth');
  const currentClock = document.getElementById('current-clock');
  const currentsEl = document.getElementById('currents');
  const scoreEl = document.getElementById('score');
  const pearlsEl = document.getElementById('pearls');
  const sealedEl = document.getElementById('sealed');
  const airWrap = document.getElementById('air-wrap');
  const airBubbles = document.getElementById('air-bubbles');
  const airNote = document.getElementById('air-note');
  const hotbarEl = document.getElementById('hotbar');
  const banner = document.getElementById('banner');
  const bannerKicker = banner.querySelector('.kicker');
  const bannerLine = banner.querySelector('.line');
  const underwater = document.getElementById('underwater');
  const lowAir = document.getElementById('lowair');
  const ribbon = document.getElementById('compass-ribbon');
  const compassRead = document.getElementById('compass-read');
  const ventNote = document.getElementById('vent-note');
  const hudLogo = document.getElementById('hud-logo');
  if (hudLogo) hudLogo.innerHTML = logoMarkup();

  // ---- compass ribbon ----
  for (let deg = -360; deg <= 720; deg += 15) {
    const mark = document.createElement('div');
    mark.className = `mark${deg % 90 === 0 ? ' major' : ''}`;
    mark.style.left = `${deg * COMPASS_PX_PER_DEG}px`;
    ribbon.appendChild(mark);
    if (deg % 45 === 0) {
      const letter = document.createElement('div');
      const index = ((deg % 360) + 360) % 360;
      const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
      letter.className = `letter${index % 90 === 0 ? ' cardinal' : ''}`;
      letter.textContent = names[index] ?? '';
      letter.style.left = `${deg * COMPASS_PX_PER_DEG}px`;
      ribbon.appendChild(letter);
    }
  }

  // ---- bubbles ----
  const bubbles = [];
  for (let i = 0; i < BUBBLES; i += 1) {
    const bubble = document.createElement('div');
    bubble.className = 'air-bubble';
    airBubbles.appendChild(bubble);
    bubbles.push(bubble);
  }

  // ---- hotbar ----
  const slots = HOTBAR.map((id, index) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    const img = document.createElement('img');
    img.src = tileIcon(atlasCanvas, BLOCKS[id].tile);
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

  const last = {};
  let airShown = -1;

  function show() {
    root.classList.remove('hidden');
    crosshair.classList.remove('hidden');
  }

  function hide() {
    root.classList.add('hidden');
    crosshair.classList.add('hidden');
  }

  function update(state) {
    const depth = Math.round(state.depth);
    if (depth !== last.depth) {
      depthEl.textContent = String(depth);
      last.depth = depth;
    }
    const nextClock = `NEXT CURRENT IN ${clock(state.currentRemaining)}`;
    if (nextClock !== last.clock) {
      currentClock.textContent = nextClock;
      currentClock.classList.toggle('soon', state.currentRemaining <= 10);
      last.clock = nextClock;
    }
    if (state.currents !== last.currents) {
      currentsEl.textContent = String(state.currents);
      last.currents = state.currents;
    }
    if (state.score !== last.score) {
      scoreEl.textContent = String(state.score).padStart(4, '0');
      last.score = state.score;
    }
    if (state.pearls !== last.pearls) {
      pearlsEl.textContent = String(state.pearls);
      last.pearls = state.pearls;
    }
    if (state.sealedCells !== last.sealed) {
      sealedEl.textContent = String(state.sealedCells);
      last.sealed = state.sealedCells;
    }

    const filled = Math.ceil(state.air * BUBBLES);
    if (filled !== airShown) {
      airShown = filled;
      bubbles.forEach((bubble, i) => {
        bubble.classList.toggle('gone', i >= filled);
        bubble.classList.toggle('low', i < filled && state.air < 0.34);
      });
    }
    if (state.headInAir) airNote.textContent = 'AIR POCKET · BREATHING';
    else if (state.nearVent > 0.25) airNote.textContent = 'VENT · BREATH REFILLING';
    else airNote.textContent = 'SWIMMING · BREATH DRAINING';
    const wantAir = state.headInWater || state.air < 0.999;
    if (wantAir !== last.wantAir) {
      airWrap.classList.toggle('show', wantAir);
      last.wantAir = wantAir;
    }
    if (state.headInWater !== last.head) {
      underwater.classList.toggle('show', state.headInWater);
      last.head = state.headInWater;
    }
    const wantLow = state.air < 0.3 && state.headInWater;
    if (wantLow !== last.low) {
      lowAir.classList.toggle('show', wantLow);
      last.low = wantLow;
    }
    const compassBand = compassName(state.compass);
    const read = `${compassBand} ${String(Math.round(state.compass) % 360).padStart(3, '0')}°`;
    if (read !== last.read) {
      compassRead.textContent = read;
      ribbon.style.transform = `translateX(${-state.compass * COMPASS_PX_PER_DEG}px)`;
      last.read = read;
    }
    const wantVent = state.nearVent > 0.25;
    if (wantVent !== last.vent) {
      ventNote.classList.toggle('show', wantVent);
      last.vent = wantVent;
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
        banner.classList.remove('bad', 'good');
        if (state.message.tone === 'bad') banner.classList.add('bad');
        if (state.message.tone === 'good') banner.classList.add('good');
        banner.classList.add('show');
      } else {
        banner.classList.remove('show');
      }
      last.message = state.message;
    }
  }

  return { show, hide, update };
}
