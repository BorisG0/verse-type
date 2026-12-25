import data from "./verses.json";

export type Translation = "kjv" | "web";
export type Verse = { ref: string } & Record<Translation, string>;

export const verses: Verse[] = data;

/** Same verse all day (local time). The stride keeps neighbouring days from being neighbouring verses. */
export function verseOfTheDay(date = new Date()): Verse {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
  return verses[(day * 37) % verses.length]!;
}

export function randomVerse(except?: Verse): Verse {
  const pool = verses.filter((v) => v !== except);
  return pool[Math.floor(Math.random() * pool.length)]!;
}
