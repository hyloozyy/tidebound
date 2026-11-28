// The game's own block art, painted pixel by pixel into one canvas atlas: warm sand, pink coral
// stone, dark basalt, sea-worn planks, woven palm thatch, shell brick, kelp clay, a glowing lantern
// shell and the two things worth finding (a pearl and a driftwood cache). No borrowed textures.

import { createRandom } from './random.js';

export const TILE_PX = 32;
export const ATLAS_COLS = 4;
export const ATLAS_PX = TILE_PX * ATLAS_COLS;
const ATLAS_ROWS = 4;

/** A block's atlas tile as UV corners, inset half a texel so nearest sampling never bleeds. */
export function tileUV(tile) {
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);
  const inset = 0.5 / ATLAS_PX;
  const u0 = (col * TILE_PX) / ATLAS_PX + inset;
  const v0 = 1 - ((row + 1) * TILE_PX) / ATLAS_PX + inset;
  const u1 = ((col + 1) * TILE_PX) / ATLAS_PX - inset;
  const v1 = 1 - (row * TILE_PX) / ATLAS_PX - inset;
  return [u0, v0, u1, v1];
}

function speckle(ctx, random, x0, y0, color, count, size = 1) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    ctx.fillRect(x0 + Math.floor(random() * TILE_PX), y0 + Math.floor(random() * TILE_PX), size, size);
  }
}

function pixels(ctx, random, x0, y0, colors, chance = 0.35) {
  for (let y = 0; y < TILE_PX; y += 1) {
    for (let x = 0; x < TILE_PX; x += 1) {
      const r = random();
      if (r < chance) {
        ctx.fillStyle = colors[Math.floor(random() * colors.length)];
        ctx.fillRect(x0 + x, y0 + y, 1, 1);
      }
    }
  }
}

function sandTile(ctx, x0, y0, random) {
  ctx.fillStyle = '#e4cf97';
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  pixels(ctx, random, x0, y0, ['#d9c086', '#efdcab', '#cfb479', '#f3e6bd'], 0.5);
  for (let i = 0; i < 14; i += 1) {
    const x = x0 + Math.floor(random() * 30);
    const y = y0 + Math.floor(random() * 32);
    ctx.fillStyle = '#c2a56c';
    ctx.fillRect(x, y, 2, 1);
  }
  speckle(ctx, random, x0, y0, '#fbf0c8', 10);
}

function coralTile(ctx, x0, y0, random) {
  ctx.fillStyle = '#c0766d';
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  pixels(ctx, random, x0, y0, ['#b96d64', '#c98076', '#b2675f'], 0.22);
  // Coral fans: pale branching strokes growing up the face.
  ctx.strokeStyle = '#e8b7ab';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i += 1) {
    let x = x0 + 5 + Math.floor(random() * 22);
    let y = y0 + 28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s += 1) {
      x += Math.floor(random() * 5) - 2;
      y -= 5 + Math.floor(random() * 3);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  speckle(ctx, random, x0, y0, '#f0d2c6', 10);
}

function basaltTile(ctx, x0, y0, random) {
  ctx.fillStyle = '#3a3f47';
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  pixels(ctx, random, x0, y0, ['#32363d', '#434952', '#2c3036', '#4b525c'], 0.55);
  // Angular columns, like a cooling lava flow.
  ctx.strokeStyle = '#23272c';
  for (let i = 0; i < 4; i += 1) {
    const x = x0 + 2 + i * 8 + Math.floor(random() * 2);
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + Math.floor(random() * 5) - 2, y0 + TILE_PX);
    ctx.stroke();
  }
  speckle(ctx, random, x0, y0, '#5c6470', 14);
}

function plankTile(ctx, x0, y0, random) {
  ctx.fillStyle = '#a67a50';
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  for (let y = 0; y < TILE_PX; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? '#b3875a' : '#9a7049';
    ctx.fillRect(x0, y0 + y, TILE_PX, 8);
    ctx.fillStyle = '#6f4e30';
    ctx.fillRect(x0, y0 + y + 7, TILE_PX, 1);
  }
  ctx.strokeStyle = '#8a6540';
  for (let i = 0; i < 9; i += 1) {
    const y = y0 + Math.floor(random() * 32);
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + TILE_PX, y + Math.floor(random() * 3) - 1);
    ctx.stroke();
  }
  speckle(ctx, random, x0, y0, '#c49a6c', 12);
  speckle(ctx, random, x0, y0, '#5e4228', 8);
}

function thatchTile(ctx, x0, y0, random) {
  ctx.fillStyle = '#bd9542';
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  for (let i = 0; i < 6; i += 1) {
    ctx.strokeStyle = i % 2 === 0 ? '#9b762f' : '#d4ae5c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 2 + i * 6);
    ctx.lineTo(x0 + TILE_PX, y0 + 1 + i * 6);
    ctx.stroke();
  }
  for (let i = 0; i < 24; i += 1) {
    const x = x0 + Math.floor(random() * 32);
    const y = y0 + Math.floor(random() * 32);
    ctx.strokeStyle = random() > 0.5 ? '#e5c878' : '#7d5d23';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2, y + 4);
    ctx.stroke();
  }
}

function shellBrickTile(ctx, x0, y0, random) {
  ctx.fillStyle = '#cbb99f';
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  // Two courses of shell-white bricks with a pink spiral in each.
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const bx = x0 + col * 16;
      const by = y0 + row * 16;
      ctx.fillStyle = '#e9dfcc';
      ctx.fillRect(bx + 1, by + 1, 14, 14);
      ctx.fillStyle = '#f6efe0';
      ctx.fillRect(bx + 2, by + 2, 12, 3);
      ctx.strokeStyle = '#d99aa2';
      ctx.beginPath();
      ctx.arc(bx + 8, by + 8, 4, 0, Math.PI * 1.6);
      ctx.stroke();
      ctx.fillStyle = '#eab3b8';
      ctx.fillRect(bx + 7, by + 7, 2, 2);
    }
  }
  speckle(ctx, random, x0, y0, '#f7f1e4', 10);
  speckle(ctx, random, x0, y0, '#b9a68b', 8);
}

function kelpClayTile(ctx, x0, y0, random) {
  ctx.fillStyle = '#4f7a66';
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  pixels(ctx, random, x0, y0, ['#456e5b', '#5b8973', '#3d6453', '#67977f'], 0.5);
  // Kelp ribbons pressed into the clay.
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = i % 2 === 0 ? '#2f5f44' : '#7fae8d';
    ctx.lineWidth = 2;
    let x = x0 + 4 + i * 8;
    ctx.beginPath();
    ctx.moveTo(x, y0 + 30);
    for (let s = 0; s < 6; s += 1) {
      x += Math.floor(random() * 5) - 2;
      ctx.lineTo(x, y0 + 26 - s * 4);
    }
    ctx.stroke();
  }
  speckle(ctx, random, x0, y0, '#9cc6a8', 8);
}

function lanternTile(ctx, x0, y0, random) {
  ctx.fillStyle = '#e7c374';
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  // A shell frame around a warm, lit centre.
  ctx.strokeStyle = '#b08a45';
  ctx.lineWidth = 3;
  ctx.strokeRect(x0 + 2, y0 + 2, 28, 28);
  ctx.strokeStyle = '#f9e7ad';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(x0 + 16, y0 + 16, 3 + i * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff6d2';
  ctx.fillRect(x0 + 12, y0 + 12, 8, 8);
  ctx.fillStyle = '#d9a94e';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillRect(x0 + 16 + Math.round(Math.cos(a) * 11) - 1, y0 + 16 + Math.round(Math.sin(a) * 11) - 1, 2, 2);
  }
  speckle(ctx, random, x0, y0, '#fff3c4', 8);
}

function pearlTile(ctx, x0, y0, random) {
  // A coral shell cradling one luminous pearl, ringed by small ones.
  ctx.fillStyle = '#1e4d55';
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  pixels(ctx, random, x0, y0, ['#265a63', '#17434b', '#2f6a70'], 0.45);
  ctx.strokeStyle = '#7fb7b0';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x0 + 16, y0 + 16);
    ctx.lineTo(x0 + 16 + Math.cos(angle) * 15, y0 + 16 + Math.sin(angle) * 15);
    ctx.stroke();
  }
  const pearls = [[16, 16, 8], [26, 8, 3], [7, 26, 3]];
  for (const [px, py, r] of pearls) {
    for (let ring = r; ring > 0; ring -= 1) {
      const t = ring / r;
      ctx.fillStyle = `rgb(${Math.round(186 + 62 * t)},${Math.round(226 + 27 * t)},${Math.round(236 + 17 * t)})`;
      ctx.beginPath();
      ctx.arc(x0 + px, y0 + py, ring, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + px - Math.max(1, r / 3), y0 + py - Math.max(1, r / 3), Math.max(1, r / 3), 0, Math.PI * 2);
    ctx.fill();
  }
  speckle(ctx, random, x0, y0, '#eafaff', 5);
}

function cacheTile(ctx, x0, y0, random) {
  // A lashed driftwood crate, half buried.
  ctx.fillStyle = '#8a6a45';
  ctx.fillRect(x0, y0, TILE_PX, TILE_PX);
  for (let y = 0; y < 32; y += 7) {
    ctx.fillStyle = y % 14 === 0 ? '#a98457' : '#94734e';
    ctx.fillRect(x0 + 2, y0 + y, 28, 6);
  }
  ctx.strokeStyle = '#5f452c';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0 + 2, y0 + 2, 28, 28);
  ctx.beginPath();
  ctx.moveTo(x0 + 2, y0 + 2);
  ctx.lineTo(x0 + 30, y0 + 30);
  ctx.moveTo(x0 + 30, y0 + 2);
  ctx.lineTo(x0 + 2, y0 + 30);
  ctx.stroke();
  ctx.strokeStyle = '#d8c49a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0 + 2, y0 + 2);
  ctx.lineTo(x0 + 30, y0 + 30);
  ctx.stroke();
  speckle(ctx, random, x0, y0, '#c8a973', 12);
}

const PAINTERS = [
  sandTile,
  coralTile,
  basaltTile,
  plankTile,
  thatchTile,
  shellBrickTile,
  kelpClayTile,
  lanternTile,
  pearlTile,
  cacheTile,
];

/** Paint the atlas once. Returns the canvas; the renderer wraps it as a nearest-sampled texture. */
export function createBlockAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_PX;
  canvas.height = TILE_PX * ATLAS_ROWS;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const random = createRandom(0x7ea51de);
  for (let tile = 0; tile < PAINTERS.length; tile += 1) {
    const x0 = (tile % ATLAS_COLS) * TILE_PX;
    const y0 = Math.floor(tile / ATLAS_COLS) * TILE_PX;
    PAINTERS[tile](ctx, x0, y0, random);
  }
  // Empty atlas cells stay transparent; nothing samples them.
  return canvas;
}
