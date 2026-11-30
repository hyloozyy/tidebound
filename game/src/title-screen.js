// The three moments the dive stops: the title card laid over the live reef, the pause veil while the
// player steps away, and the closing card for a drowned diver or for eight currents survived. This
// module owns those screens and their buttons, and nothing else touches their visibility.

import { logoMarkup } from './logo.js';

export function createTitleScreen({ onPlay, onResume, onRestart }) {
  const screens = {
    title: document.getElementById('title-screen'),
    pause: document.getElementById('pause-screen'),
    end: document.getElementById('end-screen'),
  };

  // Every logo slot gets the same wordmark; the slots differ only by their CSS class.
  for (const slotId of ['title-logo', 'end-logo', 'pause-logo']) {
    const slot = document.getElementById(slotId);
    if (slot) slot.innerHTML = logoMarkup();
  }

  const buttons = {
    play: document.getElementById('play-btn'),
    restart: document.getElementById('restart-btn'),
    resume: document.getElementById('resume-btn'),
    pauseRestart: document.getElementById('pause-restart-btn'),
  };
  const copy = {
    kicker: document.getElementById('end-kicker'),
    title: document.getElementById('end-title'),
    sub: document.getElementById('end-sub'),
    score: document.getElementById('end-score'),
    currents: document.getElementById('end-currents'),
    pearls: document.getElementById('end-pearls'),
    sealed: document.getElementById('end-sealed'),
  };

  buttons.play.addEventListener('click', () => onPlay());
  buttons.restart.addEventListener('click', () => onRestart());
  buttons.resume.addEventListener('click', () => onResume());
  buttons.pauseRestart.addEventListener('click', () => onRestart());

  function hideAll() {
    screens.title.classList.add('hidden');
    screens.pause.classList.add('hidden');
    screens.end.classList.add('hidden');
  }

  function only(screen) {
    hideAll();
    screen.classList.remove('hidden');
  }

  function showTitle() {
    only(screens.title);
  }

  function showPause() {
    only(screens.pause);
  }

  function showEnd(kind, stats) {
    only(screens.end);
    screens.end.classList.remove('lost', 'won');
    screens.end.classList.add(kind);

    const survived = kind === 'won';
    copy.kicker.textContent = survived ? 'EIGHT CURRENTS SURVIVED' : 'YOUR BREATH RAN OUT';
    copy.title.textContent = survived ? 'THE DEEP ACCEPTS YOU' : 'THE DEEP TOOK YOU';
    copy.sub.textContent = survived
      ? 'Your sealed reef-house held through every current. Somewhere above, the sun finds the shell.'
      : 'The sea keeps what it catches. Seal a room, patch the cracks, and keep an air vent in sight.';

    copy.score.textContent = String(stats.score);
    copy.currents.textContent = String(stats.currents ?? stats.tides ?? 0);
    copy.pearls.textContent = String(stats.pearls);
    copy.sealed.textContent = String(stats.sealed ?? 0);
  }

  function anyVisible() {
    const showing = [screens.title, screens.pause, screens.end];
    return showing.some((screen) => !screen.classList.contains('hidden'));
  }

  return { showTitle, showPause, showEnd, hideAll, anyVisible };
}
