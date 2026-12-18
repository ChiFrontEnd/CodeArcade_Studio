"use strict";

const GRID_SIZE = 18;
const BASE_SPEED = 5;
const MAX_SPEED = 15;
const HISCORE_KEY = "snakemania_hiscore";

const sounds = {
  food: new Audio("music/food.mp3"),
  gameOver: new Audio("music/gameover.mp3"),
  move: new Audio("music/move.mp3"),
  bg: new Audio("music/music.mp3"),
};
sounds.bg.loop = true;
sounds.bg.volume = 0.35;

const boardEl = document.getElementById("board");
const scoreBoxEl = document.getElementById("scoreBox");
const hiscoreBoxEl = document.getElementById("hiscoreBox");
const statusPillEl = document.getElementById("statusPill");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const muteBtn = document.getElementById("muteBtn");
const overlayEl = document.getElementById("gameOverOverlay");
const finalScoreTextEl = document.getElementById("finalScoreText");
const playAgainBtn = document.getElementById("playAgainBtn");
const touchPadEl = document.querySelector(".touch-pad");

let direction = { x: 0, y: 0 };
let nextDirection = { x: 0, y: 0 };
let snake = [{ x: 13, y: 15 }];
let food = { x: 6, y: 7 };
let score = 0;
let hiscore = loadHiScore();
let speed = BASE_SPEED;
let lastPaintTime = 0;
let isPaused = false;
let isGameOver = false;
let isMuted = false;

function loadHiScore() {
  try {
    const raw = localStorage.getItem(HISCORE_KEY);
    const parsed = raw ? Number(JSON.parse(raw)) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

function saveHiScore(value) {
  try {
    localStorage.setItem(HISCORE_KEY, JSON.stringify(value));
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

function playSound(audio) {
  if (isMuted) return;
  try {
    audio.currentTime = 0;
    const promise = audio.play();
    if (promise && typeof promise.catch === "function") {
      promise.catch(() => {});
    }
  } catch {
    // Ignore missing/blocked audio errors.
  }
}

function spawnFood() {
  const occupied = new Set(snake.map((seg) => `${seg.x},${seg.y}`));
  const freeCells = [];

  for (let x = 1; x <= GRID_SIZE; x += 1) {
    for (let y = 1; y <= GRID_SIZE; y += 1) {
      const key = `${x},${y}`;
      if (!occupied.has(key)) {
        freeCells.push({ x, y });
      }
    }
  }

  if (freeCells.length === 0) return { x: 1, y: 1 };
  return freeCells[Math.floor(Math.random() * freeCells.length)];
}

function updateHud() {
  scoreBoxEl.textContent = `Score: ${score}`;
  hiscoreBoxEl.textContent = `HiScore: ${hiscore}`;
  if (isGameOver) {
    statusPillEl.textContent = "Game Over";
  } else if (isPaused) {
    statusPillEl.textContent = "Paused";
  } else if (direction.x === 0 && direction.y === 0) {
    statusPillEl.textContent = "Press Arrow / WASD to start";
  } else {
    statusPillEl.textContent = `Playing · Speed ${speed}`;
  }
}

function hasSelfCollision(segments) {
  const head = segments[0];
  for (let i = 1; i < segments.length; i += 1) {
    if (segments[i].x === head.x && segments[i].y === head.y) {
      return true;
    }
  }
  return false;
}

function hasWallCollision(head) {
  return head.x < 1 || head.x > GRID_SIZE || head.y < 1 || head.y > GRID_SIZE;
}

function renderBoard() {
  const fragment = document.createDocumentFragment();

  snake.forEach((segment, index) => {
    const el = document.createElement("div");
    el.style.gridRowStart = String(segment.y);
    el.style.gridColumnStart = String(segment.x);
    el.classList.add(index === 0 ? "head" : "snake");
    fragment.appendChild(el);
  });

  const foodEl = document.createElement("div");
  foodEl.style.gridRowStart = String(food.y);
  foodEl.style.gridColumnStart = String(food.x);
  foodEl.classList.add("food");
  fragment.appendChild(foodEl);

  boardEl.replaceChildren(fragment);
}

function triggerGameOver() {
  isGameOver = true;
  sounds.bg.pause();
  playSound(sounds.gameOver);
  finalScoreTextEl.textContent = `Final Score: ${score}`;
  overlayEl.hidden = false;
  updateHud();
}

function resetGame() {
  direction = { x: 0, y: 0 };
  nextDirection = { x: 0, y: 0 };
  snake = [{ x: 13, y: 15 }];
  food = spawnFood();
  score = 0;
  speed = BASE_SPEED;
  isPaused = false;
  isGameOver = false;
  overlayEl.hidden = true;
  pauseBtn.textContent = "Pause";
  pauseBtn.setAttribute("aria-pressed", "false");
  updateHud();
  renderBoard();
}

function queueDirection(x, y) {
  if (isGameOver || isPaused) return;

  const active = nextDirection.x !== 0 || nextDirection.y !== 0 ? nextDirection : direction;
  const isOpposite = active.x === -x && active.y === -y && (active.x !== 0 || active.y !== 0);
  if (isOpposite) return;

  nextDirection = { x, y };
  if (direction.x === 0 && direction.y === 0) {
    direction = { x, y };
    playSound(sounds.bg);
  }
  playSound(sounds.move);
}

function stepGame() {
  if (isPaused || isGameOver) return;

  if (nextDirection.x !== 0 || nextDirection.y !== 0) {
    direction = { ...nextDirection };
  }

  if (direction.x === 0 && direction.y === 0) {
    renderBoard();
    return;
  }

  const nextHead = {
    x: snake[0].x + direction.x,
    y: snake[0].y + direction.y,
  };

  if (hasWallCollision(nextHead)) {
    triggerGameOver();
    return;
  }

  const willEat = nextHead.x === food.x && nextHead.y === food.y;
  const nextSnake = [nextHead, ...snake];
  if (!willEat) {
    nextSnake.pop();
  }

  if (hasSelfCollision(nextSnake)) {
    triggerGameOver();
    return;
  }

  snake = nextSnake;

  if (willEat) {
    score += 1;
    speed = Math.min(MAX_SPEED, BASE_SPEED + Math.floor(score / 4));
    if (score > hiscore) {
      hiscore = score;
      saveHiScore(hiscore);
    }
    food = spawnFood();
    playSound(sounds.food);
    updateHud();
  }

  renderBoard();
}

function loop(timestamp) {
  window.requestAnimationFrame(loop);
  if ((timestamp - lastPaintTime) / 1000 < 1 / speed) return;
  lastPaintTime = timestamp;
  stepGame();
}

// Controls
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }

  if (key === "p" || key === " ") {
    if (isGameOver) {
      resetGame();
      return;
    }
    if (direction.x === 0 && direction.y === 0) return;
    isPaused = !isPaused;
    pauseBtn.textContent = isPaused ? "Resume" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(isPaused));
    if (isPaused) {
      sounds.bg.pause();
    } else {
      playSound(sounds.bg);
    }
    updateHud();
    return;
  }

  switch (key) {
    case "arrowup":
    case "w":
      queueDirection(0, -1);
      break;
    case "arrowdown":
    case "s":
      queueDirection(0, 1);
      break;
    case "arrowleft":
    case "a":
      queueDirection(-1, 0);
      break;
    case "arrowright":
    case "d":
      queueDirection(1, 0);
      break;
    default:
      break;
  }
});

touchPadEl?.addEventListener("click", (event) => {
  const btn = event.target.closest(".pad-btn");
  if (!btn) return;
  const map = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
  };
  const pair = map[btn.dataset.dir];
  if (pair) queueDirection(pair[0], pair[1]);
});

pauseBtn.addEventListener("click", () => {
  if (isGameOver || (direction.x === 0 && direction.y === 0)) return;
  isPaused = !isPaused;
  pauseBtn.textContent = isPaused ? "Resume" : "Pause";
  pauseBtn.setAttribute("aria-pressed", String(isPaused));
  if (isPaused) {
    sounds.bg.pause();
  } else {
    playSound(sounds.bg);
  }
  updateHud();
});

restartBtn.addEventListener("click", resetGame);
playAgainBtn.addEventListener("click", resetGame);

muteBtn.addEventListener("click", () => {
  isMuted = !isMuted;
  sounds.bg.muted = isMuted;
  muteBtn.textContent = isMuted ? "Sound: Off" : "Sound: On";
  muteBtn.setAttribute("aria-pressed", String(isMuted));
});

// Initialize
food = spawnFood();
updateHud();
renderBoard();
window.requestAnimationFrame(loop);