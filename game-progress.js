const gameProgress = (() => {
  const storageKey = "tetrika-run";
  const routes = {
    "1": [1, 2],
    "2": [1, 2],
    "3": [1, 2, 3],
    "4": [1, 2, 3],
    "5": [2, 3],
  };
  const selectedGrade = new URLSearchParams(location.search).get("grade");
  const level = Number(document.querySelector("[data-level]")?.dataset.level);

  function read() {
    try {
      const run = JSON.parse(sessionStorage.getItem(storageKey));
      if (run && Object.hasOwn(routes, run.grade) && Array.isArray(run.completed)) return run;
    } catch {
      // A malformed saved session is treated as a new game.
    }
    return null;
  }

  function save(run) {
    sessionStorage.setItem(storageKey, JSON.stringify(run));
    return run;
  }

  function start(grade) {
    return save({ grade, completed: [], finished: false });
  }

  function levelUrl(number, grade) {
    return `level-${number}.html?grade=${grade}`;
  }

  function menuUrl(run) {
    return run ? `index.html?grade=${run.grade}` : "index.html";
  }

  function checkLevel() {
    let run = read();
    if (!run && Object.hasOwn(routes, selectedGrade)) run = start(selectedGrade);
    if (!run) {
      location.replace(menuUrl(run));
      return;
    }
    if (run.finished) {
      location.replace("result.html");
      return;
    }

    const route = routes[run.grade];
    const index = route.indexOf(level);
    if (index < 0 || !route.slice(0, index).every((previous) => run.completed.includes(previous))) {
      const firstUnfinished = route.find((number) => !run.completed.includes(number));
      location.replace(levelUrl(firstUnfinished ?? route.at(-1), run.grade));
      return;
    }
    document.querySelector(".level-home").href = menuUrl(run);
  }

  function complete() {
    const run = read();
    if (!run || run.finished || !routes[run.grade].includes(level) || run.completed.includes(level)) return;
    run.completed.push(level);
    save(run);
  }

  function recordTypedWords(count) {
    const run = read();
    if (!run || run.finished || level !== 3 || !routes[run.grade].includes(3)) return;
    if (count > (run.typedWords ?? 0)) save({ ...run, typedWords: count });
  }

  function nextUrl() {
    const run = read();
    if (!run || run.finished || !run.completed.includes(level)) return null;
    const route = routes[run.grade];
    const next = route[route.indexOf(level) + 1];
    return next === undefined ? null : levelUrl(next, run.grade);
  }

  function finish() {
    const run = read();
    if (!run) return;
    save({ ...run, finished: true });
    location.assign("result.html");
  }

  function showResult(heading, message, illustration) {
    const run = read();
    if (!run?.finished) {
      location.replace(menuUrl(run));
      return false;
    }

    document.querySelector(".level-home").href = menuUrl(run);
    const route = routes[run.grade];
    const reachedTypingGoal = route.includes(3) && run.completed.includes(2)
      && (run.typedWords >= 7 || run.completed.includes(3));
    if (run.grade === "5" || reachedTypingGoal) {
      heading.textContent = "Ты - настоящий программист!";
      message.textContent = "Присоединяйся - у тебя впереди великое будущее!";
      illustration.src = "assets/keyboard.webp";
      illustration.alt = "Клавиатура";
    } else if (run.completed.includes(2)) {
      heading.textContent = "Такие программисты нужны нам!";
      message.textContent = "Присоединяйся к команде Тетрики, чтобы продолжить развивать свои навыки!";
      illustration.src = "assets/mouse.webp";
      illustration.alt = "Компьютерная мышь";
    } else {
      heading.textContent = "Ты станешь отличным программистом!";
      message.textContent = "Присоединяйся к команде Тетрики!";
      illustration.src = "assets/computer.webp";
      illustration.alt = "Компьютер";
    }
    illustration.hidden = false;
    return true;
  }

  if (level) {
    checkLevel();
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) checkLevel();
    });
  }

  return { start, firstLevel: (grade) => routes[grade][0], complete, recordTypedWords, nextUrl, finish, showResult };
})();
