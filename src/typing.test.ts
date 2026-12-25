import { describe, expect, test } from "bun:test";
import { TypingTest } from "./typing";
import { randomVerse, verseOfTheDay, verses } from "./verses";

/** Types `text` with `ms` between keystrokes, starting at 0. */
function run(target: string, text: string, ms = 100) {
  const t = new TypingTest(target);
  [...text].forEach((c, i) => t.type(c, i * ms));
  return t;
}

describe("TypingTest", () => {
  test("is idle until the first key", () => {
    const t = new TypingTest("abc");
    expect(t.started).toBe(false);
    expect(t.stats(9999)).toEqual({ wpm: 0, accuracy: 100, errors: 0, seconds: 0 });
  });

  test("10 correct characters in 6 seconds is 20 wpm", () => {
    const t = new TypingTest("abcdefghij");
    [..."abcdefghij"].forEach((c, i) => t.type(c, i === 9 ? 6000 : i));
    expect(t.finished).toBe(true);
    expect(t.stats(99_999)).toEqual({ wpm: 20, accuracy: 100, errors: 0, seconds: 6 });
  });

  test("uncorrected mistakes don't count towards wpm", () => {
    const t = new TypingTest("abcdefghij");
    [..."abcdeXXXXX"].forEach((c, i) => t.type(c, i === 9 ? 6000 : i));
    expect(t.stats(6000)).toMatchObject({ wpm: 10, accuracy: 50, errors: 5 });
  });

  test("a corrected mistake still lowers accuracy", () => {
    const t = run("abcd", "abX");
    t.backspace();
    t.type("c", 300);
    t.type("d", 400);
    expect(t.typed).toBe("abcd");
    expect(t.stats(400)).toMatchObject({ accuracy: 80, errors: 1 });
  });

  test("one mistake in a long verse is not 100% accuracy", () => {
    const t = run("a".repeat(300), "X" + "a".repeat(299));
    expect(t.stats(0).accuracy).toBe(99);
  });

  test("whole-word backspace removes the last word and trailing space", () => {
    const t = run("the good shepherd", "the good ");
    t.backspace(true);
    expect(t.typed).toBe("the ");
    t.backspace(true);
    t.backspace(true);
    expect(t.typed).toBe("");
  });

  test("ignores input once finished", () => {
    const t = run("ab", "ab");
    t.type("c", 500);
    t.backspace();
    expect(t.typed).toBe("ab");
  });
});

describe("verses", () => {
  test("are unique, non-empty and typeable", () => {
    expect(new Set(verses.map((v) => v.ref)).size).toBe(verses.length);
    for (const v of verses) {
      for (const text of [v.kjv, v.web]) expect(text).toMatch(/^[!-~]+( [!-~]+)*$/);
    }
  });

  test("verse of the day is stable within a day and cycles through every verse", () => {
    expect(verseOfTheDay(new Date(2026, 0, 5, 0, 1))).toBe(verseOfTheDay(new Date(2026, 0, 5, 23, 59)));
    const seen = new Set(verses.map((_, i) => verseOfTheDay(new Date(2026, 0, 1 + i))));
    expect(seen.size).toBe(verses.length);
  });

  test("random never repeats the current verse", () => {
    for (let i = 0; i < 500; i++) expect(randomVerse(verses[0])).not.toBe(verses[0]!);
  });
});
