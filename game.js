const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const overlay = document.querySelector("#game-overlay");
const startButton = document.querySelector("#start-button");
const coinCount = document.querySelector("#coin-count");
const lifeCount = document.querySelector("#life-count");

const VIEW_WIDTH = canvas.width;
const VIEW_HEIGHT = canvas.height;
const WORLD_WIDTH = 3900;
const GROUND_Y = 472;
const GRAVITY = 1750;
const MOVE_SPEED = 300;
const JUMP_SPEED = 680;

const platforms = [
  { x: 0, y: GROUND_Y, w: WORLD_WIDTH, h: 100 },
  { x: 380, y: 390, w: 170, h: 18 },
  { x: 690, y: 326, w: 150, h: 18 },
  { x: 1010, y: 390, w: 190, h: 18 },
  { x: 1330, y: 337, w: 165, h: 18 },
  { x: 1640, y: 385, w: 190, h: 18 },
  { x: 1960, y: 315, w: 170, h: 18 },
  { x: 2290, y: 375, w: 190, h: 18 },
  { x: 2620, y: 320, w: 180, h: 18 },
  { x: 2940, y: 385, w: 190, h: 18 },
  { x: 3270, y: 330, w: 180, h: 18 },
];

const coinSpots = [
  [290, 420], [430, 345], [485, 345], [740, 280], [800, 280],
  [930, 425], [1060, 345], [1120, 345], [1390, 290], [1450, 290],
  [1570, 420], [1690, 340], [1750, 340], [2020, 268], [2080, 268],
  [2220, 420], [2350, 330], [2410, 330], [2680, 273], [2740, 273],
  [2870, 420], [3000, 340], [3060, 340], [3330, 283], [3390, 283],
  [3550, 420],
];

const enemySpots = [
  { x: 570, min: 550, max: 660, speed: 55 },
  { x: 920, min: 860, max: 990, speed: 72 },
  { x: 1220, min: 1210, max: 1300, speed: 58 },
  { x: 1870, min: 1850, max: 1940, speed: 68 },
  { x: 2180, min: 2160, max: 2260, speed: 62 },
  { x: 2850, min: 2820, max: 2910, speed: 76 },
  { x: 3170, min: 3150, max: 3240, speed: 65 },
];

const keys = new Set();
const heldControls = new Set();
let player;
let coins;
let enemies;
let cameraX = 0;
let score = 0;
let lives = 3;
let gameState = "ready";
let lastFrame = 0;
let elapsed = 0;

function resetGame() {
  player = {
    x: 70,
    y: GROUND_Y - 42,
    w: 30,
    h: 42,
    vx: 0,
    vy: 0,
    grounded: true,
    invulnerable: 0,
    facing: 1,
  };
  coins = coinSpots.map(([x, y]) => ({ x, y, collected: false }));
  enemies = enemySpots.map((enemy) => ({ ...enemy, direction: -1, alive: true }));
  cameraX = 0;
  score = 0;
  lives = 3;
  elapsed = 0;
  updateStats();
}

function updateStats() {
  coinCount.textContent = String(score);
  lifeCount.textContent = String(lives);
}

function setOverlay(state) {
  gameState = state;
  overlay.classList.remove("is-hidden");
  if (state === "ready") {
    document.querySelector("#overlay-icon").textContent = "☀";
    document.querySelector("#overlay-eyebrow").textContent = "YOUR ADVENTURE STARTS HERE";
    document.querySelector("#overlay-title").textContent = "冒険に出かけよう";
    document.querySelector("#overlay-copy").textContent = "コインを集めながら、丘の向こうのゴールを目指そう。";
    startButton.innerHTML = 'ゲームスタート <span aria-hidden="true">→</span>';
  } else if (state === "won") {
    document.querySelector("#overlay-icon").textContent = "★";
    document.querySelector("#overlay-eyebrow").textContent = "WORLD 01 COMPLETE";
    document.querySelector("#overlay-title").textContent = "ゴール！おめでとう";
    document.querySelector("#overlay-copy").textContent = `コインを ${score} 枚集めたよ。空のむこうまで大冒険！`;
    startButton.innerHTML = 'もう一度プレイ <span aria-hidden="true">↻</span>';
  } else {
    document.querySelector("#overlay-icon").textContent = "↻";
    document.querySelector("#overlay-eyebrow").textContent = "ONE MORE TRY";
    document.querySelector("#overlay-title").textContent = "もう一度チャレンジ";
    document.querySelector("#overlay-copy").textContent = "敵にぶつかるとライフが減るよ。今度は上から踏んでみよう。";
    startButton.innerHTML = 'リトライ <span aria-hidden="true">↻</span>';
  }
}

function startGame() {
  resetGame();
  gameState = "playing";
  overlay.classList.add("is-hidden");
  lastFrame = performance.now();
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function update(dt) {
  elapsed += dt;
  const movingLeft = keys.has("ArrowLeft") || keys.has("KeyA") || heldControls.has("left");
  const movingRight = keys.has("ArrowRight") || keys.has("KeyD") || heldControls.has("right");
  const jumping = keys.has("ArrowUp") || keys.has("Space") || keys.has("KeyW") || heldControls.has("jump");

  player.vx = (Number(movingRight) - Number(movingLeft)) * MOVE_SPEED;
  if (player.vx !== 0) player.facing = Math.sign(player.vx);
  if (jumping && player.grounded) {
    player.vy = -JUMP_SPEED;
    player.grounded = false;
  }

  const previousBottom = player.y + player.h;
  player.vy += GRAVITY * dt;
  player.x = Math.max(0, Math.min(WORLD_WIDTH - player.w, player.x + player.vx * dt));
  player.y += player.vy * dt;
  player.grounded = false;

  for (const platform of platforms) {
    const horizontalOverlap = player.x + player.w > platform.x && player.x < platform.x + platform.w;
    const crossedTop = previousBottom <= platform.y && player.y + player.h >= platform.y;
    if (player.vy >= 0 && horizontalOverlap && crossedTop) {
      player.y = platform.y - player.h;
      player.vy = 0;
      player.grounded = true;
    }
  }

  if (player.invulnerable > 0) player.invulnerable -= dt;

  for (const coin of coins) {
    if (!coin.collected && overlaps(player, { x: coin.x - 12, y: coin.y - 12, w: 24, h: 24 })) {
      coin.collected = true;
      score += 1;
      updateStats();
    }
  }

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    enemy.x += enemy.direction * enemy.speed * dt;
    if (enemy.x < enemy.min || enemy.x > enemy.max) enemy.direction *= -1;
    const enemyBox = { x: enemy.x, y: GROUND_Y - 30, w: 34, h: 30 };
    if (!overlaps(player, enemyBox)) continue;
    const wasAboveEnemy = previousBottom <= enemyBox.y + 12 && player.vy > 0;
    if (wasAboveEnemy) {
      enemy.alive = false;
      player.vy = -JUMP_SPEED * 0.55;
      player.grounded = false;
    } else if (player.invulnerable <= 0) {
      lives -= 1;
      updateStats();
      if (lives <= 0) {
        setOverlay("lost");
        return;
      }
      player.invulnerable = 1.4;
      player.vy = -JUMP_SPEED * 0.45;
      player.x = Math.max(0, player.x - player.facing * 48);
    }
  }

  if (player.y > VIEW_HEIGHT + 100) {
    lives -= 1;
    updateStats();
    if (lives <= 0) {
      setOverlay("lost");
      return;
    }
    player.x = Math.max(50, player.x - 100);
    player.y = GROUND_Y - player.h;
    player.vy = 0;
    player.invulnerable = 1.4;
  }

  cameraX = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, player.x - VIEW_WIDTH * 0.36));
  if (player.x > WORLD_WIDTH - 170) setOverlay("won");
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  sky.addColorStop(0, "#75c9e8");
  sky.addColorStop(1, "#d5f0e2");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  ctx.fillStyle = "rgba(255, 246, 193, 0.9)";
  ctx.beginPath();
  ctx.arc(770 - cameraX * 0.04, 86, 38, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 9; i += 1) {
    const x = ((i * 197 - cameraX * 0.18) % (VIEW_WIDTH + 240) + VIEW_WIDTH + 240) % (VIEW_WIDTH + 240) - 100;
    const y = 85 + (i % 3) * 55;
    drawCloud(x, y, 0.7 + (i % 2) * 0.18);
  }

  drawHills("#9ad9c0", 0.27, 375, 54, 260);
  drawHills("#70c89e", 0.48, 421, 45, 205);
}

function drawCloud(x, y, scale) {
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.ellipse(x, y, 31 * scale, 12 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 15 * scale, y + 2 * scale, 17 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 13 * scale, y + 2 * scale, 20 * scale, 11 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHills(color, parallax, baseY, amplitude, spacing) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_HEIGHT);
  ctx.lineTo(0, baseY);
  const offset = (cameraX * parallax) % spacing;
  for (let x = -spacing; x <= VIEW_WIDTH + spacing; x += spacing) {
    ctx.quadraticCurveTo(
      x + offset + spacing * 0.25,
      baseY - amplitude,
      x + offset + spacing * 0.5,
      baseY - amplitude * 0.35,
    );
    ctx.quadraticCurveTo(x + offset + spacing * 0.75, baseY + amplitude * 0.25, x + offset + spacing, baseY);
  }
  ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function drawWorld() {
  ctx.save();
  ctx.translate(-cameraX, 0);

  for (const platform of platforms) {
    ctx.fillStyle = platform.y === GROUND_Y ? "#589b67" : "#b5784c";
    ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
    ctx.fillStyle = platform.y === GROUND_Y ? "#78d181" : "#f2bc70";
    ctx.fillRect(platform.x, platform.y, platform.w, platform.y === GROUND_Y ? 9 : 6);
    if (platform.y === GROUND_Y) {
      ctx.fillStyle = "#477a5e";
      for (let x = platform.x + 18; x < platform.x + platform.w; x += 38) {
        ctx.fillRect(x, platform.y + 25, 16, 5);
      }
    }
  }

  drawGoal();
  for (const coin of coins) {
    if (coin.collected) continue;
    const bob = Math.sin(elapsed * 4 + coin.x) * 3;
    ctx.fillStyle = "#efa83c";
    ctx.beginPath();
    ctx.ellipse(coin.x, coin.y + bob, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe68d";
    ctx.beginPath();
    ctx.ellipse(coin.x - 2, coin.y - 2 + bob, 3, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const enemy of enemies) {
    if (enemy.alive) drawEnemy(enemy);
  }
  drawPlayer();
  ctx.restore();
}

function drawGoal() {
  const goalX = WORLD_WIDTH - 150;
  ctx.fillStyle = "#f4f4e8";
  ctx.fillRect(goalX, GROUND_Y - 138, 7, 138);
  ctx.fillStyle = "#fa7e83";
  ctx.beginPath();
  ctx.moveTo(goalX + 7, GROUND_Y - 137);
  ctx.lineTo(goalX + 62, GROUND_Y - 119);
  ctx.lineTo(goalX + 7, GROUND_Y - 100);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f4f4e8";
  ctx.beginPath();
  ctx.ellipse(goalX + 3, GROUND_Y - 139, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawEnemy(enemy) {
  const x = enemy.x;
  const y = GROUND_Y - 30 + Math.sin(elapsed * 9 + x) * 1.5;
  ctx.fillStyle = "#7554a4";
  ctx.beginPath();
  ctx.ellipse(x + 17, y + 17, 18, 14, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x, y + 16, 34, 8);
  ctx.fillStyle = "#fff4d5";
  ctx.fillRect(x + 9, y + 14, 5, 6);
  ctx.fillRect(x + 21, y + 14, 5, 6);
  ctx.fillStyle = "#29334b";
  ctx.fillRect(x + 11, y + 16, 2, 3);
  ctx.fillRect(x + 23, y + 16, 2, 3);
}

function drawPlayer() {
  if (player.invulnerable > 0 && Math.floor(elapsed * 12) % 2 === 0) return;
  const x = player.x;
  const y = player.y;
  ctx.fillStyle = "rgba(34, 67, 87, 0.18)";
  ctx.beginPath();
  ctx.ellipse(x + 16, y + player.h + 3, 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f5b27b";
  ctx.fillRect(x + 5, y + 2, 21, 21);
  ctx.fillStyle = "#d96854";
  ctx.fillRect(x + 3, y, 24, 8);
  ctx.fillRect(x + 7, y - 5, 17, 6);
  ctx.fillStyle = "#263950";
  ctx.fillRect(x + (player.facing > 0 ? 20 : 8), y + 10, 3, 4);
  ctx.fillStyle = "#3976a5";
  ctx.fillRect(x + 3, y + 23, 24, 14);
  ctx.fillStyle = "#f5b27b";
  ctx.fillRect(x, y + 25, 5, 10);
  ctx.fillRect(x + 25, y + 25, 5, 10);
  ctx.fillStyle = "#34445c";
  ctx.fillRect(x + 5, y + 36, 8, 6);
  ctx.fillRect(x + 19, y + 36, 8, 6);
}

function render() {
  drawBackground();
  drawWorld();
}

function frame(timestamp) {
  const dt = Math.min((timestamp - lastFrame) / 1000, 0.032);
  lastFrame = timestamp;
  if (gameState === "playing") update(dt);
  if (gameState !== "playing") elapsed += dt;
  render();
  requestAnimationFrame(frame);
}

startButton.addEventListener("click", startGame);

window.addEventListener("keydown", (event) => {
  const controls = ["ArrowLeft", "ArrowRight", "ArrowUp", "Space", "KeyA", "KeyD", "KeyW"];
  if (controls.includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if ((event.code === "Enter" || event.code === "Space") && gameState !== "playing") {
    startGame();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

window.addEventListener("blur", () => keys.clear());

document.querySelectorAll("[data-control]").forEach((button) => {
  const control = button.dataset.control;
  const release = () => heldControls.delete(control);
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    heldControls.add(control);
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
});

resetGame();
setOverlay("ready");
render();
requestAnimationFrame(frame);
