const stage = document.querySelector(".typing-stage");
const belt = stage.querySelector(".conveyor");
const toyRack = stage.querySelector(".toys");
const arm = stage.querySelector(".claw-arm");
const mount = stage.querySelector(".claw-mount");
const shaft = stage.querySelector(".claw-shaft");
const sleeve = stage.querySelector(".claw-sleeve");
const head = stage.querySelector(".claw-head");
const leftJaw = stage.querySelector(".claw-left");
const rightJaw = stage.querySelector(".claw-right");
const score = document.querySelector(".typing-score strong");
const status = document.querySelector(".typing-status");
const input = document.querySelector("#typing-input");
const goal = 20;

const grade = new URLSearchParams(location.search).get("grade");
if (/^[1-5]$/.test(grade)) {
  document.querySelector(".level-home").href = `index.html?grade=${grade}`;
}

const toyCatalog = [
  ["game", "game"],
  ["mouse", "mouse"],
  ["camera", "cam"],
  ["keys", "keyboard"],
  ["phone", "phone"],
  ["robot", "robot"],
  ["flash", "flash"],
  ["star", "star"],
  ["computer", "computer"],
  ["control", "control"],
  ["speakers", "speakers"],
];
const spareToys = toyCatalog.slice(6);
const toys = toyCatalog.slice(0, 6).map((item, index) => {
  const element = document.createElement("div");
  element.className = "typing-toy";
  const image = document.createElement("img");
  image.alt = "";
  image.draggable = false;
  const word = document.createElement("span");
  word.className = "toy-word";
  word.lang = "en";
  const typed = document.createElement("span");
  typed.className = "toy-typed";
  const remaining = document.createElement("span");
  word.append(typed, remaining);
  element.append(image, word);
  toyRack.append(element);
  const toy = { slot: index + .95, element, image, typed, remaining, item: null, returnAt: 0 };
  setToy(toy, item);
  return toy;
});

let width = 0;
let height = 0;
let spacing = 0;
let cycle = 0;
let toySize = 0;
let time = 0;
let lastFrame = 0;
let travel = 0;
let direction = 1;
let extension = .14;
let caught = 0;
let target = null;

function setToy(toy, item) {
  toy.item = item;
  toy.image.src = `assets/${item[1]}.webp`;
  paintWord(toy, 0);
}

function paintWord(toy, length) {
  const [word] = toy.item;
  toy.typed.textContent = word.slice(0, length);
  toy.remaining.textContent = word.slice(length);
}

function beltX(toy) {
  const position = toy.slot + travel;
  return (((position % cycle) + cycle) % cycle - .5) * spacing;
}

function edgeMargin() {
  return Math.min(32, spacing * .42);
}

function typeLetter(letter) {
  if (caught === goal || !/^[a-z]$/.test(letter) || target?.gripAt) return;

  if (!target) {
    const margin = edgeMargin();
    const toy = toys.find((item) => !item.returnAt && item.item[0].startsWith(letter)
      && beltX(item) >= margin && beltX(item) <= width - margin);
    if (!toy) return;
    target = { toy, length: 0, gripAt: 0, liftAt: 0, mistakeUntil: 0 };
    toy.element.classList.add("is-target");
    status.textContent = `Выбрано слово ${toy.item[0]}.`;
  }

  const [word] = target.toy.item;
  if (word[target.length] !== letter) {
    target.mistakeUntil = time + .3;
    status.textContent = `Продолжай печатать слово ${word}.`;
    return;
  }

  target.length += 1;
  target.mistakeUntil = 0;
  paintWord(target.toy, target.length);
  if (target.length === word.length) target.gripAt = time + .24;
}

document.addEventListener("keydown", (event) => {
  if (event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.target === input) return;
  typeLetter(event.key.toLowerCase());
});

input.addEventListener("beforeinput", (event) => {
  if (event.inputType !== "insertText" || event.data?.length !== 1) event.preventDefault();
});
input.addEventListener("input", () => {
  typeLetter(input.value.toLowerCase());
  input.value = "";
});

function advanceBelt(dt) {
  if (target && !target.liftAt) {
    const x = beltX(target.toy);
    const margin = edgeMargin();
    if ((direction > 0 && x >= width - margin) || (direction < 0 && x <= margin)) {
      direction = -direction;
    }
  }
  travel += direction * dt * .275;
  belt.style.backgroundPositionX = `${travel * spacing}px`;
}

function finishCatch() {
  const { toy } = target;
  const word = toy.item[0];
  // The first keystroke must select exactly one toy.
  const busyInitials = new Set(toys.filter((other) => other !== toy).map((other) => other.item[0][0]));
  spareToys.push(toy.item);
  const replacement = spareToys.findIndex(([name]) => !busyInitials.has(name[0]));
  const [item] = spareToys.splice(replacement, 1);
  setToy(toy, item);
  toy.element.classList.remove("is-target", "is-mistake");
  toy.element.hidden = true;
  toy.returnAt = time + .5;
  target = null;
  score.textContent = ++caught;
  status.textContent = `Поймана игрушка ${word}. Поймано ${caught} из ${goal}.`;
  if (caught === goal) showLevelCompletion();
}

function poseClaw(x, y, opening) {
  const dx = x - width / 2, dy = y - 29;
  const length = Math.hypot(dx, dy);
  arm.setAttribute("transform", `translate(${width / 2} 29) rotate(${Math.atan2(-dx, dy) * 180 / Math.PI})`);
  mount.setAttribute("transform", `translate(${width / 2} 28)`);
  shaft.setAttribute("y2", length);
  sleeve.setAttribute("y2", Math.min(52, length * .48));
  head.setAttribute("transform", `translate(0 ${length})`);
  for (const [jaw, side] of [[leftJaw, -1], [rightJaw, 1]]) {
    jaw.setAttribute("d", `M ${12 * side} 4 L ${(17 + 6 * opening) * side} 16 L ${(8 + 9 * opening) * side} 27`);
  }
}

function drawClaw(dt, toyY) {
  const pivot = width / 2;
  const gripOffset = toySize * .27;
  const gripY = toyY - gripOffset;
  let clawX = pivot;
  let clawY = 29 + (gripY - 29) * extension;
  let opening = 1;

  if (target) {
    const { toy, gripAt, length } = target;
    const progress = length / toy.item[0].length;
    const wanted = gripAt ? 1 : .17 + .73 * progress;
    extension += (wanted - extension) * (1 - Math.exp(-19 * dt));

    if (gripAt && !target.liftAt && time >= gripAt) {
      target.liftAt = time;
      target.gripX = beltX(toy) / width;
      extension = 1;
    }

    if (target.liftAt) {
      const lift = Math.min(1, (time - target.liftAt) / .72);
      const eased = lift * lift * (3 - 2 * lift);
      clawX = (target.gripX * (1 - eased) + .5 * eased) * width;
      clawY = gripY + (64 - gripY) * eased;
      opening = 0;
      if (lift === 1) {
        finishCatch();
        extension = .14;
        opening = 1;
      } else {
        toy.element.style.transform = `translate(${clawX}px, ${clawY + gripOffset}px)`;
      }
    } else {
      const x = beltX(toy);
      clawX = pivot + (x - pivot) * extension;
      clawY = 29 + (gripY - 29) * extension;
    }
  }

  poseClaw(clawX, clawY, opening);
}

function frame(now) {
  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .05) : 0;
  lastFrame = now;
  time += dt;
  const toyY = height * .72;
  advanceBelt(dt);
  for (const toy of toys) {
    if (toy.returnAt && time >= toy.returnAt) {
      toy.returnAt = 0;
      toy.element.hidden = false;
    }
    if (toy === target?.toy && target.liftAt) continue;
    toy.element.style.transform = `translate(${beltX(toy)}px, ${toyY}px)`;
    toy.element.classList.toggle("is-mistake", toy === target?.toy && time < target.mistakeUntil);
  }
  drawClaw(dt, toyY);
  if (caught < goal) requestAnimationFrame(frame);
}

function resize() {
  width = stage.clientWidth;
  height = stage.clientHeight;
  spacing = Math.max(70, width / 6.4);
  cycle = Math.max(toys.length, width / spacing + 1);
  toySize = Math.min(142, Math.max(76, innerWidth * .13));
  if (target && !target.liftAt) {
    const x = beltX(target.toy);
    const margin = edgeMargin();
    travel += (Math.max(margin, Math.min(x, width - margin)) - x) / spacing;
  }
  if (caught === goal) frame(lastFrame);
}

resize();
new ResizeObserver(resize).observe(stage);
requestAnimationFrame(frame);
