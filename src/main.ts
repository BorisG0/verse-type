import {
  bookName,
  clamp,
  findBook,
  formatReference,
  LABELS,
  loadBook,
  passageFrom,
  type Position,
  positionAfter,
  type Range,
  TRANSLATIONS,
  type Translation,
} from "./bible";
import { createPicker } from "./picker";
import { Progress } from "./progress";
import { TypingTest } from "./typing";
import { randomVerse, rangeOf, type Verse, verseOfTheDay } from "./verses";

const $ = (id: string) => document.getElementById(id)!;
const translationButtons = document.querySelectorAll<HTMLButtonElement>("[data-translation]");

type Mode = "daily" | "random" | "read";

let translation = TRANSLATIONS.find((t) => t === localStorage.getItem("translation")) ?? "kjv";
let mode: Mode = "daily";
let verse: Verse = verseOfTheDay(); // the current one, or the last one while reading
let range: Range;
let reading: Position | null = null; // what was asked for in read mode
let test: TypingTest;
let letters: HTMLSpanElement[] = [];
let latestStart = 0;

const progress = new Progress(localStorage.getItem("typed"));

const caret = document.createElement("div");
caret.id = "caret";

/** Shows a passage in the current mode and translation, ready to type. */
function start(nextRange: Range, text: string) {
  latestStart++;
  range = nextRange;
  test = new TypingTest(text);
  letters = [...text].map((char) => {
    const span = document.createElement("span");
    span.textContent = char;
    return span;
  });
  $("verse").replaceChildren(caret, ...letters);
  $("verse").lang = translation === "luther" ? "de" : "en";
  $("reference").textContent = `${formatReference(range, translation)} (${LABELS[translation]})`;
  for (const id of ["daily", "random", "read"]) $(id).ariaPressed = String(mode === id);
  for (const b of translationButtons) b.ariaPressed = String(b.dataset.translation === translation);
  $("notice").hidden = true;
  $("test").hidden = false;
  $("results").hidden = true;
  $("restart-hint").hidden = false;
  localStorage.setItem("translation", translation);
  dropFocus();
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
  caret.style.left = `${next.offsetLeft - 2}px`;
  caret.style.top = `${next.offsetTop}px`;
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
  progress.add(translation, range);
  localStorage.setItem("typed", progress.serialize());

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
    localStorage.setItem("dailyDone", dailyId());
    $("restart-hint").hidden = true; // Tab moves on to a random verse from here
  } else if (mode === "read") {
    savePosition(positionAfter(range, translation));
  }
}

const dailyId = () => formatReference(verseOfTheDay().range, "kjv");

function startVerse(nextMode: "daily" | "random", nextVerse: Verse) {
  mode = nextMode;
  verse = nextVerse;
  if (mode === "random") localStorage.setItem("mode", mode);
  start(rangeOf(verse, translation), verse[translation]);
}

const startDaily = () => startVerse("daily", verseOfTheDay());
const startRandom = () => startVerse("random", randomVerse(verse));

/** Reads on from a position. The book may have to load first, and the current passage stays until it has. */
async function startReading(wanted: Position, nextTranslation = translation) {
  const request = ++latestStart;
  const target = clamp(wanted, nextTranslation);
  const { book, chapter, verse } = target;
  let chapters: string[][];
  try {
    chapters = await loadBook(book, nextTranslation);
  } catch {
    if (request !== latestStart) return;
    if (!letters.length) startRandom(); // nothing on screen yet
    $("notice").textContent = `Could not load ${bookName(findBook(book), nextTranslation)}. Check your connection and try again.`;
    $("notice").hidden = false;
    return;
  }
  if (request !== latestStart) return; // something else was started meanwhile
  mode = "read";
  translation = nextTranslation;
  localStorage.setItem("mode", mode);
  reading = target;
  savePosition(target);
  const { end, text } = passageFrom(chapters[chapter - 1]!, verse, target.end);
  start({ book, chapter, start: verse, end }, text);
}

function savePosition(position: Position) {
  localStorage.setItem("position", JSON.stringify(position));
}

function savedPosition(): Position | null {
  return JSON.parse(localStorage.getItem("position") ?? "null");
}

function restart() {
  start(range, test.target);
}

function next() {
  if (mode === "read") startReading(positionAfter(range, translation));
  else startRandom();
}

function setTranslation(nextTranslation: Translation) {
  if (mode === "read" && reading) {
    startReading(reading, nextTranslation);
  } else {
    translation = nextTranslation;
    startVerse(mode === "daily" ? "daily" : "random", verse);
  }
}

/** Keeps a focused button from swallowing the next Space. */
function dropFocus() {
  (document.activeElement as HTMLElement | null)?.blur();
}

const dialog = $("picker") as HTMLDialogElement;
const picker = createPicker(dialog, progress, (position) => startReading(position));
const openPicker = () => picker.open(translation);
dialog.addEventListener("close", dropFocus);

$("daily").addEventListener("click", startDaily);
$("random").addEventListener("click", startRandom);
$("read").addEventListener("click", () => {
  const position = savedPosition();
  if (position && mode !== "read") startReading(position);
  else openPicker();
});
$("reference").addEventListener("click", openPicker);
for (const button of translationButtons) {
  button.addEventListener("click", () => setTranslation(button.dataset.translation as Translation));
}

document.addEventListener("keydown", (e) => {
  if (dialog.open || !letters.length) return;
  // Shift+Tab still reaches the buttons; let Space and Enter press a focused one.
  if (e.target instanceof HTMLButtonElement && (e.key === " " || e.key === "Enter")) return;

  if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    if (mode === "daily" && test.finished) startRandom();
    else restart();
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (!e.repeat) next();
  } else if (e.key === "Escape") {
    e.preventDefault(); // or the same key press would close the dialog again
    openPicker();
  } else if (e.key === "Backspace") {
    e.preventDefault();
    test.backspace(e.ctrlKey || e.altKey);
    render();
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
setInterval(renderLive, 250);

// Once today's verse is done, later visits go back to reading or random verses.
const position = savedPosition();
if (localStorage.getItem("dailyDone") !== dailyId()) startDaily();
else if (localStorage.getItem("mode") === "read" && position) startReading(position);
else startRandom();
