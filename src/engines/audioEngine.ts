import {
  clampEqGain,
  computeRoomCalibrationMetrics,
  createEqBandsForProfile,
  DEFAULT_EQ_BANDS,
  ROOM_MATERIALS,
  SWEET_SPOT_POSITION,
  type AudioStemId,
  type EqBandConfig,
  type EqBandId,
  type ListenerPosition,
  type RoomMaterialId
} from './acoustics';

export type DspProfileId = 'flat' | 'warm' | 'spatial';

export interface AudioBandTelemetry {
  active: boolean;
  energy: number;
  bassEnergy: number;
  midEnergy: number;
  highEnergy: number;
}

type EngineStateListener = (playing: boolean) => void;

/**
 * Lush Web Audio API Spatial DSP Synthesizer, 5-Band Parametric EQ & Real-Time FFT Analyser.
 * Supports 3 audiophile synthesized stems (Sub-Bass Reference, Chamber Rhodes, Spatial Arpeggio),
 * 5 chained BiquadFilterNode parametric bands (60Hz, 250Hz, 1kHz, 4kHz, 12kHz),
 * room material convolution reverb, and listener-steered StereoPannerNode imaging.
 */
export class AetherAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private eqNodes: Map<EqBandId, BiquadFilterNode> = new Map();
  private inputNode: BiquadFilterNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private hrtfPanner: PannerNode | null = null;
  private panner: StereoPannerNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private isPlaying = false;
  private profile: DspProfileId = 'flat';
  private stem: AudioStemId = 'chamber-rhodes';
  private roomMaterial: RoomMaterialId = 'cedar';
  private listenerPos: ListenerPosition = { ...SWEET_SPOT_POSITION };
  private hrtfEnabled = true;
  private hrtfSourcePos: { x: number; y: number; z: number } = { x: 0, y: 0, z: -2.2 };
  private stereoPanTarget = 0;
  private eqBands: EqBandConfig[] = createEqBandsForProfile('flat');
  private volume = 0.72;

  private schedulerTimer: number | null = null;
  private panAnimTimer: number | null = null;
  private chordIndex = 0;
  private stepIndex = 0;
  private activeNodes: AudioNode[] = [];
  private impulseCache: Map<RoomMaterialId, AudioBuffer> = new Map();
  private chamberImpulseCache: Map<string, AudioBuffer> = new Map();
  private chamberDspOverride: {
    wetMix: number;
    dryMix: number;
    rt60Sec: number;
    bassModeDb: number;
    presenceGlareDb: number;
  } | null = null;
  private lastChamberImpulseKey = '';
  private listeners: Set<EngineStateListener> = new Set();
  private scratchFreq = new Uint8Array(128);

  // Lush studio voicing chords in Hz (Dmaj9, Bm11, Gmaj9, A6/9)
  private readonly chords: number[][] = [
    [146.83, 220.0, 277.18, 329.63, 369.99, 440.0],
    [123.47, 185.0, 220.0, 293.66, 329.63, 369.99],
    [98.0, 196.0, 246.94, 293.66, 369.99, 440.0],
    [110.0, 164.81, 220.0, 277.18, 329.63, 493.88]
  ];

  private readonly subBassNotesHz: number[] = [36.71, 49.0, 55.0, 41.2];

  private readonly arpeggioHz: number[][] = [
    [554.37, 659.25, 739.99, 880.0, 1108.73, 880.0, 739.99, 659.25],
    [493.88, 587.33, 659.25, 739.99, 987.77, 739.99, 659.25, 587.33],
    [493.88, 587.33, 739.99, 880.0, 1174.66, 880.0, 739.99, 587.33],
    [554.37, 659.25, 880.0, 987.77, 1318.51, 987.77, 880.0, 659.25]
  ];

  public subscribe(listener: EngineStateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyState(): void {
    for (const listener of this.listeners) {
      listener(this.isPlaying);
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Build genuine 5-Band Parametric EQ chain (60Hz -> 250Hz -> 1kHz -> 4kHz -> 12kHz)
    this.eqNodes.clear();
    let prevFilter: BiquadFilterNode | null = null;
    for (const band of DEFAULT_EQ_BANDS) {
      const node = ctx.createBiquadFilter();
      node.type = band.filterType;
      node.frequency.value = band.freqHz;
      node.Q.value = band.q;
      const currentBand = this.eqBands.find((b) => b.id === band.id);
      node.gain.value = currentBand ? clampEqGain(currentBand.gainDb) : 0;

      if (!this.inputNode) {
        this.inputNode = node;
      }
      if (prevFilter) {
        prevFilter.connect(node);
      }
      prevFilter = node;
      this.eqNodes.set(band.id, node);
    }

    this.shaper = ctx.createWaveShaper();
    this.shaper.oversample = '2x';
    this.shaper.curve = this.createLinearCurve();

    this.dryGain = ctx.createGain();
    this.wetGain = ctx.createGain();
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this.getOrBuildRoomImpulse(ctx, this.roomMaterial);

    this.panner = ctx.createStereoPanner();

    // Real Web Audio 3D Binaural HRTF PannerNode (gracefully guarded for headless/legacy browsers)
    try {
      if (typeof ctx.createPanner === 'function') {
        const hrtf = ctx.createPanner();
        hrtf.panningModel = 'HRTF';
        hrtf.distanceModel = 'inverse';
        hrtf.refDistance = 1.0;
        hrtf.maxDistance = 16.0;
        hrtf.rolloffFactor = 0.75;
        hrtf.coneInnerAngle = 120;
        hrtf.coneOuterAngle = 240;
        hrtf.coneOuterGain = 0.5;
        this.hrtfPanner = hrtf;
      }
    } catch {
      this.hrtfPanner = null;
    }

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 3;
    this.compressor.attack.value = 0.01;
    this.compressor.release.value = 0.2;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.8;

    // Routing: source -> 5-band Biquad EQ -> shaper -> (dry + convolver wet) -> [HRTF PannerNode] -> stereo panner -> compressor -> masterGain -> analyser -> destination
    if (prevFilter) {
      prevFilter.connect(this.shaper);
    }
    this.shaper.connect(this.dryGain);
    this.shaper.connect(this.convolver);
    this.convolver.connect(this.wetGain);

    if (this.hrtfPanner) {
      this.dryGain.connect(this.hrtfPanner);
      this.wetGain.connect(this.hrtfPanner);
      this.hrtfPanner.connect(this.panner);
    } else {
      this.dryGain.connect(this.panner);
      this.wetGain.connect(this.panner);
    }

    this.panner.connect(this.compressor);
    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    this.applyAllAudioParams(true);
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
      curve[i] = Math.tanh(1.55 * x + 0.08 * x * x) * 0.92;
    }
    return curve;
  }

  private getOrBuildRoomImpulse(ctx: AudioContext, materialId: RoomMaterialId): AudioBuffer {
    const cached = this.impulseCache.get(materialId);
    if (cached) return cached;

    const cfg = ROOM_MATERIALS[materialId];
    const rate = ctx.sampleRate;
    const length = Math.max(256, Math.floor(rate * cfg.impulseDurationSec));
    const impulse = ctx.createBuffer(2, length, rate);

    const lowpassWeight = materialId === 'glass' ? 0.35 : materialId === 'concrete' ? 0.55 : 0.72;
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, cfg.reverbDecay) * Math.min(1, i / (rate * 0.018));
        const noise = Math.random() * 2 - 1;
        prev = prev * lowpassWeight + noise * (1 - lowpassWeight);
        data[i] = prev * env * (ch === 0 ? 0.95 : 1.0);
      }
    }
    this.impulseCache.set(materialId, impulse);
    return impulse;
  }

  private getOrBuildChamberImpulse(ctx: AudioContext, rt60Sec: number, presenceGlareDb: number): AudioBuffer {
    const qRt = Math.max(0.2, Math.min(1.0, Math.round(rt60Sec * 20) / 20));
    const qBright = presenceGlareDb > 1.2 ? 'bright' : 'damped';
    const key = `${qRt.toFixed(2)}-${qBright}`;
    const cached = this.chamberImpulseCache.get(key);
    if (cached) return cached;

    const rate = ctx.sampleRate;
    const durationSec = Math.max(0.28, Math.min(1.35, qRt * 1.45));
    const length = Math.max(512, Math.floor(rate * durationSec));
    const impulse = ctx.createBuffer(2, length, rate);
    const decayExp = 6.91 / Math.max(0.18, qRt);
    const lpWeight = qBright === 'bright' ? 0.32 : 0.76;

    // Early specular reflection taps (ms) so bare room produces distinct slap & treated room dries out
    const earlyTapsMs = [5.2, 8.7, 13.4, 19.1, 26.8];
    const earlyTapGain = qBright === 'bright' ? 0.42 : 0.14;

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const tSec = i / rate;
        const env = Math.exp(-decayExp * tSec) * Math.min(1, i / (rate * 0.008));
        const noise = Math.random() * 2 - 1;
        prev = prev * lpWeight + noise * (1 - lpWeight);
        data[i] = prev * env * (ch === 0 ? 0.96 : 1.0);
      }
      for (let k = 0; k < earlyTapsMs.length; k++) {
        const tapIdx = Math.floor(((earlyTapsMs[k] + ch * 0.65) / 1000) * rate);
        if (tapIdx > 0 && tapIdx < length) {
          data[tapIdx] += earlyTapGain * Math.pow(0.74, k) * (k % 2 === 0 ? 1 : -1);
        }
      }
    }

    this.chamberImpulseCache.set(key, impulse);
    return impulse;
  }

  public setProfile(profile: DspProfileId): void {
    this.profile = profile;
    this.eqBands = createEqBandsForProfile(profile);
    this.applyAllAudioParams(false);
  }

  public setEqBandGain(bandId: EqBandId, gainDb: number): void {
    const clamped = clampEqGain(gainDb);
    this.eqBands = this.eqBands.map((b) => (b.id === bandId ? { ...b, gainDb: clamped } : b));
    if (this.ctx) {
      const node = this.eqNodes.get(bandId);
      if (node) {
        node.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.06);
      }
    }
  }

  public setEqBands(bands: EqBandConfig[]): void {
    this.eqBands = bands.map((b) => ({ ...b, gainDb: clampEqGain(b.gainDb) }));
    if (this.ctx) {
      const now = this.ctx.currentTime;
      for (const band of this.eqBands) {
        const node = this.eqNodes.get(band.id);
        if (node) {
          node.gain.setTargetAtTime(band.gainDb, now, 0.08);
        }
      }
    }
  }

  public setStem(stem: AudioStemId): void {
    if (this.stem === stem) return;
    this.stem = stem;
    if (this.isPlaying) {
      this.restartScheduler();
    }
  }

  public setRoomCalibration(materialId: RoomMaterialId, listenerPos: ListenerPosition): void {
    const materialChanged = this.roomMaterial !== materialId || this.chamberDspOverride !== null;
    this.chamberDspOverride = null;
    this.roomMaterial = materialId;
    this.listenerPos = { ...listenerPos };
    const metrics = computeRoomCalibrationMetrics(this.listenerPos, this.roomMaterial);
    this.stereoPanTarget = metrics.stereoPan;

    if (!this.ctx) return;
    if (materialChanged && this.convolver) {
      this.convolver.buffer = this.getOrBuildRoomImpulse(this.ctx, materialId);
    }
    this.applyAllAudioParams(false);
  }

  /**
   * Drives Web Audio PannerNode (panningModel = 'HRTF') directly from the v3.0 Spatial Radar.
   * Gracefully falls back to StereoPannerNode in headless or legacy browsers without HRTF support.
   */
  public setSpatialRadarState(params: {
    hrtfSourcePos: { x: number; y: number; z: number };
    stereoPan: number;
    legacyRoomMaterial: RoomMaterialId;
    hrtfEnabled?: boolean;
  }): void {
    const materialChanged =
      this.roomMaterial !== params.legacyRoomMaterial || this.chamberDspOverride !== null;
    this.chamberDspOverride = null;
    this.roomMaterial = params.legacyRoomMaterial;
    this.hrtfSourcePos = { ...params.hrtfSourcePos };
    this.stereoPanTarget = Math.max(-0.95, Math.min(0.95, params.stereoPan));
    if (typeof params.hrtfEnabled === 'boolean') {
      this.hrtfEnabled = params.hrtfEnabled;
    }

    if (!this.ctx) return;
    if (materialChanged && this.convolver) {
      this.convolver.buffer = this.getOrBuildRoomImpulse(this.ctx, this.roomMaterial);
    }
    this.applyAllAudioParams(false);
  }

  /**
   * Drives real-time Web Audio Binaural HRTF PannerNode, dynamic Ray-Traced Room Convolution,
   * and Room-Mode Biquad EQ directly from the v6.0 3D Acoustic Chamber stage.
   */
  public setChamberAcousticState(params: {
    hrtfSourcePos: { x: number; y: number; z: number };
    stereoPan: number;
    wetMix: number;
    dryMix: number;
    rt60Sec: number;
    bassModeDb: number;
    presenceGlareDb: number;
  }): void {
    this.hrtfEnabled = true;
    this.hrtfSourcePos = { ...params.hrtfSourcePos };
    this.stereoPanTarget = Math.max(-0.95, Math.min(0.95, params.stereoPan));
    this.chamberDspOverride = {
      wetMix: params.wetMix,
      dryMix: params.dryMix,
      rt60Sec: params.rt60Sec,
      bassModeDb: params.bassModeDb,
      presenceGlareDb: params.presenceGlareDb
    };

    if (!this.ctx) return;
    const qRt = Math.max(0.2, Math.min(1.0, Math.round(params.rt60Sec * 20) / 20));
    const nextKey = `${qRt.toFixed(2)}-${params.presenceGlareDb > 1.2 ? 'bright' : 'damped'}`;
    if (this.convolver && nextKey !== this.lastChamberImpulseKey) {
      this.lastChamberImpulseKey = nextKey;
      this.convolver.buffer = this.getOrBuildChamberImpulse(
        this.ctx,
        params.rt60Sec,
        params.presenceGlareDb
      );
    }
    this.applyAllAudioParams(false);
  }

  public isHrtfAvailable(): boolean {
    return this.hrtfEnabled && (this.hrtfPanner !== null || typeof window !== 'undefined');
  }

  private applyHrtfPosition(pos: { x: number; y: number; z: number }, now: number, tc: number): void {
    if (!this.hrtfPanner) return;
    const x = this.hrtfEnabled ? pos.x : 0;
    const y = this.hrtfEnabled ? pos.y : 0;
    const z = this.hrtfEnabled ? pos.z : -1.0;

    try {
      if (this.hrtfPanner.positionX && this.hrtfPanner.positionY && this.hrtfPanner.positionZ) {
        this.hrtfPanner.positionX.setTargetAtTime(x, now, tc);
        this.hrtfPanner.positionY.setTargetAtTime(y, now, tc);
        this.hrtfPanner.positionZ.setTargetAtTime(z, now, tc);
      } else if (typeof this.hrtfPanner.setPosition === 'function') {
        this.hrtfPanner.setPosition(x, y, z);
      }
    } catch {
      // Safe no-op on restricted audio contexts
    }
  }

  private applyAllAudioParams(immediate: boolean): void {
    if (!this.ctx || !this.dryGain || !this.wetGain || !this.shaper || !this.panner) {
      return;
    }
    const now = this.ctx.currentTime;
    const tc = immediate ? 0.005 : 0.14;

    // Apply all 5 Parametric EQ bands (+ subtle v6.0 Chamber room-mode coloration when active)
    for (const band of this.eqBands) {
      const node = this.eqNodes.get(band.id);
      if (node) {
        let extraDb = 0;
        if (this.chamberDspOverride) {
          if (band.id === 'sub') extraDb = this.chamberDspOverride.bassModeDb * 0.72;
          else if (band.id === 'presence') extraDb = this.chamberDspOverride.presenceGlareDb * 0.55;
        }
        node.gain.setTargetAtTime(clampEqGain(band.gainDb + extraDb), now, tc);
      }
    }

    // Tube saturation on Warm profile
    this.shaper.curve =
      this.profile === 'warm' ? this.createWarmTubeCurve() : this.createLinearCurve();

    // Combine Room Material / 3D Chamber acoustics + DSP Profile reverb character
    let targetWet: number;
    let targetDry: number;
    if (this.chamberDspOverride) {
      targetWet = Math.min(0.85, this.chamberDspOverride.wetMix);
      targetDry = Math.max(0.55, this.chamberDspOverride.dryMix);
    } else {
      const mat = ROOM_MATERIALS[this.roomMaterial];
      const spatialWetBoost = this.profile === 'spatial' ? 0.24 : this.profile === 'warm' ? 0.06 : 0;
      targetWet = Math.min(0.88, mat.wetMix + spatialWetBoost);
      targetDry = Math.max(0.45, mat.dryMix - (this.profile === 'spatial' ? 0.14 : 0));
    }

    this.dryGain.gain.setTargetAtTime(targetDry, now, tc);
    this.wetGain.gain.setTargetAtTime(targetWet, now, tc);

    // Steer 3D HRTF PannerNode + subtle StereoPanner trim
    this.applyHrtfPosition(this.hrtfSourcePos, now, 0.06);
    const stereoTrim = this.hrtfPanner && this.hrtfEnabled ? this.stereoPanTarget * 0.28 : this.stereoPanTarget;
    this.panner.pan.setTargetAtTime(stereoTrim, now, 0.06);
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.masterGain && this.isPlaying) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.52, this.ctx.currentTime, 0.08);
    }
  }

  private restartScheduler(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }

    const triggerStep = () => {
      if (!this.isPlaying) return;
      if (this.stem === 'sub-bass') {
        this.triggerSubBassPulse();
      } else if (this.stem === 'chamber-rhodes') {
        if (this.stepIndex % 4 === 0) {
          this.triggerRhodesChord(this.chords[this.chordIndex]);
          this.chordIndex = (this.chordIndex + 1) % this.chords.length;
        }
        this.triggerSoftAccentNote();
      } else {
        if (this.stepIndex % 8 === 0) {
          this.triggerSpatialPad(this.chords[this.chordIndex]);
          this.chordIndex = (this.chordIndex + 1) % this.chords.length;
        }
        this.triggerSpatialArpNote();
      }
      this.stepIndex++;
    };

    const intervalMs =
      this.stem === 'sub-bass' ? 760 : this.stem === 'chamber-rhodes' ? 680 : 320;

    triggerStep();
    this.schedulerTimer = window.setInterval(triggerStep, intervalMs);
  }

  public async start(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (this.isPlaying) return true;
    this.isPlaying = true;
    this.masterGain.gain.setTargetAtTime(this.volume * 0.52, ctx.currentTime, 0.22);

    this.restartScheduler();

    let phase = 0;
    this.panAnimTimer = window.setInterval(() => {
      if (!this.ctx || !this.panner || !this.isPlaying) return;
      const now = this.ctx.currentTime;
      if (this.profile === 'spatial') {
        phase += 0.075;
        const sweep = Math.sin(phase) * 0.28;
        if (this.hrtfPanner && this.hrtfEnabled) {
          this.applyHrtfPosition(
            {
              x: this.hrtfSourcePos.x + Math.sin(phase) * 0.85,
              y: this.hrtfSourcePos.y + Math.cos(phase * 0.5) * 0.18,
              z: this.hrtfSourcePos.z
            },
            now,
            0.1
          );
        }
        const basePan = this.hrtfPanner && this.hrtfEnabled ? this.stereoPanTarget * 0.28 : this.stereoPanTarget;
        const combined = Math.max(-0.98, Math.min(0.98, basePan + sweep * 0.5));
        this.panner.pan.setTargetAtTime(combined, now, 0.1);
      } else {
        this.applyHrtfPosition(this.hrtfSourcePos, now, 0.08);
        const basePan = this.hrtfPanner && this.hrtfEnabled ? this.stereoPanTarget * 0.28 : this.stereoPanTarget;
        this.panner.pan.setTargetAtTime(basePan, now, 0.08);
      }
    }, 90);

    this.notifyState();
    return true;
  }

  public stop(): void {
    const wasPlaying = this.isPlaying;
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
    if (wasPlaying) {
      this.notifyState();
    }
  }

  private trackNodes(...nodes: AudioNode[]): void {
    this.activeNodes.push(...nodes);
    if (this.activeNodes.length > 72) {
      this.activeNodes = this.activeNodes.slice(-36);
    }
  }

  /** STEM 1: Deep audiophile Sub-Bass Reference pulse (36Hz-73Hz + subtle octave warmth) */
  private triggerSubBassPulse(): void {
    if (!this.ctx || !this.inputNode) return;
    const now = this.ctx.currentTime;
    const rootHz = this.subBassNotesHz[Math.floor(this.stepIndex / 4) % this.subBassNotesHz.length];
    const isDownbeat = this.stepIndex % 2 === 0;

    const subOsc = this.ctx.createOscillator();
    const warmOsc = this.ctx.createOscillator();
    const shimmerOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    const warmGain = this.ctx.createGain();
    const shimmerGain = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();

    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(rootHz * (isDownbeat ? 1 : 1.5), now);
    subOsc.frequency.exponentialRampToValueAtTime(rootHz, now + 0.18);

    warmOsc.type = 'triangle';
    warmOsc.frequency.value = rootHz * 2;

    shimmerOsc.type = 'sine';
    shimmerOsc.frequency.value = rootHz * (isDownbeat ? 6 : 8);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(isDownbeat ? 340 : 240, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + 0.68);

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(isDownbeat ? 0.34 : 0.22, now + 0.03);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

    warmGain.gain.setValueAtTime(0.0001, now);
    warmGain.gain.linearRampToValueAtTime(0.09, now + 0.04);
    warmGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);

    shimmerGain.gain.setValueAtTime(0.0001, now);
    shimmerGain.gain.linearRampToValueAtTime(0.032, now + 0.015);
    shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    subOsc.connect(subGain);
    warmOsc.connect(lp);
    lp.connect(warmGain);
    shimmerOsc.connect(shimmerGain);

    subGain.connect(this.inputNode);
    warmGain.connect(this.inputNode);
    shimmerGain.connect(this.inputNode);

    subOsc.start(now);
    warmOsc.start(now);
    shimmerOsc.start(now);
    subOsc.stop(now + 0.76);
    warmOsc.stop(now + 0.65);
    shimmerOsc.stop(now + 0.38);

    this.trackNodes(subOsc, warmOsc, shimmerOsc);
  }

  /** STEM 2: Chamber Rhodes warm electric piano studio voicings */
  private triggerRhodesChord(freqs: number[]): void {
    if (!this.ctx || !this.inputNode) return;
    const now = this.ctx.currentTime;
    const duration = 3.1;

    freqs.forEach((hz, idx) => {
      if (!this.ctx || !this.inputNode) return;
      const bodyOsc = this.ctx.createOscillator();
      const tineOsc = this.ctx.createOscillator();
      const voiceFilter = this.ctx.createBiquadFilter();
      const bodyGain = this.ctx.createGain();
      const tineGain = this.ctx.createGain();

      bodyOsc.type = idx === 0 ? 'sine' : 'triangle';
      bodyOsc.frequency.value = hz;

      // Characteristic electric piano bell tine overtone
      tineOsc.type = 'sine';
      tineOsc.frequency.value = hz * 3.004;

      voiceFilter.type = 'lowpass';
      voiceFilter.frequency.setValueAtTime(1600 + idx * 180, now);
      voiceFilter.frequency.exponentialRampToValueAtTime(520 + idx * 110, now + duration);

      const level = idx === 0 ? 0.14 : 0.052;
      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.linearRampToValueAtTime(level, now + 0.035 + idx * 0.018);
      bodyGain.gain.setTargetAtTime(0.0001, now + duration - 0.9, 0.42);

      tineGain.gain.setValueAtTime(0.0001, now);
      tineGain.gain.linearRampToValueAtTime(0.022, now + 0.012 + idx * 0.015);
      tineGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      bodyOsc.connect(voiceFilter);
      voiceFilter.connect(bodyGain);
      bodyGain.connect(this.inputNode);

      tineOsc.connect(tineGain);
      tineGain.connect(this.inputNode);

      bodyOsc.start(now);
      tineOsc.start(now);
      bodyOsc.stop(now + duration + 0.35);
      tineOsc.stop(now + 0.48);

      this.trackNodes(bodyOsc, tineOsc);
    });
  }

  private triggerSoftAccentNote(): void {
    if (!this.ctx || !this.inputNode) return;
    const now = this.ctx.currentTime;
    const notes = this.arpeggioHz[this.chordIndex % this.arpeggioHz.length];
    const hz = notes[this.stepIndex % notes.length];

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = hz;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.042, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);

    osc.connect(env);
    env.connect(this.inputNode);
    osc.start(now);
    osc.stop(now + 1.12);
    this.trackNodes(osc);
  }

  /** STEM 3: Spatial Arpeggio crystalline architectural shimmer */
  private triggerSpatialPad(freqs: number[]): void {
    if (!this.ctx || !this.inputNode) return;
    const now = this.ctx.currentTime;
    const duration = 2.8;

    freqs.slice(0, 4).forEach((hz, idx) => {
      if (!this.ctx || !this.inputNode) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = hz * (idx === 0 ? 0.5 : 1);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.12 : 0.04, now + 0.6);
      gain.gain.setTargetAtTime(0.0001, now + duration - 0.8, 0.38);

      osc.connect(gain);
      gain.connect(this.inputNode);
      osc.start(now);
      osc.stop(now + duration + 0.4);
      this.trackNodes(osc);
    });
  }

  private triggerSpatialArpNote(): void {
    if (!this.ctx || !this.inputNode) return;
    const now = this.ctx.currentTime;
    const notes = this.arpeggioHz[this.chordIndex % this.arpeggioHz.length];
    const hz = notes[this.stepIndex % notes.length];

    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    const harmGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.value = hz;

    harmonic.type = 'triangle';
    harmonic.frequency.value = hz * 2;

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(6400, now);
    lp.frequency.exponentialRampToValueAtTime(1400, now + 0.72);

    harmGain.gain.value = 0.24;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.072, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);

    osc.connect(lp);
    harmonic.connect(harmGain);
    harmGain.connect(lp);
    lp.connect(env);
    env.connect(this.inputNode);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 0.94);
    harmonic.stop(now + 0.94);
    this.trackNodes(osc, harmonic);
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

  /**
   * Returns live split-band FFT energy (bass 20-200Hz, mid 200-2.5kHz, high 2.5-18kHz)
   * used by the Three.js 3D hardware to drive woofer excursion & concentric acoustic ripples.
   */
  public getBandTelemetry(): AudioBandTelemetry {
    if (!this.analyser || !this.isPlaying) {
      return { active: false, energy: 0, bassEnergy: 0, midEnergy: 0, highEnergy: 0 };
    }
    this.analyser.getByteFrequencyData(this.scratchFreq);

    let bassSum = 0;
    let midSum = 0;
    let highSum = 0;
    const bassEnd = 10;
    const midEnd = 42;
    const totalLen = this.scratchFreq.length;

    for (let i = 0; i < totalLen; i++) {
      const val = this.scratchFreq[i] / 255;
      if (i < bassEnd) bassSum += val;
      else if (i < midEnd) midSum += val;
      else highSum += val;
    }

    const bassEnergy = bassSum / bassEnd;
    const midEnergy = midSum / (midEnd - bassEnd);
    const highEnergy = highSum / (totalLen - midEnd);
    const energy = bassEnergy * 0.45 + midEnergy * 0.35 + highEnergy * 0.2;

    return { active: true, energy, bassEnergy, midEnergy, highEnergy };
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate ?? 48000;
  }

  public dispose(): void {
    this.stop();
    this.impulseCache.clear();
    this.chamberImpulseCache.clear();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
  }
}

let sharedEngine: AetherAudioEngine | null = null;

/**
 * Shared singleton audio engine linking the Spatial Audition Lab & Hero 3D Stage
 * so live FFT bass/mid/treble energy drives 3D acoustic ripples and woofer excursion in real time.
 */
export function getSharedAudioEngine(): AetherAudioEngine {
  if (!sharedEngine) {
    sharedEngine = new AetherAudioEngine();
  }
  return sharedEngine;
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
