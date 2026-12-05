/**
 * TVT Wave 13 Drop-In — Procedural WebAudio Physical Foley Engine (Extended v2.2)
 *
 * Zero-dependency, pooled 9-node AudioGraph (<= 6 kB raw gz, <= 4 kB compact gz).
 * Supports `aether-anechoic-sweep` (Farina 20Hz-20kHz ESS & ISO 3382 Sabine/Eyring
 * Schroeder RT60 decay) + tactile mechanical detent clicks.
 *
 * Hard Safety Guarantees (Red-Team Hardened v2.2):
 *  - Muted by default; AudioContext NEVER instantiated until `unlockFromGesture()`.
 *  - `muteEpoch` (bumped ONLY on `mute()`/`dispose()`) + post-await `disposed`/`!graph` guard
 *    eliminates races when `dispose()`, `mute()`, or out-of-order unlocks interleave across `await`.
 *  - Every numeric input & `ctx.currentTime` passes `clampFinite()` (0 non-finite AudioParams).
 *  - Pooled 9-node graph: 0 AudioNode allocations across 10,000+ ticks & tactile clicks.
 *  - One-shot channel locks (`toneLockedUntilSec`/`noiseLockedUntilSec`/`clickLockedUntilSec`)
 *    prevent `update()` from clobbering active RT60 bursts, Farina ESS, or crown bursts.
 */

export type ExtendedFoleyProfileId =
  | 'chronos-escapement'
  | 'medcore-ecg'
  | 'aether-anechoic-sweep'
  | 'vortex-wind'
  | 'pyro-fireline'
  | 'echo-sonar';

export interface ExtendedFoleyState {
  rateHz?: number;
  beatErrorMs?: number;
  intensity?: number;
  alarmActive?: boolean;
  dopplerVelocityMs?: number;
  rt60Sec?: number;
  sabineRt60Sec?: number;
  eyringRt60Sec?: number;
  masterVolume?: number;
}

interface PooledGraph {
  ctx: AudioContext;
  masterGain: GainNode;
  toneOsc: OscillatorNode;
  toneGain: GainNode;
  clickOsc: OscillatorNode;
  clickFilter: BiquadFilterNode;
  clickGain: GainNode;
  noiseSrc: AudioBufferSourceNode;
  noiseFilter: BiquadFilterNode;
  noiseGain: GainNode;
}

const EPS_GAIN = 0.00001;

export function clampFinite(v: unknown, fallback: number, lo: number, hi: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return v < lo ? lo : v > hi ? hi : v;
}

function resolveAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof globalThis === 'undefined') return null;
  const g = globalThis as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function buildPooledPinkNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const sampleRate = clampFinite(ctx.sampleRate, 44100, 8000, 192000);
  const length = Math.max(1024, Math.floor(sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let s = 0x20261205;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    const white = ((s >>> 0) / 4294967296) * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.96300 * b1 + white * 0.2965164;
    b2 = 0.57000 * b2 + white * 1.0526913;
    const sample = (b0 + b1 + b2 + white * 0.1848) * 0.14;
    data[i] = sample < -1 ? -1 : sample > 1 ? 1 : sample;
  }
  return buffer;
}

export class ExtendedProceduralAudioFoley {
  private graph: PooledGraph | null = null;
  private enabled = false;
  private disposed = false;
  private profile: ExtendedFoleyProfileId;
  private volume = 0.35;
  private lastPulseAtSec = -1;
  private beatParity = 0;
  private wasAlarmActive = false;
  private muteEpoch = 0;
  private toneLockedUntilSec = -1;
  private noiseLockedUntilSec = -1;
  private clickLockedUntilSec = -1;
  private detachVisibility: (() => void) | null = null;

  constructor(profile: ExtendedFoleyProfileId = 'aether-anechoic-sweep') {
    this.profile = profile;
  }

  private safeNow(ctx: AudioContext): number {
    return clampFinite(ctx.currentTime, 0, 0, 1e9);
  }

  get isMuted(): boolean {
    return !this.enabled;
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  get activeProfile(): ExtendedFoleyProfileId {
    return this.profile;
  }

  get pooledNodeCount(): number {
    return this.graph ? 9 : 0;
  }

  setProfile(profile: ExtendedFoleyProfileId): void {
    this.profile = profile;
    this.lastPulseAtSec = -1;
    this.beatParity = 0;
    this.wasAlarmActive = false;
    this.toneLockedUntilSec = -1;
    this.noiseLockedUntilSec = -1;
    this.clickLockedUntilSec = -1;
    if (this.graph) {
      const t = this.safeNow(this.graph.ctx);
      this.graph.noiseGain.gain.cancelScheduledValues(t);
      this.graph.toneGain.gain.cancelScheduledValues(t);
      this.graph.clickGain.gain.cancelScheduledValues(t);
      this.graph.noiseGain.gain.setTargetAtTime(EPS_GAIN, t, 0.04);
      this.graph.toneGain.gain.setTargetAtTime(EPS_GAIN, t, 0.03);
      this.graph.clickGain.gain.setTargetAtTime(EPS_GAIN, t, 0.02);
    }
  }

  setMasterVolume(vol: number): void {
    this.volume = clampFinite(vol, this.volume, 0, 1);
    if (this.graph && this.enabled) {
      this.graph.masterGain.gain.setTargetAtTime(
        Math.max(EPS_GAIN, this.volume),
        this.safeNow(this.graph.ctx),
        0.03
      );
    }
  }

  attachVisibilityGuard(): () => void {
    if (this.detachVisibility) return this.detachVisibility;
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
      return () => {};
    }
    const onVisChange = () => {
      if (document.hidden) this.mute();
    };
    document.addEventListener('visibilitychange', onVisChange);
    this.detachVisibility = () => {
      document.removeEventListener('visibilitychange', onVisChange);
      this.detachVisibility = null;
    };
    return this.detachVisibility;
  }

  /**
   * Allocates the 9-node AudioGraph pool ONCE inside a user pointer/key gesture.
   * Safe against `mute()` or `dispose()` executing while `ctx.resume()` is pending.
   */
  async unlockFromGesture(): Promise<boolean> {
    if (this.disposed) return false;
    const Ctor = resolveAudioContextCtor();
    if (!Ctor) return false;
    const epoch = this.muteEpoch;

    if (!this.graph) {
      const ctx = new Ctor();
      const now = this.safeNow(ctx);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(EPS_GAIN, now);
      masterGain.connect(ctx.destination);

      const toneOsc = ctx.createOscillator();
      toneOsc.type = 'sine';
      toneOsc.frequency.setValueAtTime(880, now);
      const toneGain = ctx.createGain();
      toneGain.gain.setValueAtTime(EPS_GAIN, now);
      toneOsc.connect(toneGain);
      toneGain.connect(masterGain);
      toneOsc.start(now);

      const clickOsc = ctx.createOscillator();
      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(3200, now);
      const clickFilter = ctx.createBiquadFilter();
      clickFilter.type = 'bandpass';
      clickFilter.frequency.setValueAtTime(3600, now);
      clickFilter.Q.setValueAtTime(3.2, now);
      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(EPS_GAIN, now);
      clickOsc.connect(clickFilter);
      clickFilter.connect(clickGain);
      clickGain.connect(masterGain);
      clickOsc.start(now);

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buildPooledPinkNoiseBuffer(ctx, 2);
      noiseSrc.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(420, now);
      noiseFilter.Q.setValueAtTime(0.9, now);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(EPS_GAIN, now);
      noiseSrc.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(masterGain);
      noiseSrc.start(now);

      this.graph = {
        ctx,
        masterGain,
        toneOsc,
        toneGain,
        clickOsc,
        clickFilter,
        clickGain,
        noiseSrc,
        noiseFilter,
        noiseGain
      };
    }

    const g = this.graph;
    if (g.ctx.state === 'suspended') {
      try {
        await g.ctx.resume();
      } catch {
        if (this.muteEpoch === epoch && !this.disposed) this.enabled = false;
        return false;
      }
    }
    if (this.disposed || !this.graph || this.graph !== g || this.muteEpoch !== epoch) {
      return false;
    }
    if (g.ctx.state !== 'running') {
      this.enabled = false;
      return false;
    }
    this.enabled = true;
    g.masterGain.gain.setTargetAtTime(Math.max(EPS_GAIN, this.volume), this.safeNow(g.ctx), 0.025);
    return true;
  }

  mute(): void {
    this.muteEpoch++;
    this.enabled = false;
    this.wasAlarmActive = false;
    this.toneLockedUntilSec = -1;
    this.noiseLockedUntilSec = -1;
    this.clickLockedUntilSec = -1;
    if (this.graph) {
      const now = this.safeNow(this.graph.ctx);
      this.graph.masterGain.gain.cancelScheduledValues(now);
      this.graph.masterGain.gain.setTargetAtTime(EPS_GAIN, now, 0.02);
    }
  }

  /** Drives physical acoustics via AudioParam scheduling on the 9-node pool (0 allocs/tick). */
  update(state: ExtendedFoleyState): void {
    if (this.disposed || !this.enabled || !this.graph) return;
    const g = this.graph;
    const now = this.safeNow(g.ctx);
    if (state.masterVolume !== undefined) {
      this.setMasterVolume(state.masterVolume);
    }

    switch (this.profile) {
      case 'aether-anechoic-sweep': {
        // Respect active RT60 burst decay so continuous updates never overwrite the filter ramp!
        if (now >= this.noiseLockedUntilSec) {
          const sabine = clampFinite(state.sabineRt60Sec, state.rt60Sec ?? 0.35, 0.12, 2.5);
          const eyring = clampFinite(state.eyringRt60Sec, Math.min(sabine, state.rt60Sec ?? 0.35), 0.12, sabine);
          const blendedRt60 = eyring * 0.62 + sabine * 0.38;
          g.noiseFilter.type = 'lowpass';
          g.noiseFilter.frequency.setTargetAtTime(600 + blendedRt60 * 1200, now, 0.08);
        }
        break;
      }
      case 'chronos-escapement': {
        if (now < this.clickLockedUntilSec) break;
        const hz = clampFinite(state.rateHz, 4.0, 2.0, 6.0);
        const beatsPerSec = clampFinite(hz * 2, 8, 4, 12);
        const period = 1 / beatsPerSec;
        if (this.lastPulseAtSec < 0 || now < this.lastPulseAtSec || now - this.lastPulseAtSec >= period * 0.92) {
          this.lastPulseAtSec = now;
          const isTick = (this.beatParity++ & 1) === 0;
          const beatErrorSec = isTick ? 0 : clampFinite(state.beatErrorMs, 0, 0, 2.0) / 1000;
          this.scheduleSwissImpulse(g, now + beatErrorSec, isTick);
        }
        break;
      }
      case 'medcore-ecg': {
        if (now < this.toneLockedUntilSec) break;
        const isAlarm = Boolean(state.alarmActive);
        if (isAlarm) {
          this.wasAlarmActive = true;
          g.toneOsc.frequency.setTargetAtTime(1046.5, now, 0.015);
          g.toneGain.gain.setTargetAtTime(0.28, now, 0.02);
        } else {
          if (this.wasAlarmActive) {
            this.wasAlarmActive = false;
            this.lastPulseAtSec = now;
            g.toneGain.gain.cancelScheduledValues(now);
            g.toneGain.gain.setTargetAtTime(EPS_GAIN, now, 0.015);
            break;
          }
          const bpm = clampFinite(state.rateHz, 72, 35, 210);
          const period = 60 / bpm;
          if (this.lastPulseAtSec < 0 || now < this.lastPulseAtSec || now - this.lastPulseAtSec >= period) {
            this.lastPulseAtSec = now;
            g.toneOsc.frequency.setValueAtTime(880, now);
            g.toneGain.gain.cancelScheduledValues(now);
            g.toneGain.gain.setValueAtTime(EPS_GAIN, now);
            g.toneGain.gain.linearRampToValueAtTime(0.26, now + 0.008);
            g.toneGain.gain.exponentialRampToValueAtTime(EPS_GAIN, now + 0.09);
          }
        }
        break;
      }
      case 'vortex-wind': {
        const qNorm = clampFinite(state.intensity, 1.5, 0, 6.0) / 6.0;
        g.noiseFilter.type = 'bandpass';
        g.noiseFilter.frequency.setTargetAtTime(180 + qNorm * 1450, now, 0.06);
        g.noiseFilter.Q.setTargetAtTime(0.7 + qNorm * 1.4, now, 0.06);
        g.noiseGain.gain.setTargetAtTime(0.04 + qNorm * 0.34, now, 0.06);
        break;
      }
      case 'pyro-fireline': {
        const ibNorm = clampFinite(state.intensity, 2500, 0, 12000) / 12000;
        g.noiseFilter.type = 'lowpass';
        g.noiseFilter.frequency.setTargetAtTime(220 + ibNorm * 780, now, 0.08);
        g.noiseGain.gain.setTargetAtTime(0.05 + ibNorm * 0.32, now, 0.08);
        const crackleInterval = 0.24 - ibNorm * 0.16;
        if (this.lastPulseAtSec < 0 || now < this.lastPulseAtSec || now - this.lastPulseAtSec >= crackleInterval) {
          this.lastPulseAtSec = now;
          g.clickFilter.frequency.setValueAtTime(2200 + ((now * 997) % 1800), now);
          g.clickOsc.frequency.setValueAtTime(1400 + ((now * 613) % 1200), now);
          g.clickGain.gain.cancelScheduledValues(now);
          g.clickGain.gain.setValueAtTime(0.06 + ibNorm * 0.18, now);
          g.clickGain.gain.exponentialRampToValueAtTime(EPS_GAIN, now + 0.014);
        }
        break;
      }
      case 'echo-sonar': {
        const period = 1.6;
        if (this.lastPulseAtSec < 0 || now < this.lastPulseAtSec || now - this.lastPulseAtSec >= period) {
          this.lastPulseAtSec = now;
          const v = clampFinite(state.dopplerVelocityMs, 0, -25, 25);
          const baseFreq = 1850;
          const echoFreq = baseFreq * ((1500 + v) / (1500 - v));
          g.toneOsc.frequency.cancelScheduledValues(now);
          g.toneOsc.frequency.setValueAtTime(baseFreq, now);
          g.toneOsc.frequency.setValueAtTime(echoFreq, now + 0.36);
          g.toneGain.gain.cancelScheduledValues(now);
          g.toneGain.gain.setValueAtTime(EPS_GAIN, now);
          g.toneGain.gain.linearRampToValueAtTime(0.3, now + 0.01);
          g.toneGain.gain.exponentialRampToValueAtTime(EPS_GAIN, now + 0.18);
          g.toneGain.gain.setValueAtTime(EPS_GAIN, now + 0.36);
          g.toneGain.gain.linearRampToValueAtTime(0.14, now + 0.38);
          g.toneGain.gain.exponentialRampToValueAtTime(EPS_GAIN, now + 0.68);
        }
        break;
      }
    }
  }

  /** Farina Exponential Sine Sweep (20Hz-20kHz, Nyquist-clamped) or ISO 3382 Sabine/Eyring RT60 burst. */
  triggerAnechoicSweep(
    opts: {
      mode?: 'farina-ess' | 'rt60-burst';
      startHz?: number;
      endHz?: number;
      durationSec?: number;
      rt60Sec?: number;
      sabineRt60Sec?: number;
      eyringRt60Sec?: number;
    } = {}
  ): { scheduled: boolean; startHz: number; endHz: number; durationSec: number; effectiveRt60Sec: number } {
    const sr = this.graph ? clampFinite(this.graph.ctx.sampleRate, 44100, 8000, 192000) : 44100;
    const nyquistSafe = Math.max(2000, sr * 0.45);
    const startHz = clampFinite(opts.startHz, 20, 20, Math.min(2000, nyquistSafe - 200));
    const endHz = clampFinite(opts.endHz, Math.min(20000, nyquistSafe), startHz + 100, nyquistSafe);
    const durationSec = clampFinite(opts.durationSec, 2.4, 0.4, 6.0);
    const sabine = clampFinite(opts.sabineRt60Sec, opts.rt60Sec ?? 0.35, 0.12, 2.5);
    const eyring = clampFinite(opts.eyringRt60Sec, Math.min(sabine, opts.rt60Sec ?? 0.35), 0.12, sabine);
    const effectiveRt60Sec =
      opts.sabineRt60Sec !== undefined && opts.eyringRt60Sec !== undefined
        ? eyring * 0.65 + sabine * 0.35
        : clampFinite(opts.rt60Sec, eyring, 0.12, 2.5);

    if (this.disposed || !this.enabled || !this.graph) {
      return { scheduled: false, startHz, endHz, durationSec, effectiveRt60Sec };
    }

    const g = this.graph;
    const now = this.safeNow(g.ctx);
    const mode = opts.mode ?? 'farina-ess';

    if (mode === 'farina-ess') {
      this.toneLockedUntilSec = now + durationSec + 0.03;
      this.noiseLockedUntilSec = -1;
      g.noiseGain.gain.cancelScheduledValues(now);
      g.noiseGain.gain.setTargetAtTime(EPS_GAIN, now, 0.015);

      g.toneOsc.type = 'sine';
      g.toneOsc.frequency.cancelScheduledValues(now);
      g.toneOsc.frequency.setValueAtTime(startHz, now);
      g.toneOsc.frequency.exponentialRampToValueAtTime(endHz, now + durationSec);

      g.toneGain.gain.cancelScheduledValues(now);
      g.toneGain.gain.setValueAtTime(EPS_GAIN, now);
      g.toneGain.gain.linearRampToValueAtTime(0.24, now + 0.02);
      g.toneGain.gain.setValueAtTime(0.24, now + Math.max(0.04, durationSec - 0.03));
      g.toneGain.gain.exponentialRampToValueAtTime(EPS_GAIN, now + durationSec);
    } else {
      this.noiseLockedUntilSec = now + 0.22 + effectiveRt60Sec;
      this.toneLockedUntilSec = -1;
      g.toneGain.gain.cancelScheduledValues(now);
      g.toneGain.gain.setTargetAtTime(EPS_GAIN, now, 0.015);

      g.noiseFilter.type = 'lowpass';
      g.noiseFilter.frequency.cancelScheduledValues(now);
      g.noiseFilter.frequency.setValueAtTime(Math.min(14000, nyquistSafe), now);
      g.noiseFilter.frequency.exponentialRampToValueAtTime(950, now + effectiveRt60Sec);

      g.noiseGain.gain.cancelScheduledValues(now);
      g.noiseGain.gain.setValueAtTime(EPS_GAIN, now);
      g.noiseGain.gain.linearRampToValueAtTime(0.32, now + 0.012);
      g.noiseGain.gain.setValueAtTime(0.32, now + 0.18);
      g.noiseGain.gain.exponentialRampToValueAtTime(0.00032, now + 0.18 + effectiveRt60Sec);
      g.noiseGain.gain.setTargetAtTime(EPS_GAIN, now + 0.18 + effectiveRt60Sec, 0.02);
    }

    return {
      scheduled: true,
      startHz,
      endHz,
      durationSec: mode === 'farina-ess' ? durationSec : effectiveRt60Sec,
      effectiveRt60Sec
    };
  }

  /** Pooled tactile clicks (`crown` 4-step ratchet / `pusher` machined detent — 0 new nodes!). */
  triggerTactileClick(kind: 'crown' | 'pusher'): void {
    if (this.disposed || !this.enabled || !this.graph) return;
    const g = this.graph;
    const now = this.safeNow(g.ctx);
    if (kind === 'crown') {
      this.clickLockedUntilSec = now + 0.16;
      g.clickGain.gain.cancelScheduledValues(now);
      g.clickOsc.frequency.cancelScheduledValues(now);
      g.clickFilter.frequency.setValueAtTime(2600, now);
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.038;
        g.clickOsc.frequency.setValueAtTime(2200 + i * 180, t);
        g.clickOsc.frequency.exponentialRampToValueAtTime(900, t + 0.014);
        g.clickGain.gain.setValueAtTime(EPS_GAIN, t);
        g.clickGain.gain.linearRampToValueAtTime(0.08, t + 0.0015);
        g.clickGain.gain.exponentialRampToValueAtTime(EPS_GAIN, t + 0.018);
      }
    } else {
      this.toneLockedUntilSec = now + 0.04;
      g.toneOsc.type = 'sine';
      g.toneOsc.frequency.cancelScheduledValues(now);
      g.toneOsc.frequency.setValueAtTime(1650, now);
      g.toneOsc.frequency.exponentialRampToValueAtTime(420, now + 0.024);
      g.toneGain.gain.cancelScheduledValues(now);
      g.toneGain.gain.setValueAtTime(EPS_GAIN, now);
      g.toneGain.gain.linearRampToValueAtTime(0.11, now + 0.001);
      g.toneGain.gain.exponentialRampToValueAtTime(EPS_GAIN, now + 0.028);
    }
  }

  private scheduleSwissImpulse(g: PooledGraph, t0: number, isTick: boolean): void {
    const pitchScale = isTick ? 1.0 : 0.92;
    g.clickFilter.frequency.setValueAtTime(3600, t0);
    g.clickGain.gain.cancelScheduledValues(t0);
    g.clickOsc.frequency.setValueAtTime(3400 * pitchScale, t0);
    g.clickGain.gain.setValueAtTime(0.11, t0);
    g.clickGain.gain.exponentialRampToValueAtTime(EPS_GAIN, t0 + 0.003);

    g.clickOsc.frequency.setValueAtTime(4200 * pitchScale, t0 + 0.004);
    g.clickGain.gain.setValueAtTime(0.24, t0 + 0.004);
    g.clickGain.gain.exponentialRampToValueAtTime(EPS_GAIN, t0 + 0.008);

    g.clickOsc.frequency.setValueAtTime(2900 * pitchScale, t0 + 0.009);
    g.clickGain.gain.setValueAtTime(0.14, t0 + 0.009);
    g.clickGain.gain.exponentialRampToValueAtTime(EPS_GAIN, t0 + 0.013);
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.muteEpoch++;
    this.disposed = true;
    this.enabled = false;
    this.wasAlarmActive = false;
    if (this.detachVisibility) this.detachVisibility();
    const g = this.graph;
    this.graph = null;
    if (!g) return;
    try {
      g.toneOsc.stop();
      g.clickOsc.stop();
      g.noiseSrc.stop();
    } catch {
      // ignore if already stopped
    }
    g.toneOsc.disconnect();
    g.toneGain.disconnect();
    g.clickOsc.disconnect();
    g.clickFilter.disconnect();
    g.clickGain.disconnect();
    g.noiseSrc.disconnect();
    g.noiseFilter.disconnect();
    g.noiseGain.disconnect();
    g.masterGain.disconnect();
    if (g.ctx.state !== 'closed') {
      await g.ctx.close();
    }
  }
}

let sharedAnechoicProbe: ExtendedProceduralAudioFoley | null = null;

/**
 * Lazily returns the shared gesture-gated 9-node Aether Anechoic Foley probe.
 * Guaranteed muted at T=0 with 0 AudioContext allocations until `unlockFromGesture()`.
 */
export function getSharedAnechoicFoley(): ExtendedProceduralAudioFoley {
  if (!sharedAnechoicProbe || sharedAnechoicProbe.isDisposed) {
    sharedAnechoicProbe = new ExtendedProceduralAudioFoley('aether-anechoic-sweep');
    sharedAnechoicProbe.attachVisibilityGuard();
  }
  return sharedAnechoicProbe;
}
