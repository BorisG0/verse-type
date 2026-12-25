import data from "./books.json";

export type Translation = "kjv" | "web" | "luther";
export type Book = { id: string; en: string; de: string; verses: Record<Translation, number[]> };
export type Position = { book: string; chapter: number; verse: number };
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

const cache = new Map<string, string[][]>();

/** Fetches one book as chapters of verses. */
export async function loadBook(book: string, translation: Translation): Promise<string[][]> {
  const path = `bible/${translation}/${book}.json`;
  const cached = cache.get(path);
  if (cached) return cached;
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const chapters: string[][] = await res.json();
  cache.set(path, chapters);
  return chapters;
}

/** Moves a position from another translation onto a verse that exists in this one. */
export function clamp({ book, chapter, verse }: Position, translation: Translation): Position {
  const counts = findBook(book).verses[translation];
  const c = Math.min(chapter, counts.length);
  return { book, chapter: c, verse: Math.min(verse, counts[c - 1]!) };
}

const MIN_WORDS = 40;
const MIN_REST = 15;
const countWords = (text: string) => text.split(" ").filter(Boolean).length;

/** Collects whole verses from `verse` on until there is enough to type. Never crosses into the next chapter. */
export function passageFrom(chapter: string[], verse: number): { end: number; text: string } {
  let end = verse;
  while (end < chapter.length && countWords(chapter.slice(verse - 1, end).join(" ")) < MIN_WORDS) end++;
  // A few leftover words are not worth a passage of their own.
  if (countWords(chapter.slice(end).join(" ")) < MIN_REST) end = chapter.length;
  // Verses that a translation leaves out are empty.
  return { end, text: chapter.slice(verse - 1, end).filter(Boolean).join(" ") };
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

export type Search = { matches: Book[]; chapter?: number; verse?: number };

/** Understands "john", "1 cor 13", "John 3:16" and "Johannes 3,16". English and German names always both work. */
export function search(query: string): Search {
  const [, name = "", chapter, verse] = query.trim().match(/^(\d?\D*)(\d+)?(?:\D+(\d+)?)?/)!;
  const wanted = simplify(name);
  const named = (test: (name: string) => boolean) => books.filter((b) => [b.en, b.de].some((n) => test(simplify(n))));
  const exact = named((n) => n === wanted || `${n}s` === wanted); // "Psalms"
  return {
    matches: exact.length ? exact : named((n) => n.startsWith(wanted)),
    chapter: chapter ? Number(chapter) : undefined,
    verse: verse ? Number(verse) : undefined,
  };
}
