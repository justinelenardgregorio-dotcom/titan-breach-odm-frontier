export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private gasSource: AudioBufferSourceNode | null = null;
  private gasFilter: BiquadFilterNode | null = null;
  private gasGain: GainNode | null = null;
  private muted = false;
  private disposed = false;

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
      this.setupGasLoop(this.ctx);
    }
    return this.ctx;
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private setupGasLoop(ctx: AudioContext): void {
    if (!this.noiseBuffer || !this.masterGain || this.gasSource) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();

    this.gasSource = src;
    this.gasFilter = filter;
    this.gasGain = gain;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.03);
    }
  }

  public updateGasBoost(active: boolean, intensity: number): void {
    if (!this.ctx || !this.gasGain || !this.gasFilter || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const targetGain = active && !this.muted ? Math.min(0.24, 0.08 + intensity * 0.16) : 0;
    const targetFreq = active ? 950 + intensity * 1450 : 900;
    this.gasGain.gain.setTargetAtTime(targetGain, now, 0.04);
    this.gasFilter.frequency.setTargetAtTime(targetFreq, now, 0.05);
  }

  private playNoiseBurst(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    volume: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playTone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playGrappleFire(): void {
    this.playNoiseBurst(0.14, 'highpass', 2200, 950, 0.22);
    this.playTone('triangle', 720, 1480, 0.09, 0.14);
  }

  public playSlash(isBroken: boolean): void {
    if (isBroken) {
      this.playNoiseBurst(0.11, 'bandpass', 650, 280, 0.15);
      this.playTone('square', 180, 90, 0.09, 0.08);
      return;
    }
    this.playNoiseBurst(0.16, 'bandpass', 3200, 1100, 0.25);
    this.playTone('sine', 1650, 680, 0.14, 0.12);
  }

  public playBladeReload(): void {
    this.playTone('triangle', 880, 1320, 0.08, 0.14);
    this.playTone('sine', 1320, 1760, 0.09, 0.12, 0.06);
  }

  public playBladeBreak(): void {
    this.playNoiseBurst(0.22, 'highpass', 2600, 700, 0.26);
    this.playTone('sawtooth', 920, 210, 0.2, 0.16);
  }

  public playNapeKill(): void {
    this.playNoiseBurst(0.32, 'bandpass', 2400, 420, 0.32);
    this.playTone('sawtooth', 260, 72, 0.28, 0.22);
    this.playTone('sine', 780, 1180, 0.24, 0.16, 0.04);
  }

  public playTitanPunch(): void {
    this.playNoiseBurst(0.28, 'lowpass', 580, 120, 0.35);
    this.playTone('triangle', 140, 38, 0.3, 0.32);
  }

  public playTitanTransform(): void {
    this.playNoiseBurst(0.75, 'bandpass', 1800, 160, 0.42);
    this.playTone('sawtooth', 220, 42, 0.72, 0.3);
    this.playTone('sine', 640, 140, 0.55, 0.22);
  }

  public playTitanThud(volume: number): void {
    const v = Math.min(0.45, Math.max(0.05, volume));
    this.playTone('sine', 86, 32, 0.24, v);
    this.playNoiseBurst(0.18, 'lowpass', 280, 90, v * 0.7);
  }

  public playTitanGrab(): void {
    this.playTone('sawtooth', 165, 58, 0.34, 0.26);
    this.playNoiseBurst(0.25, 'lowpass', 520, 150, 0.24);
  }

  public playTitanChomp(): void {
    this.playNoiseBurst(0.26, 'bandpass', 950, 220, 0.34);
    this.playTone('square', 130, 42, 0.26, 0.28);
  }

  public playPlayerHit(): void {
    this.playNoiseBurst(0.22, 'lowpass', 900, 180, 0.28);
    this.playTone('sawtooth', 190, 62, 0.22, 0.22);
  }

  public playResupply(): void {
    this.playTone('sine', 523.25, 659.25, 0.12, 0.14);
    this.playTone('sine', 659.25, 1046.5, 0.18, 0.15, 0.08);
  }

  public playCivilianRescued(): void {
    this.playTone('triangle', 587.33, 880, 0.12, 0.14);
    this.playTone('sine', 880, 1174.66, 0.18, 0.15, 0.09);
  }

  public dispose(): void {
    this.disposed = true;
    try {
      this.gasSource?.stop();
      this.gasSource?.disconnect();
      this.ctx?.close().catch(() => {});
    } catch {
      // ignore
    }
    this.gasSource = null;
    this.ctx = null;
  }
}
