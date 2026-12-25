import { TypingTest } from "./typing";
import { randomVerse, verseOfTheDay, type Translation, type Verse } from "./verses";

const $ = (id: string) => document.getElementById(id)!;
const translationButtons = document.querySelectorAll<HTMLButtonElement>("[data-translation]");

let translation: Translation = localStorage.getItem("translation") === "web" ? "web" : "kjv";
let mode: "daily" | "random" = "daily";
let verse: Verse = verseOfTheDay();
let test: TypingTest;
let letters: HTMLSpanElement[] = [];
const caret = document.createElement("div");
caret.id = "caret";

function start() {
  test = new TypingTest(verse[translation]);
  letters = [...test.target].map((char) => {
    const span = document.createElement("span");
    span.textContent = char;
    return span;
  });
  $("verse").replaceChildren(caret, ...letters);
  $("reference").textContent = `${verse.ref} (${translation.toUpperCase()})`;
  $("daily").ariaPressed = String(mode === "daily");
  $("random").ariaPressed = String(mode === "random");
  for (const b of translationButtons) b.ariaPressed = String(b.dataset.translation === translation);
  $("test").hidden = false;
  $("results").hidden = true;
  $("restart-hint").hidden = false;
  render();
}

function render() {
  letters.forEach((span, i) => {
    span.className = i >= test.typed.length ? "" : test.isCorrect(i) ? "correct" : "wrong";
  });
  moveCaret();
  renderLive();
}

function moveCaret() {
  const next = letters[test.typed.length];
  if (!next) return;
  caret.style.height = `${next.offsetHeight}px`;
  caret.style.transform = `translate(${next.offsetLeft - 2}px, ${next.offsetTop}px)`;
}

function renderLive() {
  const { wpm, seconds } = test.stats(performance.now());
  // Over the first moments the elapsed time is near zero and WPM is meaningless.
  $("live").textContent = seconds >= 1 ? `${wpm} wpm` : "";
}

function showResults() {
  const stats = test.stats(performance.now());
  const previousBest = Number(localStorage.getItem("bestWpm")) || 0;
  const best = Math.max(previousBest, stats.wpm);
  localStorage.setItem("bestWpm", String(best));

  $("result-reference").textContent = $("reference").textContent;
  $("wpm").textContent = String(stats.wpm);
  $("accuracy").textContent = `${stats.accuracy}%`;
  $("time").textContent = `${stats.seconds.toFixed(1)}s`;
  $("errors").textContent = String(stats.errors);
  $("best").textContent = String(best);
  $("new-best").hidden = stats.wpm <= previousBest;
  $("test").hidden = true;
  $("results").hidden = false;

  if (mode === "daily") {
    localStorage.setItem("dailyDone", verse.ref);
    $("restart-hint").hidden = true; // Tab moves on to a random verse from here
  }
}

function nextRandom() {
  mode = "random";
  verse = randomVerse(verse);
  start();
}

/** Keeps a focused button from swallowing the next Space. */
function dropFocus() {
  (document.activeElement as HTMLElement | null)?.blur();
}

/** Runs a button's action, then drops focus so the next space goes to the test. */
function onClick(button: HTMLElement, action: () => void) {
  button.addEventListener("click", () => {
    action();
    dropFocus();
  });
}

onClick($("random"), nextRandom);
onClick($("daily"), () => {
  mode = "daily";
  verse = verseOfTheDay();
  start();
});
for (const button of translationButtons) {
  onClick(button, () => {
    translation = button.dataset.translation as Translation;
    localStorage.setItem("translation", translation);
    start();
  });
}

document.addEventListener("keydown", (e) => {
  // Shift+Tab still reaches the buttons; let Space and Enter press a focused one.
  if (e.target instanceof HTMLButtonElement && (e.key === " " || e.key === "Enter")) return;

  if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    dropFocus();
    if (mode === "daily" && test.finished) nextRandom();
    else start();
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (!e.repeat) nextRandom();
  } else if (e.key === "Backspace") {
    e.preventDefault();
    test.backspace(e.ctrlKey || e.altKey);
    if (!test.finished) render();
  } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault(); // stops Space scrolling and Firefox quick find
    if (test.finished) return;
    dropFocus();
    test.type(e.key, performance.now());
    if (test.finished) showResults();
    else render();
  }
});

window.addEventListener("resize", moveCaret);
setInterval(() => {
  if (test.started && !test.finished) renderLive();
}, 250);

// Once today's verse is done, later visits open on a random one.
if (localStorage.getItem("dailyDone") === verse.ref) nextRandom();
else start();
