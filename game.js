const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const speedEl = document.getElementById("speed");
const bestEl = document.getElementById("best");
const overlay = document.getElementById("overlay");

const W = canvas.width;
const H = canvas.height;
const ROAD_WIDTH = 320;
const PLAYER_Y = H - 96;

const keys = new Set();
const roadLines = Array.from({ length: 35 }, (_, i) => ({ y: i * 35 }));
let stars = Array.from({ length: 90 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  z: Math.random() * 2 + 0.5,
}));

let obstacles = [];
let particles = [];

const player = {
  x: W / 2,
  speed: 5,
  maxSpeed: 13,
  width: 34,
  height: 56,
};

let score = 0;
let best = Number(localStorage.getItem("pixelCarBest") || 0);
let spawnTimer = 0;
let gameOver = false;

bestEl.textContent = best;

function restart() {
  obstacles = [];
  particles = [];
  score = 0;
  spawnTimer = 0;
  gameOver = false;
  player.x = W / 2;
  player.speed = 5;
  overlay.classList.remove("show");
}

function spawnObstacle() {
  const laneOffset = (Math.random() - 0.5) * (ROAD_WIDTH - 70);
  const hue = Math.random() > 0.5 ? 195 : 330;
  obstacles.push({
    x: W / 2 + laneOffset,
    y: -80,
    width: 32,
    height: 52,
    speed: 5 + Math.random() * 4,
    hue,
  });
}

function burst(x, y, baseHue) {
  for (let i = 0; i < 30; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8,
      life: 18 + Math.random() * 24,
      hue: baseHue + Math.random() * 30,
    });
  }
}

function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#170230");
  g.addColorStop(0.45, "#0f1230");
  g.addColorStop(1, "#050711");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  stars.forEach((s) => {
    s.y += player.speed * 0.35 * s.z;
    if (s.y > H) {
      s.y = -2;
      s.x = Math.random() * W;
    }
    const size = Math.max(1, Math.floor(s.z * 2));
    ctx.fillStyle = `rgba(170, 210, 255, ${0.4 + s.z * 0.2})`;
    ctx.fillRect(Math.floor(s.x / 3) * 3, Math.floor(s.y), size, size);
  });

  const cityY = H * 0.34;
  for (let i = 0; i < 26; i++) {
    const x = i * 40 + ((performance.now() * 0.02 + i * 17) % 40);
    const h = 40 + ((i * 29) % 120);
    ctx.fillStyle = i % 2 ? "#1b2a6d" : "#242260";
    ctx.fillRect(x, cityY - h, 32, h);
    ctx.fillStyle = "rgba(101, 232, 255, 0.4)";
    for (let wy = cityY - h + 6; wy < cityY - 4; wy += 11) {
      if (Math.random() > 0.35) ctx.fillRect(x + 6, wy, 4, 6);
      if (Math.random() > 0.35) ctx.fillRect(x + 16, wy, 4, 6);
    }
  }
}

function drawRoad() {
  const roadTop = H * 0.28;
  const roadBottom = H;
  const topWidth = 110;

  ctx.fillStyle = "#21263b";
  ctx.beginPath();
  ctx.moveTo(W / 2 - topWidth / 2, roadTop);
  ctx.lineTo(W / 2 + topWidth / 2, roadTop);
  ctx.lineTo(W / 2 + ROAD_WIDTH / 2, roadBottom);
  ctx.lineTo(W / 2 - ROAD_WIDTH / 2, roadBottom);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#44f6ff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - topWidth / 2, roadTop);
  ctx.lineTo(W / 2 - ROAD_WIDTH / 2, roadBottom);
  ctx.moveTo(W / 2 + topWidth / 2, roadTop);
  ctx.lineTo(W / 2 + ROAD_WIDTH / 2, roadBottom);
  ctx.stroke();

  roadLines.forEach((line) => {
    line.y += player.speed * 8;
    if (line.y > H + 35) line.y = roadTop;
    const p = (line.y - roadTop) / (roadBottom - roadTop);
    const segW = 5 + p * 11;
    const x = W / 2 - segW / 2;
    ctx.fillStyle = "#fefefe";
    ctx.fillRect(x, line.y, segW, 24);
  });
}

function drawCar(x, y, hue, isPlayer = false) {
  const body = `hsl(${hue} 95% ${isPlayer ? 62 : 56}%)`;
  const glow = `hsla(${hue} 100% 60% / 0.6)`;

  ctx.shadowBlur = 16;
  ctx.shadowColor = glow;
  ctx.fillStyle = body;
  ctx.fillRect(x - 14, y - 26, 28, 52);
  ctx.fillStyle = "#111";
  ctx.fillRect(x - 11, y - 11, 22, 15);

  ctx.fillStyle = "#9cf2ff";
  ctx.fillRect(x - 9, y - 23, 18, 6);
  ctx.fillRect(x - 9, y + 15, 18, 4);

  ctx.fillStyle = "#05070d";
  ctx.fillRect(x - 19, y - 19, 5, 14);
  ctx.fillRect(x + 14, y - 19, 5, 14);
  ctx.fillRect(x - 19, y + 7, 5, 14);
  ctx.fillRect(x + 14, y + 7, 5, 14);

  if (isPlayer) {
    ctx.fillStyle = "#ff4ca5";
    ctx.fillRect(x - 7, y + 24, 5, 4);
    ctx.fillRect(x + 2, y + 24, 5, 4);
  }
  ctx.shadowBlur = 0;
}

function update() {
  if (gameOver) return;

  if (keys.has("ArrowLeft")) player.x -= 7;
  if (keys.has("ArrowRight")) player.x += 7;
  if (keys.has("ArrowUp")) player.speed = Math.min(player.maxSpeed, player.speed + 0.1);
  if (keys.has("ArrowDown")) player.speed = Math.max(3, player.speed - 0.2);
  player.speed = Math.max(5, player.speed - 0.03);

  const bound = ROAD_WIDTH / 2 - 24;
  player.x = Math.max(W / 2 - bound, Math.min(W / 2 + bound, player.x));

  spawnTimer += player.speed;
  if (spawnTimer > 44) {
    spawnObstacle();
    spawnTimer = 0;
  }

  obstacles.forEach((o) => {
    o.y += o.speed + player.speed * 0.35;

    const hit =
      Math.abs(o.x - player.x) < (o.width + player.width) * 0.44 &&
      Math.abs(o.y - PLAYER_Y) < (o.height + player.height) * 0.44;

    if (hit) {
      gameOver = true;
      overlay.classList.add("show");
      burst(player.x, PLAYER_Y, 350);
      best = Math.max(best, Math.floor(score));
      localStorage.setItem("pixelCarBest", String(best));
      bestEl.textContent = best;
    }
  });

  obstacles = obstacles.filter((o) => o.y < H + 80);

  particles.forEach((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.05;
    p.life -= 1;
  });
  particles = particles.filter((p) => p.life > 0);

  score += player.speed * 0.5;
  scoreEl.textContent = Math.floor(score);
  speedEl.textContent = Math.floor(player.speed * 24);
}

function draw() {
  drawBackground();
  drawRoad();

  obstacles.forEach((o) => drawCar(o.x, o.y, o.hue));
  drawCar(player.x, PLAYER_Y, 188, true);

  particles.forEach((p) => {
    ctx.fillStyle = `hsla(${p.hue} 100% 60% / ${p.life / 42})`;
    ctx.fillRect(p.x, p.y, 4, 4);
  });
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(event.code)) {
    event.preventDefault();
  }
  if (event.code === "Space" && gameOver) restart();
  keys.add(event.key);
});

window.addEventListener("keyup", (event) => keys.delete(event.key));

restart();
loop();
