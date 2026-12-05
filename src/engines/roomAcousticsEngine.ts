import type { EqBandConfig } from './acoustics';

export const SPEED_OF_SOUND_M_S = 343.0;
export const MASTERING_RT60_MIN_SEC = 0.25;
export const MASTERING_RT60_MAX_SEC = 0.45;

export type OctaveBandKey = '125Hz' | '250Hz' | '500Hz' | '1kHz' | '2kHz' | '4kHz';

export const OCTAVE_BANDS: ReadonlyArray<{ key: OctaveBandKey; freqHz: number }> = [
  { key: '125Hz', freqHz: 125 },
  { key: '250Hz', freqHz: 250 },
  { key: '500Hz', freqHz: 500 },
  { key: '1kHz', freqHz: 1000 },
  { key: '2kHz', freqHz: 2000 },
  { key: '4kHz', freqHz: 4000 }
];

export const ISO_THIRD_OCTAVE_FREQS_HZ: readonly number[] = [
  20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630,
  800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000,
  12500, 16000, 20000
];

export type RoomSurfacePresetId =
  | 'bare-concrete'
  | 'timber-living-room'
  | 'treated-mastering-suite';

export interface RoomGeometryInput {
  /** Length (front-to-back) in meters: 3.0 - 10.0 */
  lengthM: number;
  /** Width (left-to-right) in meters: 2.5 - 8.0 */
  widthM: number;
  /** Ceiling height in meters: 2.4 - 4.5 */
  heightM: number;
}

export interface AcousticTreatmentInput {
  /** Corner superchunk / cylindrical bass traps: 0 - 16 */
  bassTraps: number;
  /** 100mm mineral-wool broadband absorbers: 0 - 24 */
  broadbandAbsorbers: number;
  /** Quadratic Residue Diffusers (1D/2D): 0 - 16 */
  qrdDiffusers: number;
}

export interface RoomAcousticsInput {
  dimensions: RoomGeometryInput;
  surfacePreset: RoomSurfacePresetId;
  treatment: AcousticTreatmentInput;
}

export interface RoomSurfacePresetSpec {
  id: RoomSurfacePresetId;
  nameEn: string;
  nameVi: string;
  descEn: string;
  descVi: string;
  absorption: Record<OctaveBandKey, number>;
}

export type StandingWaveModeType = 'axial' | 'tangential';

export interface StandingWaveMode {
  nx: number;
  ny: number;
  nz: number;
  label: string;
  type: StandingWaveModeType;
  axisLabel: string;
  freqHz: number;
  order: number;
  excessDb: number;
  clustered: boolean;
}

export interface OctaveBandRt60 {
  band: OctaveBandKey;
  freqHz: number;
  baselineAlpha: number;
  treatedAlpha: number;
  baselineSabineSec: number;
  baselineEyringSec: number;
  treatedSabineSec: number;
  treatedEyringSec: number;
  inMasteringTarget: boolean;
}

export type BoltGrade = 'A+' | 'A' | 'B' | 'C' | 'D';

export interface BoltAreaAnalysis {
  ratioWidthToHeight: number;
  ratioLengthToHeight: number;
  ratioLabel: string;
  insideBoltArea: boolean;
  score: number;
  grade: BoltGrade;
  degenerateWarning: boolean;
}

export type BiquadFilterType = 'peaking' | 'lowshelf' | 'highshelf';

export interface AutoEqFilter {
  id: string;
  type: BiquadFilterType;
  freqHz: number;
  gainDb: number;
  q: number;
  targetModeLabel: string;
  targetModeType: StandingWaveModeType;
}

export interface BiquadCoefficients {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

export interface BiquadResponsePoint {
  freqHz: number;
  magnitudeDb: number;
  phaseDeg: number;
}

export interface RoomAcousticsAnalysis {
  dimensions: RoomGeometryInput;
  surfacePreset: RoomSurfacePresetSpec;
  treatment: AcousticTreatmentInput;
  volumeM3: number;
  surfaceAreaM2: number;
  bands: OctaveBandRt60[];
  baselineMidRt60Sec: number;
  treatedMidRt60Sec: number;
  rt60ReductionPct: number;
  bandsInMasteringTarget: number;
  baselineSchroederHz: number;
  schroederFreqHz: number;
  bolt: BoltAreaAnalysis;
  modes: StandingWaveMode[];
  topModes: StandingWaveMode[];
  autoEqFilters: AutoEqFilter[];
}

export const ROOM_PHYSICS_LIMITS = {
  lengthM: { min: 3.0, max: 10.0, step: 0.1 },
  widthM: { min: 2.5, max: 8.0, step: 0.1 },
  heightM: { min: 2.4, max: 4.5, step: 0.1 },
  bassTraps: { min: 0, max: 16, step: 1 },
  broadbandAbsorbers: { min: 0, max: 24, step: 1 },
  qrdDiffusers: { min: 0, max: 16, step: 1 }
} as const;

export const DEFAULT_ROOM_ACOUSTICS_INPUT: RoomAcousticsInput = {
  dimensions: {
    lengthM: 5.6,
    widthM: 4.2,
    heightM: 2.9
  },
  surfacePreset: 'timber-living-room',
  treatment: {
    bassTraps: 4,
    broadbandAbsorbers: 6,
    qrdDiffusers: 4
  }
};

export const ROOM_SURFACE_PRESETS: Record<RoomSurfacePresetId, RoomSurfacePresetSpec> = {
  'bare-concrete': {
    id: 'bare-concrete',
    nameEn: 'Bare Concrete',
    nameVi: 'Bê Tông Trần Thô',
    descEn: 'Unfinished poured architectural concrete with minimal low-end damping and pronounced modal ringing.',
    descVi: 'Bê tông kiến trúc trần nguyên bản, độ hấp thụ trầm rất thấp và cộng hưởng sóng đứng mạnh.',
    absorption: {
      '125Hz': 0.02,
      '250Hz': 0.03,
      '500Hz': 0.04,
      '1kHz': 0.05,
      '2kHz': 0.06,
      '4kHz': 0.08
    }
  },
  'timber-living-room': {
    id: 'timber-living-room',
    nameEn: 'Timber Living Room',
    nameVi: 'Phòng Khách Gỗ Tự Nhiên',
    descEn: 'Hardwood parquet, gypsum walls, soft furnishings, and architectural glazing with moderate midband damping.',
    descVi: 'Sàn gỗ tự nhiên, tường thạch cao, nội thất vải và kính kiến trúc có độ tiêu âm trung bình.',
    absorption: {
      '125Hz': 0.16,
      '250Hz': 0.15,
      '500Hz': 0.18,
      '1kHz': 0.22,
      '2kHz': 0.26,
      '4kHz': 0.28
    }
  },
  'treated-mastering-suite': {
    id: 'treated-mastering-suite',
    nameEn: 'Treated Mastering Suite',
    nameVi: 'Phòng Thu Mastering Chuẩn',
    descEn: 'Decoupled floating shell with recessed membrane traps and slatted Helmholtz cavities tuned for linearity.',
    descVi: 'Vỏ phòng nổi cách ly rung kết hợp bẫy màng âm tường và hốc Helmholtz cho đáp tuyến phẳng chuẩn tham chiếu.',
    absorption: {
      '125Hz': 0.34,
      '250Hz': 0.44,
      '500Hz': 0.52,
      '1kHz': 0.56,
      '2kHz': 0.54,
      '4kHz': 0.50
    }
  }
};

export const ROOM_SURFACE_PRESET_LIST: RoomSurfacePresetSpec[] = [
  ROOM_SURFACE_PRESETS['bare-concrete'],
  ROOM_SURFACE_PRESETS['timber-living-room'],
  ROOM_SURFACE_PRESETS['treated-mastering-suite']
];

/** Effective metric Sabins (m^2-Sabin) contributed per installed acoustic treatment unit */
export const PANEL_SABINS_PER_UNIT: {
  bassTrap: Record<OctaveBandKey, number>;
  broadbandAbsorber: Record<OctaveBandKey, number>;
  qrdDiffuser: Record<OctaveBandKey, number>;
} = {
  bassTrap: {
    '125Hz': 1.35,
    '250Hz': 1.15,
    '500Hz': 0.85,
    '1kHz': 0.55,
    '2kHz': 0.40,
    '4kHz': 0.35
  },
  broadbandAbsorber: {
    '125Hz': 0.25,
    '250Hz': 0.62,
    '500Hz': 0.88,
    '1kHz': 0.94,
    '2kHz': 0.92,
    '4kHz': 0.86
  },
  qrdDiffuser: {
    '125Hz': 0.12,
    '250Hz': 0.18,
    '500Hz': 0.26,
    '1kHz': 0.24,
    '2kHz': 0.18,
    '4kHz': 0.14
  }
};

/** Classic Richard H. Bolt (1946) optimal room ratio polygon in (W/H, L/H) space */
const BOLT_POLYGON: ReadonlyArray<readonly [number, number]> = [
  [1.15, 1.38],
  [1.15, 1.56],
  [1.28, 1.88],
  [1.42, 2.33],
  [1.62, 2.33],
  [1.90, 2.50],
  [1.90, 2.00],
  [1.60, 1.65],
  [1.38, 1.46]
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundTo(v: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  const rounded = ((v < 0 ? -1 : 1) * Math.round(Math.abs(v) * factor)) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function sanitizeRoomAcousticsInput(input: RoomAcousticsInput): RoomAcousticsInput {
  const presetId: RoomSurfacePresetId = ROOM_SURFACE_PRESETS[input.surfacePreset]
    ? input.surfacePreset
    : 'timber-living-room';

  return {
    dimensions: {
      lengthM: roundTo(
        clamp(input.dimensions.lengthM, ROOM_PHYSICS_LIMITS.lengthM.min, ROOM_PHYSICS_LIMITS.lengthM.max),
        2
      ),
      widthM: roundTo(
        clamp(input.dimensions.widthM, ROOM_PHYSICS_LIMITS.widthM.min, ROOM_PHYSICS_LIMITS.widthM.max),
        2
      ),
      heightM: roundTo(
        clamp(input.dimensions.heightM, ROOM_PHYSICS_LIMITS.heightM.min, ROOM_PHYSICS_LIMITS.heightM.max),
        2
      )
    },
    surfacePreset: presetId,
    treatment: {
      bassTraps: Math.round(
        clamp(input.treatment.bassTraps, ROOM_PHYSICS_LIMITS.bassTraps.min, ROOM_PHYSICS_LIMITS.bassTraps.max)
      ),
      broadbandAbsorbers: Math.round(
        clamp(
          input.treatment.broadbandAbsorbers,
          ROOM_PHYSICS_LIMITS.broadbandAbsorbers.min,
          ROOM_PHYSICS_LIMITS.broadbandAbsorbers.max
        )
      ),
      qrdDiffusers: Math.round(
        clamp(
          input.treatment.qrdDiffusers,
          ROOM_PHYSICS_LIMITS.qrdDiffusers.min,
          ROOM_PHYSICS_LIMITS.qrdDiffusers.max
        )
      )
    }
  };
}

/**
 * Exact Helmholtz standing-wave resonant frequency for a rectangular enclosure:
 *   f(nx, ny, nz) = (c / 2) * sqrt((nx / L)^2 + (ny / W)^2 + (nz / H)^2)
 */
export function computeStandingWaveFrequencyHz(
  nx: number,
  ny: number,
  nz: number,
  dimensions: RoomGeometryInput,
  speedOfSoundMs: number = SPEED_OF_SOUND_M_S
): number {
  const termX = nx / dimensions.lengthM;
  const termY = ny / dimensions.widthM;
  const termZ = nz / dimensions.heightM;
  return (speedOfSoundMs / 2) * Math.sqrt(termX * termX + termY * termY + termZ * termZ);
}

/**
 * Schroeder large-room crossover frequency separating modal vs diffuse sound fields:
 *   fs = 2000 * sqrt(RT60 / V)
 */
export function computeSchroederFrequencyHz(rt60Sec: number, volumeM3: number): number {
  const safeRt = Math.max(0.05, rt60Sec);
  const safeVol = Math.max(1.0, volumeM3);
  return roundTo(2000 * Math.sqrt(safeRt / safeVol), 1);
}

function pointInPolygon(px: number, py: number, polygon: ReadonlyArray<readonly [number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];

    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distancePointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function minDistanceToPolygon(
  px: number,
  py: number,
  polygon: ReadonlyArray<readonly [number, number]>
): number {
  let minD = Number.POSITIVE_INFINITY;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const d = distancePointToSegment(px, py, a[0], a[1], b[0], b[1]);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Evaluates Richard H. Bolt's (1946) room dimensional ratio criterion and modal degeneracy risk.
 */
export function evaluateBoltAreaScore(dimensions: RoomGeometryInput): BoltAreaAnalysis {
  const shortHorizontal = Math.min(dimensions.lengthM, dimensions.widthM);
  const longHorizontal = Math.max(dimensions.lengthM, dimensions.widthM);
  const r1 = shortHorizontal / dimensions.heightM;
  const r2 = longHorizontal / dimensions.heightM;

  const insideBoltArea = pointInPolygon(r1, r2, BOLT_POLYGON);

  // Check dangerous integer/near-integer dimension ratios that cause degenerate modal stacking
  let degeneracyPenalty = 0;
  if (Math.abs(r1 - 1.0) < 0.08) degeneracyPenalty += 22;
  if (Math.abs(r2 - r1) < 0.08) degeneracyPenalty += 24;
  if (Math.abs(r2 - 2.0) < 0.07) degeneracyPenalty += 12;
  if (Math.abs(r2 - 2.0 * r1) < 0.1) degeneracyPenalty += 14;
  if (Math.abs(r1 - 2.0) < 0.07) degeneracyPenalty += 10;

  let rawScore: number;
  if (insideBoltArea) {
    // Reward proximity to the center of the Bolt optimal envelope (1.46, 1.88)
    const distFromCentroid = Math.hypot((r1 - 1.46) / 0.45, (r2 - 1.88) / 0.55);
    rawScore = 98 - Math.min(10, distFromCentroid * 8.5) - degeneracyPenalty * 0.4;
  } else {
    const edgeDist = minDistanceToPolygon(r1, r2, BOLT_POLYGON);
    rawScore = 82 - edgeDist * 62 - degeneracyPenalty;
  }

  const score = Math.round(clamp(rawScore, 12, 99));
  let grade: BoltGrade = 'D';
  if (score >= 90) grade = 'A+';
  else if (score >= 80) grade = 'A';
  else if (score >= 65) grade = 'B';
  else if (score >= 45) grade = 'C';

  return {
    ratioWidthToHeight: roundTo(r1, 2),
    ratioLengthToHeight: roundTo(r2, 2),
    ratioLabel: `1 : ${roundTo(r1, 2).toFixed(2)} : ${roundTo(r2, 2).toFixed(2)}`,
    insideBoltArea,
    score,
    grade,
    degenerateWarning: degeneracyPenalty >= 20
  };
}

/**
 * Evaluates 6-band Sabine & Eyring RT60 before and after acoustic treatment panels.
 * Uses physical surface-replacement exponential law for Eyring absorption so that
 * Eyring <= Sabine holds universally and both curves drop strictly monotonically with panels.
 */
export function computeSixBandRt60(
  dimensions: RoomGeometryInput,
  surfacePreset: RoomSurfacePresetSpec,
  treatment: AcousticTreatmentInput
): { volumeM3: number; surfaceAreaM2: number; bands: OctaveBandRt60[] } {
  const volumeM3 = dimensions.lengthM * dimensions.widthM * dimensions.heightM;
  const surfaceAreaM2 =
    2 *
    (dimensions.lengthM * dimensions.widthM +
      dimensions.lengthM * dimensions.heightM +
      dimensions.widthM * dimensions.heightM);

  const bands: OctaveBandRt60[] = OCTAVE_BANDS.map(({ key, freqHz }) => {
    const baseAlpha = clamp(surfacePreset.absorption[key], 0.01, 0.96);
    const baseSabins = surfaceAreaM2 * baseAlpha;
    const panelSabins =
      treatment.bassTraps * PANEL_SABINS_PER_UNIT.bassTrap[key] +
      treatment.broadbandAbsorbers * PANEL_SABINS_PER_UNIT.broadbandAbsorber[key] +
      treatment.qrdDiffusers * PANEL_SABINS_PER_UNIT.qrdDiffuser[key];

    const baselineSabineSec = (0.161 * volumeM3) / baseSabins;
    const baselineEyringSec = (0.161 * volumeM3) / (-surfaceAreaM2 * Math.log(1 - baseAlpha));

    const treatedSabins = baseSabins + panelSabins;
    const treatedSabineSec = (0.161 * volumeM3) / treatedSabins;

    // Effective average absorption using exponential surface-replacement law:
    // -ln(1 - alpha_treated) = -ln(1 - alpha_base) + panelSabins / S
    const treatedAlpha = 1 - (1 - baseAlpha) * Math.exp(-panelSabins / surfaceAreaM2);
    const treatedEyringDenominator =
      -surfaceAreaM2 * Math.log(1 - baseAlpha) + panelSabins;
    const treatedEyringSec = (0.161 * volumeM3) / treatedEyringDenominator;

    const roundedEyring = roundTo(treatedEyringSec, 3);
    const inMasteringTarget =
      roundedEyring >= MASTERING_RT60_MIN_SEC && roundedEyring <= MASTERING_RT60_MAX_SEC;

    return {
      band: key,
      freqHz,
      baselineAlpha: roundTo(baseAlpha, 3),
      treatedAlpha: roundTo(treatedAlpha, 3),
      baselineSabineSec: roundTo(baselineSabineSec, 3),
      baselineEyringSec: roundTo(baselineEyringSec, 3),
      treatedSabineSec: roundTo(treatedSabineSec, 3),
      treatedEyringSec: roundedEyring,
      inMasteringTarget
    };
  });

  return {
    volumeM3: roundTo(volumeM3, 2),
    surfaceAreaM2: roundTo(surfaceAreaM2, 2),
    bands
  };
}

function describeModeAxis(nx: number, ny: number, nz: number): string {
  const parts: string[] = [];
  if (nx > 0) parts.push(`L${nx}`);
  if (ny > 0) parts.push(`W${ny}`);
  if (nz > 0) parts.push(`H${nz}`);
  return parts.join('+');
}

/**
 * Generates all Axial (1 non-zero index) and Tangential (2 non-zero indices) room modes
 * up to 300 Hz for harmonic indices 0..4, scored for acoustic prominence & modal clustering.
 */
export function computeRoomStandingWaveModes(
  dimensions: RoomGeometryInput,
  lowBandAlpha125: number,
  lowBandAlpha250: number
): StandingWaveMode[] {
  const raw: Array<{
    nx: number;
    ny: number;
    nz: number;
    type: StandingWaveModeType;
    freqHz: number;
    order: number;
  }> = [];

  for (let nx = 0; nx <= 4; nx++) {
    for (let ny = 0; ny <= 4; ny++) {
      for (let nz = 0; nz <= 4; nz++) {
        const nonZero = (nx > 0 ? 1 : 0) + (ny > 0 ? 1 : 0) + (nz > 0 ? 1 : 0);
        if (nonZero !== 1 && nonZero !== 2) continue;

        const freqHz = computeStandingWaveFrequencyHz(nx, ny, nz, dimensions);
        const order = nx + ny + nz;
        if (freqHz <= 300 || order === 1) {
          raw.push({
            nx,
            ny,
            nz,
            type: nonZero === 1 ? 'axial' : 'tangential',
            freqHz: roundTo(freqHz, 1),
            order
          });
        }
      }
    }
  }

  raw.sort(
    (a, b) =>
      a.freqHz - b.freqHz ||
      a.order - b.order ||
      b.nx - a.nx ||
      b.ny - a.ny ||
      b.nz - a.nz
  );

  return raw.map((mode, idx) => {
    // Count degenerate/closely spaced neighboring modes within +/- 4% frequency ratio
    let neighborCount = 0;
    for (let j = 0; j < raw.length; j++) {
      if (j === idx) continue;
      const ratioDelta = Math.abs(raw[j].freqHz - mode.freqHz) / Math.max(1, mode.freqHz);
      if (ratioDelta <= 0.04) {
        neighborCount++;
      }
    }

    const baseTypeWeight = mode.type === 'axial' ? 1.0 : 0.58;
    const harmonicDecay =
      mode.type === 'axial'
        ? 1 / (1 + 0.17 * (mode.order - 1))
        : 1 / (1 + 0.22 * Math.max(0, mode.order - 2));

    // Interpolate low-frequency damping between 125Hz and 250Hz
    const t = clamp((mode.freqHz - 60) / 190, 0, 1);
    const localAlpha = lowBandAlpha125 * (1 - t) + lowBandAlpha250 * t;
    const dampingScale = clamp(1.25 - localAlpha * 0.82, 0.42, 1.24);

    const clusterBoostDb = Math.min(4.2, neighborCount * 1.45);
    const excessDb = roundTo(
      clamp(9.4 * baseTypeWeight * harmonicDecay * dampingScale + clusterBoostDb, 2.0, 14.5),
      1
    );

    return {
      nx: mode.nx,
      ny: mode.ny,
      nz: mode.nz,
      label: `(${mode.nx},${mode.ny},${mode.nz})`,
      type: mode.type,
      axisLabel: describeModeAxis(mode.nx, mode.ny, mode.nz),
      freqHz: mode.freqHz,
      order: mode.order,
      excessDb,
      clustered: neighborCount > 0
    };
  });
}

/**
 * Generates 3 to 5 precision narrow-Q peaking IIR filters targeting the most prominent
 * standing-wave modes below the Schroeder crossover frequency.
 */
export function generateAutoCorrectionEqFilters(
  modes: StandingWaveMode[],
  schroederFreqHz: number
): AutoEqFilter[] {
  const modalCeiling = Math.max(schroederFreqHz * 1.15, 185);
  const candidates = modes
    .filter((m) => m.freqHz <= modalCeiling)
    .slice()
    .sort((a, b) => {
      const scoreA = a.excessDb + (a.type === 'axial' ? 1.8 : 0);
      const scoreB = b.excessDb + (b.type === 'axial' ? 1.8 : 0);
      return (
        scoreB - scoreA ||
        a.freqHz - b.freqHz ||
        b.nx - a.nx ||
        b.ny - a.ny ||
        b.nz - a.nz
      );
    });

  const pool =
    candidates.length >= 3
      ? candidates
      : modes
          .slice()
          .sort(
            (a, b) =>
              b.excessDb - a.excessDb ||
              a.freqHz - b.freqHz ||
              b.nx - a.nx ||
              b.ny - a.ny ||
              b.nz - a.nz
          );
  const selected: StandingWaveMode[] = [];

  for (const candidate of pool) {
    if (selected.length >= 5) break;
    const tooClose = selected.some(
      (existing) =>
        Math.abs(existing.freqHz - candidate.freqHz) /
          Math.min(existing.freqHz, candidate.freqHz) <
        0.14
    );
    if (!tooClose) {
      selected.push(candidate);
    }
  }

  // Guarantee minimum 3 filters even in extreme degenerate rooms
  if (selected.length < 3) {
    for (const candidate of pool) {
      if (selected.length >= 3) break;
      if (!selected.includes(candidate)) {
        selected.push(candidate);
      }
    }
  }

  selected.sort(
    (a, b) => a.freqHz - b.freqHz || b.nx - a.nx || b.ny - a.ny || b.nz - a.nz
  );

  return selected.map((mode, idx) => {
    const cutDb = -roundTo(clamp(mode.excessDb * 0.68, 2.0, 9.5), 1);
    const q = roundTo(
      clamp(
        (mode.type === 'axial' ? 6.4 : 5.2) +
          (mode.clustered ? -0.9 : 1.1) +
          (mode.excessDb > 9.5 ? 0.8 : 0),
        4.0,
        10.0
      ),
      2
    );

    return {
      id: `room-eq-${idx + 1}`,
      type: 'peaking',
      freqHz: mode.freqHz,
      gainDb: cutDb,
      q,
      targetModeLabel: `${mode.label} ${mode.axisLabel}`,
      targetModeType: mode.type
    };
  });
}

/**
 * Computes exact normalized Audio EQ Cookbook (Robert Bristow-Johnson) biquad filter coefficients.
 */
export function computeBiquadCoefficients(
  filter: { type: BiquadFilterType; freqHz: number; gainDb: number; q: number },
  sampleRateHz: number = 48000
): BiquadCoefficients {
  const fs = Math.max(8000, sampleRateHz);
  const f0 = clamp(filter.freqHz, 10, fs * 0.48);
  const q = clamp(filter.q, 0.15, 24);
  const gainDb = clamp(filter.gainDb, -24, 24);

  const aAmp = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * f0) / fs;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * q);

  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;

  if (filter.type === 'peaking') {
    b0 = 1 + alpha * aAmp;
    b1 = -2 * cosW0;
    b2 = 1 - alpha * aAmp;
    a0 = 1 + alpha / aAmp;
    a1 = -2 * cosW0;
    a2 = 1 - alpha / aAmp;
  } else if (filter.type === 'lowshelf') {
    const twoSqrtAAlpha = 2 * Math.sqrt(aAmp) * alpha;
    b0 = aAmp * (aAmp + 1 - (aAmp - 1) * cosW0 + twoSqrtAAlpha);
    b1 = 2 * aAmp * (aAmp - 1 - (aAmp + 1) * cosW0);
    b2 = aAmp * (aAmp + 1 - (aAmp - 1) * cosW0 - twoSqrtAAlpha);
    a0 = aAmp + 1 + (aAmp - 1) * cosW0 + twoSqrtAAlpha;
    a1 = -2 * (aAmp - 1 + (aAmp + 1) * cosW0);
    a2 = aAmp + 1 + (aAmp - 1) * cosW0 - twoSqrtAAlpha;
  } else {
    // highshelf
    const twoSqrtAAlpha = 2 * Math.sqrt(aAmp) * alpha;
    b0 = aAmp * (aAmp + 1 + (aAmp - 1) * cosW0 + twoSqrtAAlpha);
    b1 = -2 * aAmp * (aAmp - 1 + (aAmp + 1) * cosW0);
    b2 = aAmp * (aAmp + 1 + (aAmp - 1) * cosW0 - twoSqrtAAlpha);
    a0 = aAmp + 1 - (aAmp - 1) * cosW0 + twoSqrtAAlpha;
    a1 = 2 * (aAmp - 1 - (aAmp + 1) * cosW0);
    a2 = aAmp + 1 - (aAmp - 1) * cosW0 - twoSqrtAAlpha;
  }

  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0
  };
}

/**
 * Evaluates the cascaded complex frequency response (magnitude dB & phase deg)
 * of an array of IIR biquad filters across arbitrary frequencies.
 */
export function evaluateBiquadCascade(
  filters: ReadonlyArray<{ type: BiquadFilterType; freqHz: number; gainDb: number; q: number }>,
  frequenciesHz: readonly number[] = ISO_THIRD_OCTAVE_FREQS_HZ,
  sampleRateHz: number = 48000
): BiquadResponsePoint[] {
  const coeffs = filters.map((f) => computeBiquadCoefficients(f, sampleRateHz));

  return frequenciesHz.map((freqHz) => {
    const w = (2 * Math.PI * clamp(freqHz, 1, sampleRateHz * 0.495)) / sampleRateHz;
    const cosW = Math.cos(w);
    const sinW = Math.sin(w);
    const cos2W = Math.cos(2 * w);
    const sin2W = Math.sin(2 * w);

    let totalMagDb = 0;
    let totalPhaseRad = 0;

    for (const c of coeffs) {
      const numRe = c.b0 + c.b1 * cosW + c.b2 * cos2W;
      const numIm = -(c.b1 * sinW + c.b2 * sin2W);
      const denRe = 1 + c.a1 * cosW + c.a2 * cos2W;
      const denIm = -(c.a1 * sinW + c.a2 * sin2W);

      const numMagSq = numRe * numRe + numIm * numIm;
      const denMagSq = Math.max(1e-18, denRe * denRe + denIm * denIm);
      totalMagDb += 10 * Math.log10(Math.max(1e-18, numMagSq / denMagSq));

      const numPhase = Math.atan2(numIm, numRe);
      const denPhase = Math.atan2(denIm, denRe);
      totalPhaseRad += numPhase - denPhase;
    }

    // Wrap phase into [-180, 180]
    let phaseDeg = (totalPhaseRad * 180) / Math.PI;
    while (phaseDeg > 180) phaseDeg -= 360;
    while (phaseDeg < -180) phaseDeg += 360;

    return {
      freqHz,
      magnitudeDb: roundTo(totalMagDb, 3),
      phaseDeg: roundTo(phaseDeg, 2)
    };
  });
}

/**
 * Master Room Standing-Wave & Acoustic Treatment Analysis Pipeline.
 */
export function analyzeRoomAcoustics(rawInput: RoomAcousticsInput): RoomAcousticsAnalysis {
  const input = sanitizeRoomAcousticsInput(rawInput);
  const surfacePreset = ROOM_SURFACE_PRESETS[input.surfacePreset];

  const { volumeM3, surfaceAreaM2, bands } = computeSixBandRt60(
    input.dimensions,
    surfacePreset,
    input.treatment
  );

  const band125 = bands[0];
  const band250 = bands[1];
  const band500 = bands[2];
  const band1k = bands[3];

  const baselineMidRt60Sec = roundTo(
    (band500.baselineEyringSec + band1k.baselineEyringSec) / 2,
    3
  );
  const treatedMidRt60Sec = roundTo(
    (band500.treatedEyringSec + band1k.treatedEyringSec) / 2,
    3
  );
  const rt60ReductionPct = roundTo(
    baselineMidRt60Sec > 0
      ? Math.max(0, ((baselineMidRt60Sec - treatedMidRt60Sec) / baselineMidRt60Sec) * 100)
      : 0,
    1
  );

  const bandsInMasteringTarget = bands.filter((b) => b.inMasteringTarget).length;
  const baselineSchroederHz = computeSchroederFrequencyHz(baselineMidRt60Sec, volumeM3);
  const schroederFreqHz = computeSchroederFrequencyHz(treatedMidRt60Sec, volumeM3);
  const bolt = evaluateBoltAreaScore(input.dimensions);

  const modes = computeRoomStandingWaveModes(
    input.dimensions,
    band125.treatedAlpha,
    band250.treatedAlpha
  );

  const topModes = modes
    .slice()
    .sort(
      (a, b) =>
        b.excessDb - a.excessDb ||
        a.freqHz - b.freqHz ||
        b.nx - a.nx ||
        b.ny - a.ny ||
        b.nz - a.nz
    )
    .slice(0, 10);

  const autoEqFilters = generateAutoCorrectionEqFilters(modes, schroederFreqHz);

  return {
    dimensions: input.dimensions,
    surfacePreset,
    treatment: input.treatment,
    volumeM3,
    surfaceAreaM2,
    bands,
    baselineMidRt60Sec,
    treatedMidRt60Sec,
    rt60ReductionPct,
    bandsInMasteringTarget,
    baselineSchroederHz,
    schroederFreqHz,
    bolt,
    modes,
    topModes,
    autoEqFilters
  };
}

/**
 * Deterministically searches optimal treatment panel counts to align the room's
 * 6-band Eyring RT60 as closely as possible to the 0.35s mastering studio center.
 */
export function optimizeRoomTreatment(
  dimensions: RoomGeometryInput,
  surfacePresetId: RoomSurfacePresetId
): AcousticTreatmentInput {
  const preset = ROOM_SURFACE_PRESETS[surfacePresetId] ?? ROOM_SURFACE_PRESETS['timber-living-room'];
  const targetSec = 0.35;

  let best: AcousticTreatmentInput = { bassTraps: 0, broadbandAbsorbers: 0, qrdDiffusers: 0 };
  let bestCost = Number.POSITIVE_INFINITY;

  for (let bt = 0; bt <= 16; bt += 2) {
    for (let bb = 0; bb <= 24; bb += 2) {
      for (let qrd = 0; qrd <= 12; qrd += 2) {
        const candidate: AcousticTreatmentInput = {
          bassTraps: bt,
          broadbandAbsorbers: bb,
          qrdDiffusers: qrd
        };
        const { bands } = computeSixBandRt60(dimensions, preset, candidate);

        let cost = 0;
        for (const b of bands) {
          const err = b.treatedEyringSec - targetSec;
          const outOfBandPenalty = b.inMasteringTarget ? 0 : 0.6;
          cost += err * err * 12 + outOfBandPenalty;
        }
        // Slight preference for balanced diffusion & minimal excess panel clutter
        cost += (bt + bb + qrd) * 0.008;
        if (qrd >= 2 && qrd <= 6) cost -= 0.02;

        if (cost < bestCost) {
          bestCost = cost;
          best = candidate;
        }
      }
    }
  }

  return best;
}

/**
 * Projects the narrow-Q Auto-Correction room-mode filters onto Aether's 5-band live
 * Web Audio parametric studio EQ so users can audition the correction immediately.
 */
export function mapAutoEqToFiveBandStudioEq(
  autoEqFilters: ReadonlyArray<AutoEqFilter>,
  baseBands: ReadonlyArray<EqBandConfig>
): EqBandConfig[] {
  const evaluated = evaluateBiquadCascade(
    autoEqFilters,
    baseBands.map((b) => b.freqHz),
    48000
  );

  return baseBands.map((band, idx) => {
    const projectedGain = evaluated[idx]?.magnitudeDb ?? 0;
    // Also capture nearby sub-bass / warmth modal energy so low-band sliders respond perceptibly
    let proximityCut = 0;
    for (const f of autoEqFilters) {
      const octaves = Math.abs(Math.log2(f.freqHz / Math.max(1, band.freqHz)));
      if (octaves < 0.85) {
        proximityCut += f.gainDb * Math.exp(-octaves * octaves * 3.2) * 0.65;
      }
    }
    const combined = Math.abs(projectedGain) > Math.abs(proximityCut) ? projectedGain : proximityCut;
    return {
      ...band,
      gainDb: roundTo(clamp(combined, -12, 12), 1)
    };
  });
}
