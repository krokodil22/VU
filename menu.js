const menu = document.querySelector(".menu");
const form = menu.querySelector("form");
const grades = Array.from(form.querySelectorAll('input[name="grade"]'));
const start = form.querySelector(".start");

function syncStart() {
  start.disabled = !grades.some((grade) => grade.checked);
}

const savedGrade = new URLSearchParams(location.search).get("grade");
const selectedGrade = grades.find((grade) => grade.value === savedGrade);
if (selectedGrade) {
  selectedGrade.checked = true;
}

syncStart();
form.addEventListener("change", syncStart);
form.addEventListener("submit", () => {
  const grade = new FormData(form).get("grade");
  gameProgress.start(grade);
  form.action = `level-${gameProgress.firstLevel(grade)}.html`;
});
window.addEventListener("pageshow", syncStart);

const motion = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");

function resetParallax() {
  menu.style.removeProperty("--pointer-x");
  menu.style.removeProperty("--pointer-y");
  menu.style.removeProperty("--pointer-tilt");
}

menu.addEventListener("pointermove", (event) => {
  if (!motion.matches || event.pointerType !== "mouse") return;

  const bounds = menu.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - 0.5;
  const y = (event.clientY - bounds.top) / bounds.height - 0.5;
  menu.style.setProperty("--pointer-x", `${x * 24}px`);
  menu.style.setProperty("--pointer-y", `${y * 24}px`);
  menu.style.setProperty("--pointer-tilt", `${(x - y) * 2}deg`);
});

menu.addEventListener("pointerleave", resetParallax);
motion.addEventListener("change", resetParallax);
