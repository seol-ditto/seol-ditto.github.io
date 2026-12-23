// 심전도 띠: 화면 너비만큼 박동을 그리고, 잘못 붙은 표시 하나를 눌러 고치게 합니다.
const strip = document.querySelector("#strip");
const note = document.querySelector("#stripNote");
const BASE = 165;     // 기준선 높이(px)
const WRONG = 1;      // 표시가 잘못된 박동 순서 (0부터)
let isFixed = false;

// 박동 하나의 모양: P, QRS, T 순서 (작은 칸 10px = 0.04초)
function beat(x) {
  return `L${x + 20} ${BASE}`
    + ` Q${x + 34} ${BASE - 24} ${x + 48} ${BASE}`        // P
    + ` L${x + 66} ${BASE} L${x + 70} ${BASE + 9} L${x + 77} ${BASE - 98} L${x + 84} ${BASE + 26} L${x + 88} ${BASE}`  // QRS
    + ` L${x + 114} ${BASE} Q${x + 134} ${BASE - 46} ${x + 152} ${BASE}`; // T
}

function addMark(text, x, className = "") {
  const isButton = className === "wrong";
  const el = document.createElement(isButton ? "button" : "span");
  el.className = `mark ${className}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  if (isButton) {
    el.type = "button";
    el.setAttribute("aria-label", "P로 잘못 표시된 파형을 QRS로 고치기");
    el.addEventListener("click", fix);
  }
  strip.append(el);
}

function draw() {
  const width = strip.clientWidth;
  const gap = width < 600 ? 165 : 210;
  const count = Math.ceil(width / gap) + 1;
  let path = `M0 ${BASE}`;
  strip.innerHTML = "";
  for (let i = 0; i < count; i++) path += beat(i * gap);
  strip.innerHTML = `<svg width="${width}" height="250" aria-hidden="true"><path d="${path} L${width} ${BASE}"/></svg>`;

  for (let i = 0; i < count; i++) {
    const x = i * gap + 77;
    if (x > width - 24 || (window.matchMedia("print").matches && x > 640)) break;
    if (i !== WRONG) addMark("QRS", x);
    else if (isFixed) addMark("QRS", x, "fixed");
    else addMark("P", x, "wrong");
  }
}

function fix() {
  isFixed = true;
  note.textContent = "맞습니다. P가 아니라 QRS입니다.";
  draw();
  quiz.hidden = false;
  drawQuiz();
}

// 2단계: 심방세동과 노이즈 구분하기 (작은 칸 10 = 0.04초)
const quiz = document.querySelector("#quiz");
const quizAnswer = document.querySelector("#quizAnswer");
const choices = [...quiz.querySelectorAll(".ecg")];
let picked = null;

// 박동 사이 간격: 노이즈는 일정하고, 심방세동은 제멋대로입니다.
const GAPS = {
  noise: [210],
  afib: [150, 245, 175, 265, 140, 225, 190, 255, 160],
};

// 새로 그려도 모양이 같도록 순서가 정해진 난수를 씁니다.
function makeRandom(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

const bump = (x, center, width, height) => height * Math.exp(-(((x - center) / width) ** 2));

function drawEcg(button) {
  const kind = button.dataset.kind;
  const width = button.clientWidth;
  const scale = width < 600 ? 0.42 : 0.7;
  const total = width / scale;
  const base = 150;
  const random = makeRandom(7);

  const peaks = [];
  for (let x = 80, i = 0; x < total + 100; x += GAPS[kind][i++ % GAPS[kind].length]) peaks.push(x);

  let path = "";
  for (let x = 0; x <= total; x += 2) {
    let up = 0;
    for (const p of peaks) {
      up += bump(x, p - 6, 3, -9) + bump(x, p, 4, 92) + bump(x, p + 7, 3.5, -24) + bump(x, p + 62, 17, kind === "afib" ? 13 : 20);
      if (kind === "noise") up += bump(x, p - 42, 9, 12);   // 노이즈에는 P파가 남아 있음
    }
    if (kind === "noise") up += (random() - 0.5) * 17;      // 빠르고 뾰족한 떨림
    else up += 5 * Math.sin(x / 6.3) + 3.5 * Math.sin(x / 4.4 + 1.3) + 2.5 * Math.sin(x / 9.1); // 잔물결 같은 f파
    path += `${x ? "L" : "M"}${x} ${(base - up).toFixed(1)}`;
  }

  let marks = "";
  if (picked) {
    for (let i = 0; i < peaks.length - 1; i++) {
      if (peaks[i + 1] > total) break;
      const from = peaks[i], to = peaks[i + 1];
      const sec = (((to - from) / 10) * 0.04).toFixed(2);
      marks += `<path class="gap" d="M${from + 5} 38H${to - 5}M${from + 5} 31v14M${to - 5} 31v14"/>`
        + `<text x="${(from + to) / 2}" y="22" font-size="${13 / scale}">${sec}</text>`;
    }
  }
  button.style.setProperty("--cell", `${10 * scale}px`);
  button.innerHTML = `<b>${choices.indexOf(button) + 1}번</b><svg viewBox="0 ${picked ? -12 : 0} ${total} 200" width="${width}" height="${200 * scale}" aria-hidden="true"><path d="${path}"/>${marks}</svg>`;
}

function drawQuiz() {
  if (!quiz.hidden) choices.forEach(drawEcg);
}

choices.forEach((button) => button.addEventListener("click", () => {
  if (picked) return;
  picked = button.dataset.kind;
  choices.forEach((b) => {
    b.classList.add(b.dataset.kind === "afib" ? "right" : "other");
    b.setAttribute("aria-disabled", "true");
  });
  quizAnswer.innerHTML = (picked === "afib" ? "<b>맞습니다, 2번입니다.</b>" : "<b>정답은 2번입니다.</b>")
    + " 심방세동은 P파가 없고 QRS 간격(초)이 제멋대로입니다. 1번은 바닥선이 떨려도 간격이 0.84초로 일정합니다.";
  drawQuiz();
}));

let lastWidth = 0;
new ResizeObserver(() => {
  if (strip.clientWidth === lastWidth) return;
  lastWidth = strip.clientWidth;
  draw();
  drawQuiz();
}).observe(strip);

// 오른쪽 목차: 지금 보고 있는 구역을 표시합니다.
const sideLinks = [...document.querySelectorAll(".side a")];
const sections = sideLinks.map((a) => document.querySelector(a.getAttribute("href")));

function markCurrent() {
  // 화면이 높아도 짧은 기술 구역을 건너뛰지 않는다.
  const threshold = Math.min(innerHeight * 0.4, 220);
  let current = 0;
  sections.forEach((sec, i) => { if (sec.getBoundingClientRect().top < threshold) current = i; });
  if (Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight) {
    const target = sideLinks.findIndex(a => a.hash === location.hash);
    current = target >= 0 && sections[target].getBoundingClientRect().top >= 0
      ? target : sections.length - 1;
  }
  sideLinks.forEach((a, i) => {
    a.classList.toggle("on", i === current);
    if (i === current) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
}
addEventListener("scroll", markCurrent, { passive: true });
addEventListener("resize", markCurrent);
addEventListener("hashchange", markCurrent);
markCurrent();
