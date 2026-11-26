export type DspProfileId = 'flat' | 'warm' | 'spatial';

/**
 * Lush Web Audio API Spatial DSP Synthesizer & Real-Time Analyser.
 * Produces warm luxury studio harmonic chords (Dmaj9 -> Bm11 -> Gmaj9 -> A6/9)
 * plus gentle crystalline plucks routed through genuine Biquad EQ, tube saturation,
 * procedural stereo impulse convolution reverb, stereo panning, and FFT AnalyserNode.
 */
export class AetherAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private lowShelf: BiquadFilterNode | null = null;
  private midPeak: BiquadFilterNode | null = null;
  private highShelf: BiquadFilterNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private panner: StereoPannerNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private isPlaying = false;
  private profile: DspProfileId = 'flat';
  private volume = 0.72;
  private schedulerTimer: number | null = null;
  private panAnimTimer: number | null = null;
  private chordIndex = 0;
  private pluckStep = 0;
  private activeNodes: AudioNode[] = [];

  // Lush studio voicing chords in Hz (Dmaj9, Bm11, Gmaj9, A6/9)
  private readonly chords: number[][] = [
    [146.83, 220.0, 277.18, 329.63, 369.99, 440.0],
    [123.47, 185.0, 220.0, 293.66, 329.63, 369.99],
    [98.0, 196.0, 246.94, 293.66, 369.99, 440.0],
    [110.0, 164.81, 220.0, 277.18, 329.63, 493.88]
  ];

  private readonly arpeggioHz: number[][] = [
    [554.37, 659.25, 739.99, 880.0, 739.99, 659.25],
    [493.88, 587.33, 659.25, 739.99, 659.25, 587.33],
    [493.88, 587.33, 739.99, 880.0, 739.99, 587.33],
    [554.37, 659.25, 880.0, 987.77, 880.0, 659.25]
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.lowShelf = ctx.createBiquadFilter();
    this.lowShelf.type = 'lowshelf';
    this.lowShelf.frequency.value = 115;

    this.midPeak = ctx.createBiquadFilter();
    this.midPeak.type = 'peaking';
    this.midPeak.frequency.value = 1400;
    this.midPeak.Q.value = 0.8;

    this.highShelf = ctx.createBiquadFilter();
    this.highShelf.type = 'highshelf';
    this.highShelf.frequency.value = 7200;

    this.shaper = ctx.createWaveShaper();
    this.shaper.oversample = '2x';
    this.shaper.curve = this.createLinearCurve();

    this.dryGain = ctx.createGain();
    this.wetGain = ctx.createGain();
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this.generateLuxuryHallImpulse(ctx, 2.8, 2.4);

    this.panner = ctx.createStereoPanner();

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 20;
    this.compressor.ratio.value = 3;
    this.compressor.attack.value = 0.012;
    this.compressor.release.value = 0.22;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.84;

    // Routing: source -> lowShelf -> midPeak -> highShelf -> shaper -> (dry + convolver wet) -> panner -> compressor -> masterGain -> analyser -> destination
    this.lowShelf.connect(this.midPeak);
    this.midPeak.connect(this.highShelf);
    this.highShelf.connect(this.shaper);

    this.shaper.connect(this.dryGain);
    this.shaper.connect(this.convolver);
    this.convolver.connect(this.wetGain);

    this.dryGain.connect(this.panner);
    this.wetGain.connect(this.panner);

    this.panner.connect(this.compressor);
    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    this.applyProfileParams(this.profile, true);
    return ctx;
  }

  private createLinearCurve(): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      curve[i] = (i * 2) / samples - 1;
    }
    return curve;
  }

  private createWarmTubeCurve(): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Gentle asymmetric soft-clipping for warm 2nd harmonic richness
      curve[i] = Math.tanh(1.55 * x + 0.08 * x * x) * 0.92;
    }
    return curve;
  }

  private generateLuxuryHallImpulse(
    ctx: AudioContext,
    durationSec: number,
    decay: number
  ): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = ctx.createBuffer(2, length, rate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay) * Math.min(1, i / (rate * 0.03));
        const noise = Math.random() * 2 - 1;
        // Soft lowpass smoothing so reverb tail stays silky and dark
        prev = prev * 0.72 + noise * 0.28;
        data[i] = prev * env * (ch === 0 ? 0.95 : 1.0);
      }
    }
    return impulse;
  }

  public setProfile(profile: DspProfileId): void {
    this.profile = profile;
    this.applyProfileParams(profile, false);
  }

  private applyProfileParams(profile: DspProfileId, immediate: boolean): void {
    if (!this.ctx || !this.lowShelf || !this.midPeak || !this.highShelf || !this.dryGain || !this.wetGain || !this.shaper || !this.panner) {
      return;
    }
    const now = this.ctx.currentTime;
    const tc = immediate ? 0.005 : 0.18;

    if (profile === 'flat') {
      this.lowShelf.gain.setTargetAtTime(0, now, tc);
      this.midPeak.gain.setTargetAtTime(0, now, tc);
      this.highShelf.gain.setTargetAtTime(0.4, now, tc);
      this.dryGain.gain.setTargetAtTime(0.92, now, tc);
      this.wetGain.gain.setTargetAtTime(0.16, now, tc);
      this.shaper.curve = this.createLinearCurve();
      this.panner.pan.setTargetAtTime(0, now, tc);
    } else if (profile === 'warm') {
      this.lowShelf.gain.setTargetAtTime(5.5, now, tc);
      this.midPeak.gain.setTargetAtTime(1.4, now, tc);
      this.highShelf.gain.setTargetAtTime(-3.8, now, tc);
      this.dryGain.gain.setTargetAtTime(0.84, now, tc);
      this.wetGain.gain.setTargetAtTime(0.28, now, tc);
      this.shaper.curve = this.createWarmTubeCurve();
      this.panner.pan.setTargetAtTime(0, now, tc);
    } else {
      this.lowShelf.gain.setTargetAtTime(2.0, now, tc);
      this.midPeak.gain.setTargetAtTime(-1.2, now, tc);
      this.highShelf.gain.setTargetAtTime(3.2, now, tc);
      this.dryGain.gain.setTargetAtTime(0.62, now, tc);
      this.wetGain.gain.setTargetAtTime(0.66, now, tc);
      this.shaper.curve = this.createLinearCurve();
    }
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.masterGain && this.isPlaying) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.48, this.ctx.currentTime, 0.08);
    }
  }

  public async start(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (this.isPlaying) return true;
    this.isPlaying = true;
    this.masterGain.gain.setTargetAtTime(this.volume * 0.48, ctx.currentTime, 0.25);

    this.triggerPadChord(this.chords[this.chordIndex]);
    this.triggerPluckNote();

    this.schedulerTimer = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.pluckStep++;
      this.triggerPluckNote();
      if (this.pluckStep % 6 === 0) {
        this.chordIndex = (this.chordIndex + 1) % this.chords.length;
        this.triggerPadChord(this.chords[this.chordIndex]);
      }
    }, 680);

    let phase = 0;
    this.panAnimTimer = window.setInterval(() => {
      if (!this.ctx || !this.panner || !this.isPlaying) return;
      if (this.profile === 'spatial') {
        phase += 0.08;
        const panVal = Math.sin(phase) * 0.58;
        this.panner.pan.setTargetAtTime(panVal, this.ctx.currentTime, 0.12);
      }
    }, 90);

    return true;
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.panAnimTimer !== null) {
      window.clearInterval(this.panAnimTimer);
      this.panAnimTimer = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.14);
    }
  }

  private triggerPadChord(freqs: number[]): void {
    if (!this.ctx || !this.lowShelf) return;
    const now = this.ctx.currentTime;
    const duration = 4.4;

    freqs.forEach((hz, idx) => {
      if (!this.ctx || !this.lowShelf) return;
      const osc = this.ctx.createOscillator();
      const oscDetune = this.ctx.createOscillator();
      const voiceFilter = this.ctx.createBiquadFilter();
      const voiceGain = this.ctx.createGain();

      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = hz;

      oscDetune.type = 'sine';
      oscDetune.frequency.value = hz * 1.003;

      voiceFilter.type = 'lowpass';
      voiceFilter.frequency.setValueAtTime(620 + idx * 140, now);
      voiceFilter.frequency.exponentialRampToValueAtTime(1650 + idx * 180, now + 1.4);
      voiceFilter.frequency.exponentialRampToValueAtTime(520 + idx * 110, now + duration);

      const level = idx === 0 ? 0.11 : 0.048;
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.linearRampToValueAtTime(level, now + 0.95);
      voiceGain.gain.setTargetAtTime(0.0001, now + duration - 1.1, 0.45);

      osc.connect(voiceFilter);
      oscDetune.connect(voiceFilter);
      voiceFilter.connect(voiceGain);
      voiceGain.connect(this.lowShelf);

      osc.start(now);
      oscDetune.start(now);
      osc.stop(now + duration + 0.4);
      oscDetune.stop(now + duration + 0.4);

      this.activeNodes.push(osc, oscDetune);
      if (this.activeNodes.length > 64) {
        this.activeNodes = this.activeNodes.slice(-32);
      }
    });
  }

  private triggerPluckNote(): void {
    if (!this.ctx || !this.lowShelf) return;
    const now = this.ctx.currentTime;
    const notes = this.arpeggioHz[this.chordIndex];
    const hz = notes[this.pluckStep % notes.length];

    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.value = hz;

    harmonic.type = 'triangle';
    harmonic.frequency.value = hz * 2;

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, now);
    lp.frequency.exponentialRampToValueAtTime(840, now + 0.9);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.065, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

    const harmonicGain = this.ctx.createGain();
    harmonicGain.gain.value = 0.16;

    osc.connect(lp);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(lp);
    lp.connect(env);
    env.connect(this.lowShelf);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 1.45);
    harmonic.stop(now + 1.45);
  }

  public getTelemetry(freqOut: Uint8Array, waveOut: Uint8Array): { active: boolean; energy: number } {
    if (!this.analyser || !this.isPlaying) {
      return { active: false, energy: 0 };
    }
    this.analyser.getByteFrequencyData(freqOut as Uint8Array<ArrayBuffer>);
    this.analyser.getByteTimeDomainData(waveOut as Uint8Array<ArrayBuffer>);
    let sum = 0;
    for (let i = 0; i < freqOut.length; i++) sum += freqOut[i];
    const energy = sum / (freqOut.length * 255);
    return { active: true, energy };
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate ?? 48000;
  }

  public dispose(): void {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
  }
}

let detentCtx: AudioContext | null = null;

/**
 * Tactile milled-aluminum mechanical detent click synthesizer (subtle luxury UX cue).
 */
export function playAluminumDetentClick(enabled: boolean, pitchMultiplier = 1): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!detentCtx) detentCtx = new AudioCtx();
    if (detentCtx.state === 'suspended') {
      void detentCtx.resume();
    }
    const now = detentCtx.currentTime;
    const osc = detentCtx.createOscillator();
    const gain = detentCtx.createGain();
    const filter = detentCtx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1680 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(420 * pitchMultiplier, now + 0.022);

    filter.type = 'bandpass';
    filter.frequency.value = 1850 * pitchMultiplier;
    filter.Q.value = 2.4;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(detentCtx.destination);

    osc.start(now);
    osc.stop(now + 0.032);
  } catch {
    // Ignore autoplay guard silently
  }
}
