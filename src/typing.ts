export interface Stats {
  wpm: number;
  accuracy: number;
  errors: number;
  seconds: number;
}

/** One attempt at typing `target`. Times are in milliseconds, passed in by the caller. */
export class TypingTest {
  typed = "";
  private keystrokes = 0;
  private errors = 0;
  private startedAt: number | null = null;
  private finishedAt: number | null = null;

  constructor(readonly target: string) {}

  get started() {
    return this.startedAt !== null;
  }

  get finished() {
    return this.finishedAt !== null;
  }

  type(char: string, now: number) {
    if (this.finished) return;
    this.startedAt ??= now;
    this.keystrokes++;
    if (char !== this.target[this.typed.length]) this.errors++;
    this.typed += char;
    if (this.typed.length === this.target.length) this.finishedAt = now;
  }

  backspace(wholeWord = false) {
    if (this.finished) return;
    this.typed = wholeWord ? this.typed.replace(/\S*\s*$/, "") : this.typed.slice(0, -1);
  }

  isCorrect(index: number) {
    return this.typed[index] === this.target[index];
  }

  /** WPM counts only correct characters, 5 to a word. Corrected mistakes still lower accuracy. */
  stats(now: number): Stats {
    const elapsed = this.startedAt === null ? 0 : (this.finishedAt ?? now) - this.startedAt;
    let correct = 0;
    for (let i = 0; i < this.typed.length; i++) if (this.isCorrect(i)) correct++;
    return {
      wpm: elapsed > 0 ? Math.round(correct / 5 / (elapsed / 60_000)) : 0,
      accuracy: this.keystrokes
        ? Math.floor(((this.keystrokes - this.errors) / this.keystrokes) * 100) // never 100% with errors
        : 100,
      errors: this.errors,
      seconds: elapsed / 1000,
    };
  }
}
