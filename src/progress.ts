import type { Book, Range, Translation } from "./bible";

/** Typed verses per translation, book and chapter. Each chapter is a hex bit set, verse 1 being the lowest bit. */
type Typed = Partial<Record<Translation, Record<string, Record<number, string>>>>;

/** Tracks which verses were typed. `saved` is an earlier `serialize()` result. */
export class Progress {
  private typed: Typed;

  constructor(saved: string | null) {
    this.typed = saved ? JSON.parse(saved) : {};
  }

  serialize(): string {
    return JSON.stringify(this.typed);
  }

  private bits(translation: Translation, book: string, chapter: number): bigint {
    return BigInt(`0x${this.typed[translation]?.[book]?.[chapter] ?? "0"}`);
  }

  add(translation: Translation, { book, chapter, start, end }: Range) {
    const added = ((1n << BigInt(end - start + 1)) - 1n) << BigInt(start - 1);
    const bits = this.bits(translation, book, chapter) | added;
    ((this.typed[translation] ??= {})[book] ??= {})[chapter] = bits.toString(16);
  }

  hasVerse(translation: Translation, book: string, chapter: number, verse: number): boolean {
    return ((this.bits(translation, book, chapter) >> BigInt(verse - 1)) & 1n) === 1n;
  }

  private count(translation: Translation, book: string, chapter: number): number {
    return this.bits(translation, book, chapter).toString(2).replaceAll("0", "").length;
  }

  chapterPercent(translation: Translation, book: Book, chapter: number): number {
    return percent(this.count(translation, book.id, chapter), book.verses[translation][chapter - 1]!);
  }

  bookPercent(translation: Translation, book: Book): number {
    const counts = book.verses[translation];
    const typed = counts.reduce((sum, _, i) => sum + this.count(translation, book.id, i + 1), 0);
    return percent(typed, counts.reduce((a, b) => a + b, 0));
  }
}

/** Whole percent, but 0 and 100 only when nothing or everything is typed. */
function percent(typed: number, total: number): number {
  return typed === 0 ? 0 : Math.max(1, Math.floor((typed / total) * 100));
}
