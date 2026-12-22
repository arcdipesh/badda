/** A sorted word list that can be walked letter by letter without building a tree. */
export class WordList {
  private readonly words: string[] = [];
  private readonly weights: number[] = [];

  /** Each line: how many letters it shares with the line before, the rest, a tab, and log2(count) × 4. */
  constructor(text: string) {
    let before = '';
    for (const line of text.split('\n')) {
      if (!line) continue;
      const tab = line.indexOf('\t');
      before = before.slice(0, line.charCodeAt(0) - 48) + line.slice(1, tab);
      this.words.push(before);
      this.weights.push(Number(line.slice(tab + 1)) / 4);
    }
  }

  start(): Span {
    return { from: 0, to: this.words.length, depth: 0 };
  }

  /** Words made in the app. They all count as fairly common. */
  static of(words: Iterable<string>, weight: number): WordList {
    const list = new WordList('');
    list.words.push(...[...new Set(words)].sort());
    list.weights.push(...list.words.map(() => weight));
    return list;
  }

  /** The words that go on with `letters`, or null when there are none. */
  walk(span: Span, letters: string): Span | null {
    let { from, to, depth } = span;
    for (const letter of letters) {
      const code = letter.charCodeAt(0);
      from = this.find(from, to, depth, code);
      to = this.find(from, to, depth, code + 1);
      if (from >= to) return null;
      depth++;
    }
    return { from, to, depth };
  }

  /** log2 of how often this exact word was seen, or undefined when it is only the start of others. */
  weight({ from, depth }: Span): number | undefined {
    return this.words[from]!.length === depth ? this.weights[from] : undefined;
  }

  word({ from, depth }: Span): string {
    return this.words[from]!.slice(0, depth);
  }

  /** The first word in the range whose letter at `depth` is at least `code`. Ended words come first. */
  private find(from: number, to: number, depth: number, code: number): number {
    while (from < to) {
      const middle = (from + to) >> 1;
      const at = this.words[middle]!.charCodeAt(depth);
      if (Number.isNaN(at) || at < code) from = middle + 1;
      else to = middle;
    }
    return from;
  }
}

export interface Span { from: number; to: number; depth: number }
