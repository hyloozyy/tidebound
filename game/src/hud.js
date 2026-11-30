// The HUD: a dense dashboard that reports real game state rather than decoration. The diver's status
// and the run's totals down the left, a printed compass card above the middle, the current's countdown
// across the top, the reef map and the house's four walls on the right, Captain Barnacle on the radio,
// the current's decision prompt, combo popups, a breath meter of glossy bubbles, the hotbar and the
// feature strip along the bottom. News arrives twice: as one banner and as a short stack of toasts.

import { BLOCKS, HOTBAR } from './block-registry.js';
import { tileIcon } from './block-textures.js';
import { logoMarkup } from './logo.js';
import { PALETTE, rgba } from './theme.js';
import { SEA_LEVEL } from './config.js';

const BUBBLES = 12;
const COMPASS_PX_PER_DEG = 2.6;
const MAP_RADIUS = 62;
const MAP_SCALE = 1.45;

// Captain Barnacle: an original hermit crab on a 16 by 16 pixel grid, one rect per cell.
const PORTRAIT_CELLS = [
  [4, 2, 6, 2, '#ffb39f'],
  [3, 4, 8, 4, '#ff8f76'],
  [4, 8, 6, 1, '#ff7b6b'],
  [6, 4, 3, 1, '#f6ead8'],
  [8, 5, 1, 2, '#f6ead8'],
  [6, 6, 2, 1, '#ffd9c9'],
  [3, 1, 1, 2, '#ff7b6b'],
  [10, 1, 1, 2, '#ff7b6b'],
  [2, 10, 12, 3, '#ff7b6b'],
  [1, 8, 3, 3, '#ff8f76'],
  [12, 8, 3, 3, '#ff8f76'],
  [1, 8, 1, 1, '#f6ead8'],
  [14, 8, 1, 1, '#f6ead8'],
  [5, 9, 1, 1, '#071a2b'],
  [10, 9, 1, 1, '#071a2b'],
  [3, 13, 1, 2, '#ff8f76'],
  [6, 13, 1, 2, '#ff8f76'],
  [9, 13, 1, 2, '#ff8f76'],
  [12, 13, 1, 2, '#ff8f76'],
  [6, 11, 4, 1, '#ffc861'],
];

const PORTRAIT = `\n<svg viewBox="0 0 16 16" aria-hidden="true">\n${PORTRAIT_CELLS
  .map(([x, y, w, h, fill]) => `  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`)
  .join('\n')}\n</svg>`;

const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const RIBBON_NAMES = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };

/** Seconds as the HUD's mm:ss. */
function clock(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const minutes = String(Math.floor(whole / 60)).padStart(2, '0');
  const rest = String(whole % 60).padStart(2, '0');
  return `${minutes}:${rest}`;
}

/** The nearest of the sixteen compass names. */
function compassName(heading) {
  return CARDINALS[Math.round(heading / 22.5) % 16];
}

export function createHud(atlasCanvas, actions = {}) {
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
  const curLabel = byId('cur-label');
  const curLabelText = byId('cur-label-text');
  const curCracks = byId('cur-cracks');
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
  const compassRead = byId('compass-read-txt');
  const compassBand = byId('compass-band');
  const needleRot = byId('compass-needle-rot');
  const navDeg = byId('nav-deg');
  const navCard = byId('nav-card');
  const roseCanvas = byId('compass-rose');
  const toastsEl = byId('toasts');
  const statMined = byId('stat-mined');
  const statPlaced = byId('stat-placed');
  const statDistance = byId('stat-distance');
  const statTime = byId('stat-time');
  const condReef = byId('cond-reef');
  const condVis = byId('cond-vis');
  const condTemp = byId('cond-temp');
  const condCurrent = byId('cond-current');
  const ventNote = byId('vent-note');
  const radioLine = byId('radio-line');
  const portrait = byId('radio-portrait');
  const decision = byId('decision');
  const decOne = byId('dec-1');
  const decTwo = byId('dec-2');
  const comboEl = byId('combo');
  const mapCanvas = byId('minimap');
  const mapCtx = mapCanvas.getContext('2d');

  // The dive-team panel: the corporate readout beside the live objectives.
  const statusScore = byId('status-score');
  const statusMood = byId('status-mood');
  const statusDepth = byId('status-depth');
  const statusPearls = byId('status-pearls');
  const statusCells = byId('status-cells');
  const o2Pct = byId('o2-pct');
  const o2Fill = byId('o2-fill');
  const hpPct = byId('hp-pct');
  const hpFill = byId('hp-fill');
  const shPct = byId('sh-pct');
  const shFill = byId('sh-fill');
  const hotbarName = byId('hotbar-name');
  const coordX = byId('coord-x');
  const coordY = byId('coord-y');
  const coordZ = byId('coord-z');
  const objDone = byId('obj-done');
  const objTotal = byId('obj-total');
  const objFill = byId('obj-fill');
  const bdAir = byId('bd-air');
  const bdPearl = byId('bd-pearl');
  const bdCurrent = byId('bd-current');
  const activityList = byId('activity-list');
  const btnPause = byId('btn-pause');
  const btnSound = byId('btn-sound');
  const btnHelp = byId('btn-help');
  const helpCard = byId('help-card');

  // The activity feed starts with the kinds of find the reef throws at a diver, then new lines
  // from the game's messages push in at the top. Only the newest three are kept.
  const activity = [
    { text: '<b>Current survived</b> · +100 score', tone: 'gold' },
    { text: '<b>Block placed</b> · shell plate wall', tone: '' },
    { text: '<b>Crack patched</b> · room sealed tight', tone: '' },
  ];
  let activityKey = '';

  function renderActivity() {
    const key = activity.map((entry) => entry.text).join('|');
    if (key === activityKey) return;
    activityKey = key;
    activityList.innerHTML = activity
      .map((entry) => `<li class="${entry.tone}"><span class="dot"></span><span>${entry.text}</span></li>`)
      .join('');
  }

  function note(text, tone = '') {
    if (!text) return;
    if (activity[0]?.text === text) return;
    activity.unshift({ text, tone });
    activity.length = Math.min(activity.length, 3);
  }

  if (btnPause) btnPause.addEventListener('click', () => actions.onPause?.());
  if (btnHelp && helpCard) btnHelp.addEventListener('click', () => helpCard.classList.toggle('hidden'));
  if (btnSound) {
    let muted = false;
    btnSound.addEventListener('click', () => {
      muted = !muted;
      btnSound.classList.toggle('muted', muted);
      btnSound.querySelector('use')?.setAttribute('href', muted ? '#i-mute' : '#i-sound');
      actions.onSound?.(muted);
    });
  }

  renderActivity();

  const bars = {
    n: { fill: byId('bar-n'), pct: byId('pct-n') },
    e: { fill: byId('bar-e'), pct: byId('pct-e') },
    s: { fill: byId('bar-s'), pct: byId('pct-s') },
    w: { fill: byId('bar-w'), pct: byId('pct-w') },
  };

  if (portrait) portrait.innerHTML = PORTRAIT;

  // ---- the compass card: a printed dial, drawn once, under a needle that turns with the heading ----
  function drawRose() {
    if (!roseCanvas) return;
    const c = roseCanvas.getContext('2d');
    const size = roseCanvas.width;
    const mid = size / 2;
    const radius = mid - 4;

    c.clearRect(0, 0, size, size);

    const face = c.createRadialGradient(mid, mid * 0.72, 6, mid, mid, radius);
    face.addColorStop(0, 'rgba(23, 96, 109, 0.72)');
    face.addColorStop(0.72, 'rgba(9, 38, 55, 0.86)');
    face.addColorStop(1, 'rgba(6, 22, 34, 0.94)');
    c.fillStyle = face;
    c.beginPath();
    c.arc(mid, mid, radius, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = rgba(PALETTE.seaglass, 0.5);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(mid, mid, radius - 1, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = rgba(PALETTE.pearl, 0.16);
    c.lineWidth = 1;
    c.beginPath();
    c.arc(mid, mid, radius - 8, 0, Math.PI * 2);
    c.stroke();

    // Ticks every fifteen degrees, longer on the eight principal bearings.
    for (let deg = 0; deg < 360; deg += 15) {
      const angle = (deg * Math.PI) / 180;
      const major = deg % 45 === 0;
      const inner = radius - (major ? 16 : 11);
      c.strokeStyle = major ? rgba(PALETTE.pearl, 0.72) : rgba(PALETTE.pearl, 0.34);
      c.lineWidth = major ? 2 : 1.4;
      c.beginPath();
      c.moveTo(mid + Math.sin(angle) * inner, mid - Math.cos(angle) * inner);
      c.lineTo(mid + Math.sin(angle) * (radius - 4), mid - Math.cos(angle) * (radius - 4));
      c.stroke();
    }

    const cardinal = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 ${Math.round(size * 0.105)}px 'Inter', ui-sans-serif, sans-serif`;
    for (const [deg, letter] of Object.entries(cardinal)) {
      const angle = (Number(deg) * Math.PI) / 180;
      const at = radius - 27;
      c.fillStyle = letter === 'N' ? PALETTE.gold : rgba(PALETTE.pearl, 0.82);
      c.fillText(letter, mid + Math.sin(angle) * at, mid - Math.cos(angle) * at + 1);
    }

    // The intercardinals as small diamonds, so the card reads as a real rose.
    for (const deg of [45, 135, 225, 315]) {
      const angle = (deg * Math.PI) / 180;
      const at = radius - 27;
      const x = mid + Math.sin(angle) * at;
      const y = mid - Math.cos(angle) * at;
      c.fillStyle = rgba(PALETTE.seaglass, 0.7);
      c.beginPath();
      c.moveTo(x, y - 3);
      c.lineTo(x + 3, y);
      c.lineTo(x, y + 3);
      c.lineTo(x - 3, y);
      c.closePath();
      c.fill();
    }
  }

  drawRose();
  // The rose carries lettering, so redraw it once the webfont is in place.
  document.fonts?.ready.then(drawRose).catch(() => {});

  // ---- toasts: the same news as the banner, stacked under the compass and gone after a few seconds ----
  const TOAST_LIFE = 6000;

  function toast(kicker, text, tone = 'normal', persistent = false) {
    if (!toastsEl || !text) return;
    const icon = tone === 'bad' ? 'crack' : tone === 'good' ? 'spark' : 'circle';
    const item = document.createElement('div');
    item.className = `toast${tone === 'good' ? ' good' : tone === 'bad' ? ' bad' : ''}`;
    item.innerHTML = `
      <span class="t-ico"><svg class="ico"><use href="#i-${icon}"/></svg></span>
      <span><span class="t-kick">${kicker}</span><span class="t-text">${text}</span></span>`;
    toastsEl.prepend(item);
    while (toastsEl.children.length > 3) toastsEl.lastElementChild.remove();
    if (persistent) return item;

    setTimeout(() => {
      item.classList.add('out');
      setTimeout(() => item.remove(), 320);
    }, TOAST_LIFE);
  }

  // ---- the compass ribbon: three full turns of ticks, letters every 45 degrees ----
  for (let deg = -360; deg <= 720; deg += 15) {
    const mark = document.createElement('div');
    mark.className = `mark${deg % 90 === 0 ? ' major' : ''}`;
    mark.style.left = `${deg * COMPASS_PX_PER_DEG}px`;
    ribbon.appendChild(mark);

    if (deg % 45 !== 0) continue;

    const letter = document.createElement('div');
    const bearing = ((deg % 360) + 360) % 360;
    letter.className = `letter${bearing % 90 === 0 ? ' cardinal' : ''}`;
    letter.textContent = RIBBON_NAMES[bearing] ?? '';
    letter.style.left = `${deg * COMPASS_PX_PER_DEG}px`;
    ribbon.appendChild(letter);
  }

  // ---- the breath bubbles ----
  const bubbles = [];
  for (let i = 0; i < BUBBLES; i += 1) {
    const bubble = document.createElement('div');
    bubble.className = 'air-bubble';
    airBubbles.appendChild(bubble);
    bubbles.push(bubble);
  }

  // ---- the hotbar ----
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

  // What was last written to the DOM, so a frame costs nothing when nothing changed.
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

    // Everything is clipped to the round window.
    c.beginPath();
    c.arc(mid, mid, MAP_RADIUS, 0, Math.PI * 2);
    c.clip();

    const bg = c.createRadialGradient(mid, mid * 0.8, 6, mid, mid, MAP_RADIUS);
    bg.addColorStop(0, '#10495a');
    bg.addColorStop(1, '#071a2b');
    c.fillStyle = bg;
    c.fillRect(0, 0, size, size);

    // Range rings and the cross.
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

      if (shape === 'square') {
        c.rect(at.x - r, at.y - r, r * 2, r * 2);
      } else if (shape === 'diamond') {
        c.moveTo(at.x, at.y - r * 1.4);
        c.lineTo(at.x + r * 1.4, at.y);
        c.lineTo(at.x, at.y + r * 1.4);
        c.lineTo(at.x - r * 1.4, at.y);
        c.closePath();
      } else {
        c.arc(at.x, at.y, r, 0, Math.PI * 2);
      }

      c.fill();
      c.shadowBlur = 0;
    };

    if (map.clams) {
      for (const clam of map.clams.slice(0, 40)) {
        dot(project(clam.x, clam.z), rgba(PALETTE.coral, 0.85), 1.7);
      }
    }
    if (map.vents) {
      for (const vent of map.vents) dot(project(vent.x, vent.z), PALETTE.seaglass, 2.6, 'diamond');
    }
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

    // The diver, a gold arrow at the middle, turned with the heading.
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

    // The two rims on top of the clipping.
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

    if (state.objectives) {
      const done = state.objectives.filter((o) => o.done).length;
      const total = state.objectives.length;
      if (done !== last.done || total !== last.total) {
        objDone.textContent = String(done);
        objTotal.textContent = String(total);
        objFill.style.width = `${total ? Math.round((done / total) * 100) : 0}%`;
        last.done = done;
        last.total = total;
      }
    }

    if (state.dive !== last.dive) {
      objDive.textContent = String(state.dive);
      last.dive = state.dive;
    }

    const kicker = state.objectivesKicker ?? '';
    if (kicker !== last.kicker) {
      objKicker.textContent = kicker;
      objKicker.classList.toggle('calm', state.currentRemaining > 20);
      last.kicker = kicker;
    }

    const nextClock = clock(state.currentRemaining);
    const soon = state.currentRemaining <= 20;
    if (nextClock !== last.clock || soon !== last.soon) {
      curClock.textContent = nextClock;
      curClock.classList.toggle('soon', soon);
      curLabel.classList.toggle('soon', soon);
      curLabelText.textContent = soon ? 'DEEP CURRENT INCOMING' : 'DEEP CURRENT IN';
      last.clock = nextClock;
      last.soon = soon;
    }
    curFill.style.width = `${Math.max(0, Math.min(100, (state.currentRemaining / 120) * 100))}%`;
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
    const cracks = state.cracks ?? 0;
    if (cracks !== last.cracks) {
      cracksEl.textContent = String(cracks);
      cracksEl.style.color = cracks > 0 ? PALETTE.coral : PALETTE.gold;
      curCracks.textContent = String(cracks);
      last.cracks = cracks;
    }

    // ---- the dive-team panel: score, oxygen, hull health and shield, the three readings ----
    const oxygen = Math.round(Math.max(0, Math.min(1, state.air ?? 0)) * 100);
    const hull = state.house
      ? Math.round((state.house.n + state.house.e + state.house.s + state.house.w) / 4)
      : 100;
    const health = Math.max(16, 100 - cracks * 6);
    const statusKey = `${state.score}|${oxygen}|${health}|${hull}|${state.depth}|${state.pearls}|${state.sealedCells}`;
    if (statusKey !== last.status) {
      last.status = statusKey;
      statusScore.textContent = String(state.score).padStart(4, '0');
      statusDepth.textContent = String(Math.round(state.depth));
      statusPearls.textContent = String(state.pearls);
      statusCells.textContent = String(state.sealedCells);

      o2Pct.textContent = `${oxygen}%`;
      o2Fill.style.width = `${oxygen}%`;
      o2Fill.classList.toggle('low', oxygen < 30);

      hpPct.textContent = `${health}%`;
      hpFill.style.width = `${health}%`;
      hpFill.classList.toggle('low', health < 40);

      shPct.textContent = `${hull}%`;
      shFill.style.width = `${hull}%`;
      shFill.classList.toggle('low', hull < 40);

      const mood = oxygen < 30 || health < 40 ? 'CRITICAL' : cracks > 0 ? 'CAUTION' : 'STABLE';
      statusMood.textContent = mood;
      statusMood.classList.toggle('warn', mood !== 'STABLE');
    }

    // ---- the dive totals and the reef's water, both read straight off the run ----
    const mined = state.blocksMined ?? 0;
    const placed = state.blocksPlaced ?? 0;
    const swam = Math.round(state.distance ?? 0);
    const diveTime = Math.round(state.elapsed ?? 0);
    const statsKey = `${mined}|${placed}|${swam}|${diveTime}`;
    if (statsKey !== last.stats) {
      last.stats = statsKey;
      statMined.textContent = String(mined);
      statPlaced.textContent = String(placed);
      statDistance.innerHTML = `${swam}<small>M</small>`;
      statTime.textContent = clock(diveTime);
    }

    const reefState = cracks === 0 && hull >= 90 ? 'THRIVING' : hull >= 55 ? 'STRAINED' : 'BLEACHING';
    const reefTone = reefState === 'THRIVING' ? 'good' : reefState === 'STRAINED' ? 'warn' : 'bad';
    const visible = Math.max(6, Math.round(44 - depth * 0.9));
    const warmth = (23 - depth * 0.16).toFixed(1);
    const knots = (0.3 + Math.min(1, 1 - state.currentRemaining / 120) * 0.9).toFixed(1);
    const waterBearing = compassName(state.compass);
    const conditionKey = `${reefState}|${visible}|${warmth}|${waterBearing}|${knots}`;
    if (conditionKey !== last.condition) {
      last.condition = conditionKey;
      condReef.textContent = reefState;
      condReef.className = reefTone;
      condVis.textContent = `${visible} M`;
      condTemp.textContent = `${warmth}°C`;
      condCurrent.textContent = `${waterBearing} · ${knots} KN`;
    }

    const breakdownKey = `${state.sealedCells}|${state.pearls}|${state.currents}`;
    if (breakdownKey !== last.bd) {
      last.bd = breakdownKey;
      bdAir.textContent = String(state.sealedCells * 10);
      bdPearl.textContent = String(state.pearls * 50);
      bdCurrent.textContent = String(state.currents * 100);
    }

    if (state.map) {
      const px = Math.round(state.map.player.x);
      const pz = Math.round(state.map.player.z);
      const py = Math.round(SEA_LEVEL - state.depth);
      const coords = `${px}|${py}|${pz}`;
      if (coords !== last.coords) {
        last.coords = coords;
        coordX.textContent = String(px).padStart(3, '0');
        coordY.textContent = String(Math.max(0, py)).padStart(2, '0');
        coordZ.textContent = String(pz).padStart(3, '0');
      }
    }

    if (state.house) {
      setBar('n', state.house.n);
      setBar('e', state.house.e);
      setBar('s', state.house.s);
      setBar('w', state.house.w);
    }

    // Breath: one bubble per twelfth of the tank, red once it is low.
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

    const bearing = compassName(state.compass);
    const deg = ((Math.round(state.compass) % 360) + 360) % 360;
    const read = `${bearing} ${String(deg).padStart(3, '0')}°`;
    if (read !== last.read || depth !== last.navDepth) {
      compassRead.textContent = read;
      ribbon.style.transform = `translateX(${-state.compass * COMPASS_PX_PER_DEG}px)`;
      readSmall.textContent = bearing;
      if (navDeg) navDeg.textContent = String(deg).padStart(3, '0');
      if (navCard) navCard.textContent = bearing;
      if (needleRot) needleRot.style.transform = `rotate(${state.compass}deg)`;
      if (compassBand) compassBand.textContent = `Y ${Math.max(0, Math.round(SEA_LEVEL - state.depth))} M`;
      last.read = read;
      last.navDepth = depth;
    }

    const wantVent = state.nearVent > 0.25;
    if (wantVent !== last.vent) {
      ventNote.classList.toggle('show', wantVent);
      last.vent = wantVent;
    }

    if (state.selected !== last.selected) {
      slots.forEach((entry, index) => {
        entry.slot.classList.toggle('sel', index === state.selected);
      });
      const picked = BLOCKS[HOTBAR[state.selected]];
      if (picked && hotbarName) hotbarName.innerHTML = `${picked.name} <span>· equipped</span>`;
      last.selected = state.selected;
    }

    for (const entry of slots) {
      const have = state.inventory.get(entry.id) ?? 0;
      if (have === entry.lastCount) continue;
      entry.count.textContent = String(have);
      entry.lastCount = have;
    }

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

    const combo = state.combo;
    const comboKey = combo ? `${combo.text}|${combo.count}|${combo.bonus}` : '';
    if (comboKey !== last.combo) {
      if (combo) {
        const coral = combo.tone === 'coral' ? ' coral' : '';
        const times = combo.count > 1 ? ` x${combo.count}` : '';
        const bonus = combo.bonus ? `<small>+${combo.bonus}</small>` : '';
        comboEl.innerHTML = `<div class="combo-pill${coral}">${combo.text}${times}${bonus}</div>`;
      } else {
        comboEl.innerHTML = '';
      }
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
        note(`<b>${state.message.kicker}</b> · ${state.message.text}`, state.message.tone);
        toast(state.message.kicker, state.message.text, state.message.tone);
      } else {
        banner.classList.remove('show');
      }
      last.message = state.message;
      renderActivity();
    }
  }

  return { show, hide, update, toast };
}
