// TIDEBOUND · DEEP — the block art (see README).
// Forty-five 16 by 16 tiles painted in code, most materials in three variants, packed into one atlas.
// Sand, rippled sand, gravel, columnar basalt, mossy basalt, porous coral stone, brain coral, sea-glass,
// nacre shell plate, pearl brick, driftwood, kelp, sponge, glow-ore, lantern jelly, giant clams, coral
// branches, a treasure chest and the conch's ridge shell. Every pixel is ours; nothing is borrowed.

import { createRandom } from './random.js';

export const TILE_PX = 16;
export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 6;
export const ATLAS_PX = TILE_PX * ATLAS_COLS;

/** A tile's UV box in the atlas, half a texel inside its edge so nearest sampling never bleeds. */
export function tileUV(tile) {
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);

  const atlasH = TILE_PX * ATLAS_ROWS;
  const nudge = 0.5 / ATLAS_PX;

  const left = (col * TILE_PX) / ATLAS_PX + nudge;
  const bottom = 1 - ((row + 1) * TILE_PX) / atlasH + nudge;
  const right = ((col + 1) * TILE_PX) / ATLAS_PX - nudge;
  const top = 1 - (row * TILE_PX) / atlasH - nudge;

  return [left, bottom, right, top];
}

const TILE = TILE_PX;

/** Scatter single pixels of a palette over the whole tile, one draw per hit. */
function speckle(ctx, x0, y0, random, palette, chance) {
  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) {
      if (random() >= chance) continue;
      ctx.fillStyle = palette[Math.floor(random() * palette.length)];
      ctx.fillRect(x0 + x, y0 + y, 1, 1);
    }
  }
}

/** Put `count` specks of one colour at random places in the tile. */
function spray(ctx, x0, y0, random, colour, count, size = 1) {
  ctx.fillStyle = colour;
  for (let speck = 0; speck < count; speck += 1) {
    const x = x0 + Math.floor(random() * TILE);
    const y = y0 + Math.floor(random() * TILE);
    ctx.fillRect(x, y, size, size);
  }
}

/** Flat undercoat for a tile. */
function flood(ctx, x0, y0, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(x0, y0, TILE, TILE);
}

// ---- sand: pale grains, shell chips, one little shell in the third variant ----
function sandTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#d8c38d');
    speckle(ctx, x0, y0, random, ['#d2bd86', '#dfcb97', '#cbb57d', '#e4d2a0'], 0.34);

    for (let chip = 0; chip < 5; chip += 1) {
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

    spray(ctx, x0, y0, random, '#f6e9c4', 8);
  };
}

// ---- rippled sand: interference bands, a pale crest line, a few glints ----
function rippledTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#d4bf8b');

    for (let y = 0; y < TILE; y += 1) {
      const phase = (y + v * 2) * 0.72;
      const wave = Math.sin(phase + 0.4) * 1.6;

      for (let x = 0; x < TILE; x += 1) {
        const wobble = Math.sin(x * 0.85 + phase) * 0.9;
        const band = Math.sin((y + wobble) * 1.15 + phase) > 0.2;

        ctx.fillStyle = band ? '#c7b17c' : '#dfcc97';
        if (random() < 0.16) ctx.fillStyle = band ? '#e8d6a4' : '#bda772';

        // Only every third column of the crest gets painted, which leaves the ripple broken up.
        if (Math.abs(((x + wave * 0.5) | 0) % 3) === 0) {
          ctx.fillRect(x0 + x, y0 + Math.round(y + 0), 1, 1);
        }
      }
    }

    ctx.strokeStyle = 'rgba(240, 226, 187, 0.55)';
    ctx.lineWidth = 1;
    for (let crest = 0; crest < 3; crest += 1) {
      ctx.beginPath();
      const yy = y0 + 3 + crest * 5;
      for (let x = 0; x <= TILE; x += 2) {
        ctx.lineTo(x0 + x, yy + Math.sin(x * 0.8 + crest) * 1.2);
      }
      ctx.stroke();
    }

    spray(ctx, x0, y0, random, '#efe0b4', 7);
  };
}

// ---- gravel: flat stones with a lit top-left corner each ----
function gravelTile() {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#83796b');
    speckle(ctx, x0, y0, random, ['#786e60', '#8e8475', '#6c6357', '#9b9080'], 0.5);

    const stoneTones = ['#a89c8b', '#6a6156', '#b6ab99', '#5c554b'];
    for (let stone = 0; stone < 13; stone += 1) {
      const x = x0 + 1 + Math.floor(random() * 13);
      const y = y0 + 1 + Math.floor(random() * 13);
      const radius = 1 + Math.floor(random() * 2);

      ctx.fillStyle = stoneTones[stone % 4];
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * 0.8, random() * 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x - radius, y - radius, 1, 1);
    }

    spray(ctx, x0, y0, random, '#c9bfae', 6);
  };
}

// ---- basalt: cooling columns, dark seams, one lit edge beside each seam ----
function basaltTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#353b44');
    speckle(ctx, x0, y0, random, ['#2e343c', '#3f4651', '#292e35', '#4a525e'], 0.5);

    for (let seam = 0; seam < 3; seam += 1) {
      const x = x0 + 2 + ((seam * 5 + v) % 13);
      ctx.fillStyle = '#20242a';
      ctx.fillRect(x, y0, 1, TILE);
      ctx.fillStyle = '#59616d';
      ctx.fillRect(x + 1, y0, 1, TILE);
    }

    ctx.fillStyle = '#1d2127';
    ctx.fillRect(x0, y0 + 5 + v, TILE, 1);
    ctx.fillRect(x0, y0 + 12, TILE, 1);

    spray(ctx, x0, y0, random, '#646d7a', 10);
    spray(ctx, x0, y0, random, '#87919f', 4);
  };
}

// ---- mossy basalt: the same rock under a veil of weed tufts ----
function mossyTile(v) {
  const rock = basaltTile(v);
  return (ctx, x0, y0, random) => {
    rock(ctx, x0, y0, random);

    ctx.globalAlpha = 0.85;
    for (let tuft = 0; tuft < 16; tuft += 1) {
      const x = x0 + Math.floor(random() * TILE);
      const y = y0 + Math.floor(random() * TILE);
      ctx.fillStyle = random() < 0.5 ? '#4c6b45' : '#3d5a3c';
      ctx.fillRect(x, y, 1 + Math.floor(random() * 3), 1 + Math.floor(random() * 2));
    }
    ctx.globalAlpha = 1;

    spray(ctx, x0, y0, random, '#7fa06a', 6);
  };
}

// ---- coral stone: porous, with pale polyp rings ----
function coralStoneTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#b06f72');
    speckle(ctx, x0, y0, random, ['#a8676b', '#b97b7d', '#9c5d62', '#c18686'], 0.42);

    for (let pit = 0; pit < 10; pit += 1) {
      const x = x0 + 1 + Math.floor(random() * 13);
      const y = y0 + 1 + Math.floor(random() * 13);
      ctx.fillStyle = '#7d474e';
      ctx.fillRect(x, y, 2, 2);
      ctx.fillStyle = '#d49a94';
      ctx.fillRect(x, y, 1, 1);
    }

    for (let ring = 0; ring < 3; ring += 1) {
      const x = x0 + 3 + ring * 4 + v;
      const y = y0 + 3 + ((ring * 5) % 10);
      ctx.strokeStyle = '#e0b2a8';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    spray(ctx, x0, y0, random, '#f0c7ba', 7);
  };
}

// ---- brain coral: two families of sine curves crossing into a maze ----
function brainCoralTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#c7a06c');
    speckle(ctx, x0, y0, random, ['#bf9663', '#d0ab76', '#b78c5c'], 0.3);

    for (let y = 0; y < TILE; y += 1) {
      for (let x = 0; x < TILE; x += 1) {
        const along = Math.sin((x + Math.sin(y * 0.6 + v) * 2.2) * 0.9 + y * 0.35);
        const across = Math.sin((y + Math.cos(x * 0.55) * 2.4) * 1.1 - x * 0.3);
        const groove = along + across;

        if (groove > 0.9) {
          ctx.fillStyle = '#8c673f';
          ctx.fillRect(x0 + x, y0 + y, 1, 1);
        } else if (groove < -1.0) {
          ctx.fillStyle = '#e2c18d';
          ctx.fillRect(x0 + x, y0 + y, 1, 1);
        }
      }
    }

    spray(ctx, x0, y0, random, '#f1d8a9', 6);
  };
}

// ---- sea-glass: translucent panes with diagonal light streaks ----
function seaGlassTile(v) {
  return (ctx, x0, y0, random) => {
    ctx.clearRect(x0, y0, TILE, TILE);

    ctx.fillStyle = v === 0 ? 'rgba(126, 201, 198, 0.52)' : 'rgba(142, 195, 214, 0.5)';
    ctx.fillRect(x0, y0, TILE, TILE);

    // A bright lip along the top and the left edge, as if lit from above the water.
    ctx.fillStyle = 'rgba(224, 250, 242, 0.35)';
    ctx.fillRect(x0, y0, TILE, 2);
    ctx.fillRect(x0, y0, 2, TILE);

    ctx.strokeStyle = 'rgba(230, 255, 250, 0.65)';
    ctx.lineWidth = 1;
    for (let streak = 0; streak < 3; streak += 1) {
      const x = x0 + 2 + streak * 5;
      ctx.beginPath();
      ctx.moveTo(x, y0 + 14);
      ctx.lineTo(x + 4, y0 + 2);
      ctx.stroke();
    }

    for (let glint = 0; glint < 5; glint += 1) {
      const x = x0 + 2 + Math.floor(random() * 12);
      const y = y0 + 2 + Math.floor(random() * 12);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(x, y, 1, 1);
    }

    ctx.strokeStyle = 'rgba(70, 120, 120, 0.7)';
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, TILE - 1, TILE - 1);
  };
}

// ---- shell plate: calm nacre bands, a pearly sheen, one growth line and a radial rib ----
function shellPlateTile(v) {
  const NACRE = ['#fdeade', '#f9dcd0', '#ffe7d9', '#ffd0bd', '#fbdfd4'];

  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#f8ded2');

    for (let y = 0; y < TILE; y += 1) {
      ctx.fillStyle = NACRE[(Math.floor(y / 4) + v) % NACRE.length];
      ctx.fillRect(x0, y0 + y, TILE, 1);
    }

    const sheen = ctx.createLinearGradient(x0, y0, x0 + TILE, y0 + TILE);
    sheen.addColorStop(0, 'rgba(255, 248, 238, 0)');
    sheen.addColorStop(0.45 + v * 0.05, 'rgba(255, 243, 230, 0.5)');
    sheen.addColorStop(1, 'rgba(255, 156, 132, 0.2)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x0, y0, TILE, TILE);

    ctx.strokeStyle = 'rgba(214, 132, 112, 0.42)';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 8 + v);
    ctx.lineTo(x0 + TILE, y0 + 8 + v);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 244, 232, 0.65)';
    ctx.fillRect(x0 + 3 + v * 4, y0, 1, TILE);

    spray(ctx, x0, y0, random, '#fff2e6', 4);
    spray(ctx, x0, y0, random, '#ffb9a4', 2);
  };
}

// ---- pearl brick: two offset courses, every brick with a pearl at its heart ----
function pearlBrickTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#f6ded6');
    ctx.fillStyle = '#edcec6';
    ctx.fillRect(x0, y0, TILE, TILE);

    for (let course = 0; course < 2; course += 1) {
      const y = y0 + course * 8;
      const shift = course === 0 ? 0 : -4;

      for (let brick = -1; brick < 3; brick += 1) {
        const x = x0 + brick * 8 + shift + 2;

        ctx.fillStyle = course === 0 ? '#fff0e6' : '#fbe2d7';
        ctx.fillRect(x, y + 1, 7, 6);

        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x + 1, y + 2, 5, 1);

        const pearlX = x + 3 + (v % 2);
        const pearlY = y + 3;
        ctx.fillStyle = '#fff8fd';
        ctx.beginPath();
        ctx.arc(pearlX + 0.5, pearlY + 0.5, 1.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffbfa9';
        ctx.fillRect(pearlX, pearlY, 1, 1);
      }
    }

    spray(ctx, x0, y0, random, '#fff6ec', 5);
    spray(ctx, x0, y0, random, '#ffb9a4', 3);
  };
}

// ---- driftwood: four sawn planks with grain, plus a knot or an old nail ----
function driftwoodTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#8c6a45');

    for (let y = 0; y < TILE; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? '#9a7850' : '#84613e';
      ctx.fillRect(x0, y0 + y, TILE, 4);

      ctx.fillStyle = '#5e432a';
      ctx.fillRect(x0, y0 + y + 3, TILE, 1);

      ctx.fillStyle = 'rgba(112, 82, 51, 0.7)';
      for (let grain = 0; grain < 4; grain += 1) {
        ctx.fillRect(x0 + Math.floor(random() * 15), y0 + y + Math.floor(random() * 3), 2, 1);
      }

      ctx.fillStyle = 'rgba(196, 164, 116, 0.5)';
      ctx.fillRect(x0, y0 + y + 1, TILE, 1);
    }

    if (v === 1) {
      // A knot worn smooth by the sea.
      ctx.fillStyle = '#5a3f28';
      ctx.beginPath();
      ctx.ellipse(x0 + 8, y0 + 8, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a98457';
      ctx.fillRect(x0 + 7, y0 + 7, 2, 1);
    }

    if (v === 2) {
      // The rusted stub of an iron nail.
      ctx.fillStyle = '#4b4a44';
      ctx.fillRect(x0 + 11, y0 + 6, 2, 2);
      ctx.fillStyle = '#7a6a50';
      ctx.fillRect(x0 + 11, y0 + 5, 1, 1);
    }

    spray(ctx, x0, y0, random, '#b99663', 5);
  };
}

// ---- kelp: three olive ribbons swaying up the tile, with bladder floats ----
function kelpTile(v) {
  return (ctx, x0, y0, random) => {
    ctx.clearRect(x0, y0, TILE, TILE);

    for (let ribbon = 0; ribbon < 3; ribbon += 1) {
      const centre = 2 + ribbon * 5 + v;

      for (let y = 0; y < TILE; y += 1) {
        const sway = Math.sin(y * 0.5 + ribbon * 2) * 1.5 + (v === 1 ? 1 : -1);
        const width = 2 + (ribbon % 2);
        const x = Math.round(centre + sway);

        ctx.fillStyle = ribbon % 2 === 0 ? '#4f7b3c' : '#679a4a';
        ctx.fillRect(x0 + x, y0 + y, width, 1);
      }

      ctx.fillStyle = '#3a5e2d';
      ctx.fillRect(x0 + Math.round(centre - 1), y0 + 2, 1, TILE - 4);

      ctx.fillStyle = '#a4c46a';
      ctx.fillRect(x0 + Math.round(centre + 1), y0 + 4 + ribbon * 3, 2, 2);
    }

    for (let fleck = 0; fleck < 8; fleck += 1) {
      ctx.fillStyle = 'rgba(184, 216, 121, 0.8)';
      ctx.fillRect(x0 + Math.floor(random() * TILE), y0 + Math.floor(random() * TILE), 1, 1);
    }
  };
}

// ---- sponge: orange body honeycombed with dark pores ----
function spongeTile() {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#c9863f');
    speckle(ctx, x0, y0, random, ['#bd7a37', '#d6944b', '#b06f30', '#e0a35a'], 0.45);

    for (let pore = 0; pore < 12; pore += 1) {
      const x = x0 + 1 + Math.floor(random() * 13);
      const y = y0 + 1 + Math.floor(random() * 13);
      const radius = 1 + Math.floor(random() * 2);

      ctx.fillStyle = '#7a4a1e';
      ctx.beginPath();
      ctx.arc(x + 0.5, y + 0.5, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e9b06b';
      ctx.fillRect(x, y, 1, 1);
    }

    spray(ctx, x0, y0, random, '#f3c382', 7);
  };
}

// ---- glow-ore: dark rock cut by bright turquoise veins and a few crystals ----
function glowOreTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#2c3b40');
    speckle(ctx, x0, y0, random, ['#253338', '#34464c', '#1f2c31', '#3d5258'], 0.5);

    for (let vein = 0; vein < 3; vein += 1) {
      let x = x0 + 2 + vein * 4 + v;
      let y = y0 + 13;

      for (let step = 0; step < 12; step += 1) {
        ctx.fillStyle = '#2fb8a8';
        ctx.fillRect(x, y, 2, 1);
        ctx.fillStyle = '#8ff3da';
        ctx.fillRect(x, y, 1, 1);

        // The vein wanders one pixel left or right as it climbs, and never leaves the tile.
        x += random() < 0.52 ? 1 : -1;
        y -= 1;
        if (x < x0 + 1) x = x0 + 1;
        if (x > x0 + 13) x = x0 + 13;
      }
    }

    for (let crystal = 0; crystal < 4; crystal += 1) {
      const x = x0 + 3 + Math.floor(random() * 10);
      const y = y0 + 3 + Math.floor(random() * 10);

      ctx.fillStyle = '#c8fff1';
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = 'rgba(94, 246, 215, 0.5)';
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    }

    spray(ctx, x0, y0, random, '#59d7c4', 6);
  };
}

// ---- lantern jelly: a glowing bell hanging in a dark frame, tentacles trailing down ----
function lanternJellyTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#6b4c3a');

    // Halo, bell, and the hot centre of the jelly.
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

    for (let tentacle = 0; tentacle < 4; tentacle += 1) {
      const x = x0 + 4 + tentacle * 3;
      ctx.fillStyle = tentacle % 2 === 0 ? '#f0bd6d' : '#c98d43';
      for (let y = 9; y < 15; y += 1) {
        const wiggle = Math.round(Math.sin(y * 0.9 + tentacle + v) * 0.8);
        ctx.fillRect(x + wiggle, y0 + y, 1, 1);
      }
    }

    ctx.fillStyle = 'rgba(42, 26, 18, 0.9)';
    ctx.fillRect(x0, y0, TILE, 1);
    ctx.fillRect(x0, y0, 1, TILE);
    ctx.fillRect(x0, y0 + 15, TILE, 1);
    ctx.fillRect(x0 + 15, y0, 1, TILE);

    spray(ctx, x0, y0, random, '#ffe6ab', 5);
  };
}

// ---- giant clam: a ribbed fan of a shell, mouth open on a pearl ----
function clamTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#6d8a83');

    ctx.fillStyle = '#cbbfa8';
    ctx.beginPath();
    ctx.moveTo(x0 + 8, y0 + 14);
    ctx.lineTo(x0 + 2, y0 + 4);
    ctx.quadraticCurveTo(x0 + 8, y0 + 1, x0 + 14, y0 + 4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#9c8f78';
    for (let rib = 0; rib < 6; rib += 1) {
      ctx.beginPath();
      ctx.moveTo(x0 + 8, y0 + 14);
      ctx.lineTo(x0 + 3 + rib * 2, y0 + 3 + (rib % 2));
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

    spray(ctx, x0, y0, random, '#e9ddc7', 5);
  };
}

// ---- coral branch: four fans growing up out of the bottom of the tile ----
function coralBranchTile(v) {
  const TONES = [
    ['#d9808f', '#f0a4ae'],
    ['#de9a52', '#f2bd74'],
    ['#a87fd0', '#c8a6e8'],
  ][v % 3];

  return (ctx, x0, y0, random) => {
    ctx.clearRect(x0, y0, TILE, TILE);

    for (let branch = 0; branch < 4; branch += 1) {
      let x = x0 + 4 + branch * 3;
      let y = y0 + 15;

      for (let step = 0; step < 11; step += 1) {
        ctx.fillStyle = TONES[step % 2];
        ctx.fillRect(x, y, 2, 1);
        y -= 1;
        // Every third step the branch forks left or right.
        if (step % 3 === 2) x += random() < 0.5 ? -1 : 1;
      }

      // A pale polyp tip where the branch stopped.
      ctx.fillStyle = 'rgba(255, 240, 220, 0.75)';
      ctx.fillRect(x, y, 1, 1);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let sparkle = 0; sparkle < 7; sparkle += 1) {
      ctx.fillRect(x0 + 2 + Math.floor(random() * 12), y0 + 2 + Math.floor(random() * 12), 1, 1);
    }
  };
}

// ---- treasure chest: strapped planks, a gold band, a lock and a lit keyhole ----
function chestTile() {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#6d4c2e');

    for (let y = 0; y < TILE; y += 4) {
      ctx.fillStyle = y < 6 ? '#7f5a36' : '#684a2c';
      ctx.fillRect(x0, y0 + y, TILE, 4);
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(x0, y0 + y + 3, TILE, 1);
    }

    ctx.fillStyle = '#c9a45a';
    ctx.fillRect(x0, y0 + 6, TILE, 2);
    ctx.fillRect(x0 + 6, y0, 2, TILE);
    ctx.fillRect(x0 + 12, y0, 1, TILE);

    ctx.fillStyle = '#4a3a20';
    ctx.fillRect(x0 + 6, y0 + 6, 4, 4);

    ctx.fillStyle = '#ffe6a8';
    ctx.fillRect(x0 + 7, y0 + 7, 2, 2);

    ctx.fillStyle = '#8a6a3a';
    ctx.fillRect(x0 + 1, y0 + 1, TILE - 2, 1);

    spray(ctx, x0, y0, random, '#a98457', 6);
  };
}

// ---- ridge shell: fine growth striations with a pale lit crest, and a pearl wash in one corner ----
function ridgeShellTile(v) {
  return (ctx, x0, y0, random) => {
    flood(ctx, x0, y0, '#f2d2bd');

    for (let y = 0; y < TILE; y += 1) {
      const fold = Math.sin((y + v * 2.5) * 0.9) * 0.5 + 0.5;

      ctx.fillStyle = fold > 0.62 ? '#e8bfa7' : '#f4d5c0';
      ctx.fillRect(x0, y0 + y, TILE, 1);

      if (fold > 0.9) {
        ctx.fillStyle = '#ffe3d0';
        ctx.fillRect(x0, y0 + y, TILE, 1);
      }
    }

    const sheen = ctx.createLinearGradient(x0, y0, x0 + TILE, y0 + TILE);
    sheen.addColorStop(0, 'rgba(255, 248, 238, 0.3)');
    sheen.addColorStop(0.55, 'rgba(255, 240, 228, 0)');
    sheen.addColorStop(1, 'rgba(255, 160, 134, 0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x0, y0, TILE, TILE);

    spray(ctx, x0, y0, random, '#fff0df', 4);
    spray(ctx, x0, y0, random, '#ffbda8', 2);
  };
}

/** One entry per tile, in atlas order, matching the tile ranges in block-registry. */
const PAINTERS = [
  ...[0, 1, 2].map((i) => sandTile(i)),
  ...[0, 1, 2].map((i) => rippledTile(i)),
  ...Array.from({ length: 3 }, () => gravelTile()),
  ...[0, 1, 2].map((i) => basaltTile(i)),
  ...[0, 1].map((i) => mossyTile(i)),
  ...[0, 1, 2].map((i) => coralStoneTile(i)),
  ...[0, 1].map((i) => brainCoralTile(i)),
  ...[0, 1].map((i) => seaGlassTile(i)),
  ...[0, 1, 2].map((i) => shellPlateTile(i)),
  ...[0, 1].map((i) => pearlBrickTile(i)),
  ...[0, 1, 2].map((i) => driftwoodTile(i)),
  ...[0, 1].map((i) => kelpTile(i)),
  ...Array.from({ length: 2 }, () => spongeTile()),
  ...[0, 1, 2].map((i) => glowOreTile(i)),
  ...[0, 1].map((i) => lanternJellyTile(i)),
  ...[0, 1].map((i) => clamTile(i)),
  ...[0, 1, 2].map((i) => coralBranchTile(i)),
  chestTile(),
  ridgeShellTile(0),
];

/** Paint every tile once into the atlas canvas; the renderer samples it without filtering. */
export function createBlockAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_PX;
  canvas.height = TILE_PX * ATLAS_ROWS;

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  PAINTERS.forEach((paintTile, tile) => {
    // A fixed seed per tile: the same atlas on every run, and on every machine.
    const random = createRandom(0x51de + tile * 7919);
    const x0 = (tile % ATLAS_COLS) * TILE_PX;
    const y0 = Math.floor(tile / ATLAS_COLS) * TILE_PX;

    ctx.clearRect(x0, y0, TILE_PX, TILE_PX);
    paintTile(ctx, x0, y0, random, tile);
  });

  return canvas;
}

/** One block's 32 by 32 hotbar icon, blown up from its atlas tile with hard edges. */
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
