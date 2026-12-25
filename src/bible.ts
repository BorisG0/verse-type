import data from "./books.json";

export type Translation = "kjv" | "web" | "luther";
export type Book = { id: string; en: string; de: string; verses: Record<Translation, number[]> };
/** Where to start reading. With `end` it is that exact range, otherwise as many verses as make a good passage. */
export type Position = { book: string; chapter: number; verse: number; end?: number };
export type Range = { book: string; chapter: number; start: number; end: number };

export const TRANSLATIONS: Translation[] = ["kjv", "web", "luther"];
export const LABELS: Record<Translation, string> = { kjv: "KJV", web: "WEB", luther: "Luther" };

/** All 66 books in order. `verses` holds the verse count of each chapter, which differs between translations. */
export const books: Book[] = data;

export const findBook = (id: string) => books.find((b) => b.id === id)!;
export const bookName = (book: Book, translation: Translation) => (translation === "luther" ? book.de : book.en);

export function formatReference({ book, chapter, start, end }: Range, translation: Translation): string {
  const separator = translation === "luther" ? "," : ":";
  return `${bookName(findBook(book), translation)} ${chapter}${separator}${start}${end > start ? `-${end}` : ""}`;
}

const cache = new Map<string, Promise<string[][]>>();

/** Fetches one book as chapters of verses, once. A failed attempt can be repeated. */
export function loadBook(book: string, translation: Translation): Promise<string[][]> {
  const path = `bible/${translation}/${book}.json`;
  let chapters = cache.get(path);
  if (!chapters) {
    chapters = fetch(path).then((res) => {
      if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
      return res.json();
    });
    chapters.catch(() => cache.delete(path));
    cache.set(path, chapters);
  }
  return chapters;
}

/** Moves a position from another translation onto a verse that exists in this one. */
export function clamp({ book, chapter, verse, end }: Position, translation: Translation): Position {
  const counts = findBook(book).verses[translation];
  const c = Math.min(chapter, counts.length);
  const last = counts[c - 1]!;
  return { book, chapter: c, verse: Math.min(verse, last), end: end && Math.min(end, last) };
}

const MIN_WORDS = 40;
const MIN_REST = 15;
const countWords = (text: string) => text.split(" ").filter(Boolean).length;

/** The verses up to `exactEnd`, or else as many as make enough to type. Never crosses into the next chapter. */
export function passageFrom(chapter: string[], verse: number, exactEnd?: number): { end: number; text: string } {
  // Verses that a translation leaves out are empty.
  const textUntil = (end: number) => chapter.slice(verse - 1, end).filter(Boolean).join(" ");
  if (exactEnd && textUntil(exactEnd)) return { end: exactEnd, text: textUntil(exactEnd) };

  let end = verse;
  while (end < chapter.length && countWords(textUntil(end)) < MIN_WORDS) end++;
  // A few leftover words are not worth a passage of their own.
  if (countWords(chapter.slice(end).join(" ")) < MIN_REST) end = chapter.length;
  return { end, text: textUntil(end) };
}

/** Where to read on after a passage. Revelation leads back to Genesis. */
export function positionAfter({ book, chapter, end }: Range, translation: Translation): Position {
  const counts = findBook(book).verses[translation];
  if (end < counts[chapter - 1]!) return { book, chapter, verse: end + 1 };
  if (chapter < counts.length) return { book, chapter: chapter + 1, verse: 1 };
  const next = books[(books.findIndex((b) => b.id === book) + 1) % books.length]!;
  return { book: next.id, chapter: 1, verse: 1 };
}

/** Lowercase letters and digits only, so "1 konige" finds "1. Könige". */
const simplify = (text: string) =>
  text.toLowerCase().normalize("NFD").replaceAll("ß", "ss").replace(/[^a-z0-9]/g, "");

export type Search = { matches: Book[]; chapter?: number; verse?: number; end?: number };

/** Understands "john", "1 cor 13", "John 3:16-18" and "Johannes 3,16". English and German names always both work. */
export function search(query: string): Search {
  const [, name = "", chapter, verse, end] = query
    .trim()
    .match(/^(\d?\D*)(\d+)?(?:\D+(\d+)?(?:\s*[-\u2013]\s*(\d+)?)?)?/)!;
  const wanted = simplify(name);
  const named = (test: (name: string) => boolean) => books.filter((b) => [b.en, b.de].some((n) => test(simplify(n))));
  const exact = named((n) => n === wanted || `${n}s` === wanted); // "Psalms"
  return {
    matches: exact.length ? exact : named((n) => n.startsWith(wanted)),
    chapter: chapter ? Number(chapter) : undefined,
    verse: verse ? Number(verse) : undefined,
    end: end ? Number(end) : undefined,
  };
}
