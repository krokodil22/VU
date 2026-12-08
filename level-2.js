const grade = new URLSearchParams(location.search).get("grade");
if (/^[1-5]$/.test(grade)) {
  document.querySelector(".level-home").href = `index.html?grade=${grade}`;
}

const puzzles = [...document.querySelectorAll(".puzzle")];
const completion = document.querySelector(".level-complete");
const nextLevel = completion.querySelector(".next-level");
const nextStatus = completion.querySelector(".next-status");

nextLevel.addEventListener("click", () => {
  nextStatus.textContent = "Следующий уровень пока недоступен.";
});

completion.addEventListener("close", () => {
  nextStatus.textContent = "";
  completion.querySelector(".confetti")?.remove();
});

function launchConfetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const layer = document.createElement("div");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  completion.append(layer);

  const colors = ["#ff59b5", "#28dffa", "#9b34e8", "#9ee900", "#ffc419"];
  const animations = Array.from({ length: 64 }, (_, i) => {
    const piece = document.createElement("span");
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[i % colors.length];
    layer.append(piece);
    return piece.animate([
      { transform: "translateY(0) rotate(0)", opacity: 1 },
      { transform: `translate(${(Math.random() - .5) * 30}vw, 105vh) rotate(${360 + Math.random() * 720}deg)`, opacity: .2 },
    ], { duration: 1300 + Math.random() * 900, delay: Math.random() * 360 });
  });
  Promise.allSettled(animations.map((animation) => animation.finished)).then(() => layer.remove());
}

function updateCompletion() {
  const allSolved = puzzles.every((puzzle) => puzzle.hasAttribute("data-solved"));
  if (!allSolved || completion.open) return;
  completion.showModal();
  launchConfetti();
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.every((item, i) => item === items[i])) {
    result.push(result.shift());
  }
  return result;
}

function setupPuzzle(puzzle, pieces, completeMessage, solutions = [pieces]) {
  const board = puzzle.querySelector(".board");
  const tray = puzzle.querySelector(".tray");
  const compactTray = puzzle.classList.contains("word-puzzle");
  const status = puzzle.querySelector(".puzzle-status");
  let drag = null;

  function move(piece, destination) {
    const source = piece.parentElement;
    if (destination === tray) destination = tray.querySelector(".cell:empty");
    if (!destination || source === destination) return;

    const occupant = destination.querySelector(".piece");
    if (occupant) source.append(occupant);
    destination.append(piece);
    if (compactTray && source.parentElement === tray && !occupant) tray.append(source);

    const ordered = [...board.children].map((cell) => cell.querySelector(".piece"));
    const complete = solutions.some((solution) => ordered.every((item, index) => item === solution[index]));
    status.textContent = complete
      ? completeMessage
      : ordered.every(Boolean) ? "Проверь порядок кусочков." : "";
    puzzle.toggleAttribute("data-solved", complete);
    updateCompletion();
    return true;
  }

  function makeCell(container, piece) {
    const cell = document.createElement("div");
    cell.className = "cell";
    if (piece) cell.append(piece);
    container.append(cell);
  }

  pieces.forEach(() => makeCell(board));
  shuffle(pieces).forEach((piece) => makeCell(tray, piece));

  function dropTarget(event) {
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const cell = hit?.closest(".cell");
    if (cell && puzzle.contains(cell)) return cell;
    return compactTray && tray.contains(hit) && drag.piece.parentElement.parentElement === board
      ? tray
      : null;
  }

  function clearDrag() {
    if (!drag) return;
    const { id, piece, ghost, target } = drag;
    drag = null;
    ghost?.remove();
    target?.classList.remove("is-over");
    piece.classList.remove("is-dragging");
    if (puzzle.hasPointerCapture(id)) puzzle.releasePointerCapture(id);
  }

  puzzle.addEventListener("dragstart", (event) => event.preventDefault());

  puzzle.addEventListener("pointerdown", (event) => {
    const piece = event.target.closest(".piece");
    if (!piece || !event.isPrimary || event.button !== 0) return;

    clearDrag();
    event.preventDefault();
    drag = { piece, id: event.pointerId, x: event.clientX, y: event.clientY, ghost: null, target: null };
    puzzle.setPointerCapture(event.pointerId);
  });

  puzzle.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (event.buttons === 0) {
      clearDrag();
      return;
    }
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      const bounds = drag.piece.getBoundingClientRect();
      drag.offsetX = drag.x - bounds.left;
      drag.offsetY = drag.y - bounds.top;
      drag.ghost = drag.piece.cloneNode(true);
      drag.ghost.classList.add("drag-ghost");
      drag.ghost.setAttribute("aria-hidden", "true");
      drag.ghost.style.width = `${bounds.width}px`;
      drag.ghost.style.height = `${bounds.height}px`;
      document.body.append(drag.ghost);
      drag.piece.classList.add("is-dragging");
    }
    drag.ghost.style.transform = `translate(${event.clientX - drag.offsetX}px, ${event.clientY - drag.offsetY}px)`;
    drag.target?.classList.remove("is-over");
    drag.target = dropTarget(event);
    drag.target?.classList.add("is-over");
  });

  puzzle.addEventListener("pointerup", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const { piece, ghost } = drag;
    const destination = ghost ? dropTarget(event) : null;
    clearDrag();
    move(piece, destination);
  });

  for (const type of ["pointercancel", "lostpointercapture"]) {
    puzzle.addEventListener(type, (event) => {
      if (event.pointerId === drag?.id) clearDrag();
    });
  }
  window.addEventListener("blur", clearDrag);
}


function makePiece(content) {
  const piece = document.createElement("div");
  piece.className = "piece";
  piece.append(content);
  return piece;
}

const picturePieces = Array.from({ length: 9 }, (_, index) => {
  const image = document.createElement("img");
  image.src = `assets/puzzle${index + 1}.webp`;
  image.alt = `Кусочек картинки ${index + 1}`;
  image.draggable = false;
  return makePiece(image);
});

const wordPieces = ["С", "настоящим", "другом", "все", "возможно"].map(makePiece);
const [s, real, friend, all, possible] = wordPieces;
setupPuzzle(document.querySelector(".picture-puzzle"), picturePieces, "Картинка собрана!");
setupPuzzle(document.querySelector(".word-puzzle"), wordPieces, "Фраза собрана!", [
  wordPieces,
  [s, real, friend, possible, all],
]);
