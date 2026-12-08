/**
 * Hybrid Web Audio engine: preloads CC0 OGG sound effects from `/sfx/`
 * with randomized pitch variation and falls back to procedural Web Audio synth.
 */
const SFX_FILES = {
  slap1: '/sfx/slap-1.ogg',
  slap2: '/sfx/slap-2.ogg',
  thud1: '/sfx/thud-1.ogg',
  thud2: '/sfx/thud-2.ogg',
  anvil1: '/sfx/anvil-1.ogg',
  anvil2: '/sfx/anvil-2.ogg',
  ice: '/sfx/ice.ogg',
  blaster1: '/sfx/blaster-1.ogg',
  blaster2: '/sfx/blaster-2.ogg',
  zap: '/sfx/zap.ogg',
  boom: '/sfx/boom.ogg',
  coin: '/sfx/coin.ogg',
  ko: '/sfx/ko.ogg',
} as const;

type SfxKey = keyof typeof SFX_FILES;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private loadingStarted = false;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.loadingStarted) {
      this.loadingStarted = true;
      void this.preloadAll();
    }
    return this.ctx;
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    const entries = Object.entries(SFX_FILES) as Array<[SfxKey, string]>;
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (!this.ctx) return;
          const buf = await this.ctx.decodeAudioData(arr);
          this.buffers.set(key, buf);
        } catch {
          // Fallback to synth if offline or unsupported codec
        }
      }),
    );
  }

  private playBuffer(keys: SfxKey[], volume = 0.6, pitchJitter = 0.08): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const key = keys[Math.floor(Math.random() * keys.length)];
    const buf = this.buffers.get(key);
    if (!buf) return false;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchJitter;

    const gain = ctx.createGain();
    gain.gain.value = volume;

    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    return true;
  }

  playThud(intensity = 0.5): void {
    if (this.playBuffer(['thud1', 'thud2'], Math.min(0.85, 0.25 + intensity * 0.55), 0.12)) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110 + intensity * 60, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    gain.gain.setValueAtTime(Math.min(0.35, 0.08 + intensity * 0.25), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playSlap(): void {
    if (this.playBuffer(['slap1', 'slap2'], 0.75, 0.1)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.08);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    noise.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  playBoom(): void {
    this.playBuffer(['boom'], 0.75, 0.06);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(55, now + 0.42);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.45);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  playZap(): void {
    if (this.playBuffer(['zap'], 0.65, 0.08)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.17);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playClang(): void {
    if (this.playBuffer(['anvil1', 'anvil2'], 0.8, 0.08)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const f of [320, 485, 790]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.002, now + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  playShot(): void {
    if (this.playBuffer(['blaster1', 'blaster2'], 0.5, 0.12)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.06);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playIce(): void {
    this.playBuffer(['ice'], 0.55, 0.1);
  }

  playCoin(): void {
    if (this.playBuffer(['coin'], 0.55, 0.05)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(988, now);
    osc.frequency.setValueAtTime(1319, now + 0.05);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playKO(): void {
    if (this.playBuffer(['ko'], 0.75, 0.03)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554, 659, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.002, t + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  // ---------------------------------------------------------------------
  // Procedural helpers + cartoon / weapon sound effects (no files needed)
  // ---------------------------------------------------------------------

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const size = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) filter.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
  }

  /** Air whoosh for swings (bat, glove, mallet). */
  playWhoosh(intensity = 0.7): void {
    this.noise(0.22, 0.12 + intensity * 0.2, 'bandpass', 400, 2200);
  }

  /** Wooden crack + deep thump. */
  playBatCrack(): void {
    this.noise(0.06, 0.5, 'highpass', 1800, 1800);
    this.tone('square', 900, 180, 0.09, 0.16);
    this.tone('sine', 150, 45, 0.22, 0.5);
  }

  /** Meaty punch: thump + short slap of noise. */
  playPunch(): void {
    this.tone('sine', 170, 40, 0.18, 0.55);
    this.noise(0.08, 0.3, 'lowpass', 1500, 300);
  }

  /** Hollow cartoon BONK followed by a little boing. */
  playBonk(): void {
    this.tone('sine', 540, 170, 0.2, 0.4);
    this.tone('triangle', 1080, 340, 0.14, 0.15);
    this.noise(0.05, 0.25, 'bandpass', 900, 600);
    this.playBoing(0.1);
  }

  /** Classic spring "boing". */
  playBoing(delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.07);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.16);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.24);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.34);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.38);
  }

  /** Rubber chicken squeak. */
  playSqueak(): void {
    this.tone('square', 1700, 2700, 0.07, 0.07);
    this.tone('square', 2700, 1500, 0.11, 0.07, 0.07);
    this.tone('sawtooth', 850, 1300, 0.07, 0.04);
  }

  /** One short chainsaw burst; call repeatedly while held. */
  playChainsaw(): void {
    const f = 62 + Math.random() * 14;
    this.tone('sawtooth', f, f * 1.08, 0.1, 0.07);
    this.tone('square', f * 2, f * 2.1, 0.1, 0.03);
    this.noise(0.09, 0.07, 'bandpass', 2400, 3200);
  }

  /** Fire hiss while the flamethrower is held. */
  playFlame(): void {
    this.noise(0.24, 0.16, 'bandpass', 700, 1500);
    this.tone('sawtooth', 80, 60, 0.2, 0.04);
  }

  playRocketLaunch(): void {
    this.noise(0.55, 0.35, 'lowpass', 250, 1800);
    this.tone('sawtooth', 90, 240, 0.5, 0.12);
  }

  playShotgun(): void {
    this.noise(0.2, 0.6, 'lowpass', 5000, 300);
    this.tone('sine', 130, 38, 0.24, 0.55);
    this.noise(0.05, 0.3, 'highpass', 2500, 2500, 0.2);
  }

  /** Low eerie sweep that rises as the hole opens. */
  playBlackHole(): void {
    this.tone('sawtooth', 55, 320, 1.1, 0.12);
    this.tone('sine', 420, 40, 1.3, 0.14);
  }

  /** Rising arpeggio, pitched higher the bigger the combo. */
  playComboUp(combo: number): void {
    const base = 330 * Math.pow(1.0595, Math.min(24, combo));
    [1, 1.25, 1.5, 2].forEach((m, i) => this.tone('triangle', base * m, base * m, 0.12, 0.12, i * 0.06));
  }

  /** Cash register ka-ching for K.O. bonuses. */
  playChaChing(): void {
    this.noise(0.05, 0.12, 'highpass', 4000, 4000);
    this.tone('sine', 1568, 1568, 0.3, 0.11, 0.04);
    this.tone('sine', 2093, 2093, 0.4, 0.11, 0.13);
  }

  /** Generic impact whose pitch drops and weight rises with strength (0..1). */
  playImpact(strength = 0.5): void {
    const s = Math.max(0, Math.min(1, strength));
    this.tone('sine', 230 - s * 110, 40, 0.14 + s * 0.12, 0.2 + s * 0.35);
    this.noise(0.05 + s * 0.05, 0.12 + s * 0.2, 'lowpass', 2400, 300);
  }

  /** Funny babble that plays when the character speaks; pitch >1 = shouting. */
  playVoice(pitch = 1): void {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const f = (420 + Math.random() * 380) * pitch;
      this.tone('square', f, f * (0.75 + Math.random() * 0.6), 0.05, 0.03, i * 0.058);
    }
  }
}

export const sound = new SoundEngine();
