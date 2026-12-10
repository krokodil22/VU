const hasResult = gameProgress.showResult(
  document.querySelector("#result-title"),
  document.querySelector("#result-message"),
  document.querySelector(".result-illustration"),
);

if (hasResult) {
  launchConfetti(document.body);
  launchFireworks();
}

function launchFireworks() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const layer = document.createElement("div");
  layer.className = "fireworks";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);

  const bursts = [
    { x: 19, y: 32, delay: 0, colors: ["#ff4fa6", "#ffc229"] },
    { x: 82, y: 27, delay: 230, colors: ["#7926dc", "#23cce6"] },
    { x: 11, y: 63, delay: 650, colors: ["#73b500", "#ff9a23"] },
    { x: 89, y: 57, delay: 900, colors: ["#ff4fa6", "#9336ea"] },
    { x: 49, y: 22, delay: 1180, colors: ["#12aade", "#ffc229"] },
  ];
  const animations = [];
  const radius = Math.min(innerWidth * .19, 148);

  for (const { x, y, delay, colors } of bursts) {
    const rocket = document.createElement("div");
    rocket.className = "firework-rocket";
    rocket.style.left = `${x}%`;
    rocket.style.top = `${y}%`;
    rocket.style.color = colors[0];
    layer.append(rocket);

    animations.push(rocket.animate([
      { transform: `translateY(${innerHeight * (1 - y / 100) + 28}px)`, opacity: 1 },
      { transform: "translateY(0)", opacity: 1 },
    ], { duration: 460, delay, easing: "ease-out" }));

    for (let i = 0; i < 28; i++) {
      const spark = document.createElement("span");
      spark.className = "firework-spark";
      spark.style.left = `${x}%`;
      spark.style.top = `${y}%`;
      spark.style.color = colors[i % colors.length];
      layer.append(spark);

      const angle = 2 * Math.PI * i / 28;
      const distance = radius * (.55 + Math.random() * .45);
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance;
      animations.push(spark.animate([
        { transform: "translate(0, 0) scale(.45)", opacity: 1 },
        { transform: `translate(${dx * .78}px, ${dy * .78}px) scale(1)`, opacity: 1, offset: .52 },
        { transform: `translate(${dx}px, ${dy + 25}px) scale(.2)`, opacity: 0 },
      ], { duration: 820 + Math.random() * 240, delay: delay + 460, easing: "ease-out" }));
    }
  }

  Promise.allSettled(animations.map((animation) => animation.finished)).then(() => layer.remove());
}
