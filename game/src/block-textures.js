// The game's own block art: forty-five 16×16 pixel tiles painted in code, three variants for most
// materials, into one atlas. Sand, rippled sand, gravel, basalt columns, mossy basalt, porous coral
// stone, brain coral, sea-glass, nacre shell plate, pearl brick, driftwood, kelp, sponge, glow-ore,
// lantern jelly, giant clams, coral branches, a treasure chest and the conch's ridge shell. No
// borrowed textures.

import { createRandom } from './random.js';

export const TILE_PX = 16;
export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 6;
export const ATLAS_PX = TILE_PX * ATLAS_COLS;

/** A tile's UV box in the atlas, inset half a texel so nearest sampling never bleeds. */
export function tileUV(tile) {
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);
  const inset = 0.5 / ATLAS_PX;
  const atlasH = TILE_PX * ATLAS_ROWS;
  const u0 = (col * TILE_PX) / ATLAS_PX + inset;
  const v0 = 1 - ((row + 1) * TILE_PX) / atlasH + inset;
  const u1 = ((col + 1) * TILE_PX) / ATLAS_PX - inset;
  const v1 = 1 - (row * TILE_PX) / atlasH - inset;
  return [u0, v0, u1, v1];
}

const S = TILE_PX;

function paint(ctx, x0, y0, random, colors, chance) {
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      if (random() < chance) {
        ctx.fillStyle = colors[Math.floor(random() * colors.length)];
        ctx.fillRect(x0 + x, y0 + y, 1, 1);
      }
    }
  }
}

function dots(ctx, x0, y0, random, color, count, size = 1) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    ctx.fillRect(x0 + Math.floor(random() * S), y0 + Math.floor(random() * S), size, size);
  }
}

function base(ctx, x0, y0, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, S, S);
}

function sandTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#d8c38d');
    paint(ctx, x0, y0, random, ['#d2bd86', '#dfcb97', '#cbb57d', '#e4d2a0'], 0.34);
    // A few pale grains and tiny shell chips.
    for (let i = 0; i < 5; i += 1) {
      const x = x0 + 1 + Math.floor(random() * 14);
      const y = y0 + 1 + Math.floor(random() * 14);
      ctx.fillStyle = '#f1e3bb';
      ctx.fillRect(x, y, 2, 1);
      ctx.fillStyle = '#b9a36f';
      ctx.fillRect(x, y + 1, 1, 1);
    }
    if (v === 2) {
      ctx.fillStyle = '#b8a06b';
      ctx.beginPath();
      ctx.arc(x0 + 5, y0 + 11, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    dots(ctx, x0, y0, random, '#f6e9c4', 8);
  };
}

function rippledTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#d4bf8b');
    for (let y = 0; y < S; y += 1) {
      const phase = (y + v * 2) * 0.72;
      const wave = Math.sin(phase + 0.4) * 1.6;
      for (let x = 0; x < S; x += 1) {
        const wobble = Math.sin(x * 0.85 + phase) * 0.9;
        const band = Math.sin((y + wobble) * 1.15 + phase) > 0.2;
        ctx.fillStyle = band ? '#c7b17c' : '#dfcc97';
        if (random() < 0.16) ctx.fillStyle = band ? '#e8d6a4' : '#bda772';
        const px = x0 + x;
        const py = y0 + Math.round(y + 0);
        if (Math.abs(((x + wave * 0.5) | 0) % 3) === 0) ctx.fillRect(px, py, 1, 1);
      }
    }
    ctx.strokeStyle = 'rgba(240, 226, 187, 0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      const yy = y0 + 3 + i * 5;
      for (let x = 0; x <= S; x += 2) ctx.lineTo(x0 + x, yy + Math.sin(x * 0.8 + i) * 1.2);
      ctx.stroke();
    }
    dots(ctx, x0, y0, random, '#efe0b4', 7);
  };
}

function gravelTile() {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#83796b');
    paint(ctx, x0, y0, random, ['#786e60', '#8e8475', '#6c6357', '#9b9080'], 0.5);
    for (let i = 0; i < 13; i += 1) {
      const x = x0 + 1 + Math.floor(random() * 13);
      const y = y0 + 1 + Math.floor(random() * 13);
      const r = 1 + Math.floor(random() * 2);
      ctx.fillStyle = ['#a89c8b', '#6a6156', '#b6ab99', '#5c554b'][i % 4];
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.8, random() * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x - r, y - r, 1, 1);
    }
    dots(ctx, x0, y0, random, '#c9bfae', 6);
  };
}

function basaltTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#353b44');
    paint(ctx, x0, y0, random, ['#2e343c', '#3f4651', '#292e35', '#4a525e'], 0.5);
    // Cooling columns: dark seams with a lit left edge.
    for (let i = 0; i < 3; i += 1) {
      const x = x0 + 2 + ((i * 5 + v) % 13);
      ctx.fillStyle = '#20242a';
      ctx.fillRect(x, y0, 1, S);
      ctx.fillStyle = '#59616d';
      ctx.fillRect(x + 1, y0, 1, S);
    }
    ctx.fillStyle = '#1d2127';
    ctx.fillRect(x0, y0 + 5 + v, S, 1);
    ctx.fillRect(x0, y0 + 12, S, 1);
    dots(ctx, x0, y0, random, '#646d7a', 10);
    dots(ctx, x0, y0, random, '#87919f', 4);
  };
}

function mossyTile(v) {
  const baseTile = basaltTile(v);
  return (ctx, x0, y0, random) => {
    baseTile(ctx, x0, y0, random);
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 16; i += 1) {
      const x = x0 + Math.floor(random() * S);
      const y = y0 + Math.floor(random() * S);
      ctx.fillStyle = random() < 0.5 ? '#4c6b45' : '#3d5a3c';
      ctx.fillRect(x, y, 1 + Math.floor(random() * 3), 1 + Math.floor(random() * 2));
    }
    ctx.globalAlpha = 1;
    dots(ctx, x0, y0, random, '#7fa06a', 6);
  };
}

function coralStoneTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#b06f72');
    paint(ctx, x0, y0, random, ['#a8676b', '#b97b7d', '#9c5d62', '#c18686'], 0.42);
    // Porous pits and pale polyp rings.
    for (let i = 0; i < 10; i += 1) {
      const x = x0 + 1 + Math.floor(random() * 13);
      const y = y0 + 1 + Math.floor(random() * 13);
      ctx.fillStyle = '#7d474e';
      ctx.fillRect(x, y, 2, 2);
      ctx.fillStyle = '#d49a94';
      ctx.fillRect(x, y, 1, 1);
    }
    for (let i = 0; i < 3; i += 1) {
      const x = x0 + 3 + i * 4 + v;
      const y = y0 + 3 + ((i * 5) % 10);
      ctx.strokeStyle = '#e0b2a8';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    dots(ctx, x0, y0, random, '#f0c7ba', 7);
  };
}

function brainCoralTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#c7a06c');
    paint(ctx, x0, y0, random, ['#bf9663', '#d0ab76', '#b78c5c'], 0.3);
    // The maze of a brain coral: two offset sine families.
    for (let y = 0; y < S; y += 1) {
      for (let x = 0; x < S; x += 1) {
        const a = Math.sin((x + Math.sin(y * 0.6 + v) * 2.2) * 0.9 + y * 0.35);
        const b = Math.sin((y + Math.cos(x * 0.55) * 2.4) * 1.1 - x * 0.3);
        if (a + b > 0.9) {
          ctx.fillStyle = '#8c673f';
          ctx.fillRect(x0 + x, y0 + y, 1, 1);
        } else if (a + b < -1.0) {
          ctx.fillStyle = '#e2c18d';
          ctx.fillRect(x0 + x, y0 + y, 1, 1);
        }
      }
    }
    dots(ctx, x0, y0, random, '#f1d8a9', 6);
  };
}

function seaGlassTile(v) {
  return (ctx, x0, y0, random) => {
    ctx.clearRect(x0, y0, S, S);
    ctx.fillStyle = v === 0 ? 'rgba(126, 201, 198, 0.52)' : 'rgba(142, 195, 214, 0.5)';
    ctx.fillRect(x0, y0, S, S);
    ctx.fillStyle = 'rgba(224, 250, 242, 0.35)';
    ctx.fillRect(x0, y0, S, 2);
    ctx.fillRect(x0, y0, 2, S);
    ctx.strokeStyle = 'rgba(230, 255, 250, 0.65)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i += 1) {
      const x = x0 + 2 + i * 5;
      ctx.beginPath();
      ctx.moveTo(x, y0 + 14);
      ctx.lineTo(x + 4, y0 + 2);
      ctx.stroke();
    }
    for (let i = 0; i < 5; i += 1) {
      const x = x0 + 2 + Math.floor(random() * 12);
      const y = y0 + 2 + Math.floor(random() * 12);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.strokeStyle = 'rgba(70, 120, 120, 0.7)';
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, S - 1, S - 1);
  };
}

function shellPlateTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#f8ded2');
    // Nacre: broad, calm bands that shift from warm cream to a clear coral pink.
    const bands = ['#fdeade', '#f9dcd0', '#ffe7d9', '#ffd0bd', '#fbdfd4'];
    for (let y = 0; y < S; y += 1) {
      const band = bands[(Math.floor(y / 4) + v) % bands.length];
      ctx.fillStyle = band;
      ctx.fillRect(x0, y0 + y, S, 1);
    }
    // A soft pearly sheen across part of the plate.
    const sheen = ctx.createLinearGradient(x0, y0, x0 + S, y0 + S);
    sheen.addColorStop(0, 'rgba(255, 248, 238, 0)');
    sheen.addColorStop(0.45 + v * 0.05, 'rgba(255, 243, 230, 0.5)');
    sheen.addColorStop(1, 'rgba(255, 156, 132, 0.2)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x0, y0, S, S);
    // One fine growth line, and a pale radial rib.
    ctx.strokeStyle = 'rgba(214, 132, 112, 0.42)';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 8 + v);
    ctx.lineTo(x0 + S, y0 + 8 + v);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 244, 232, 0.65)';
    ctx.fillRect(x0 + 3 + v * 4, y0, 1, S);
    dots(ctx, x0, y0, random, '#fff2e6', 4);
    dots(ctx, x0, y0, random, '#ffb9a4', 2);
  };
}

function pearlBrickTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#f6ded6');
    ctx.fillStyle = '#edcec6';
    ctx.fillRect(x0, y0, S, S);
    // Two courses, offset, each brick with a pearl at its heart.
    for (let row = 0; row < 2; row += 1) {
      const y = y0 + row * 8;
      const offset = row === 0 ? 0 : -4;
      for (let col = -1; col < 3; col += 1) {
        const x = x0 + col * 8 + offset + 2;
        ctx.fillStyle = row === 0 ? '#fff0e6' : '#fbe2d7';
        ctx.fillRect(x, y + 1, 7, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x + 1, y + 2, 5, 1);
        const px = x + 3 + (v % 2);
        const py = y + 3;
        ctx.fillStyle = '#fff8fd';
        ctx.beginPath();
        ctx.arc(px + 0.5, py + 0.5, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffbfa9';
        ctx.fillRect(px, py, 1, 1);
      }
    }
    dots(ctx, x0, y0, random, '#fff6ec', 5);
    dots(ctx, x0, y0, random, '#ffb9a4', 3);
  };
}

function driftwoodTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#8c6a45');
    for (let y = 0; y < S; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? '#9a7850' : '#84613e';
      ctx.fillRect(x0, y0 + y, S, 4);
      ctx.fillStyle = '#5e432a';
      ctx.fillRect(x0, y0 + y + 3, S, 1);
      // Grain.
      ctx.fillStyle = 'rgba(112, 82, 51, 0.7)';
      for (let i = 0; i < 4; i += 1) {
        ctx.fillRect(x0 + Math.floor(random() * 15), y0 + y + Math.floor(random() * 3), 2, 1);
      }
      ctx.fillStyle = 'rgba(196, 164, 116, 0.5)';
      ctx.fillRect(x0, y0 + y + 1, S, 1);
    }
    if (v === 1) {
      // A sea-worn knot.
      ctx.fillStyle = '#5a3f28';
      ctx.beginPath();
      ctx.ellipse(x0 + 8, y0 + 8, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a98457';
      ctx.fillRect(x0 + 7, y0 + 7, 2, 1);
    }
    if (v === 2) {
      // Rusted iron nail.
      ctx.fillStyle = '#4b4a44';
      ctx.fillRect(x0 + 11, y0 + 6, 2, 2);
      ctx.fillStyle = '#7a6a50';
      ctx.fillRect(x0 + 11, y0 + 5, 1, 1);
    }
    dots(ctx, x0, y0, random, '#b99663', 5);
  };
}

function kelpTile(v) {
  return (ctx, x0, y0, random) => {
    ctx.clearRect(x0, y0, S, S);
    // Translucent olive ribbons rising through the tile.
    for (let ribbon = 0; ribbon < 3; ribbon += 1) {
      const cx = 2 + ribbon * 5 + v;
      for (let y = 0; y < S; y += 1) {
        const sway = Math.sin(y * 0.5 + ribbon * 2) * 1.5 + (v === 1 ? 1 : -1);
        const w = 2 + (ribbon % 2);
        const x = Math.round(cx + sway);
        ctx.fillStyle = ribbon % 2 === 0 ? '#4f7b3c' : '#679a4a';
        ctx.fillRect(x0 + x, y0 + y, w, 1);
      }
      ctx.fillStyle = '#3a5e2d';
      ctx.fillRect(x0 + Math.round(cx - 1), y0 + 2, 1, S - 4);
      // Bladder floats.
      ctx.fillStyle = '#a4c46a';
      ctx.fillRect(x0 + Math.round(cx + 1), y0 + 4 + ribbon * 3, 2, 2);
    }
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = 'rgba(184, 216, 121, 0.8)';
      ctx.fillRect(x0 + Math.floor(random() * S), y0 + Math.floor(random() * S), 1, 1);
    }
  };
}

function spongeTile() {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#c9863f');
    paint(ctx, x0, y0, random, ['#bd7a37', '#d6944b', '#b06f30', '#e0a35a'], 0.45);
    for (let i = 0; i < 12; i += 1) {
      const x = x0 + 1 + Math.floor(random() * 13);
      const y = y0 + 1 + Math.floor(random() * 13);
      const r = 1 + Math.floor(random() * 2);
      ctx.fillStyle = '#7a4a1e';
      ctx.beginPath();
      ctx.arc(x + 0.5, y + 0.5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e9b06b';
      ctx.fillRect(x, y, 1, 1);
    }
    dots(ctx, x0, y0, random, '#f3c382', 7);
  };
}

function glowOreTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#2c3b40');
    paint(ctx, x0, y0, random, ['#253338', '#34464c', '#1f2c31', '#3d5258'], 0.5);
    // Bright turquoise veins running through the rock.
    for (let vein = 0; vein < 3; vein += 1) {
      let x = x0 + 2 + vein * 4 + v;
      let y = y0 + 13;
      for (let step = 0; step < 12; step += 1) {
        ctx.fillStyle = '#2fb8a8';
        ctx.fillRect(x, y, 2, 1);
        ctx.fillStyle = '#8ff3da';
        ctx.fillRect(x, y, 1, 1);
        x += random() < 0.52 ? 1 : -1;
        y -= 1;
        if (x < x0 + 1) x = x0 + 1;
        if (x > x0 + 13) x = x0 + 13;
      }
    }
    // Emissive crystals at the vein hearts.
    for (let i = 0; i < 4; i += 1) {
      const x = x0 + 3 + Math.floor(random() * 10);
      const y = y0 + 3 + Math.floor(random() * 10);
      ctx.fillStyle = '#c8fff1';
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = 'rgba(94, 246, 215, 0.5)';
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    }
    dots(ctx, x0, y0, random, '#59d7c4', 6);
  };
}

function lanternJellyTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#6b4c3a');
    // A hanging jelly: bell, glowing heart, trailing tentacles.
    ctx.fillStyle = 'rgba(255, 186, 92, 0.28)';
    ctx.beginPath();
    ctx.arc(x0 + 8, y0 + 7, 6, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcf7a';
    ctx.beginPath();
    ctx.arc(x0 + 8, y0 + 8, 4.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff2c4';
    ctx.beginPath();
    ctx.arc(x0 + 8, y0 + 8, 2, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a64f';
    ctx.fillRect(x0 + 3, y0 + 8, 10, 1);
    for (let i = 0; i < 4; i += 1) {
      const x = x0 + 4 + i * 3;
      ctx.fillStyle = i % 2 === 0 ? '#f0bd6d' : '#c98d43';
      for (let y = 9; y < 15; y += 1) ctx.fillRect(x + Math.round(Math.sin(y * 0.9 + i + v) * 0.8), y0 + y, 1, 1);
    }
    ctx.fillStyle = 'rgba(42, 26, 18, 0.9)';
    ctx.fillRect(x0, y0, S, 1);
    ctx.fillRect(x0, y0, 1, S);
    ctx.fillRect(x0, y0 + 15, S, 1);
    ctx.fillRect(x0 + 15, y0, 1, S);
    dots(ctx, x0, y0, random, '#ffe6ab', 5);
  };
}

function clamTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#6d8a83');
    // A fan-shaped shell with radial ribs and a pearl in its mouth.
    ctx.fillStyle = '#cbbfa8';
    ctx.beginPath();
    ctx.moveTo(x0 + 8, y0 + 14);
    ctx.lineTo(x0 + 2, y0 + 4);
    ctx.quadraticCurveTo(x0 + 8, y0 + 1, x0 + 14, y0 + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9c8f78';
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x0 + 8, y0 + 14);
      ctx.lineTo(x0 + 3 + i * 2, y0 + 3 + (i % 2));
      ctx.stroke();
    }
    ctx.fillStyle = '#f6efe3';
    ctx.fillRect(x0 + 6, y0 + 10, 4, 1);
    ctx.fillStyle = v === 0 ? '#f2fbfd' : '#fbeef1';
    ctx.beginPath();
    ctx.arc(x0 + 8, y0 + 10, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x0 + 7, y0 + 9, 1, 1);
    dots(ctx, x0, y0, random, '#e9ddc7', 5);
  };
}

function coralBranchTile(v) {
  return (ctx, x0, y0, random) => {
    ctx.clearRect(x0, y0, S, S);
    const palette = [
      ['#d9808f', '#f0a4ae'],
      ['#de9a52', '#f2bd74'],
      ['#a87fd0', '#c8a6e8'],
    ][v % 3];
    // A branching fan growing up from the bottom of the tile.
    for (let branch = 0; branch < 4; branch += 1) {
      let x = x0 + 4 + branch * 3;
      let y = y0 + 15;
      for (let step = 0; step < 11; step += 1) {
        ctx.fillStyle = palette[step % 2];
        ctx.fillRect(x, y, 2, 1);
        y -= 1;
        if (step % 3 === 2) x += random() < 0.5 ? -1 : 1;
      }
      ctx.fillStyle = 'rgba(255, 240, 220, 0.75)';
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 7; i += 1) ctx.fillRect(x0 + 2 + Math.floor(random() * 12), y0 + 2 + Math.floor(random() * 12), 1, 1);
  };
}

function chestTile() {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#6d4c2e');
    for (let y = 0; y < S; y += 4) {
      ctx.fillStyle = y < 6 ? '#7f5a36' : '#684a2c';
      ctx.fillRect(x0, y0 + y, S, 4);
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(x0, y0 + y + 3, S, 1);
    }
    ctx.fillStyle = '#c9a45a';
    ctx.fillRect(x0, y0 + 6, S, 2);
    ctx.fillRect(x0 + 6, y0, 2, S);
    ctx.fillRect(x0 + 12, y0, 1, S);
    ctx.fillStyle = '#4a3a20';
    ctx.fillRect(x0 + 6, y0 + 6, 4, 4);
    ctx.fillStyle = '#ffe6a8';
    ctx.fillRect(x0 + 7, y0 + 7, 2, 2);
    ctx.fillStyle = '#8a6a3a';
    ctx.fillRect(x0 + 1, y0 + 1, S - 2, 1);
    dots(ctx, x0, y0, random, '#a98457', 6);
  };
}

function ridgeShellTile(v) {
  return (ctx, x0, y0, random) => {
    base(ctx, x0, y0, '#f2d2bd');
    // Fine growth striations: a warm cream with coral shading and a pale lit edge on each ridge.
    for (let y = 0; y < S; y += 1) {
      const fold = Math.sin((y + v * 2.5) * 0.9) * 0.5 + 0.5;
      ctx.fillStyle = fold > 0.62 ? '#e8bfa7' : '#f4d5c0';
      ctx.fillRect(x0, y0 + y, S, 1);
      if (fold > 0.9) ctx.fillStyle = '#ffe3d0';
      if (fold > 0.9) ctx.fillRect(x0, y0 + y, S, 1);
    }
    // A soft pearl wash in one corner.
    const sheen = ctx.createLinearGradient(x0, y0, x0 + S, y0 + S);
    sheen.addColorStop(0, 'rgba(255, 248, 238, 0.3)');
    sheen.addColorStop(0.55, 'rgba(255, 240, 228, 0)');
    sheen.addColorStop(1, 'rgba(255, 160, 134, 0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x0, y0, S, S);
    dots(ctx, x0, y0, random, '#fff0df', 4);
    dots(ctx, x0, y0, random, '#ffbda8', 2);
  };
}

/** The 45 tile painters, in atlas order, matching block-registry's tile ranges. */
const PAINTERS = [
  ...Array.from({ length: 3 }, (_, i) => sandTile(i)),
  ...Array.from({ length: 3 }, (_, i) => rippledTile(i)),
  ...Array.from({ length: 3 }, () => gravelTile()),
  ...Array.from({ length: 3 }, (_, i) => basaltTile(i)),
  ...Array.from({ length: 2 }, (_, i) => mossyTile(i)),
  ...Array.from({ length: 3 }, (_, i) => coralStoneTile(i)),
  ...Array.from({ length: 2 }, (_, i) => brainCoralTile(i)),
  ...Array.from({ length: 2 }, (_, i) => seaGlassTile(i)),
  ...Array.from({ length: 3 }, (_, i) => shellPlateTile(i)),
  ...Array.from({ length: 2 }, (_, i) => pearlBrickTile(i)),
  ...Array.from({ length: 3 }, (_, i) => driftwoodTile(i)),
  ...Array.from({ length: 2 }, (_, i) => kelpTile(i)),
  ...Array.from({ length: 2 }, () => spongeTile()),
  ...Array.from({ length: 3 }, (_, i) => glowOreTile(i)),
  ...Array.from({ length: 2 }, (_, i) => lanternJellyTile(i)),
  ...Array.from({ length: 2 }, (_, i) => clamTile(i)),
  ...Array.from({ length: 3 }, (_, i) => coralBranchTile(i)),
  chestTile(),
  ridgeShellTile(0),
];

/** Paint the atlas once. Returns the canvas; the renderer wraps it as a nearest-sampled texture. */
export function createBlockAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_PX;
  canvas.height = TILE_PX * ATLAS_ROWS;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  PAINTERS.forEach((painter, tile) => {
    const random = createRandom(0x51de + tile * 7919);
    const x0 = (tile % ATLAS_COLS) * TILE_PX;
    const y0 = Math.floor(tile / ATLAS_COLS) * TILE_PX;
    ctx.clearRect(x0, y0, TILE_PX, TILE_PX);
    painter(ctx, x0, y0, random, tile);
  });
  return canvas;
}

/** A single block's 32×32 icon for the hotbar, drawn from the atlas. */
export function tileIcon(atlasCanvas, tile) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const sx = (tile % ATLAS_COLS) * TILE_PX;
  const sy = Math.floor(tile / ATLAS_COLS) * TILE_PX;
  ctx.drawImage(atlasCanvas, sx, sy, TILE_PX, TILE_PX, 0, 0, 32, 32);
  return canvas.toDataURL();
}
