import { type Book, bookName, books, type Position, search, type Translation } from "./bible";
import type { Progress } from "./progress";

const NEW_TESTAMENT = books.findIndex((b) => b.id === "MAT");

/** The dialog for choosing a book, chapter and verse. The search text alone decides which step is shown. */
export function createPicker(dialog: HTMLDialogElement, progress: Progress, onPick: (position: Position) => void) {
  const input = dialog.querySelector("input")!;
  const content = dialog.querySelector<HTMLElement>("#choices")!;
  let translation: Translation;

  function pick(position: Position) {
    dialog.close();
    onPick(position);
  }

  function setQuery(query: string) {
    input.value = query;
    render();
    input.focus();
  }

  /** What the search text points to so far. `valid` is false for chapters and verses that don't exist. */
  function selection() {
    const { matches, chapter, verse } = search(input.value);
    const book = matches.length === 1 || chapter !== undefined ? matches[0] : undefined;
    const verseCount = book?.verses[translation][(chapter ?? 1) - 1] ?? 0;
    return {
      matches,
      book,
      chapter: verseCount ? chapter : undefined,
      verse,
      valid: (verse ?? 1) >= 1 && (verse ?? 1) <= verseCount,
    };
  }

  function render() {
    const { matches, book, chapter, verse } = selection();
    content.replaceChildren();
    if (!matches.length) content.append("No book found");
    else if (!book) {
      const old = matches.filter((b) => books.indexOf(b) < NEW_TESTAMENT);
      const fresh = matches.filter((b) => books.indexOf(b) >= NEW_TESTAMENT);
      if (old.length) content.append(section("Old Testament", old.map(bookButton), "books"));
      if (fresh.length) content.append(section("New Testament", fresh.map(bookButton), "books"));
    } else if (!chapter) {
      const chapters = book.verses[translation].map((_, i) => chapterButton(book, i + 1));
      content.append(section(bookName(book, translation), chapters, "numbers"));
    } else {
      const verses = Array.from({ length: book.verses[translation][chapter - 1]! }, (_, i) => {
        const button = choice(String(i + 1), () => pick({ book: book.id, chapter, verse: i + 1 }));
        button.classList.toggle("done", progress.hasVerse(translation, book.id, chapter, i + 1));
        button.classList.toggle("chosen", i + 1 === verse);
        return button;
      });
      content.append(section(`${bookName(book, translation)} ${chapter}, start at verse`, verses, "numbers"));
    }
  }

  function bookButton(book: Book) {
    const name = bookName(book, translation);
    const button = choice(name, () => setQuery(`${name} `));
    const percent = showProgress(button, progress.bookPercent(translation, book));
    if (percent) {
      const label = document.createElement("small");
      label.textContent = `${percent}%`;
      button.append(label);
    }
    return button;
  }

  function chapterButton(book: Book, chapter: number) {
    const button = choice(String(chapter), () => setQuery(`${bookName(book, translation)} ${chapter}:`));
    const percent = showProgress(button, progress.chapterPercent(translation, book, chapter));
    if (percent) button.title = `${percent}% typed`;
    return button;
  }

  input.addEventListener("input", render);
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.stopPropagation(); // the typing test would take it as "next" once the dialog is closed
    const { matches, book, chapter = 1, verse = 1, valid } = selection();
    if (book && valid) pick({ book: book.id, chapter, verse });
    else if (!book && matches.length && input.value.trim()) setQuery(`${bookName(matches[0]!, translation)} `);
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close(); // the backdrop
  });

  return {
    open(current: Translation) {
      translation = current;
      dialog.showModal();
      setQuery("");
    },
  };
}

function choice(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

/** Fills the button from the left like a progress bar. */
function showProgress(button: HTMLButtonElement, percent: number): number {
  button.style.setProperty("--typed", `${percent}%`);
  button.classList.toggle("done", percent === 100);
  return percent;
}

function section(title: string, buttons: HTMLElement[], className: string): HTMLElement {
  const element = document.createElement("section");
  const heading = document.createElement("h2");
  heading.textContent = title;
  const grid = document.createElement("div");
  grid.className = className;
  grid.append(...buttons);
  element.append(heading, grid);
  return element;
}
