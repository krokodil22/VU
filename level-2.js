const canvas = document.querySelector(".balloon-stage canvas");
const ctx = canvas.getContext("2d");
const scoreLabel = document.querySelector(".balloon-score");
const startOverlay = document.querySelector(".balloon-start");
const startButton = startOverlay.querySelector("button");
const startStatus = startOverlay.querySelector(".balloon-start-status");
const runeTarget = document.querySelector(".rune-target");
const runeName = runeTarget.querySelector(".rune-name");
const runePath = runeTarget.querySelector("path");
const runeFeedback = runeTarget.querySelector(".rune-feedback");
const near = 0.2;
const throwCooldown = 1500;

const grade = new URLSearchParams(location.search).get("grade");
if (/^[1-5]$/.test(grade)) {
  document.querySelector(".level-home").href = `index.html?grade=${grade}`;
}

const camera = { yaw: 0, pitch: 0 };
const colors = [
  ["#ffb2df", "#ff55a8", "#a10476"],
  ["#a4f9ff", "#29dcfb", "#0052aa"],
  ["#efffa4", "#b9ee24", "#4c7800"],
  ["#ecd3ff", "#ad5bff", "#6116b2"],
  ["#fff1a2", "#ffc840", "#ba6300"],
];
const balloons = [
  [0, 0, 7],
  [.94, 2.55, 8],
  [-1.02, -2.1, 7.5],
  [2.05, -2.1, 8],
  [-2.1, 3.1, 9],
].map(makeBalloon);
const goal = balloons.length;
const extraBalloonPositions = [
  [.46, -1.45, 7.8],
  [-.51, 1.95, 8.2],
  [1.48, .15, 7.6],
  [-1.57, -.25, 7.6],
  [Math.PI, .4, 8.2],
];
const runePairs = [
  ["Феху", "M 9 27 V 6 M 9 13 L 24 5 M 9 20 L 24 12", "M 9 27 V 6 M 9 13 L 24 5 M 9 20 L 24 12 M 9 26 L 24 19"],
  ["Уруз", "M 8 26 V 6 L 24 15 V 26", "M 8 26 V 6 L 24 15 V 26 H 18"],
  ["Турисаз", "M 10 27 V 5 M 10 10 L 24 16 L 10 22", "M 22 27 V 5 M 22 10 L 8 16 L 22 22"],
  ["Райдо", "M 9 27 V 5 L 24 11 L 9 16 L 24 27", "M 9 27 V 5 L 24 11 L 9 16 L 24 27 H 17"],
  ["Тейваз", "M 16 27 V 5 M 7 14 L 16 5 L 25 14", "M 16 27 V 5 M 7 14 L 16 5 L 25 14 M 10 23 L 16 17 L 22 23"],
].map(([name, path, similar]) => [
  { name, path, drawing: new Path2D(path) },
  { path: similar, drawing: new Path2D(similar) },
]);
const runes = runePairs.map(([rune]) => rune);
const runePool = runePairs.flat();

function makeBalloon([angle, height, distance], index) {
  return {
    angle, height, distance, index, radius: 0.64 + index % 3 * .06,
    colors: colors[index % colors.length], popped: false,
  };
}

const darts = [];
const bursts = [];
const keys = new Set();
let look = null;
let playing = false;
let score = 0;
let time = 0;
let lastFrame = 0;
let lastThrow = -Infinity;
let completedAt = Infinity;
let nextRoundAt = Infinity;
let runeOrder = [];
let targetRune = null;
let width = 0;
let height = 0;
let focal = 0;

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

function cameraAxes() {
  const sy = Math.sin(camera.yaw), cy = Math.cos(camera.yaw);
  const sp = Math.sin(camera.pitch), cp = Math.cos(camera.pitch);
  return {
    right: { x: cy, y: 0, z: -sy },
    up: { x: -sy * sp, y: cp, z: -cy * sp },
    forward: { x: sy * cp, y: sp, z: cy * cp },
  };
}

function project(point, axes) {
  const z = dot(point, axes.forward);
  if (z <= near) return null;
  const scale = focal / z;
  return {
    x: width / 2 + dot(point, axes.right) * scale,
    y: height / 2 - dot(point, axes.up) * scale,
    z, scale,
  };
}

function placeBalloon(balloon) {
  const { angle, height, distance, index } = balloon;
  const drift = Math.sin(time * (.43 + index * .023) + index) * .13;
  balloon.x = Math.sin(angle + drift) * distance;
  balloon.z = Math.cos(angle + drift) * distance;
  balloon.y = height + Math.sin(time * .78 + index * 1.4) * .5;
}

function rotate(dx, dy) {
  camera.yaw = (camera.yaw + dx) % (2 * Math.PI);
  camera.pitch = Math.max(-1.35, Math.min(1.35, camera.pitch + dy));
}

function stopLooking() {
  if (!look) return;
  const { id } = look;
  look = null;
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}

function moveLook(event) {
  rotate((event.clientX - look.x) * .006, (look.y - event.clientY) * .006);
  look.x = event.clientX;
  look.y = event.clientY;
}

function startPlaying() {
  playing = true;
  startOverlay.hidden = true;
  canvas.focus({ preventScroll: true });
}

function showLockError() {
  startStatus.textContent = "Не удалось захватить курсор. Попробуй ещё раз.";
}

startButton.addEventListener("click", async (event) => {
  startStatus.textContent = "";
  if (event.pointerType === "touch" || (!event.pointerType && matchMedia("(pointer: coarse)").matches)) {
    startPlaying();
    return;
  }
  try {
    await canvas.requestPointerLock();
  } catch {
    showLockError();
  }
});

document.addEventListener("pointerlockerror", showLockError);
document.addEventListener("pointerlockchange", () => {
  if (completedAt !== Infinity) return;
  if (document.pointerLockElement === canvas) {
    startPlaying();
  } else if (playing) {
    playing = false;
    keys.clear();
    stopLooking();
    startButton.textContent = "Продолжить";
    startOverlay.hidden = false;
    startButton.focus({ preventScroll: true });
  }
});

canvas.addEventListener("contextmenu", (event) => event.preventDefault());
// Mouse events report each button press, including a second button during a drag.
canvas.addEventListener("mousedown", (event) => {
  if (document.pointerLockElement === canvas && event.button === 0) throwDart();
});

canvas.addEventListener("mousemove", (event) => {
  if (playing && completedAt === Infinity && document.pointerLockElement === canvas && (event.buttons & 2)) {
    rotate(event.movementX * .006, -event.movementY * .006);
  }
});

canvas.addEventListener("pointerdown", (event) => {
  if (!playing || completedAt !== Infinity || look || !event.isPrimary || event.pointerType !== "touch") return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  look = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (look?.id !== event.pointerId) return;
  if (!look.moved && Math.hypot(event.clientX - look.x, event.clientY - look.y) < 6) return;
  look.moved = true;
  moveLook(event);
});
canvas.addEventListener("pointerup", (event) => {
  if (look?.id !== event.pointerId) return;
  const tapped = !look.moved && Math.hypot(event.clientX - look.x, event.clientY - look.y) < 6;
  stopLooking();
  if (tapped) throwDart();
});
for (const type of ["pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(type, (event) => {
    if (look?.id === event.pointerId) stopLooking();
  });
}

canvas.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.pointerLockElement === canvas) {
    document.exitPointerLock();
    return;
  }
  if (!playing) return;
  if (event.key.startsWith("Arrow")) {
    event.preventDefault();
    keys.add(event.key);
  } else if (event.code === "Space") {
    event.preventDefault();
    if (!event.repeat) throwDart();
  }
});
canvas.addEventListener("keyup", (event) => keys.delete(event.key));
canvas.addEventListener("blur", () => keys.clear());
window.addEventListener("blur", stopLooking);
function throwDart() {
  const now = performance.now();
  if (!playing || nextRoundAt !== Infinity || completedAt !== Infinity || now - lastThrow < throwCooldown) return;
  lastThrow = now;
  darts.push({ ...cameraAxes(), distance: 0 });
}

function pointOnDart(dart, distance) {
  const offset = Math.max(0, 1 - distance / 5);
  return {
    x: dart.forward.x * distance + (dart.right.x * .68 - dart.up.x * .48) * offset,
    y: dart.forward.y * distance + (dart.right.y * .68 - dart.up.y * .48) * offset,
    z: dart.forward.z * distance + (dart.right.z * .68 - dart.up.z * .48) * offset,
  };
}

function dartImpact(balloon, start, end) {
  // Scale the vertical axis so the balloon's oval can be tested as a sphere.
  const path = { x: end.x - start.x, y: (end.y - start.y) / 1.15, z: end.z - start.z };
  const center = { x: balloon.x - start.x, y: (balloon.y - start.y) / 1.15, z: balloon.z - start.z };
  const along = Math.max(0, Math.min(1, dot(center, path) / dot(path, path)));
  const dx = center.x - path.x * along, dy = center.y - path.y * along, dz = center.z - path.z * along;
  return dx * dx + dy * dy + dz * dz <= balloon.radius ** 2 ? along : Infinity;
}

function updateScore() {
  scoreLabel.textContent = `${score} / ${goal}`;
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function startRuneRound() {
  if (!targetRune) {
    score = 0;
    balloons.push(...extraBalloonPositions.map((position, index) => makeBalloon(position, goal + index)));
    scoreLabel.setAttribute("aria-label", "Найдено подходящих рун");
    runeTarget.hidden = false;
  }
  if (score === 0) runeOrder = shuffle(runes);
  targetRune = runeOrder[score];
  runePath.setAttribute("d", targetRune.path);
  runeName.textContent = `Найди руну ${targetRune.name}.`;
  updateScore();
  const symbols = shuffle(runePool);
  balloons.forEach((balloon, index) => {
    balloon.popped = false;
    balloon.rune = symbols[index];
  });
  nextRoundAt = Infinity;
}

function pop(balloon) {
  balloon.popped = true;
  bursts.push({ x: balloon.x, y: balloon.y, z: balloon.z, color: balloon.colors[1], since: time });

  if (targetRune && balloon.rune !== targetRune) {
    score = 0;
    runeFeedback.textContent = "Не та руна. Начни заново.";
  } else {
    score += 1;
    runeFeedback.textContent = "";
  }
  updateScore();

  if (targetRune && score === goal) {
    stopLooking();
    completedAt = time + .55;
  } else if (targetRune || score === goal) {
    nextRoundAt = time + .55;
  }
}

function advanceDarts(dt) {
  if (!dt) return;
  for (let i = darts.length - 1; i >= 0; i--) {
    const dart = darts[i];
    const start = pointOnDart(dart, dart.distance);
    dart.distance += 29 * dt;
    const end = pointOnDart(dart, dart.distance);
    let hit = null;
    let closest = Infinity;
    for (const balloon of balloons) {
      if (balloon.popped) continue;
      const impact = dartImpact(balloon, start, end);
      if (impact < closest) {
        closest = impact;
        hit = balloon;
      }
    }
    if (hit) pop(hit);
    if (nextRoundAt !== Infinity || completedAt !== Infinity) {
      darts.length = 0;
      return;
    }
    if (hit || dart.distance > 28) darts.splice(i, 1);
  }
}

function line(a, b, axes) {
  const start = project(a, axes), end = project(b, axes);
  if (!start || !end) return;
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
}

function drawArena(axes) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#170931");
  sky.addColorStop(.56, "#352073");
  sky.addColorStop(1, "#16103d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#b890ff48";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const floor of [-3.1, 4.7]) {
    for (const radius of [4, 8, 12, 18, 26]) {
      for (let i = 0; i < 64; i++) {
        const a = i * Math.PI / 32, b = (i + 1) * Math.PI / 32;
        line({ x: radius * Math.sin(a), y: floor, z: radius * Math.cos(a) },
          { x: radius * Math.sin(b), y: floor, z: radius * Math.cos(b) }, axes);
      }
    }
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      for (const start of [2, 6, 10, 14, 18, 22]) {
        const x = Math.sin(angle), z = Math.cos(angle);
        line({ x: x * start, y: floor, z: z * start },
          { x: x * (start + 4), y: floor, z: z * (start + 4) }, axes);
      }
    }
  }
  ctx.stroke();
}

function drawBalloon(balloon, point) {
  const { x, y, scale } = point;
  const r = balloon.radius * scale;
  if (x < -r || x > width + r || y < -r * 2 || y > height + r * 2) return;

  ctx.strokeStyle = "#ece0ffc4";
  ctx.lineWidth = Math.max(1, r / 22);
  ctx.beginPath();
  ctx.moveTo(x, y + r * 1.18);
  ctx.bezierCurveTo(x + r * .54, y + r * 1.65, x - r * .34, y + r * 1.9, x + r * .24, y + r * 2.23);
  ctx.stroke();

  ctx.fillStyle = balloon.colors[1];
  ctx.beginPath();
  ctx.moveTo(x, y + r * 1.04);
  ctx.lineTo(x - r * .17, y + r * 1.25);
  ctx.lineTo(x + r * .17, y + r * 1.25);
  ctx.fill();

  const shine = ctx.createRadialGradient(x - r * .32, y - r * .4, r * .08, x, y, r * 1.15);
  balloon.colors.forEach((color, index) => shine.addColorStop(index / 2, color));
  ctx.fillStyle = shine;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fffc";
  ctx.beginPath();
  ctx.ellipse(x - r * .35, y - r * .52, r * .13, r * .24, .68, 0, Math.PI * 2);
  ctx.fill();

  if (balloon.rune) {
    const size = r * 1.22;
    ctx.save();
    ctx.translate(x - size / 2, y - size / 2);
    ctx.scale(size / 32, size / 32);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#27143e";
    ctx.lineWidth = 5;
    ctx.stroke(balloon.rune.drawing);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.6;
    ctx.stroke(balloon.rune.drawing);
    ctx.restore();
  }
}

function drawDart(dart, axes) {
  const tip = project(pointOnDart(dart, dart.distance), axes);
  const tail = project(pointOnDart(dart, Math.max(.24, dart.distance - .65)), axes);
  if (!tip || !tail) return;
  ctx.strokeStyle = "#fff0b3";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tail.x, tail.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, Math.min(6, Math.max(2, tip.scale * .045)), 0, Math.PI * 2);
  ctx.fill();
}

function drawBursts(axes) {
  for (let index = bursts.length - 1; index >= 0; index--) {
    const burst = bursts[index];
    const age = (time - burst.since) / .55;
    if (age >= 1) {
      bursts.splice(index, 1);
      continue;
    }
    const point = project(burst, axes);
    if (!point) continue;
    ctx.fillStyle = burst.color;
    ctx.globalAlpha = 1 - age;
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const radius = point.scale * (age * 1.6 + .2);
      ctx.fillRect(point.x + Math.cos(angle) * radius, point.y + Math.sin(angle) * radius, 5, 5);
    }
  }
  ctx.globalAlpha = 1;
}

function frame(now) {
  const dt = playing && lastFrame ? Math.min((now - lastFrame) / 1000, .04) : 0;
  lastFrame = now;
  time += dt;

  if (completedAt === Infinity) {
    rotate((Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"))) * dt * 1.8,
      (Number(keys.has("ArrowUp")) - Number(keys.has("ArrowDown"))) * dt * 1.8);
  }
  if (time >= nextRoundAt) startRuneRound();
  balloons.forEach(placeBalloon);
  advanceDarts(dt);

  const axes = cameraAxes();
  drawArena(axes);
  balloons.filter((balloon) => !balloon.popped)
    .map((balloon) => ({ balloon, point: project(balloon, axes) }))
    .filter(({ point }) => point)
    .sort((a, b) => b.point.z - a.point.z)
    .forEach(({ balloon, point }) => drawBalloon(balloon, point));
  darts.forEach((dart) => drawDart(dart, axes));
  drawBursts(axes);

  if (time >= completedAt) {
    playing = false;
    canvas.parentElement.classList.add("is-complete");
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    showLevelCompletion();
    return;
  }
  requestAnimationFrame(frame);
}

function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  focal = Math.min(width, height) * .86;
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  ctx.setTransform(density, 0, 0, density, 0, 0);
  if (time >= completedAt) {
    const axes = cameraAxes();
    drawArena(axes);
    balloons.forEach((balloon) => {
      const point = project(balloon, axes);
      if (!balloon.popped && point) drawBalloon(balloon, point);
    });
  }
}

resize();
new ResizeObserver(resize).observe(canvas);
requestAnimationFrame(frame);
