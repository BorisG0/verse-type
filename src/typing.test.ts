import { describe, expect, test } from "bun:test";
import { TypingTest } from "./typing";

/** Types `text` with 100 ms between keystrokes, starting at 0. */
function run(target: string, text: string) {
  const t = new TypingTest(target);
  [...text].forEach((c, i) => t.type(c, i * 100));
  return t;
}

describe("TypingTest", () => {
  test("is idle until the first key", () => {
    const t = new TypingTest("abc");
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
