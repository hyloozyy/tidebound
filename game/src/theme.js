// The one palette for the whole game: deep navy, ocean teal, sea-glass, pearl, coral and warm gold.
// The same six values live as CSS custom properties in game/theme.css; import these when a canvas or
// a three.js material needs the palette without reading the stylesheet.

export const PALETTE = {
  navy: '#071a2b',
  ocean: '#0f6f7a',
  seaglass: '#7fe3d6',
  pearl: '#f6ead8',
  coral: '#ff7b6b',
  gold: '#ffc861',
  ink: '#04161c',
};

/** 'rgba()' for the same hex at an alpha, for canvas overlays. */
export function rgba(hex, alpha) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
