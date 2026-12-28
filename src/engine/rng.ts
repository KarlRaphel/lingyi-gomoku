// Deterministic Mulberry32 PRNG with serializable 32-bit state.
// Ensures P2P peers stay 100% in lockstep given the same seed + action stream.

export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  getState(): number {
    return this.state >>> 0;
  }

  clone(): SeededRng {
    return new SeededRng(this.state);
  }

  /** Returns float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns integer in [0, max). */
  nextInt(max: number): number {
    if (max <= 1) return 0;
    return Math.floor(this.next() * max);
  }

  /** Picks one item from weighted entries. */
  pickWeighted<T>(items: readonly { item: T; weight: number }[]): T {
    let total = 0;
    for (const entry of items) {
      if (entry.weight > 0) total += entry.weight;
    }
    if (total <= 0) return items[0].item;
    let roll = this.next() * total;
    for (const entry of items) {
      if (entry.weight <= 0) continue;
      roll -= entry.weight;
      if (roll < 0) return entry.item;
    }
    return items[items.length - 1].item;
  }

  /** Returns a new shuffled copy of the array. */
  shuffle<T>(list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.nextInt(i + 1);
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }
}
