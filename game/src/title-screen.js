// The three places the game stops: the title card over the live reef, the pause veil, and the end card
// for a drowned diver or for eight currents survived. One module owns those DOM screens and buttons.

import { logoMarkup } from './logo.js';

export function createTitleScreen({ onPlay, onResume, onRestart }) {
  const title = document.getElementById('title-screen');
  for (const id of ['title-logo', 'end-logo', 'pause-logo']) {
    const slot = document.getElementById(id);
    if (slot) slot.innerHTML = logoMarkup();
  }
  const end = document.getElementById('end-screen');
  const pause = document.getElementById('pause-screen');
  const playButton = document.getElementById('play-btn');
  const restartButton = document.getElementById('restart-btn');
  const resumeButton = document.getElementById('resume-btn');
  const pauseRestart = document.getElementById('pause-restart-btn');
  const endKicker = document.getElementById('end-kicker');
  const endTitle = document.getElementById('end-title');
  const endSub = document.getElementById('end-sub');
  const endScore = document.getElementById('end-score');
  const endCurrents = document.getElementById('end-currents');
  const endPearls = document.getElementById('end-pearls');
  const endSealed = document.getElementById('end-sealed');

  playButton.addEventListener('click', () => onPlay());
  restartButton.addEventListener('click', () => onRestart());
  resumeButton.addEventListener('click', () => onResume());
  pauseRestart.addEventListener('click', () => onRestart());

  function hideAll() {
    title.classList.add('hidden');
    end.classList.add('hidden');
    pause.classList.add('hidden');
  }

  function showTitle() {
    hideAll();
    title.classList.remove('hidden');
  }

  function showPause() {
    hideAll();
    pause.classList.remove('hidden');
  }

  function showEnd(kind, stats) {
    hideAll();
    end.classList.remove('hidden', 'lost', 'won');
    end.classList.add(kind);
    if (kind === 'won') {
      endKicker.textContent = 'EIGHT CURRENTS SURVIVED';
      endTitle.textContent = 'THE DEEP ACCEPTS YOU';
      endSub.textContent = 'Your sealed reef-house held through every current. Somewhere above, the sun finds the shell.';
    } else {
      endKicker.textContent = 'YOUR BREATH RAN OUT';
      endTitle.textContent = 'THE DEEP TOOK YOU';
      endSub.textContent = 'The sea keeps what it catches. Seal a room, patch the cracks, and keep an air vent in sight.';
    }
    endScore.textContent = String(stats.score);
    endCurrents.textContent = String(stats.currents ?? stats.tides ?? 0);
    endPearls.textContent = String(stats.pearls);
    endSealed.textContent = String(stats.sealed ?? 0);
  }

  function anyVisible() {
    return !title.classList.contains('hidden') || !end.classList.contains('hidden') || !pause.classList.contains('hidden');
  }

  return { showTitle, showPause, showEnd, hideAll, anyVisible };
}
