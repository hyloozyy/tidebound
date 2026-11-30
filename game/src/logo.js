// The TIDEBOUND wordmark as inline SVG, built once per slot so the title card, the pause and end
// cards and the small badge in the HUD corner all wear the same logo: a bold rounded title filled
// with a pearl-to-coral gradient over a navy stroke and a sea-glass glow, a spiral conch beside it,
// and three bubbles drifting up off the last letter.

let slot = 0;

// The conch: the same spiral stroked twice, navy underneath and the pearl-to-teal gradient on top,
// with a gold lip and one highlight. Drawn on a 64-unit grid.
function conchSvg(tag) {
  const spiral = 'M14 49C4 37 8 19 24 11c14-8 30 0 32 14 2 12-8 22-19 21-9-1-15-9-12-17 2-7 10-10 16-7 5 3 6 9 2 13-3 3-8 2-9-2';
  const stroke = 'stroke-linecap="round" stroke-linejoin="round" fill="none"';
  return `<svg class="logo-conch" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${tag}-shell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#f6ead8"/>
          <stop offset="0.5" stop-color="#7fe3d6"/>
          <stop offset="1" stop-color="#0f6f7a"/>
        </linearGradient>
      </defs>
      <path d="${spiral}" ${stroke} stroke="#071a2b" stroke-width="9"/>
      <path d="${spiral}" ${stroke} stroke="url(#${tag}-shell)" stroke-width="5"/>
      <path d="M13 48c-4 4-6 8-5 11l10-4" fill="none" stroke="#ffc861" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="30" cy="15" r="2.2" fill="#fff7ea" opacity="0.9"/>
    </svg>`;
}

// The word itself: one text node, thick navy stroke painted under the gradient fill, two drop
// shadows in sea glass for the glow, measured on a 640x124 viewBox.
function wordSvg(tag) {
  return `<svg class="logo-word" viewBox="0 0 640 124" role="img" aria-label="Tidebound">
        <defs>
          <linearGradient id="${tag}-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#fff8ec"/>
            <stop offset="0.38" stop-color="#f6ead8"/>
            <stop offset="0.72" stop-color="#ffc861"/>
            <stop offset="1" stop-color="#ff7b6b"/>
          </linearGradient>
          <filter id="${tag}-glow" x="-30%" y="-40%" width="160%" height="190%">
            <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#7fe3d6" flood-opacity="0.8"/>
            <feDropShadow dx="0" dy="0" stdDeviation="17" flood-color="#7fe3d6" flood-opacity="0.45"/>
          </filter>
        </defs>
        <text class="logo-text" x="320" y="100" text-anchor="middle"
          fill="url(#${tag}-fill)" stroke="#071a2b" stroke-width="11" stroke-linejoin="round"
          paint-order="stroke fill" filter="url(#${tag}-glow)">TIDEBOUND</text>
      </svg>`;
}

export function logoMarkup() {
  const tag = `logo-${slot++}`;
  return `
  <div class="logo">
    ${conchSvg(tag)}
    <div class="logo-stack">
      ${wordSvg(tag)}
      <div class="logo-deep">DEEP</div>
      <div class="logo-bubbles" aria-hidden="true"><i></i><i></i><i></i></div>
    </div>
  </div>`;
}
