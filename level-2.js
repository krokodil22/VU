const grade = new URLSearchParams(location.search).get("grade");
if (/^[1-5]$/.test(grade)) {
  document.querySelector(".level-home").href = `index.html?grade=${grade}`;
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

function setupPuzzle(puzzle, pieces, completeMessage) {
  const board = puzzle.querySelector(".board");
  const tray = puzzle.querySelector(".tray");
  const status = puzzle.querySelector(".puzzle-status");
  let selected = null;
  let drag = null;
  let suppressClick = false;

  function select(piece) {
    selected?.setAttribute("aria-pressed", "false");
    selected = piece;
    selected?.setAttribute("aria-pressed", "true");
  }

  function updateCell(cell) {
    cell.querySelector(".cell-target").hidden = Boolean(cell.querySelector(".piece"));
  }

  function move(piece, destination) {
    const source = piece.parentElement;
    if (!destination || source === destination) return false;

    const occupant = destination.querySelector(".piece");
    if (occupant) source.append(occupant);
    destination.append(piece);
    updateCell(source);
    updateCell(destination);
    select(null);

    const ordered = [...board.children].map((cell) => cell.querySelector(".piece"));
    const complete = ordered.every((item, index) => item === pieces[index]);
    status.textContent = complete
      ? completeMessage
      : ordered.every(Boolean) ? "Проверь порядок кусочков." : "";
    return true;
  }

  function makeCell(container, index, piece) {
    const cell = document.createElement("div");
    cell.className = "cell";
    const target = document.createElement("button");
    target.type = "button";
    target.className = "cell-target";
    target.setAttribute("aria-label", container === board ? `Место ${index + 1}` : `Лоток, место ${index + 1}`);
    cell.append(target);
    if (piece) cell.append(piece);
    updateCell(cell);
    container.append(cell);
  }

  pieces.forEach((_, index) => makeCell(board, index));
  shuffle(pieces).forEach((piece, index) => makeCell(tray, index, piece));

  puzzle.addEventListener("click", (event) => {
    if (suppressClick && event.detail !== 0) {
      suppressClick = false;
      return;
    }
    const cell = event.target.closest(".cell");
    if (!cell) return;
    const piece = cell.querySelector(".piece");
    if (selected && move(selected, cell)) {
      if (event.detail === 0) cell.querySelector(".piece").focus();
    } else {
      select(piece === selected ? null : piece);
    }
  });

  puzzle.addEventListener("keydown", (event) => {
    if (event.key === "Escape") select(null);
  });

  puzzle.addEventListener("pointerdown", (event) => {
    suppressClick = false;
    const piece = event.target.closest(".piece");
    if (!piece || drag || !event.isPrimary || event.button !== 0) return;
    drag = { piece, id: event.pointerId, x: event.clientX, y: event.clientY, ghost: null, target: null };
  });

  function dropTarget(event) {
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest(".cell");
    return cell && puzzle.contains(cell) ? cell : null;
  }

  window.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      const bounds = drag.piece.getBoundingClientRect();
      drag.offsetX = drag.x - bounds.left;
      drag.offsetY = drag.y - bounds.top;
      drag.ghost = drag.piece.cloneNode(true);
      drag.ghost.classList.add("drag-ghost");
      drag.ghost.setAttribute("aria-hidden", "true");
      drag.ghost.tabIndex = -1;
      drag.ghost.style.width = `${bounds.width}px`;
      drag.ghost.style.height = `${bounds.height}px`;
      puzzle.append(drag.ghost);
      drag.piece.classList.add("is-dragging");
      drag.piece.setPointerCapture(event.pointerId);
    }
    drag.ghost.style.transform = `translate(${event.clientX - drag.offsetX}px, ${event.clientY - drag.offsetY}px)`;
    drag.target?.classList.remove("is-over");
    drag.target = dropTarget(event);
    drag.target?.classList.add("is-over");
  });

  function finishDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.ghost) {
      drag.target?.classList.remove("is-over");
      drag.ghost.remove();
      drag.piece.classList.remove("is-dragging");
      suppressClick = true;
      if (event.type === "pointerup") move(drag.piece, dropTarget(event));
    }
    drag = null;
  }

  window.addEventListener("pointerup", finishDrag);
  window.addEventListener("pointercancel", finishDrag);
}

function makePiece(content) {
  const piece = document.createElement("button");
  piece.type = "button";
  piece.className = "piece";
  piece.setAttribute("aria-pressed", "false");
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
setupPuzzle(document.querySelector(".picture-puzzle"), picturePieces, "Картинка собрана!");
setupPuzzle(document.querySelector(".word-puzzle"), wordPieces, "Фраза собрана!");
