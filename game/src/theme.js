// One palette for the whole dive: deep navy, ocean teal, sea glass, pearl, coral, warm gold and ink.
// game/theme.css declares the same values as custom properties for the DOM; import these when a
// 2D canvas or a three.js material needs the colours without touching the stylesheet.

export const PALETTE = {
  navy: '#071a2b',
  ocean: '#0f6f7a',
  seaglass: '#7fe3d6',
  pearl: '#f6ead8',
  coral: '#ff7b6b',
  gold: '#ffc861',
  ink: '#04161c',
};

/** A palette colour as 'rgba(...)' with the alpha you ask for, for canvas fills and glows. */
export function rgba(hex, alpha) {
  const packed = Number.parseInt(hex.slice(1), 16);
  const red = (packed >> 16) & 255;
  const green = (packed >> 8) & 255;
  const blue = packed & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
