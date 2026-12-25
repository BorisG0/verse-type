import type { Range, Translation } from "./bible";
import data from "./verses.json";

export type Verse = { range: Range; lutherRange: Range } & Record<Translation, string>;

/** Popular verses for the daily and random modes. */
export const verses: Verse[] = data;

/** Luther numbers some verses differently. */
export const rangeOf = (verse: Verse, translation: Translation) =>
  translation === "luther" ? verse.lutherRange : verse.range;

/** Same verse all day (local time). The stride keeps neighbouring days from being neighbouring verses. */
export function verseOfTheDay(date = new Date()): Verse {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
  return verses[(day * 37) % verses.length]!;
}

export function randomVerse(except: Verse): Verse {
  const pool = verses.filter((v) => v !== except);
  return pool[Math.floor(Math.random() * pool.length)]!;
}
