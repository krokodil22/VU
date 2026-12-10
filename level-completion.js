const completion = document.querySelector(".level-complete");
const nextLevel = completion.querySelector(".next-level");
nextLevel.addEventListener("click", () => {
  const destination = gameProgress.nextUrl();
  if (destination) location.assign(destination);
});

for (const button of document.querySelectorAll("[data-finish]")) {
  button.addEventListener("click", gameProgress.finish);
}

completion.addEventListener("close", () => {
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

function showLevelCompletion() {
  if (completion.open) return;
  gameProgress.complete();
  nextLevel.hidden = !gameProgress.nextUrl();
  completion.showModal();
  launchConfetti();
}
