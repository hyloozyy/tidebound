// The in-game HUD: a dense, readable dashboard of real game state. Objectives with their bonuses on the
// left, the deep-current countdown big in the centre, a round reef map and the house's wall integrity on
// the right, Captain Barnacle on the reef radio, the current's decision prompt, combo popups, the breath
// meter of glossy bubbles, the hotbar, and the feature strip along the bottom.

import { BLOCKS, HOTBAR } from './block-registry.js';
import { tileIcon } from './block-textures.js';
import { logoMarkup } from './logo.js';
import { PALETTE, rgba } from './theme.js';

const BUBBLES = 12;
const COMPASS_PX_PER_DEG = 2.6;
const MAP_RADIUS = 62;
const MAP_SCALE = 1.45;

// Captain Barnacle, an original hermit crab, drawn on a coarse pixel grid.
const PORTRAIT = `
<svg viewBox="0 0 16 16" aria-hidden="true">
  <rect x="4" y="2" width="6" height="2" fill="#ffb39f"/>
  <rect x="3" y="4" width="8" height="4" fill="#ff8f76"/>
  <rect x="4" y="8" width="6" height="1" fill="#ff7b6b"/>
  <rect x="6" y="4" width="3" height="1" fill="#f6ead8"/>
  <rect x="8" y="5" width="1" height="2" fill="#f6ead8"/>
  <rect x="6" y="6" width="2" height="1" fill="#ffd9c9"/>
  <rect x="3" y="1" width="1" height="2" fill="#ff7b6b"/>
  <rect x="10" y="1" width="1" height="2" fill="#ff7b6b"/>
  <rect x="2" y="10" width="12" height="3" fill="#ff7b6b"/>
  <rect x="1" y="8" width="3" height="3" fill="#ff8f76"/>
  <rect x="12" y="8" width="3" height="3" fill="#ff8f76"/>
  <rect x="1" y="8" width="1" height="1" fill="#f6ead8"/>
  <rect x="14" y="8" width="1" height="1" fill="#f6ead8"/>
  <rect x="5" y="9" width="1" height="1" fill="#071a2b"/>
  <rect x="10" y="9" width="1" height="1" fill="#071a2b"/>
  <rect x="3" y="13" width="1" height="2" fill="#ff8f76"/>
  <rect x="6" y="13" width="1" height="2" fill="#ff8f76"/>
  <rect x="9" y="13" width="1" height="2" fill="#ff8f76"/>
  <rect x="12" y="13" width="1" height="2" fill="#ff8f76"/>
  <rect x="6" y="11" width="4" height="1" fill="#ffc861"/>
</svg>`;

function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function compassName(heading) {
  const names = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return names[Math.round(heading / 22.5) % 16];
}

export function createHud(atlasCanvas) {
  const byId = (id) => document.getElementById(id);
  const root = byId('hud');
  const crosshair = byId('crosshair');
  const hudLogo = byId('hud-logo');
  if (hudLogo) hudLogo.innerHTML = logoMarkup();

  const objDive = byId('obj-dive');
  const objKicker = byId('obj-kicker');
  const objList = byId('obj-list');
  const curClock = byId('cur-clock');
  const curFill = byId('cur-fill');
  const currentsEl = byId('currents');
  const scoreEl = byId('score');
  const pearlsEl = byId('pearls');
  const sealedEl = byId('sealed');
  const sealed2El = byId('sealed-2');
  const cracksEl = byId('cracks');
  const depthEl = byId('depth');
  const readSmall = byId('compass-read-small');
  const airWrap = byId('air-wrap');
  const airBubbles = byId('air-bubbles');
  const airNote = byId('air-note');
  const hotbarEl = byId('hotbar');
  const banner = byId('banner');
  const bannerKicker = banner.querySelector('.kicker');
  const bannerLine = banner.querySelector('.line');
  const underwater = byId('underwater');
  const lowAir = byId('lowair');
  const ribbon = byId('compass-ribbon');
  const compassRead = byId('compass-read');
  const ventNote = byId('vent-note');
  const radioLine = byId('radio-line');
  const portrait = byId('radio-portrait');
  const decision = byId('decision');
  const decOne = byId('dec-1');
  const decTwo = byId('dec-2');
  const comboEl = byId('combo');
  const mapCanvas = byId('minimap');
  const mapCtx = mapCanvas.getContext('2d');
  const bars = {
    n: { fill: byId('bar-n'), pct: byId('pct-n') },
    e: { fill: byId('bar-e'), pct: byId('pct-e') },
    s: { fill: byId('bar-s'), pct: byId('pct-s') },
    w: { fill: byId('bar-w'), pct: byId('pct-w') },
  };
  if (portrait) portrait.innerHTML = PORTRAIT;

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
  let objectiveKey = '';

  function show() {
    root.classList.remove('hidden');
    crosshair.classList.remove('hidden');
  }

  function hide() {
    root.classList.add('hidden');
    crosshair.classList.add('hidden');
  }

  function renderObjectives(objectives) {
    const key = objectives.map((o) => `${o.id}:${o.done ? 1 : 0}:${o.progress}`).join('|');
    if (key === objectiveKey) return;
    objectiveKey = key;
    objList.innerHTML = objectives.map((o) => `
      <li class="obj-item${o.done ? ' done' : ''}">
        <span class="tick"><svg class="ico"><use href="#i-check"/></svg></span>
        <span class="txt">${o.label}</span>
        ${o.progress ? `<span class="prog">${o.progress}</span>` : ''}
        <span class="bonus">+${o.bonus}</span>
      </li>`).join('');
  }

  function setBar(side, value) {
    const bar = bars[side];
    if (!bar) return;
    const pct = Math.max(0, Math.min(100, Math.round(value)));
    bar.fill.style.width = `${pct}%`;
    bar.fill.className = pct < 40 ? 'bad' : pct < 75 ? 'mid' : '';
    bar.pct.textContent = `${pct}%`;
  }

  function drawMap(map) {
    const c = mapCtx;
    const size = mapCanvas.width;
    const mid = size / 2;
    c.clearRect(0, 0, size, size);
    c.save();
    c.beginPath();
    c.arc(mid, mid, MAP_RADIUS, 0, Math.PI * 2);
    c.clip();
    const bg = c.createRadialGradient(mid, mid * 0.8, 6, mid, mid, MAP_RADIUS);
    bg.addColorStop(0, '#10495a');
    bg.addColorStop(1, '#071a2b');
    c.fillStyle = bg;
    c.fillRect(0, 0, size, size);
    c.strokeStyle = rgba(PALETTE.seaglass, 0.14);
    c.lineWidth = 1;
    for (const r of [20, 40, 60]) {
      c.beginPath();
      c.arc(mid, mid, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(mid, 2);
    c.lineTo(mid, size - 2);
    c.moveTo(2, mid);
    c.lineTo(size - 2, mid);
    c.stroke();

    const project = (x, z) => ({
      x: mid + (x - map.player.x) * MAP_SCALE,
      y: mid + (z - map.player.z) * MAP_SCALE,
    });
    const dot = (at, colour, r, shape = 'circle') => {
      const dx = at.x - mid;
      const dy = at.y - mid;
      if (dx * dx + dy * dy > (MAP_RADIUS - 4) ** 2) return;
      c.fillStyle = colour;
      c.shadowColor = colour;
      c.shadowBlur = 7;
      c.beginPath();
      if (shape === 'square') c.rect(at.x - r, at.y - r, r * 2, r * 2);
      else if (shape === 'diamond') {
        c.moveTo(at.x, at.y - r * 1.4);
        c.lineTo(at.x + r * 1.4, at.y);
        c.lineTo(at.x, at.y + r * 1.4);
        c.lineTo(at.x - r * 1.4, at.y);
        c.closePath();
      } else c.arc(at.x, at.y, r, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
    };

    if (map.clams) for (const clam of map.clams.slice(0, 40)) dot(project(clam.x, clam.z), rgba(PALETTE.coral, 0.85), 1.7);
    if (map.vents) for (const vent of map.vents) dot(project(vent.x, vent.z), PALETTE.seaglass, 2.6, 'diamond');
    if (map.wreck) {
      const at = project(map.wreck.x, map.wreck.z);
      dot(at, PALETTE.gold, 4, 'square');
      c.strokeStyle = PALETTE.gold;
      c.lineWidth = 1.4;
      c.strokeRect(at.x - 6, at.y - 6, 12, 12);
    }
    if (map.house) {
      const at = project(map.house.x, map.house.z);
      c.fillStyle = PALETTE.pearl;
      c.shadowColor = PALETTE.pearl;
      c.shadowBlur = 10;
      c.beginPath();
      c.moveTo(at.x, at.y - 7);
      c.lineTo(at.x + 7, at.y + 1);
      c.lineTo(at.x + 4, at.y + 7);
      c.lineTo(at.x - 4, at.y + 7);
      c.lineTo(at.x - 7, at.y + 1);
      c.closePath();
      c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = PALETTE.gold;
      c.lineWidth = 1.6;
      c.stroke();
    }

    // The diver: a gold arrow that turns with the heading.
    c.save();
    c.translate(mid, mid);
    c.rotate((map.player.heading * Math.PI) / 180);
    c.fillStyle = PALETTE.gold;
    c.shadowColor = PALETTE.gold;
    c.shadowBlur = 9;
    c.beginPath();
    c.moveTo(0, -7);
    c.lineTo(5, 5);
    c.lineTo(0, 2.4);
    c.lineTo(-5, 5);
    c.closePath();
    c.fill();
    c.restore();
    c.restore();

    c.strokeStyle = rgba(PALETTE.seaglass, 0.6);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(mid, mid, MAP_RADIUS - 1, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = rgba(PALETTE.pearl, 0.16);
    c.lineWidth = 1;
    c.beginPath();
    c.arc(mid, mid, MAP_RADIUS - 5, 0, Math.PI * 2);
    c.stroke();
  }

  function update(state) {
    if (state.objectives) renderObjectives(state.objectives);
    if (state.dive !== last.dive) {
      objDive.textContent = String(state.dive);
      last.dive = state.dive;
    }
    const kickerText = state.objectivesKicker ?? '';
    if (kickerText !== last.kicker) {
      objKicker.textContent = kickerText;
      objKicker.classList.toggle('calm', state.currentRemaining > 20);
      last.kicker = kickerText;
    }

    const nextClock = clock(state.currentRemaining);
    if (nextClock !== last.clock) {
      curClock.textContent = nextClock;
      curClock.classList.toggle('soon', state.currentRemaining <= 20);
      last.clock = nextClock;
    }
    const fill = Math.max(0, Math.min(100, (state.currentRemaining / 120) * 100));
    curFill.style.width = `${fill}%`;
    curFill.classList.toggle('soon', state.currentRemaining <= 20);

    const depth = Math.round(state.depth);
    if (depth !== last.depth) {
      depthEl.textContent = String(depth);
      last.depth = depth;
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
      sealed2El.textContent = String(state.sealedCells);
      last.sealed = state.sealedCells;
    }
    if (state.cracks !== last.cracks) {
      cracksEl.textContent = String(state.cracks);
      cracksEl.style.color = state.cracks > 0 ? PALETTE.coral : PALETTE.gold;
      last.cracks = state.cracks;
    }
    if (state.house) {
      setBar('n', state.house.n);
      setBar('e', state.house.e);
      setBar('s', state.house.s);
      setBar('w', state.house.w);
    }

    const filled = Math.ceil(state.air * BUBBLES);
    if (filled !== airShown) {
      airShown = filled;
      bubbles.forEach((bubble, i) => {
        bubble.classList.toggle('gone', i >= filled);
        bubble.classList.toggle('low', i < filled && state.air < 0.34);
      });
    }
    airWrap.classList.toggle('low', state.air < 0.34);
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
      readSmall.textContent = compassBand;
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

    if (state.radio && state.radio !== last.radio) {
      radioLine.textContent = state.radio;
      last.radio = state.radio;
    }

    const decisionKey = state.decision ? state.decision.join('|') : '';
    if (decisionKey !== last.decision) {
      if (state.decision) {
        decOne.innerHTML = state.decision[0];
        decTwo.innerHTML = state.decision[1];
        decision.classList.remove('hidden');
      } else {
        decision.classList.add('hidden');
      }
      last.decision = decisionKey;
    }

    const comboKey = state.combo ? `${state.combo.text}|${state.combo.count}|${state.combo.bonus}` : '';
    if (comboKey !== last.combo) {
      comboEl.innerHTML = state.combo
        ? `<div class="combo-pill${state.combo.tone === 'coral' ? ' coral' : ''}">${state.combo.text}${state.combo.count > 1 ? ` x${state.combo.count}` : ''}${state.combo.bonus ? `<small>+${state.combo.bonus}</small>` : ''}</div>`
        : '';
      last.combo = comboKey;
    }

    if (state.map) drawMap(state.map);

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
