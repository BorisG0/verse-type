import {
  type Book,
  bookName,
  books,
  formatReference,
  loadBook,
  passageFrom,
  type Position,
  search,
  type Translation,
} from "./bible";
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
    const { matches, chapter, verse, end } = search(input.value);
    const book = matches.length === 1 || chapter !== undefined ? matches[0] : undefined;
    const verseCount = book?.verses[translation][(chapter ?? 1) - 1] ?? 0;
    const start = verse ?? 1;
    return {
      matches,
      book,
      chapter: verseCount ? chapter : undefined,
      verse,
      end,
      valid: start >= 1 && start <= (end ?? start) && (end ?? start) <= verseCount,
    };
  }

  function render() {
    const { matches, book, chapter } = selection();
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
      content.append(verseSection(book, chapter));
    }
  }

  /** The verses of a chapter. Outlines the ones that would be loaded for the pointed at, dragged or typed verse. */
  function verseSection(book: Book, chapter: number) {
    let verses: string[] | undefined; // the chapter's text, needed to know how far a passage goes
    let pointed: number | undefined;
    let dragStart: number | undefined;

    const buttons = Array.from({ length: book.verses[translation][chapter - 1]! }, (_, i) => {
      const verse = i + 1;
      const button = choice(String(verse), () => pick({ book: book.id, chapter, verse }));
      button.classList.toggle("done", progress.hasVerse(translation, book.id, chapter, verse));
      const point = () => {
        pointed = verse;
        preview();
      };
      button.addEventListener("pointerenter", point);
      button.addEventListener("focus", point);
      button.addEventListener("pointerdown", (e) => {
        if (e.button === 0) dragStart = verse;
      });
      return button;
    });
    const element = section("", buttons, "numbers");
    const heading = element.querySelector("h2")!;
    const grid = element.querySelector<HTMLElement>(".numbers")!;
    const hint = document.createElement("p");
    hint.textContent = "Click a verse to start there. Drag, or type 3-5, for exactly those verses.";
    element.append(hint);

    function dragged() {
      if (dragStart === undefined || pointed === undefined || pointed === dragStart) return undefined;
      return { verse: Math.min(dragStart, pointed), end: Math.max(dragStart, pointed) };
    }

    function preview() {
      const typed = selection();
      const { verse, end } =
        dragged() ?? (pointed ? { verse: pointed } : typed.valid ? { verse: typed.verse ?? 1, end: typed.end } : {});
      const last = verse && verses ? passageFrom(verses, verse, end).end : (end ?? verse);
      buttons.forEach((b, i) => b.classList.toggle("chosen", Boolean(verse && last && i + 1 >= verse && i + 1 <= last)));
      heading.textContent =
        verse && last
          ? formatReference({ book: book.id, chapter, start: verse, end: last }, translation)
          : `${bookName(book, translation)} ${chapter}`;
    }

    grid.addEventListener("pointerup", () => {
      const range = dragged();
      dragStart = undefined;
      if (range) pick({ book: book.id, chapter, ...range });
    });
    grid.addEventListener("pointerleave", () => {
      dragStart = pointed = undefined;
      preview();
    });

    preview();
    // If this fails, only the outline is shorter. Picking a verse reports the problem.
    loadBook(book.id, translation).then(
      (chapters) => {
        verses = chapters[chapter - 1];
        preview();
      },
      () => {},
    );
    return element;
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
    const { matches, book, chapter = 1, verse = 1, end, valid } = selection();
    if (book && valid) pick({ book: book.id, chapter, verse, end });
    else if (!book && matches.length && input.value.trim()) setQuery(`${bookName(matches[0]!, translation)} `);
  });
  // The backdrop. Not on click, which would also fire when a drag ends out there.
  dialog.addEventListener("mousedown", (e) => {
    if (e.target === dialog) dialog.close();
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
