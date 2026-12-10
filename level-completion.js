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

function showLevelCompletion() {
  if (completion.open) return;
  gameProgress.complete();
  nextLevel.hidden = !gameProgress.nextUrl();
  completion.showModal();
  launchConfetti(completion);
}
