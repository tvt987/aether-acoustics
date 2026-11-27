import {
  computeParametricEqCurve,
  type EqBandConfig,
  type ListenerPosition,
  type RoomMaterialId
} from './acoustics';
import type { DspProfileId } from './audioEngine';

export const SPEED_OF_SOUND_MS = 343;

export type SurfaceMaterialId =
  | 'raw-concrete'
  | 'walnut-slats'
  | 'velvet-drapes'
  | 'broadband-traps'
  | 'glass-loft';

export type Rt60BandKey = '125Hz' | '500Hz' | '1kHz' | '4kHz';

export interface RoomDimensionsM {
  /** Room depth front-to-back in meters (3.5m -> 12.0m) */
  length: number;
  /** Room width left-to-right in meters (3.0m -> 9.0m) */
  width: number;
  /** Ceiling height in meters (2.4m -> 5.0m) */
  height: number;
}

export interface SurfaceMaterialSpec {
  id: SurfaceMaterialId;
  nameEn: string;
  nameVi: string;
  descEn: string;
  descVi: string;
  /** Multi-band acoustic absorption coefficients alpha (0..1) */
  absorption: Record<Rt60BandKey, number>;
  /** Maps to legacy RoomMaterialId for Web Audio ConvolverNode IR synthesis */
  legacyRoomId: RoomMaterialId;
  accentHex: string;
}

export interface AxialRoomMode {
  axis: 'length' | 'width' | 'height';
  harmonic: 1 | 2 | 3;
  label: string;
  freqHz: number;
  severity: 'primary' | 'secondary' | 'tertiary';
}

export interface MultiBandRt60 {
  band: Rt60BandKey;
  freqHz: number;
  eyringSec: number;
  sabineSec: number;
  effectiveAlpha: number;
  inTargetZone: boolean;
}

export interface AcousticTreatmentKit {
  id: string;
  tier: 'reference-locked' | 'precision-tune' | 'architectural-overhaul';
  nameEn: string;
  nameVi: string;
  summaryEn: string;
  summaryVi: string;
  bassTrapsCount: number;
  walnutSlatPanelsCount: number;
  broadbandCloudsCount: number;
  predictedRt60MidSec: number;
  estimatedPriceUsd: number;
}

export interface RoomAcousticSimulation {
  dimensions: RoomDimensionsM;
  volumeM3: number;
  surfaceAreaM2: number;
  material: SurfaceMaterialSpec;
  bands: MultiBandRt60[];
  rt60AverageSec: number;
  rt60MidSec: number;
  schroederFreqHz: number;
  axialModes: AxialRoomMode[];
  modalClusteringWarning: boolean;
  treatmentKit: AcousticTreatmentKit;
}

export interface SpatialRadarConfig {
  listenerNorm: ListenerPosition;
  speakerToeInDeg: number; // 0 -> 25 deg
  speakerSeparationM: number; // 1.8 -> 4.5 m
  room: RoomDimensionsM;
  surfaceMaterialId: SurfaceMaterialId;
}

export interface SpatialRadarMetrics {
  listenerNorm: ListenerPosition;
  listenerPosM: { x: number; y: number };
  leftSpeakerM: { x: number; y: number };
  rightSpeakerM: { x: number; y: number };
  leftSpeakerNorm: { x: number; y: number };
  rightSpeakerNorm: { x: number; y: number };
  effectiveSeparationM: number;
  speakerToeInDeg: number;
  idealToeInDeg: number;
  toeInErrorDeg: number;
  leftDistM: number;
  rightDistM: number;
  centerDistM: number;
  pathDeltaM: number;
  /** Signed Interaural / Stereo Arrival Time Difference in microseconds (- = L lead, + = R lead) */
  itdUs: number;
  /** Absolute ITD magnitude in microseconds */
  absItdUs: number;
  /** Stereo imaging coherence score 0..100% */
  imagingCoherencePct: number;
  /** Phantom center stability score 0..100% */
  phantomCenterPct: number;
  /** Normalized stereo pan fallback (-0.95..+0.95) */
  stereoPan: number;
  /** True when listener is locked in optimal binaural focal sweet spot */
  sweetSpotLocked: boolean;
  /** Right-handed 3D coordinates for Web Audio PannerNode (HRTF) */
  hrtfSourcePos: { x: number; y: number; z: number };
  /** Listener ear azimuth angle relative to centerline in degrees */
  azimuthDeg: number;
  /** Equilateral triangle depth-to-separation ratio (ideal ~ 0.866) */
  triangleRatio: number;
}

export interface FrequencyResponsePoint {
  freqHz: number;
  rawRoomDb: number;
  dspCorrectedDb: number;
  phaseDeg: number;
}

export interface FrequencyResponseAnalysis {
  points: FrequencyResponsePoint[];
  rawDeviationDb: number;
  correctedDeviationDb: number;
  phaseCoherencePct: number;
}

export interface ThdPowerPoint {
  watts: number;
  thdPct: number;
  sinadDb: number;
}

export interface AmplifierTelemetry {
  watts: number;
  thdPct: number;
  sinadDb: number;
  splAtSeatDb: number;
  headroomDb: number;
  harmonicsDbc: {
    h2: number;
    h3: number;
    h4: number;
    h5: number;
  };
}

export const DEFAULT_ROOM_DIMENSIONS: RoomDimensionsM = {
  length: 6.2,
  width: 5.0,
  height: 3.0
};

export const ROOM_DIMENSION_LIMITS = {
  length: { min: 3.5, max: 12.0, step: 0.1 },
  width: { min: 3.0, max: 9.0, step: 0.1 },
  height: { min: 2.4, max: 5.0, step: 0.1 }
} as const;

export const SPEAKER_TOE_IN_LIMITS = { min: 0, max: 25, step: 1 } as const;
export const SPEAKER_SEPARATION_LIMITS = { min: 1.8, max: 4.5, step: 0.1 } as const;
export const AMP_WATTAGE_LIMITS = { min: 1, max: 250, step: 1 } as const;

export const SURFACE_MATERIALS: Record<SurfaceMaterialId, SurfaceMaterialSpec> = {
  'raw-concrete': {
    id: 'raw-concrete',
    nameEn: 'Raw Concrete',
    nameVi: 'Bê Tông Kiến Trúc Thô',
    descEn: 'Exposed architectural poured concrete with high standing-wave reflectivity and long modal tails.',
    descVi: 'Tường bê tông trần nguyên bản với phản xạ sóng đứng cao và đuôi âm vang kéo dài.',
    absorption: {
      '125Hz': 0.02,
      '500Hz': 0.04,
      '1kHz': 0.06,
      '4kHz': 0.08
    },
    legacyRoomId: 'concrete',
    accentHex: '#94A3B8'
  },
  'walnut-slats': {
    id: 'walnut-slats',
    nameEn: 'Walnut Acoustic Slats',
    nameVi: 'Nan Gỗ Óc Chó Tán Âm',
    descEn: 'Precision-milled American walnut slats over recycled acoustic felt for warm, linear midrange diffusion.',
    descVi: 'Hệ nan gỗ óc chó Mỹ CNC trên lớp nỉ tiêu âm tạo độ khuếch tán dải trung ấm áp và cân bằng.',
    absorption: {
      '125Hz': 0.24,
      '500Hz': 0.56,
      '1kHz': 0.64,
      '4kHz': 0.52
    },
    legacyRoomId: 'cedar',
    accentHex: '#C8A97E'
  },
  'velvet-drapes': {
    id: 'velvet-drapes',
    nameEn: 'Plush Velvet Drapes',
    nameVi: 'Rèm Nhung Tiêu Âm',
    descEn: 'Heavyweight 650gsm pleated theater velvet taming flutter echo and upper-harmonic glare.',
    descVi: 'Rèm nhung rạp hát xếp ly 650gsm triệt tiêu dội âm và làm mượt hoàn toàn dải cao chói gắt.',
    absorption: {
      '125Hz': 0.16,
      '500Hz': 0.48,
      '1kHz': 0.68,
      '4kHz': 0.76
    },
    legacyRoomId: 'cedar',
    accentHex: '#A855F7'
  },
  'broadband-traps': {
    id: 'broadband-traps',
    nameEn: 'Studio Broadband Traps',
    nameVi: 'Bẫy Âm Băng Rộng Studio',
    descEn: 'Deep mineral-wool corner bass traps and tuned membrane absorbers for mastering-grade neutrality.',
    descVi: 'Hệ bẫy trầm góc phòng và tấm hấp thụ băng rộng mật độ cao đạt chuẩn phòng thu mastering.',
    absorption: {
      '125Hz': 0.62,
      '500Hz': 0.84,
      '1kHz': 0.88,
      '4kHz': 0.82
    },
    legacyRoomId: 'anechoic',
    accentHex: '#E04E2B'
  },
  'glass-loft': {
    id: 'glass-loft',
    nameEn: 'Glass Loft',
    nameVi: 'Loft Kính Toàn Cảnh',
    descEn: 'Floor-to-ceiling architectural glazing passing sub-bass while creating crisp upper-band reflections.',
    descVi: 'Vách kính cường lực kịch trần thoát trầm nhẹ nhưng phản xạ sắc nét ở dải trung và cao.',
    absorption: {
      '125Hz': 0.18,
      '500Hz': 0.08,
      '1kHz': 0.05,
      '4kHz': 0.04
    },
    legacyRoomId: 'glass',
    accentHex: '#38BDF8'
  }
};

export const SURFACE_MATERIAL_LIST: SurfaceMaterialSpec[] = [
  SURFACE_MATERIALS['raw-concrete'],
  SURFACE_MATERIALS['walnut-slats'],
  SURFACE_MATERIALS['velvet-drapes'],
  SURFACE_MATERIALS['broadband-traps'],
  SURFACE_MATERIALS['glass-loft']
];

const BASELINE_FLOOR_CEILING_ALPHA: Record<Rt60BandKey, number> = {
  '125Hz': 0.1,
  '500Hz': 0.14,
  '1kHz': 0.16,
  '4kHz': 0.18
};

const RT60_BAND_FREQS: Record<Rt60BandKey, number> = {
  '125Hz': 125,
  '500Hz': 500,
  '1kHz': 1000,
  '4kHz': 4000
};

export function clampRoomDimensions(dim: RoomDimensionsM): RoomDimensionsM {
  const safe = (v: number, min: number, max: number, fallback: number) => {
    if (!Number.isFinite(v)) return fallback;
    return Math.round(Math.max(min, Math.min(max, v)) * 10) / 10;
  };
  return {
    length: safe(dim.length, ROOM_DIMENSION_LIMITS.length.min, ROOM_DIMENSION_LIMITS.length.max, DEFAULT_ROOM_DIMENSIONS.length),
    width: safe(dim.width, ROOM_DIMENSION_LIMITS.width.min, ROOM_DIMENSION_LIMITS.width.max, DEFAULT_ROOM_DIMENSIONS.width),
    height: safe(dim.height, ROOM_DIMENSION_LIMITS.height.min, ROOM_DIMENSION_LIMITS.height.max, DEFAULT_ROOM_DIMENSIONS.height)
  };
}

export function clampToeInDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 12;
  return Math.round(Math.max(SPEAKER_TOE_IN_LIMITS.min, Math.min(SPEAKER_TOE_IN_LIMITS.max, deg)));
}

export function clampSpeakerSeparationM(sepM: number): number {
  if (!Number.isFinite(sepM)) return 2.6;
  return (
    Math.round(
      Math.max(SPEAKER_SEPARATION_LIMITS.min, Math.min(SPEAKER_SEPARATION_LIMITS.max, sepM)) * 10
    ) / 10
  );
}

/**
 * Computes Sabine & Eyring RT60 decay times across 125Hz / 500Hz / 1kHz / 4kHz,
 * axial standing-wave modes (1st-3rd order), Schroeder crossover frequency,
 * and a dynamically sized recommended acoustic treatment kit.
 */
export function simulateRoomAcoustics(
  rawDim: RoomDimensionsM,
  materialId: SurfaceMaterialId
): RoomAcousticSimulation {
  const dimensions = clampRoomDimensions(rawDim);
  const material = SURFACE_MATERIALS[materialId] ?? SURFACE_MATERIALS['walnut-slats'];

  const { length, width, height } = dimensions;
  const volumeM3 = Math.round(length * width * height * 10) / 10;
  const wallArea = 2 * (length + width) * height;
  const floorCeilingArea = 2 * length * width;
  const surfaceAreaM2 = Math.round((wallArea + floorCeilingArea) * 10) / 10;

  const wallRatio = wallArea / Math.max(1, surfaceAreaM2);
  const fcRatio = floorCeilingArea / Math.max(1, surfaceAreaM2);

  const bandKeys: Rt60BandKey[] = ['125Hz', '500Hz', '1kHz', '4kHz'];
  const bands: MultiBandRt60[] = bandKeys.map((band) => {
    const rawAlpha =
      wallRatio * material.absorption[band] + fcRatio * BASELINE_FLOOR_CEILING_ALPHA[band];
    const effectiveAlpha = Math.max(0.03, Math.min(0.95, rawAlpha));

    const sabineRaw = (0.161 * volumeM3) / Math.max(0.5, surfaceAreaM2 * effectiveAlpha);
    const eyringRaw =
      (0.161 * volumeM3) / Math.max(0.5, -surfaceAreaM2 * Math.log(1 - effectiveAlpha));

    const sabineSec = Math.round(Math.max(0.08, sabineRaw) * 100) / 100;
    const eyringSec = Math.round(Math.max(0.07, eyringRaw) * 100) / 100;

    return {
      band,
      freqHz: RT60_BAND_FREQS[band],
      eyringSec,
      sabineSec,
      effectiveAlpha: Math.round(effectiveAlpha * 1000) / 1000,
      inTargetZone: eyringSec >= 0.25 && eyringSec <= 0.58
    };
  });

  const rt60AverageSec =
    Math.round((bands.reduce((acc, b) => acc + b.eyringSec, 0) / bands.length) * 100) / 100;
  const rt60MidSec = Math.round(((bands[1].eyringSec + bands[2].eyringSec) / 2) * 100) / 100;

  // Schroeder frequency f_s = 2000 * sqrt(RT60 / V)
  const schroederFreqHz = Math.round(2000 * Math.sqrt(Math.max(0.08, rt60MidSec) / Math.max(1, volumeM3)));

  // Axial standing-wave modes: f(n) = (n * c) / (2 * D)
  const axialModes: AxialRoomMode[] = [];
  const axes: Array<{ axis: 'length' | 'width' | 'height'; code: string; dim: number }> = [
    { axis: 'length', code: 'L', dim: length },
    { axis: 'width', code: 'W', dim: width },
    { axis: 'height', code: 'H', dim: height }
  ];

  for (const ax of axes) {
    ([1, 2, 3] as const).forEach((n) => {
      const freqHz = Math.round(((n * SPEED_OF_SOUND_MS) / (2 * ax.dim)) * 10) / 10;
      axialModes.push({
        axis: ax.axis,
        harmonic: n,
        label: `${ax.code}${n}`,
        freqHz,
        severity: n === 1 ? 'primary' : n === 2 ? 'secondary' : 'tertiary'
      });
    });
  }
  axialModes.sort((a, b) => a.freqHz - b.freqHz);

  // Detect modal clustering across distinct axes (within 5% frequency overlap below 200Hz)
  let modalClusteringWarning = false;
  const lowModes = axialModes.filter((m) => m.freqHz <= 200);
  for (let i = 0; i < lowModes.length; i++) {
    for (let j = i + 1; j < lowModes.length; j++) {
      if (lowModes[i].axis === lowModes[j].axis) continue;
      const ratio = Math.abs(lowModes[j].freqHz - lowModes[i].freqHz) / Math.max(1, lowModes[i].freqHz);
      if (ratio <= 0.05) {
        modalClusteringWarning = true;
        break;
      }
    }
    if (modalClusteringWarning) break;
  }

  const treatmentKit = recommendAcousticTreatmentKit({
    volumeM3,
    rt60LowSec: bands[0].eyringSec,
    rt60MidSec,
    materialId,
    modalClusteringWarning
  });

  return {
    dimensions,
    volumeM3,
    surfaceAreaM2,
    material,
    bands,
    rt60AverageSec,
    rt60MidSec,
    schroederFreqHz,
    axialModes,
    modalClusteringWarning,
    treatmentKit
  };
}

function recommendAcousticTreatmentKit(params: {
  volumeM3: number;
  rt60LowSec: number;
  rt60MidSec: number;
  materialId: SurfaceMaterialId;
  modalClusteringWarning: boolean;
}): AcousticTreatmentKit {
  const { volumeM3, rt60LowSec, rt60MidSec, materialId, modalClusteringWarning } = params;

  if (materialId === 'broadband-traps' || (rt60MidSec <= 0.48 && rt60LowSec <= 0.72)) {
    return {
      id: 'kit-reference-trim',
      tier: 'reference-locked',
      nameEn: 'Aether Reference Micro-Diffusion Trim',
      nameVi: 'Bộ Tinh Chỉnh Khuếch Tán Vi Mô Aether',
      summaryEn:
        'Room decay sits squarely in audiophile mastering tolerance. Only first-reflection walnut trim & DSP phase alignment recommended.',
      summaryVi:
        'Độ vang phòng đạt chuẩn phòng thu mastering. Chỉ cần bổ sung nan gỗ phản xạ sớm và cân chỉnh pha DSP.',
      bassTrapsCount: modalClusteringWarning ? 2 : 0,
      walnutSlatPanelsCount: 4,
      broadbandCloudsCount: 1,
      predictedRt60MidSec: Math.max(0.24, Math.round(rt60MidSec * 0.92 * 100) / 100),
      estimatedPriceUsd: 490
    };
  }

  if (rt60MidSec <= 0.95) {
    const bassTraps = Math.max(4, Math.min(8, Math.round(volumeM3 / 24) * 2));
    const slats = Math.max(6, Math.min(14, Math.round(volumeM3 / 12)));
    return {
      id: 'kit-atelier-balance',
      tier: 'precision-tune',
      nameEn: 'Atelier Studio Balance Kit (Series 03)',
      nameVi: 'Bộ Cân Bằng Âm Học Atelier (Series 03)',
      summaryEn:
        'Tames low-end modal overhang and balances upper-mid flutter echoes while preserving lively concert hall dimensionality.',
      summaryVi:
        'Kiểm soát cộng hưởng trầm và triệt dội âm dải trung-cao nhưng vẫn giữ không gian âm nhạc sống động tự nhiên.',
      bassTrapsCount: bassTraps,
      walnutSlatPanelsCount: slats,
      broadbandCloudsCount: 2,
      predictedRt60MidSec: Math.max(0.32, Math.round(rt60MidSec * 0.58 * 100) / 100),
      estimatedPriceUsd: 1180
    };
  }

  const bassTraps = Math.max(6, Math.min(12, Math.round(volumeM3 / 18) * 2));
  const slats = Math.max(10, Math.min(20, Math.round(volumeM3 / 9)));
  const clouds = Math.max(3, Math.min(6, Math.round(volumeM3 / 36)));

  return {
    id: 'kit-architectural-master',
    tier: 'architectural-overhaul',
    nameEn: 'Architectural Monolith Mastering Suite',
    nameVi: 'Hệ Tiêu Tán Âm Kiến Trúc Mastering Toàn Diện',
    summaryEn:
      'High-reflectivity loft detected. Combines deep corner Helmholtz bass traps, acoustic walnut arrays, and suspended ceiling clouds.',
    summaryVi:
      'Phát hiện không gian phản xạ mạnh. Kết hợp bẫy trầm góc Helmholtz, mảng nan gỗ óc chó và mây tiêu âm treo trần.',
    bassTrapsCount: bassTraps,
    walnutSlatPanelsCount: slats,
    broadbandCloudsCount: clouds,
    predictedRt60MidSec: Math.max(0.38, Math.round(Math.min(0.52, rt60MidSec * 0.34) * 100) / 100),
    estimatedPriceUsd: 2290
  };
}

/**
 * Computes Binaural 3D Spatial Soundstage Radar metrics:
 * L/R path geometry, ITD in microseconds, optimal toe-in alignment,
 * stereo imaging coherence, phantom center stability, and 3D HRTF PannerNode vector.
 */
export function computeSpatialRadarMetrics(config: SpatialRadarConfig): SpatialRadarMetrics {
  const room = clampRoomDimensions(config.room);
  const toeInDeg = clampToeInDeg(config.speakerToeInDeg);
  const requestedSep = clampSpeakerSeparationM(config.speakerSeparationM);

  // Keep physical speaker spread inside the room side walls with 0.35m minimum clearance
  const maxFitSep = Math.max(SPEAKER_SEPARATION_LIMITS.min, Math.round((room.width - 0.7) * 10) / 10);
  const effectiveSeparationM = Math.min(requestedSep, maxFitSep);

  const listenerNorm: ListenerPosition = {
    x: Math.max(0.1, Math.min(0.9, Number.isFinite(config.listenerNorm.x) ? config.listenerNorm.x : 0.5)),
    y: Math.max(0.24, Math.min(0.9, Number.isFinite(config.listenerNorm.y) ? config.listenerNorm.y : 0.62))
  };

  const frontWallOffsetM = Math.min(0.95, Math.max(0.55, room.length * 0.14));
  const centerX = room.width * 0.5;
  const halfSep = effectiveSeparationM * 0.5;

  const leftSpeakerM = { x: centerX - halfSep, y: frontWallOffsetM };
  const rightSpeakerM = { x: centerX + halfSep, y: frontWallOffsetM };
  const leftSpeakerNorm = {
    x: leftSpeakerM.x / room.width,
    y: leftSpeakerM.y / room.length
  };
  const rightSpeakerNorm = {
    x: rightSpeakerM.x / room.width,
    y: rightSpeakerM.y / room.length
  };

  const listenerPosM = {
    x: listenerNorm.x * room.width,
    y: listenerNorm.y * room.length
  };

  const leftDistM = Math.hypot(listenerPosM.x - leftSpeakerM.x, listenerPosM.y - leftSpeakerM.y);
  const rightDistM = Math.hypot(listenerPosM.x - rightSpeakerM.x, listenerPosM.y - rightSpeakerM.y);
  const listeningDepthM = Math.max(0.4, listenerPosM.y - frontWallOffsetM);
  const centerDistM = Math.hypot(listenerPosM.x - centerX, listeningDepthM);
  const pathDeltaM = Math.abs(leftDistM - rightDistM);

  // Signed arrival time difference in microseconds: negative => Left arrives earlier, positive => Right arrives earlier
  const signedDeltaM = leftDistM - rightDistM;
  const itdUs = Math.round((signedDeltaM / SPEED_OF_SOUND_MS) * 1_000_000);
  const absItdUs = Math.abs(itdUs);

  // Ideal toe-in angle pointing directly toward center axis at current listening depth (clamped 0..35)
  const rawIdealToeIn = (Math.atan2(halfSep, listeningDepthM) * 180) / Math.PI;
  const idealToeInDeg = Math.round(Math.min(35, Math.max(4, rawIdealToeIn)) * 10) / 10;
  // Sweet spot audiophile preference: aiming slightly behind head (-3° to 0° off direct axis)
  const targetToeIn = Math.min(25, Math.max(0, idealToeInDeg * 0.72));
  const toeInErrorDeg = Math.round(Math.abs(toeInDeg - targetToeIn) * 10) / 10;

  // Triangle geometry ratio: equilateral triangle has depth/separation = sqrt(3)/2 ≈ 0.866
  const triangleRatio = Math.round((listeningDepthM / Math.max(0.5, effectiveSeparationM)) * 100) / 100;
  const trianglePenalty = Math.min(24, Math.abs(triangleRatio - 0.866) * 26);

  // Surface reflectivity penalty
  const mat = SURFACE_MATERIALS[config.surfaceMaterialId] ?? SURFACE_MATERIALS['walnut-slats'];
  const avgAlpha = (mat.absorption['500Hz'] + mat.absorption['1kHz'] + mat.absorption['4kHz']) / 3;
  const reflectionPenalty = (1 - avgAlpha) * 14;

  // Off-axis Haas / ITD penalty
  const itdPenalty = Math.min(44, (absItdUs / 900) * 44);
  const toeInPenalty = Math.min(18, toeInErrorDeg * 0.95);

  const imagingCoherencePct = Math.max(
    18,
    Math.min(99, Math.round(100 - itdPenalty - trianglePenalty * 0.7 - toeInPenalty - reflectionPenalty * 0.75))
  );

  // Phantom center collapses sharply beyond the Haas precedence window (~600us)
  const haasCollapse = Math.min(62, Math.pow(absItdUs / 650, 1.15) * 46);
  const phantomToePenalty = Math.min(18, toeInErrorDeg * 1.1);
  const phantomCenterPct = Math.max(
    14,
    Math.min(99, Math.round(100 - haasCollapse - phantomToePenalty - reflectionPenalty * 0.45))
  );

  // Azimuth angle of soundstage center relative to listener forward axis
  const lateralOffsetM = listenerPosM.x - centerX;
  const azimuthRad = Math.atan2(lateralOffsetM, listeningDepthM);
  const azimuthDeg = Math.round(((azimuthRad * 180) / Math.PI) * 10) / 10;

  // Stereo panner fallback (-0.95..+0.95)
  const panRaw = (lateralOffsetM / Math.max(1.2, room.width * 0.42)) * 0.95;
  const stereoPan = Math.max(-0.95, Math.min(0.95, Math.round(panRaw * 100) / 100));

  // Web Audio PannerNode (HRTF) 3D soundstage source position relative to listener at origin (0,0,0) facing -Z
  // Moving listener right shifts apparent soundstage left (-X); toe-in tightens Z focus
  const hrtfX = Math.round(-lateralOffsetM * 1.15 * 100) / 100;
  const hrtfY = Math.round(((toeInDeg - 12) / 25) * 0.28 * 100) / 100;
  const hrtfZ = Math.round(-Math.max(0.8, Math.min(5.5, listeningDepthM * 0.75)) * 100) / 100;

  const sweetSpotLocked =
    imagingCoherencePct >= 82 && phantomCenterPct >= 82 && absItdUs <= 220;

  return {
    listenerNorm,
    listenerPosM: {
      x: Math.round(listenerPosM.x * 100) / 100,
      y: Math.round(listenerPosM.y * 100) / 100
    },
    leftSpeakerM: {
      x: Math.round(leftSpeakerM.x * 100) / 100,
      y: Math.round(leftSpeakerM.y * 100) / 100
    },
    rightSpeakerM: {
      x: Math.round(rightSpeakerM.x * 100) / 100,
      y: Math.round(rightSpeakerM.y * 100) / 100
    },
    leftSpeakerNorm,
    rightSpeakerNorm,
    effectiveSeparationM,
    speakerToeInDeg: toeInDeg,
    idealToeInDeg,
    toeInErrorDeg,
    leftDistM: Math.round(leftDistM * 100) / 100,
    rightDistM: Math.round(rightDistM * 100) / 100,
    centerDistM: Math.round(centerDistM * 100) / 100,
    pathDeltaM: Math.round(pathDeltaM * 100) / 100,
    itdUs,
    absItdUs,
    imagingCoherencePct,
    phantomCenterPct,
    stereoPan,
    sweetSpotLocked,
    hrtfSourcePos: { x: hrtfX, y: hrtfY, z: hrtfZ },
    azimuthDeg,
    triangleRatio
  };
}

/**
 * Generates 20Hz -> 20kHz logarithmic Frequency Response curves:
 * - Raw Room (boundary gain + axial room modal peaks/nulls + surface HF roll/brightening)
 * - DSP Room-Corrected (Aether 32-bit FIR flattening + active 5-band Parametric EQ)
 * - Phase Coherence deviation in degrees
 */
export function computeFrequencyResponseSeries(params: {
  roomSim: RoomAcousticSimulation;
  eqBands: EqBandConfig[];
  radarMetrics: SpatialRadarMetrics;
  pointCount?: number;
}): FrequencyResponseAnalysis {
  const count = Math.max(24, Math.min(128, params.pointCount ?? 72));
  const logMin = Math.log10(20);
  const logMax = Math.log10(20000);
  const freqs: number[] = [];
  for (let i = 0; i < count; i++) {
    freqs.push(Math.pow(10, logMin + (i / (count - 1)) * (logMax - logMin)));
  }

  const eqCurve = computeParametricEqCurve(params.eqBands, freqs);
  const mat = params.roomSim.material;
  const lowReflectivity = 1 - mat.absorption['125Hz'];
  const highReflectivity = 1 - mat.absorption['4kHz'];
  const primaryModes = params.roomSim.axialModes.filter((m) => m.harmonic <= 2);
  const offAxisFactor = (100 - params.radarMetrics.imagingCoherencePct) / 100;

  const points: FrequencyResponsePoint[] = freqs.map((freqHz, idx) => {
    // Sub-bass natural acoustic roll-off below 26Hz + room boundary loading 40..130Hz
    const subRoll = freqHz < 26 ? -18 * Math.log10(26 / freqHz) : 0;
    const boundaryGain =
      freqHz < 140 ? lowReflectivity * 3.8 * Math.exp(-Math.pow((freqHz - 58) / 48, 2)) : 0;

    // Standing-wave modal peaks & adjacent phase-cancellation nulls
    let modalSum = 0;
    for (const mode of primaryModes) {
      const bw = mode.freqHz * 0.11;
      const peakGain = (mode.harmonic === 1 ? 5.6 : 2.9) * lowReflectivity;
      const dist = (freqHz - mode.freqHz) / bw;
      modalSum += peakGain * Math.exp(-dist * dist);
      // SBIR / adjacent modal dip slightly above fundamental
      const dipDist = (freqHz - mode.freqHz * 1.24) / (bw * 1.15);
      modalSum -= peakGain * 0.58 * Math.exp(-dipDist * dipDist);
    }

    // Mid-high comb filtering from off-axis seating & wall reflectivity
    const combRipple =
      freqHz > 400
        ? Math.sin(Math.log10(freqHz) * 19.5) * (0.65 + offAxisFactor * 2.4) * highReflectivity
        : 0;

    // High-frequency tilt based on surface material (glass bright, velvet damped)
    const hfTilt =
      freqHz > 2500
        ? ((highReflectivity - 0.5) * 3.4 - offAxisFactor * 1.8) *
          Math.min(1, Math.log10(freqHz / 2500) / Math.log10(8))
        : 0;

    const rawRoomDb =
      Math.round(Math.max(-14, Math.min(14, subRoll + boundaryGain + modalSum + combRipple + hfTilt)) * 100) /
      100;

    // Aether 32-bit FIR Room Correction suppresses ~88% of room anomalies, then adds user Parametric EQ
    const residualRoomError = (boundaryGain + modalSum + combRipple + hfTilt) * 0.11 + subRoll * 0.4;
    const dspCorrectedDb =
      Math.round(Math.max(-14, Math.min(14, residualRoomError + (eqCurve[idx] ?? 0))) * 100) / 100;

    // Phase deviation in degrees (linear-phase FIR holds within +-12 deg except sub-30Hz & off-axis HF)
    const phaseDeg =
      Math.round(
        (Math.sin(Math.log10(freqHz) * 6.2) * (4.5 + offAxisFactor * 18) +
          (freqHz < 35 ? ((35 - freqHz) / 15) * 14 : 0) +
          (eqCurve[idx] ?? 0) * 1.1) *
          10
      ) / 10;

    return {
      freqHz: Math.round(freqHz * 10) / 10,
      rawRoomDb,
      dspCorrectedDb,
      phaseDeg
    };
  });

  // Flatness deviation across primary passband 35Hz..18kHz
  const passband = points.filter((p) => p.freqHz >= 35 && p.freqHz <= 18000);
  const rawMax = Math.max(...passband.map((p) => p.rawRoomDb));
  const rawMin = Math.min(...passband.map((p) => p.rawRoomDb));
  const corrMax = Math.max(...passband.map((p) => p.dspCorrectedDb));
  const corrMin = Math.min(...passband.map((p) => p.dspCorrectedDb));

  const avgPhaseErr =
    passband.reduce((sum, p) => sum + Math.abs(p.phaseDeg), 0) / Math.max(1, passband.length);
  const phaseCoherencePct = Math.max(60, Math.min(99, Math.round(100 - avgPhaseErr * 1.1)));

  return {
    points,
    rawDeviationDb: Math.round(((rawMax - rawMin) / 2) * 10) / 10,
    correctedDeviationDb: Math.round(((corrMax - corrMin) / 2) * 10) / 10,
    phaseCoherencePct
  };
}

/**
 * Evaluates Aether Class-D GaN Amplifier THD+N (%) & harmonic structure across 1W -> 250W.
 * Flagship reference specification: 0.0018% THD+N at 50W nominal studio output (Flat mode).
 */
export function evaluateAmplifierTelemetryAtWattage(
  rawWatts: number,
  dspProfile: DspProfileId,
  centerDistM = 2.6
): AmplifierTelemetry {
  const watts = Math.max(
    AMP_WATTAGE_LIMITS.min,
    Math.min(AMP_WATTAGE_LIMITS.max, Number.isFinite(rawWatts) ? Math.round(rawWatts) : 50)
  );

  // Noise-floor term dominates at low wattage; thermal/clipping knee rises gently above 150W
  // Calibrated so Flat mode at 50W yields exact 0.0018% THD+N
  const noiseFloorTerm = 0.0024 / Math.pow(watts, 0.45);
  const baselineFloor = 0.001387;
  const highPowerKnee = watts > 120 ? Math.pow((watts - 120) / 130, 2.35) * 0.0052 : 0;
  const profileOffset = dspProfile === 'warm' ? 0.0024 : dspProfile === 'spatial' ? 0.0002 : 0;

  const thdPct =
    Math.round((baselineFloor + noiseFloorTerm + highPowerKnee + profileOffset) * 10000) / 10000;
  const sinadDb = Math.round((-20 * Math.log10(Math.max(1e-7, thdPct / 100))) * 10) / 10;

  // 89 dB/1W/1m driver sensitivity, dual monolith stereo (+3 dB), inverse-square distance drop
  const safeDist = Math.max(0.8, centerDistM);
  const splAtSeatDb =
    Math.round((89 + 3 + 10 * Math.log10(watts) - 20 * Math.log10(safeDist)) * 10) / 10;
  const headroomDb = Math.round((10 * Math.log10(250 / watts)) * 10) / 10;

  // Individual harmonic levels in dBc (negative dB relative to fundamental)
  const warmH2Lift = dspProfile === 'warm' ? 14 : 0;
  const loadStress = watts > 140 ? ((watts - 140) / 110) * 8 : 0;
  const harmonicsDbc = {
    h2: Math.round((-102 + warmH2Lift + loadStress * 0.5) * 10) / 10,
    h3: Math.round((-106 + loadStress * 1.1) * 10) / 10,
    h4: Math.round((-114 + loadStress * 0.6) * 10) / 10,
    h5: Math.round((-118 + loadStress * 0.9) * 10) / 10
  };

  return {
    watts,
    thdPct,
    sinadDb,
    splAtSeatDb,
    headroomDb,
    harmonicsDbc
  };
}

export const THD_SAMPLE_WATTS: number[] = [1, 2, 5, 10, 20, 35, 50, 75, 100, 140, 180, 220, 250];

export function computeThdCurveSeries(dspProfile: DspProfileId): ThdPowerPoint[] {
  return THD_SAMPLE_WATTS.map((w) => {
    const tel = evaluateAmplifierTelemetryAtWattage(w, dspProfile);
    return {
      watts: tel.watts,
      thdPct: tel.thdPct,
      sinadDb: tel.sinadDb
    };
  });
}
