'use strict';

// ── ALL EMOJI POOL ────────────────────────────────────────
const EMOJI_POOL = [
  '🦊','🐬','🌸','🍋','🦋','🪐','🎸','🍄',
  '🐙','🦄','🍉','🔮','🦁','🌊','🎯','🍓',
  '🐸','🦚','🌙','⚡','🎪','🦀','🍀','🏔️'
];

// ── DIFFICULTY CONFIG ─────────────────────────────────────
const DIFF = {
  easy:   { label: '🌿 Easy',   time: 60, penalty: 1, bonus: 1,   startScore: 20 },
  medium: { label: '🔥 Medium', time: 40, penalty: 2, bonus: 1.5, startScore: 20 },
  hard:   { label: '💀 Hard',   time: 25, penalty: 3, bonus: 2,   startScore: 20 },
};

// ── ROUND CONFIG: pairs per round (starts at 4, +1 each round, max 12) ───────
const MAX_ROUNDS   = 6;
const START_PAIRS  = 4;  // Round 1 has 4 pairs = 8 cards
const MATCH_BONUS  = 4;

// ── DOM ───────────────────────────────────────────────────
const board        = document.getElementById('gameBoard');
const scoreEl      = document.querySelector('.score');
const highscoreEl  = document.querySelector('.highscore');
const pairsEl      = document.querySelector('.pairs-found');
const progressEl   = document.querySelector('.progress-inner');
const progressLbl  = document.getElementById('progressLabel');
const timerNumEl   = document.getElementById('timerNum');
const ringFill     = document.getElementById('ringFill');
const roundNumEl   = document.querySelector('.round-num');
const playerEl     = document.querySelector('.player');
const diffBadgeEl  = document.getElementById('diffBadge');

const nameOverlay  = document.getElementById('nameOverlay');
const nameInput    = document.getElementById('nameInput');
const startBtn     = document.getElementById('startBtn');
const diffBtns     = document.querySelectorAll('.diff-btn');

const roundOverlay = document.getElementById('roundOverlay');
const roundEmoji   = document.getElementById('roundEmoji');
const roundTitle   = document.getElementById('roundTitle');
const roundSub     = document.getElementById('roundSub');
const rstScore     = document.getElementById('rstScore');
const rstTime      = document.getElementById('rstTime');
const rstBonus     = document.getElementById('rstBonus');
const nextCards    = document.getElementById('nextCards');
const nextPreview  = document.getElementById('nextPreview');
const nextRoundBtn = document.getElementById('nextRoundBtn');

const winOverlay   = document.getElementById('winOverlay');
const finalScore   = document.getElementById('finalScore');
const finalRounds  = document.getElementById('finalRounds');
const finalBest    = document.getElementById('finalBest');
const winAgainBtn  = document.getElementById('winAgainBtn');

const loseOverlay  = document.getElementById('loseOverlay');
const loseTitle    = document.getElementById('loseTitle');
const loseSub      = document.getElementById('loseSub');
const loseAgainBtn = document.getElementById('loseAgainBtn');

const againBtn     = document.querySelector('.again');

// ── STATE ─────────────────────────────────────────────────
let diff, curRound, curScore, highscore;
let matchedCards, totalPairs;
let firstCard, secondCard, anyFlipped, lockBoard;
let timerInterval, timeLeft, maxTime;
let gameOver, roundOver;
let selectedDiff = 'easy';

// ── DIFF SELECTOR ─────────────────────────────────────────
diffBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    diffBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedDiff = btn.dataset.diff;
  });
});

// ── START ─────────────────────────────────────────────────
startBtn.addEventListener('click', () => {
  const name = nameInput.value.trim() || 'Player';
  playerEl.textContent = name;
  diff = DIFF[selectedDiff];
  diffBadgeEl.textContent = diff.label;
  highscore = 0;
  highscoreEl.textContent = 0;
  nameOverlay.classList.add('hidden');
  nameOverlay.style.display = 'none';
  startRound(1, diff.startScore);
});

nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') startBtn.click(); });

// ── ROUND START ───────────────────────────────────────────
const startRound = (round, score) => {
  curRound     = round;
  curScore     = score;
  totalPairs   = Math.min(START_PAIRS + (round - 1), 12);
  matchedCards = 0;
  firstCard    = null;
  secondCard   = null;
  anyFlipped   = false;
  lockBoard    = false;
  gameOver     = false;
  roundOver    = false;
  timeLeft     = diff.time;
  maxTime      = diff.time;

  // UI
  roundNumEl.textContent   = round;
  scoreEl.textContent      = curScore;
  pairsEl.innerHTML        = `0<span class="sep">/</span>${totalPairs}`;
  progressEl.style.width   = '0%';
  progressLbl.textContent  = `Round ${round} · ${totalPairs} pairs`;
  setRing(1);

  buildBoard(totalPairs);
  startTimer();
};

// ── BUILD BOARD ───────────────────────────────────────────
const buildBoard = (pairs) => {
  board.innerHTML = '';

  // Columns: 4 if ≤8 cards, else dynamically up to 5
  const totalCards = pairs * 2;
  const cols = totalCards <= 8 ? 4 : totalCards <= 12 ? 4 : 5;
  board.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;

  const emojis = shuffle([...EMOJI_POOL.slice(0, pairs), ...EMOJI_POOL.slice(0, pairs)]);

  emojis.forEach((emoji, i) => {
    const group = EMOJI_POOL.indexOf(emoji) >= 0
      ? 'g' + (EMOJI_POOL.indexOf(emoji))
      : 'g' + i;

    // Find which pair index this emoji belongs to
    const pairIndex = EMOJI_POOL.slice(0, pairs).indexOf(emoji);
    const pairGroup = `g${pairIndex}`;

    const card = document.createElement('div');
    card.className = `cards card-${i + 1}`;
    card.dataset.group = pairGroup;
    card.style.animationDelay = `${i * 0.04}s`;
    card.classList.add('deal-in');
    card.innerHTML = `
      <div class="card-inner">
        <div class="card-front">${emoji}</div>
        <div class="card-back"></div>
      </div>`;
    card.addEventListener('click', flipCard);
    board.appendChild(card);
  });
};

const shuffle = arr => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// ── TIMER ─────────────────────────────────────────────────
const CIRCUMFERENCE = 2 * Math.PI * 22; // r=22

const setRing = (fraction) => {
  ringFill.style.strokeDashoffset = CIRCUMFERENCE * (1 - fraction);
  ringFill.classList.remove('warn', 'danger');
  timerNumEl.classList.remove('warn', 'danger');
  if (fraction <= 0.25) {
    ringFill.classList.add('danger');
    timerNumEl.classList.add('danger');
  } else if (fraction <= 0.5) {
    ringFill.classList.add('warn');
    timerNumEl.classList.add('warn');
  }
};

const startTimer = () => {
  clearInterval(timerInterval);
  timerNumEl.textContent = timeLeft;
  setRing(1);

  timerInterval = setInterval(() => {
    timeLeft--;
    timerNumEl.textContent = timeLeft;
    setRing(timeLeft / maxTime);

    if (timeLeft <= 10 && timeLeft > 0) {
      showToast(`⏱ ${timeLeft}s left!`, 'warn');
    }

    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      if (!roundOver && !gameOver) {
        triggerLose('time');
      }
    }
  }, 1000);
};

// ── FLIP ──────────────────────────────────────────────────
function flipCard() {
  if (lockBoard || gameOver || roundOver) return;
  if (this === firstCard) return;
  if (this.classList.contains('matched')) return;

  this.classList.add('flip');

  if (!anyFlipped) {
    firstCard  = this;
    anyFlipped = true;
    return;
  }

  secondCard = this;

  if (firstCard.dataset.group === secondCard.dataset.group) {
    // MATCH
    firstCard.classList.add('matched');
    secondCard.classList.add('matched');
    firstCard.removeEventListener('click', flipCard);
    secondCard.removeEventListener('click', flipCard);

    updateScore(MATCH_BONUS);
    matchedCards++;
    updatePairsUI();
    showToast('✨ Match!', 'good');
    spawnFloater('+' + MATCH_BONUS, 'var(--green)');

    firstCard  = null;
    secondCard = null;
    anyFlipped = false;

    if (matchedCards === totalPairs) {
      roundOver = true;
      clearInterval(timerInterval);
      setTimeout(showRoundClear, 500);
    }

  } else {
    // MISMATCH
    lockBoard = true;
    showToast('✗ No match', 'bad');

    const cardA = firstCard;
    const cardB = secondCard;

    firstCard  = null;
    secondCard = null;
    anyFlipped = false;

    setTimeout(() => {
      cardA.classList.remove('flip');
      cardB.classList.remove('flip');
      updateScore(-diff.penalty);
      lockBoard = false;

      if (curScore <= 0 && !roundOver) triggerLose('score');
    }, 800);
  }
}

// ── SCORE ─────────────────────────────────────────────────
const updateScore = (delta) => {
  curScore += delta;
  if (curScore < 0) curScore = 0;
  scoreEl.textContent = curScore;
  scoreEl.classList.remove('bump-up', 'bump-down');
  void scoreEl.offsetWidth;
  scoreEl.classList.add(delta > 0 ? 'bump-up' : 'bump-down');
};

const updatePairsUI = () => {
  pairsEl.innerHTML = `${matchedCards}<span class="sep">/</span>${totalPairs}`;
  progressEl.style.width = `${Math.round((matchedCards / totalPairs) * 100)}%`;
};

// ── ROUND CLEAR ───────────────────────────────────────────
const showRoundClear = () => {
  const timeBonus = Math.floor(timeLeft * diff.bonus);
  curScore += timeBonus;
  scoreEl.textContent = curScore;

  if (curScore > highscore) {
    highscore = curScore;
    highscoreEl.textContent = highscore;
  }

  const isLastRound = curRound >= MAX_ROUNDS;

  if (isLastRound) {
    triggerWin();
    return;
  }

  const nextPairs = Math.min(START_PAIRS + curRound, 12);

  roundEmoji.textContent  = ['⭐','🌟','💫','✨','🎯','🏆'][curRound - 1] || '⭐';
  roundTitle.textContent  = 'Round Clear!';
  roundSub.textContent    = `Get ready for Round ${curRound + 1}`;
  rstScore.textContent    = curScore;
  rstTime.textContent     = `${timeLeft}s`;
  rstBonus.textContent    = `+${timeBonus}`;
  nextCards.textContent   = `${nextPairs * 2} cards`;
  nextPreview.style.display = 'flex';

  roundOverlay.classList.remove('hidden');
};

nextRoundBtn.addEventListener('click', () => {
  roundOverlay.classList.add('hidden');
  startRound(curRound + 1, curScore);
});

// ── WIN ───────────────────────────────────────────────────
const triggerWin = () => {
  gameOver = true;
  finalScore.textContent  = curScore;
  finalRounds.textContent = curRound;
  finalBest.textContent   = highscore;
  setTimeout(() => winOverlay.classList.remove('hidden'), 400);
};

// ── LOSE ──────────────────────────────────────────────────
const triggerLose = (reason) => {
  gameOver = true;
  clearInterval(timerInterval);
  if (reason === 'time') {
    loseTitle.textContent = "⏱ Time's Up!";
    loseSub.textContent   = `You ran out of time on Round ${curRound}`;
  } else {
    loseTitle.textContent = '💸 Score Hit Zero!';
    loseSub.textContent   = `Too many misses on Round ${curRound}`;
  }
  setTimeout(() => loseOverlay.classList.remove('hidden'), 500);
};

// ── RESET ─────────────────────────────────────────────────
const resetAll = () => {
  clearInterval(timerInterval);
  winOverlay.classList.add('hidden');
  loseOverlay.classList.add('hidden');
  roundOverlay.classList.add('hidden');
  // Show name screen again
  nameOverlay.style.display = '';
  nameOverlay.classList.remove('hidden');
};

againBtn.addEventListener('click', resetAll);
winAgainBtn.addEventListener('click', resetAll);
loseAgainBtn.addEventListener('click', resetAll);

// ── TOAST ─────────────────────────────────────────────────
let toastEl, toastTimer;
const showToast = (msg, type = '') => {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.className   = `toast ${type}`;
  clearTimeout(toastTimer);
  requestAnimationFrame(() => {
    toastEl.classList.add('show');
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1400);
  });
};

// ── SCORE FLOATER ──────────────────────────────────────────
const spawnFloater = (text, color) => {
  const allCards = board.querySelectorAll('.cards.matched');
  const last = allCards[allCards.length - 1];
  if (!last) return;
  const rect = last.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.color = color;
  el.style.left  = rect.left + rect.width / 2 + 'px';
  el.style.top   = rect.top  + 'px';
  document.body.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
};