// The three places the game stops: the title card over the island, the pause veil, and the end card
// for a drowning or for the tenth tide. One small module owns those DOM screens and their buttons.

export function createTitleScreen({ onPlay, onResume, onRestart }) {
  const title = document.getElementById('title-screen');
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
  const endTides = document.getElementById('end-tides');
  const endPearls = document.getElementById('end-pearls');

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
      endKicker.textContent = 'TEN TIDES SURVIVED';
      endTitle.textContent = 'THE TIDE TURNS';
      endSub.textContent = 'You kept a dry room above a drowning island. The sea falls back.';
    } else {
      endKicker.textContent = 'YOUR AIR RAN OUT';
      endTitle.textContent = 'THE SEA TOOK YOU';
      endSub.textContent = 'The tide keeps what it catches. Build a sealed room, and a way up to the air.';
    }
    endScore.textContent = String(stats.score);
    endTides.textContent = String(stats.tides);
    endPearls.textContent = String(stats.pearls);
  }

  function anyVisible() {
    return !title.classList.contains('hidden') || !end.classList.contains('hidden') || !pause.classList.contains('hidden');
  }

  return { showTitle, showPause, showEnd, hideAll, anyVisible };
}
