// Pure Web Audio API non-human procedural sound synthesizer.
// Zero audio files, zero voice lines. Must call resume() on first pointer interaction.

export interface SynthSettings {
  muted: boolean;
  volume: number; // 0..1
}

class GomokuSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private settings: SynthSettings = { muted: false, volume: 0.72 };
  private unlocked = false;

  configure(settings: SynthSettings): void {
    this.settings = settings;
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(settings.muted ? 0 : settings.volume, this.ctx.currentTime);
    }
  }

  resume(): void {
    try {
      if (!this.ctx) {
        const AC: typeof AudioContext | undefined =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.settings.muted ? 0 : this.settings.volume;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.unlocked = true;
    } catch {
      // Best-effort audio; never block gameplay.
    }
  }

  private get ready(): boolean {
    return this.unlocked && this.ctx !== null && this.master !== null && !this.settings.muted;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gain = 0.14,
    delay = 0,
    sweepTo?: number,
  ): void {
    if (!this.ready) return;
    try {
      const ctx = this.ctx as AudioContext;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (sweepTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, sweepTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(this.master as GainNode);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* ignore */ }
  }

  private noise(
    dur: number,
    filterFreq: number,
    type: BiquadFilterType = 'bandpass',
    gain = 0.12,
    delay = 0,
    q = 1,
  ): void {
    if (!this.ready) return;
    try {
      const ctx = this.ctx as AudioContext;
      const t0 = ctx.currentTime + delay;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = filterFreq;
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter).connect(g).connect(this.master as GainNode);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch { /* ignore */ }
  }

  select(): void {
    this.tone(1320, 0.04, 'sine', 0.06);
  }

  /** Crisp jade stone tapping wooden board */
  place(): void {
    this.tone(240, 0.075, 'triangle', 0.22, 0, 125);
    this.tone(1680, 0.035, 'sine', 0.07, 0, 1100);
    this.noise(0.03, 1400, 'bandpass', 0.09, 0, 1.5);
  }

  bomb(): void {
    this.tone(110, 0.34, 'sawtooth', 0.22, 0, 32);
    this.noise(0.28, 340, 'lowpass', 0.26, 0, 0.8);
    this.noise(0.14, 1800, 'bandpass', 0.12, 0.03, 1.2);
  }

  freeze(): void {
    this.tone(1760, 0.14, 'sine', 0.09, 0, 2093);
    this.tone(2349, 0.18, 'triangle', 0.07, 0.05, 1975);
  }

  corrupt(): void {
    this.tone(330, 0.18, 'sawtooth', 0.1, 0, 196);
    this.tone(440, 0.2, 'sine', 0.1, 0.06, 587);
  }

  swift(): void {
    this.tone(587.3, 0.09, 'sine', 0.1, 0);
    this.tone(880, 0.13, 'sine', 0.11, 0.06);
  }

  shield(): void {
    this.tone(493.88, 0.16, 'triangle', 0.12, 0);
    this.tone(739.99, 0.22, 'sine', 0.09, 0.04);
  }

  heal(): void {
    this.tone(523.25, 0.16, 'sine', 0.11, 0);
    this.tone(659.25, 0.16, 'sine', 0.11, 0.08);
    this.tone(783.99, 0.24, 'sine', 0.12, 0.16);
  }

  /** Escalating pentatonic chime + impact for single / double / triple line clear */
  lineClear(lineCount: number): void {
    const notes = lineCount >= 3
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : lineCount === 2
        ? [440, 587.33, 783.99, 1046.5]
        : [392, 523.25, 659.25];
    notes.forEach((f, i) => {
      this.tone(f, 0.22 + i * 0.04, 'triangle', 0.11, i * 0.055);
    });
  }

  /** Crisp ascending Balatro-like chime for each cascading multiplier chip */
  comboStep(stepIdx: number): void {
    const scale = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51];
    const freq = scale[Math.min(stepIdx, scale.length - 1)];
    this.tone(freq, 0.14, 'triangle', 0.11, 0, freq * 1.03);
    this.tone(freq * 2, 0.08, 'sine', 0.04, 0.01);
  }

  /** Heavy final impact thud + golden bell when final damage lands */
  comboImpact(lineCount: number): void {
    this.tone(lineCount >= 2 ? 68 : 82, 0.32, 'sine', 0.3, 0, 36);
    this.noise(0.16, 260, 'lowpass', 0.2, 0);
    if (lineCount >= 2) {
      this.tone(880, 0.28, 'triangle', 0.1, 0.02);
      this.tone(1318.5, 0.34, 'sine', 0.09, 0.05);
    }
  }

  relic(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.2, 'sine', 0.1, i * 0.06);
    });
  }

  reroll(): void {
    this.noise(0.08, 2200, 'bandpass', 0.1, 0, 1.1);
    this.tone(740, 0.07, 'sine', 0.08, 0.04, 987);
  }

  victory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.35, 'triangle', 0.13, i * 0.09);
    });
  }

  defeat(): void {
    this.tone(293.66, 0.35, 'sine', 0.14, 0, 220);
    this.tone(196, 0.55, 'triangle', 0.14, 0.18, 130.8);
  }
}

export const sfx = new GomokuSynth();
