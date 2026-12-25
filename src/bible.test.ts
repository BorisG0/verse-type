import { describe, expect, test } from "bun:test";
import { books, clamp, findBook, formatReference, passageFrom, positionAfter, search, TRANSLATIONS } from "./bible";
import { Progress } from "./progress";
import { randomVerse, rangeOf, verseOfTheDay, verses } from "./verses";

const TYPEABLE = /^[!-~ÄÖÜäöüß]+( [!-~ÄÖÜäöüß]+)*$/;
const load = (translation: string, book: string): Promise<string[][]> =>
  Bun.file(`${import.meta.dir}/../public/bible/${translation}/${book}.json`).json();

describe("Bible text", () => {
  const VERSES = { kjv: 31_102, web: 31_102, luther: 31_171 };
  const LEFT_OUT = { kjv: 0, web: 4, luther: 0 }; // WEB moves these verses to its footnotes

  for (const t of TRANSLATIONS) {
    test(`${t} is complete, typeable and matches books.json`, async () => {
      let total = 0;
      let empty = 0;
      expect(books.length).toBe(66);
      for (const book of books) {
        const chapters = await load(t, book.id);
        expect(chapters.map((c) => c.length)).toEqual(book.verses[t]);
        for (const chapter of chapters) {
          expect(chapter.at(-1)).not.toBe("");
          for (const verse of chapter) {
            total++;
            if (!verse) empty++;
            else if (!TYPEABLE.test(verse)) throw new Error(`${t} ${book.id}: ${verse}`);
          }
        }
      }
      expect({ total, empty }).toEqual({ total: VERSES[t], empty: LEFT_OUT[t] });
    });

    test(`${t} can be read from Genesis to Revelation without gaps`, async () => {
      const progress = new Progress(null);
      let at = { book: "GEN", chapter: 1, verse: 1 };
      let chapters = await load(t, at.book);
      do {
        const { end, text } = passageFrom(chapters[at.chapter - 1]!, at.verse);
        expect(text).toMatch(TYPEABLE);
        const range = { book: at.book, chapter: at.chapter, start: at.verse, end };
        progress.add(t, range);
        const next = positionAfter(range, t);
        if (next.book !== at.book) chapters = await load(t, next.book);
        at = next;
      } while (at.book !== "GEN" || at.chapter > 1 || at.verse > 1);
      for (const book of books) expect(progress.bookPercent(t, book)).toBe(100);
      expect(progress.serialize().length).toBeLessThan(40_000);
    });
  }
});

describe("passages", () => {
  const verse = (words: number) => Array(words).fill("word").join(" ");

  test("collect whole verses up to about 40 words", () => {
    const chapter = [verse(25), verse(25), verse(25), verse(25)];
    expect(passageFrom(chapter, 1).end).toBe(2);
    expect(passageFrom(chapter, 3).end).toBe(4);
  });

  test("take in a short rest of the chapter", () => {
    expect(passageFrom([verse(45), verse(5)], 1).end).toBe(2);
  });

  test("skip verses the translation leaves out", () => {
    expect(passageFrom(["", "And so on."], 1)).toEqual({ end: 2, text: "And so on." });
  });

  test("can be an exact range of any length", () => {
    const chapter = [verse(5), verse(5), verse(60), verse(5)];
    expect(passageFrom(chapter, 1, 1)).toEqual({ end: 1, text: verse(5) });
    expect(passageFrom(chapter, 2, 4).end).toBe(4);
    expect(passageFrom(["Before.", "", verse(50)], 2, 2).end).toBe(3); // nothing to type in just that verse
    const at = { book: "PSA", chapter: 51, verse: 18, end: 21 };
    expect(clamp(at, "kjv")).toEqual({ ...at, end: 19 });
  });

  test("move to an existing verse when the translation counts differently", () => {
    expect(clamp({ book: "JOL", chapter: 4, verse: 21 }, "kjv")).toEqual({ book: "JOL", chapter: 3, verse: 21 });
    expect(clamp({ book: "PSA", chapter: 51, verse: 21 }, "kjv")).toEqual({ book: "PSA", chapter: 51, verse: 19 });
  });
});

describe("search", () => {
  const ids = (query: string) => search(query).matches.map((b) => b.id);

  test("finds books by English and German names", () => {
    expect(ids("john")).toEqual(["JHN"]);
    expect(ids("1 john")).toEqual(["1JN"]);
    expect(ids("1 mose")).toEqual(["GEN"]);
    expect(ids("2. konige")).toEqual(["2KI"]);
    expect(ids("psalms")).toEqual(["PSA"]);
    expect(ids("jud")).toEqual(["JDG", "JUD"]);
    expect(ids("xyz")).toEqual([]);
    expect(ids("").length).toBe(66);
  });

  test("reads chapter and verse", () => {
    expect(search("John 3:16")).toMatchObject({ chapter: 3, verse: 16 });
    expect(search("1. Johannes 4,7")).toMatchObject({ chapter: 4, verse: 7 });
    expect(search("John 3:16-18")).toMatchObject({ chapter: 3, verse: 16, end: 18 });
    expect(search("1. Johannes 4,7 – 8")).toMatchObject({ chapter: 4, verse: 7, end: 8 });
    expect(search("John 3:16-")).toMatchObject({ chapter: 3, verse: 16, end: undefined });
    expect(search("1 cor 13")).toMatchObject({ chapter: 13, verse: undefined });
    expect(search("3 john")).toMatchObject({ chapter: undefined });
  });

  test("understands every full reference it is given by the buttons", () => {
    for (const b of books) {
      for (const name of [b.en, b.de]) {
        expect(search(`${name} `)).toEqual({ matches: [b], chapter: undefined, verse: undefined, end: undefined });
        expect(search(`${name} 1:`)).toEqual({ matches: [b], chapter: 1, verse: undefined, end: undefined });
      }
    }
  });
});

describe("progress", () => {
  const john = findBook("JHN");

  test("counts each verse once and survives saving", () => {
    const progress = new Progress(null);
    expect(progress.bookPercent("kjv", john)).toBe(0);
    progress.add("kjv", { book: "JHN", chapter: 3, start: 1, end: 18 });
    progress.add("kjv", { book: "JHN", chapter: 3, start: 10, end: 18 });
    const saved = new Progress(progress.serialize());
    expect(saved.chapterPercent("kjv", john, 3)).toBe(50);
    expect(saved.bookPercent("kjv", john)).toBe(2);
    expect(saved.hasVerse("kjv", "JHN", 3, 18)).toBe(true);
    expect(saved.hasVerse("kjv", "JHN", 3, 19)).toBe(false);
    expect(saved.bookPercent("web", john)).toBe(0);
  });

  test("shows at least 1% once something is typed", () => {
    const progress = new Progress(null);
    progress.add("kjv", { book: "PSA", chapter: 1, start: 1, end: 1 });
    expect(progress.bookPercent("kjv", findBook("PSA"))).toBe(1);
  });
});

describe("popular verses", () => {
  test("are unique, typeable and exist in every translation", () => {
    expect(new Set(verses.map((v) => formatReference(v.range, "kjv"))).size).toBe(verses.length);
    for (const v of verses) {
      for (const t of TRANSLATIONS) {
        const { book, chapter, end } = rangeOf(v, t);
        expect(findBook(book).verses[t][chapter - 1]).toBeGreaterThanOrEqual(end);
        expect(v[t]).toMatch(TYPEABLE);
      }
    }
  });

  test("have references in the style of the translation", () => {
    const verse = verses.find((v) => formatReference(v.range, "kjv") === "Psalm 19:14")!;
    expect(formatReference(rangeOf(verse, "luther"), "luther")).toBe("Psalm 19,15");
  });

  test("verse of the day is stable within a day and cycles through every verse", () => {
    expect(verseOfTheDay(new Date(2026, 0, 5, 0, 1))).toBe(verseOfTheDay(new Date(2026, 0, 5, 23, 59)));
    const seen = new Set(verses.map((_, i) => verseOfTheDay(new Date(2026, 0, 1 + i))));
    expect(seen.size).toBe(verses.length);
  });

  test("random never repeats the current verse", () => {
    for (let i = 0; i < 500; i++) expect(randomVerse(verses[0]!)).not.toBe(verses[0]!);
  });
});
