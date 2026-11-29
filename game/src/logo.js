// The TIDEBOUND wordmark, drawn once as inline SVG so the title card and the small HUD badge share it:
// an extra-bold Baloo 2 title with a pearl-to-coral gradient, a dark navy outline, a soft sea-glass
// glow, a spiral conch icon beside it and a few rising bubbles.

let sequence = 0;

export function logoMarkup() {
  const id = `logo-${sequence++}`;
  return `
  <div class="logo">
    <svg class="logo-conch" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-conch" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#f6ead8"/>
          <stop offset="0.5" stop-color="#7fe3d6"/>
          <stop offset="1" stop-color="#0f6f7a"/>
        </linearGradient>
      </defs>
      <path d="M14 49C4 37 8 19 24 11c14-8 30 0 32 14 2 12-8 22-19 21-9-1-15-9-12-17 2-7 10-10 16-7 5 3 6 9 2 13-3 3-8 2-9-2"
        fill="none" stroke="#071a2b" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M14 49C4 37 8 19 24 11c14-8 30 0 32 14 2 12-8 22-19 21-9-1-15-9-12-17 2-7 10-10 16-7 5 3 6 9 2 13-3 3-8 2-9-2"
        fill="none" stroke="url(#${id}-conch)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M13 48c-4 4-6 8-5 11l10-4" fill="none" stroke="#ffc861" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="30" cy="15" r="2.2" fill="#fff7ea" opacity="0.9"/>
    </svg>
    <div class="logo-stack">
      <svg class="logo-word" viewBox="0 0 640 124" role="img" aria-label="Tidebound">
        <defs>
          <linearGradient id="${id}-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#fff8ec"/>
            <stop offset="0.38" stop-color="#f6ead8"/>
            <stop offset="0.72" stop-color="#ffc861"/>
            <stop offset="1" stop-color="#ff7b6b"/>
          </linearGradient>
          <filter id="${id}-glow" x="-30%" y="-40%" width="160%" height="190%">
            <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#7fe3d6" flood-opacity="0.8"/>
            <feDropShadow dx="0" dy="0" stdDeviation="17" flood-color="#7fe3d6" flood-opacity="0.45"/>
          </filter>
        </defs>
        <text class="logo-text" x="320" y="100" text-anchor="middle"
          fill="url(#${id}-fill)" stroke="#071a2b" stroke-width="11" stroke-linejoin="round"
          paint-order="stroke fill" filter="url(#${id}-glow)">TIDEBOUND</text>
      </svg>
      <div class="logo-deep">DEEP</div>
      <div class="logo-bubbles" aria-hidden="true"><i></i><i></i><i></i></div>
    </div>
  </div>`;
}
