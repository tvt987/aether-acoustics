import type { DspProfileId } from './audioEngine';

export type EqBandId = 'sub' | 'warmth' | 'presence' | 'air' | 'brilliance';
export type EqFilterType = 'lowshelf' | 'peaking' | 'highshelf';

export interface EqBandConfig {
  id: EqBandId;
  freqHz: number;
  freqLabel: string;
  labelEn: string;
  labelVi: string;
  filterType: EqFilterType;
  q: number;
  gainDb: number;
}

export type AudioStemId = 'sub-bass' | 'chamber-rhodes' | 'spatial-arpeggio';
export type VisualizerMode = 'spectrum' | 'oscilloscope';
export type RoomMaterialId = 'concrete' | 'cedar' | 'glass' | 'anechoic';

export interface AudioStemDefinition {
  id: AudioStemId;
  nameEn: string;
  nameVi: string;
  taglineEn: string;
  taglineVi: string;
  tempoBpm: number;
}

export interface RoomMaterialConfig {
  id: RoomMaterialId;
  nameEn: string;
  nameVi: string;
  descEn: string;
  descVi: string;
  /** Sabine average acoustic absorption coefficient alpha (0..1) */
  absorptionAlpha: number;
  /** Wall reflection amplitude multiplier for wavefront visualization & comb filtering */
  reflectionCoeff: number;
  /** Target convolution reverb wet gain (0..1) */
  wetMix: number;
  /** Target dry gain (0..1) */
  dryMix: number;
  /** Convolution reverb impulse decay exponent */
  reverbDecay: number;
  /** Convolution impulse length in seconds */
  impulseDurationSec: number;
  accentHex: string;
}

export interface ListenerPosition {
  /** Normalized room X coordinate (0 = left wall, 1 = right wall) */
  x: number;
  /** Normalized room Y coordinate (0 = front speaker wall, 1 = rear wall) */
  y: number;
}

export interface RoomCalibrationMetrics {
  rt60Sec: number;
  phaseCoherencePct: number;
  stereoPan: number;
  leftDistM: number;
  rightDistM: number;
  centerDistM: number;
  pathDeltaM: number;
  inSweetSpot: boolean;
  reflectionEnergyPct: number;
}

export const EQ_MIN_DB = -12;
export const EQ_MAX_DB = 12;

export const DEFAULT_EQ_BANDS: EqBandConfig[] = [
  {
    id: 'sub',
    freqHz: 60,
    freqLabel: '60Hz',
    labelEn: 'Sub',
    labelVi: 'Siêu Trầm',
    filterType: 'lowshelf',
    q: 0.72,
    gainDb: 0
  },
  {
    id: 'warmth',
    freqHz: 250,
    freqLabel: '250Hz',
    labelEn: 'Warmth',
    labelVi: 'Ấm Áp',
    filterType: 'peaking',
    q: 1.0,
    gainDb: 0
  },
  {
    id: 'presence',
    freqHz: 1000,
    freqLabel: '1kHz',
    labelEn: 'Presence',
    labelVi: 'Hiện Diện',
    filterType: 'peaking',
    q: 1.1,
    gainDb: 0
  },
  {
    id: 'air',
    freqHz: 4000,
    freqLabel: '4kHz',
    labelEn: 'Air',
    labelVi: 'Thoáng Khí',
    filterType: 'peaking',
    q: 1.15,
    gainDb: 0
  },
  {
    id: 'brilliance',
    freqHz: 12000,
    freqLabel: '12kHz',
    labelEn: 'Brilliance',
    labelVi: 'Tỏa Sáng',
    filterType: 'highshelf',
    q: 0.72,
    gainDb: 0
  }
];

export const DSP_PROFILE_EQ_PRESETS: Record<DspProfileId, Record<EqBandId, number>> = {
  flat: {
    sub: 0,
    warmth: 0,
    presence: 0,
    air: 0,
    brilliance: 0.5
  },
  warm: {
    sub: 4.5,
    warmth: 3.0,
    presence: 0.5,
    air: -1.5,
    brilliance: -3.5
  },
  spatial: {
    sub: 2.0,
    warmth: -1.0,
    presence: -1.5,
    air: 2.5,
    brilliance: 4.0
  }
};

export const AUDIO_STEMS: AudioStemDefinition[] = [
  {
    id: 'sub-bass',
    nameEn: 'Sub-Bass Reference',
    nameVi: 'Chuẩn Siêu Trầm',
    taglineEn: '36Hz–73Hz fundamental pulse & sub-harmonic sweep',
    taglineVi: 'Xung nền 36Hz–73Hz kiểm thử lực đánh màng loa trầm',
    tempoBpm: 76
  },
  {
    id: 'chamber-rhodes',
    nameEn: 'Chamber Rhodes',
    nameVi: 'Rhodes Phòng Thu',
    taglineEn: 'Warm electric tine harmonics in Dmaj9 studio voicing',
    taglineVi: 'Hợp âm Rhodes Dmaj9 ấm áp chuẩn tham chiếu phòng thu',
    tempoBpm: 88
  },
  {
    id: 'spatial-arpeggio',
    nameEn: 'Spatial Arpeggio',
    nameVi: 'Arpeggio Không Gian',
    taglineEn: '360° crystalline planar shimmer & stereo transients',
    taglineVi: 'Chuỗi nốt pha lê lan tỏa 360° giàu chi tiết dải cao',
    tempoBpm: 104
  }
];

export const ROOM_DIMENSIONS_M = {
  width: 6.4,
  depth: 5.2,
  height: 3.1
} as const;

export const SPEAKER_POSITIONS_NORM = {
  left: { x: 0.28, y: 0.16 },
  right: { x: 0.72, y: 0.16 }
} as const;

export const SWEET_SPOT_POSITION: ListenerPosition = {
  x: 0.5,
  y: 0.62
};

export const ROOM_MATERIALS: Record<RoomMaterialId, RoomMaterialConfig> = {
  concrete: {
    id: 'concrete',
    nameEn: 'Concrete Loft',
    nameVi: 'Loft Bê Tông Thô',
    descEn: 'Raw architectural concrete walls with prolonged reflective reverb tail.',
    descVi: 'Tường bê tông kiến trúc nguyên bản với độ vang phản xạ dài.',
    absorptionAlpha: 0.11,
    reflectionCoeff: 0.88,
    wetMix: 0.68,
    dryMix: 0.66,
    reverbDecay: 1.55,
    impulseDurationSec: 2.6,
    accentHex: '#94A3B8'
  },
  cedar: {
    id: 'cedar',
    nameEn: 'Cedar Studio',
    nameVi: 'Phòng Thu Gỗ Tuyết Tùng',
    descEn: 'Acoustic slatted timber diffusers tuned for reference listening neutrality.',
    descVi: 'Hệ tán âm nan gỗ tuyết tùng chuẩn phòng thu kiểm âm cân bằng.',
    absorptionAlpha: 0.38,
    reflectionCoeff: 0.42,
    wetMix: 0.28,
    dryMix: 0.88,
    reverbDecay: 2.8,
    impulseDurationSec: 1.35,
    accentHex: '#C8A97E'
  },
  glass: {
    id: 'glass',
    nameEn: 'Glass Penthouse',
    nameVi: 'Penthouse Kính Toàn Cảnh',
    descEn: 'Floor-to-ceiling architectural glass creating crisp upper-band reflections.',
    descVi: 'Vách kính kịch trần tạo độ phản xạ sắc nét ở dải trung và dải cao.',
    absorptionAlpha: 0.18,
    reflectionCoeff: 0.72,
    wetMix: 0.5,
    dryMix: 0.76,
    reverbDecay: 1.95,
    impulseDurationSec: 2.0,
    accentHex: '#38BDF8'
  },
  anechoic: {
    id: 'anechoic',
    nameEn: 'Anechoic Chamber',
    nameVi: 'Buồng Tiêu Âm Tuyệt Đối',
    descEn: 'ISO-3745 deep fiberglass wedge absorption for zero boundary interference.',
    descVi: 'Tiêu âm chuẩn ISO-3745 triệt tiêu hoàn toàn sóng phản xạ từ tường.',
    absorptionAlpha: 0.94,
    reflectionCoeff: 0.05,
    wetMix: 0.04,
    dryMix: 0.98,
    reverbDecay: 5.5,
    impulseDurationSec: 0.45,
    accentHex: '#E04E2B'
  }
};

export const ROOM_MATERIAL_LIST: RoomMaterialConfig[] = [
  ROOM_MATERIALS.concrete,
  ROOM_MATERIALS.cedar,
  ROOM_MATERIALS.glass,
  ROOM_MATERIALS.anechoic
];

export function clampEqGain(gainDb: number): number {
  if (!Number.isFinite(gainDb)) return 0;
  return Math.max(EQ_MIN_DB, Math.min(EQ_MAX_DB, Math.round(gainDb * 2) / 2));
}

export function createEqBandsForProfile(profile: DspProfileId): EqBandConfig[] {
  const preset = DSP_PROFILE_EQ_PRESETS[profile];
  return DEFAULT_EQ_BANDS.map((band) => ({
    ...band,
    gainDb: clampEqGain(preset[band.id])
  }));
}

/**
 * Computes exact digital Biquad filter magnitude response |H(e^{jω})| in dB
 * using the RBJ Audio EQ Cookbook coefficients for lowshelf, peaking, and highshelf filters.
 */
export function evaluateBiquadMagnitudeDb(
  band: EqBandConfig,
  freqHz: number,
  sampleRate = 48000
): number {
  const gainDb = clampEqGain(band.gainDb);
  if (Math.abs(gainDb) < 0.001) return 0;

  const nyquist = sampleRate * 0.5;
  const f0 = Math.max(10, Math.min(nyquist * 0.95, band.freqHz));
  const f = Math.max(10, Math.min(nyquist * 0.98, freqHz));

  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * f0) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const Q = Math.max(0.2, band.q);
  const alpha = sinW0 / (2 * Q);

  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;

  if (band.filterType === 'peaking') {
    b0 = 1 + alpha * A;
    b1 = -2 * cosW0;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cosW0;
    a2 = 1 - alpha / A;
  } else if (band.filterType === 'lowshelf') {
    const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
    b0 = A * (A + 1 - (A - 1) * cosW0 + twoSqrtAAlpha);
    b1 = 2 * A * (A - 1 - (A + 1) * cosW0);
    b2 = A * (A + 1 - (A - 1) * cosW0 - twoSqrtAAlpha);
    a0 = A + 1 + (A - 1) * cosW0 + twoSqrtAAlpha;
    a1 = -2 * (A - 1 + (A + 1) * cosW0);
    a2 = A + 1 + (A - 1) * cosW0 - twoSqrtAAlpha;
  } else {
    // highshelf
    const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
    b0 = A * (A + 1 + (A - 1) * cosW0 + twoSqrtAAlpha);
    b1 = -2 * A * (A - 1 + (A + 1) * cosW0);
    b2 = A * (A + 1 + (A - 1) * cosW0 - twoSqrtAAlpha);
    a0 = A + 1 - (A - 1) * cosW0 + twoSqrtAAlpha;
    a1 = 2 * (A - 1 - (A + 1) * cosW0);
    a2 = A + 1 - (A - 1) * cosW0 - twoSqrtAAlpha;
  }

  // Normalize by a0
  b0 /= a0;
  b1 /= a0;
  b2 /= a0;
  a1 /= a0;
  a2 /= a0;

  // Evaluate transfer function H(z) at z = e^{j*w}
  const w = (2 * Math.PI * f) / sampleRate;
  const cos1 = Math.cos(-w);
  const sin1 = Math.sin(-w);
  const cos2 = Math.cos(-2 * w);
  const sin2 = Math.sin(-2 * w);

  const numRe = b0 + b1 * cos1 + b2 * cos2;
  const numIm = b1 * sin1 + b2 * sin2;
  const denRe = 1 + a1 * cos1 + a2 * cos2;
  const denIm = a1 * sin1 + a2 * sin2;

  const numMagSq = numRe * numRe + numIm * numIm;
  const denMagSq = Math.max(1e-12, denRe * denRe + denIm * denIm);
  const mag = Math.sqrt(numMagSq / denMagSq);

  return 20 * Math.log10(Math.max(1e-6, mag));
}

/**
 * Evaluates the composite dB frequency response across all cascaded parametric EQ bands.
 */
export function computeParametricEqCurve(
  bands: EqBandConfig[],
  frequenciesHz: number[],
  sampleRate = 48000
): number[] {
  return frequenciesHz.map((freq) => {
    let totalDb = 0;
    for (const band of bands) {
      totalDb += evaluateBiquadMagnitudeDb(band, freq, sampleRate);
    }
    return Math.round(totalDb * 100) / 100;
  });
}

/**
 * Generates logarithmically spaced frequencies from 20Hz to 20kHz for plotting EQ curves.
 */
export function generateLogFrequencies(count: number, minHz = 20, maxHz = 20000): number[] {
  const n = Math.max(2, Math.floor(count));
  const logMin = Math.log10(minHz);
  const logMax = Math.log10(maxHz);
  const result: number[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    result.push(Math.pow(10, logMin + u * (logMax - logMin)));
  }
  return result;
}

export function clampListenerPosition(pos: ListenerPosition): ListenerPosition {
  return {
    x: Math.max(0.08, Math.min(0.92, pos.x)),
    y: Math.max(0.24, Math.min(0.9, pos.y))
  };
}

/**
 * Computes physically grounded room acoustics metrics (Eyring-Sabine RT60,
 * stereo path asymmetry, sweet-spot phase coherence %, and stereo pan steering).
 */
export function computeRoomCalibrationMetrics(
  rawPos: ListenerPosition,
  materialId: RoomMaterialId
): RoomCalibrationMetrics {
  const pos = clampListenerPosition(rawPos);
  const mat = ROOM_MATERIALS[materialId];

  const { width, depth, height } = ROOM_DIMENSIONS_M;
  const volume = width * depth * height;
  const surfaceArea = 2 * (width * depth + width * height + depth * height);

  // Eyring reverberation formula: RT60 = 0.161 * V / (-S * ln(1 - alpha))
  const safeAlpha = Math.min(0.96, Math.max(0.04, mat.absorptionAlpha));
  const effectiveAbsorption = -surfaceArea * Math.log(1 - safeAlpha);
  const baseRt60 = (0.161 * volume) / Math.max(1, effectiveAbsorption);

  // Wall boundary proximity slightly increases perceived modal decay
  const wallProximity =
    Math.max(0, 0.18 - Math.min(pos.x, 1 - pos.x)) + Math.max(0, 0.16 - (1 - pos.y));
  const rt60Sec = Math.max(0.08, Math.round((baseRt60 * (1 + wallProximity * 0.45)) * 100) / 100);

  // Physical distances from Left & Right reference monoliths to listener head
  const lx = SPEAKER_POSITIONS_NORM.left.x * width;
  const ly = SPEAKER_POSITIONS_NORM.left.y * depth;
  const rx = SPEAKER_POSITIONS_NORM.right.x * width;
  const ry = SPEAKER_POSITIONS_NORM.right.y * depth;
  const px = pos.x * width;
  const py = pos.y * depth;

  const leftDistM = Math.hypot(px - lx, py - ly);
  const rightDistM = Math.hypot(px - rx, py - ry);
  const centerDistM = Math.hypot(px - width * 0.5, py - ly);
  const pathDeltaM = Math.abs(leftDistM - rightDistM);

  // Equilateral triangle ideal distance penalty + off-axis phase error + wall reflections
  const sweetDistNorm = Math.hypot(
    pos.x - SWEET_SPOT_POSITION.x,
    (pos.y - SWEET_SPOT_POSITION.y) * 0.9
  );
  const axisPenalty = Math.min(48, pathDeltaM * 24);
  const depthPenalty = Math.min(20, sweetDistNorm * 24);
  const reflectionPenalty = mat.reflectionCoeff * 12;
  const boundaryPenalty = wallProximity * 35;

  const rawCoherence = 100 - axisPenalty - depthPenalty * 0.65 - reflectionPenalty - boundaryPenalty;
  const phaseCoherencePct = Math.max(22, Math.min(99, Math.round(rawCoherence)));

  // Dynamic Web Audio stereo panner target (-0.95..+0.95)
  // Moving listener closer to Left speaker increases Left channel presence (negative pan)
  const panRaw = (pos.x - 0.5) * 2.15;
  const stereoPan = Math.max(-0.95, Math.min(0.95, Math.round(panRaw * 100) / 100));

  return {
    rt60Sec,
    phaseCoherencePct,
    stereoPan,
    leftDistM: Math.round(leftDistM * 100) / 100,
    rightDistM: Math.round(rightDistM * 100) / 100,
    centerDistM: Math.round(centerDistM * 100) / 100,
    pathDeltaM: Math.round(pathDeltaM * 100) / 100,
    inSweetSpot: phaseCoherencePct >= 84 && pathDeltaM < 0.35,
    reflectionEnergyPct: Math.round(mat.reflectionCoeff * 100)
  };
}
