// =============================================================================
// AETHER ACOUSTICS v6.0 — 3D ACOUSTIC RAY-TRACING & STANDING-WAVE PHYSICS ENGINE
// Real-time 3D Image-Source Method (Order 0/1/2 specular paths), Sabine/Eyring
// RT60, ISO-3382 C80 Clarity, Phase Coherence, Floor Eigenmode Pressure Field,
// and Binaural HRTF / Room-Mode Biquad Audio DSP Parameter Synthesis.
// Pure deterministic physics — zero DOM, React, or WebGL dependencies.
// =============================================================================

export const SPEED_OF_SOUND_M_S = 343.0;
export const CARDAS_SIDE_RATIO = 0.276;
export const CARDAS_FRONT_RATIO = 0.447;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ChamberDimensions {
  /** Front-to-back length along Z (m): z in [-lengthM/2, +lengthM/2] */
  lengthM: number;
  /** Left-to-right width along X (m): x in [-widthM/2, +widthM/2] */
  widthM: number;
  /** Floor-to-ceiling height along Y (m): y in [0, heightM] */
  heightM: number;
}

export const CHAMBER_DIMENSIONS: ChamberDimensions = {
  lengthM: 6.4,
  widthM: 4.8,
  heightM: 2.9
};

export const TWEETER_HEIGHT_M = 1.08;
export const EAR_HEIGHT_M = 1.08;

export type TreatableWallId = 'front' | 'left' | 'right' | 'rear';
export type BoundarySurfaceId = TreatableWallId | 'ceiling' | 'floor';

export type AcousticTreatmentId =
  | 'BARE_CONCRETE'
  | 'OAK_QRD_DIFFUSER'
  | 'BROADBAND_ABSORBER'
  | 'CORNER_BASS_TRAP';

export type ModeFreqHz = 63 | 85 | 125;

export const MODE_FREQ_OPTIONS: readonly ModeFreqHz[] = [63, 85, 125];

export const TREATMENT_CYCLE_ORDER: readonly AcousticTreatmentId[] = [
  'BARE_CONCRETE',
  'OAK_QRD_DIFFUSER',
  'BROADBAND_ABSORBER',
  'CORNER_BASS_TRAP'
];

export type ChamberOctaveHz = 63 | 125 | 250 | 500 | 1000 | 4000;

export const CHAMBER_OCTAVE_BANDS: readonly ChamberOctaveHz[] = [63, 125, 250, 500, 1000, 4000];

export interface AcousticTreatmentSpec {
  id: AcousticTreatmentId;
  shortLabelEn: string;
  shortLabelVi: string;
  nameEn: string;
  nameVi: string;
  /** Frequency-dependent absorption alpha(f) across 63Hz..4kHz */
  absorption: Record<ChamberOctaveHz, number>;
  /** Weighted midband absorption (500Hz-1kHz) */
  midAlpha: number;
  /** Weighted bass absorption (63Hz-125Hz) */
  lowAlpha: number;
  /** Specular scattering coefficient s in [0..1] (high for QRD diffusers) */
  scattering: number;
  /** Fraction of wall surface covered by installed architectural panels */
  coverageRatio: number;
  accentHex: string;
}

export const ACOUSTIC_TREATMENTS: Record<AcousticTreatmentId, AcousticTreatmentSpec> = {
  BARE_CONCRETE: {
    id: 'BARE_CONCRETE',
    shortLabelEn: 'Bare Concrete',
    shortLabelVi: 'Bê Tông Thô',
    nameEn: 'Bare Architectural Concrete',
    nameVi: 'Tường Bê Tông Kiến Trúc Thô',
    absorption: { 63: 0.02, 125: 0.03, 250: 0.03, 500: 0.04, 1000: 0.05, 4000: 0.06 },
    midAlpha: 0.045,
    lowAlpha: 0.025,
    scattering: 0.06,
    coverageRatio: 0,
    accentHex: '#94a3b8'
  },
  OAK_QRD_DIFFUSER: {
    id: 'OAK_QRD_DIFFUSER',
    shortLabelEn: 'Oak QRD Diffuser',
    shortLabelVi: 'Tán Âm Sồi QRD',
    nameEn: 'Slatted Nordic Oak QRD-7 Diffuser',
    nameVi: 'Tán Âm Gỗ Sồi Bắc Âu QRD-7',
    absorption: { 63: 0.22, 125: 0.34, 250: 0.44, 500: 0.56, 1000: 0.62, 4000: 0.66 },
    midAlpha: 0.59,
    lowAlpha: 0.28,
    scattering: 0.84,
    coverageRatio: 0.46,
    accentHex: '#d4a36a'
  },
  BROADBAND_ABSORBER: {
    id: 'BROADBAND_ABSORBER',
    shortLabelEn: 'Broadband Absorber',
    shortLabelVi: 'Tiêu Âm Toàn Dải',
    nameEn: '120mm Charcoal Mineral-Wool Absorber',
    nameVi: 'Tấm Tiêu Âm Bông Khoáng 120mm',
    absorption: { 63: 0.36, 125: 0.62, 250: 0.84, 500: 0.94, 1000: 0.96, 4000: 0.94 },
    midAlpha: 0.95,
    lowAlpha: 0.49,
    scattering: 0.28,
    coverageRatio: 0.48,
    accentHex: '#38bdf8'
  },
  CORNER_BASS_TRAP: {
    id: 'CORNER_BASS_TRAP',
    shortLabelEn: 'Corner Bass Trap',
    shortLabelVi: 'Bẫy Trầm Góc Tường',
    nameEn: 'Superchunk Corner Bass Trap + Louvers',
    nameVi: 'Bẫy Trầm Góc Superchunk + Nan Gỗ',
    absorption: { 63: 0.84, 125: 0.92, 250: 0.88, 500: 0.82, 1000: 0.78, 4000: 0.74 },
    midAlpha: 0.8,
    lowAlpha: 0.88,
    scattering: 0.42,
    coverageRatio: 0.48,
    accentHex: '#10b981'
  }
};

export interface WallTreatments {
  front: AcousticTreatmentId;
  left: AcousticTreatmentId;
  right: AcousticTreatmentId;
  rear: AcousticTreatmentId;
}

export interface ChamberSceneState {
  dimensions: ChamberDimensions;
  leftSpeaker: Vec3;
  rightSpeaker: Vec3;
  listener: Vec3;
  walls: WallTreatments;
  modeFreqHz: ModeFreqHz;
}

export type RayOrder = 0 | 1 | 2;

export interface TracedAcousticRay {
  id: string;
  speaker: 'left' | 'right';
  order: RayOrder;
  surfaces: BoundarySurfaceId[];
  label: string;
  colorHex: string;
  /** Ordered 3D polyline points [source, ...bouncePoints, listener] */
  points: Vec3[];
  /** Unit inward normal at each bounce point (length === points.length - 2) */
  bounceNormals: Vec3[];
  pathLengthM: number;
  arrivalMs: number;
  excessDelayMs: number;
  /** Normalized perceived specular intensity [0..1] */
  intensity: number;
  /** Attenuation relative to direct arrival in dB (<= 0) */
  attenuationDb: number;
}

export interface ImpulseSpike {
  id: string;
  timeMs: number;
  excessDelayMs: number;
  order: RayOrder;
  levelDb: number;
  intensity: number;
  colorHex: string;
  label: string;
}

export interface ChamberFrequencyPoint {
  freqHz: number;
  magnitudeDb: number;
}

export interface OctaveRt60Band {
  freqHz: ChamberOctaveHz;
  effectiveAlpha: number;
  sabineSec: number;
  eyringSec: number;
}

export interface ChamberAudioDspParams {
  hrtfSourcePos: Vec3;
  stereoPan: number;
  wetMix: number;
  dryMix: number;
  rt60Sec: number;
  /** Low-bass modal boom trim/boost (dB) reflecting bare room vs bass traps */
  bassModeDb: number;
  /** Upper-mid glare vs damped smoothness (dB) */
  presenceGlareDb: number;
  /** Early reflection comb density 0..1 */
  reflectionDensity: number;
}

export interface ChamberAcousticAnalysis {
  state: ChamberSceneState;
  rays: TracedAcousticRay[];
  directRayCount: number;
  firstOrderRayCount: number;
  secondOrderRayCount: number;
  /** Mean specular intensity of 1st-order rays [0..1] */
  meanFirstOrderIntensity: number;
  /** Mean specular intensity of 2nd-order rays [0..1] */
  meanSecondOrderIntensity: number;
  /** Sabine midband RT60 (seconds) */
  sabineRt60Sec: number;
  /** Eyring midband RT60 (seconds) */
  eyringRt60Sec: number;
  /** Blended architectural studio RT60 displayed on HUD (seconds) */
  rt60Sec: number;
  octaveRt60: OctaveRt60Band[];
  /** ISO-3382 Early-to-Late Clarity index C80 (dB) */
  clarityC80Db: number;
  /** Direct-to-reflected + stereo symmetry Phase Coherence (0..100%) */
  phaseCoherencePct: number;
  /** Stereo triangle apex angle at listener (ideal 60°) */
  stereoApexAngleDeg: number;
  /** Inter-Aural Time Delay magnitude (ms) */
  itdMs: number;
  /** Signed ITD (+ means Left arrives earlier, - means Right arrives earlier) */
  signedItdMs: number;
  /** Cardas Golden-Ratio placement & symmetry score (0..100) */
  cardasScore: number;
  isCardasAligned: boolean;
  /** Number of walls upgraded from BARE_CONCRETE (0..4) */
  treatedWallCount: number;
  /** In-room frequency response (25Hz..16kHz) */
  frequencyResponse: ChamberFrequencyPoint[];
  /** Peak-to-valley variance across 35Hz..500Hz (dB) */
  modalVarianceDb: number;
  /** Time-sorted reflectogram spikes */
  impulseSpikes: ImpulseSpike[];
  /** Live Web Audio DSP parameters driven directly by this 3D state */
  audioDsp: ChamberAudioDspParams;
}

export interface FloorWaveModeInfo {
  nx: number;
  nz: number;
  label: string;
  freqHz: number;
  weight: number;
}

export interface FloorStandingWaveField {
  gridX: number;
  gridZ: number;
  modeFreqHz: number;
  /** Signed normalized pressure field [-1..+1], row-major [iz * gridX + ix] */
  values: Float32Array;
  /** Peak un-normalized modal energy index [0..1], lower when bass-trapped */
  modalIntensityIndex: number;
  /** Peak-to-trough standing wave ratio estimate in dB */
  standingWaveRatioDb: number;
  dominantModes: FloorWaveModeInfo[];
}

export const RAY_ORDER_COLORS: Record<RayOrder, string> = {
  0: '#10b981', // Emerald — Direct coherent path
  1: '#f59e0b', // Amber — 1st-order early specular reflections
  2: '#f43f5e' // Crimson — 2nd-order corner late decay smears
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundTo(v: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.round(v * f) / f;
}

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
}

/**
 * Cycles a wall's acoustic treatment cleanly when clicked in 3D or via quick-treat pills.
 */
export function cycleWallTreatment(current: AcousticTreatmentId): AcousticTreatmentId {
  const idx = TREATMENT_CYCLE_ORDER.indexOf(current);
  return TREATMENT_CYCLE_ORDER[(idx + 1) % TREATMENT_CYCLE_ORDER.length];
}

/**
 * Clamps a dragged speaker inside safe physical room boundaries so it never clips walls
 * or crosses the centerline into the opposite speaker.
 */
export function clampSpeakerPosition(
  pos: Vec3,
  side: 'left' | 'right',
  dims: ChamberDimensions = CHAMBER_DIMENSIONS
): Vec3 {
  const halfW = dims.widthM / 2;
  const halfL = dims.lengthM / 2;
  const wallMargin = 0.42;
  const centerGap = 0.55;

  const minX = side === 'left' ? -halfW + wallMargin : centerGap;
  const maxX = side === 'left' ? -centerGap : halfW - wallMargin;
  const minZ = -halfL + wallMargin;
  const maxZ = 0.15; // keep speakers in front half of chamber

  return {
    x: roundTo(clamp(pos.x, minX, maxX), 3),
    y: TWEETER_HEIGHT_M,
    z: roundTo(clamp(pos.z, minZ, maxZ), 3)
  };
}

/**
 * Clamps the dragged listener chair cleanly within the listening zone.
 */
export function clampListenerPosition(
  pos: Vec3,
  dims: ChamberDimensions = CHAMBER_DIMENSIONS
): Vec3 {
  const halfW = dims.widthM / 2;
  const halfL = dims.lengthM / 2;
  return {
    x: roundTo(clamp(pos.x, -halfW + 0.65, halfW - 0.65), 3),
    y: EAR_HEIGHT_M,
    z: roundTo(clamp(pos.z, -0.35, halfL - 0.65), 3)
  };
}

/**
 * Default unoptimized architectural listening chamber:
 * Bare concrete walls (RT60 ~ 0.78s), speakers pushed close to the front wall
 * and listener slightly off-axis so installing diffusers/traps or dragging to
 * the Cardas sweet spot creates an unmistakable physical transformation.
 */
export function createBareRoomChamberState(): ChamberSceneState {
  return {
    dimensions: { ...CHAMBER_DIMENSIONS },
    leftSpeaker: { x: -1.56, y: TWEETER_HEIGHT_M, z: -2.44 },
    rightSpeaker: { x: 1.56, y: TWEETER_HEIGHT_M, z: -2.44 },
    listener: { x: 0.22, y: EAR_HEIGHT_M, z: 0.95 },
    walls: {
      front: 'BARE_CONCRETE',
      left: 'BARE_CONCRETE',
      right: 'BARE_CONCRETE',
      rear: 'BARE_CONCRETE'
    },
    modeFreqHz: 63
  };
}

/**
 * Computes the mathematically optimal Cardas Golden-Ratio speaker & listener
 * placement paired with studio-grade 3D acoustic wall treatment (RT60 ~ 0.31s).
 */
export function createOptimalStudioChamberState(
  dims: ChamberDimensions = CHAMBER_DIMENSIONS
): ChamberSceneState {
  const halfW = dims.widthM / 2;
  const halfL = dims.lengthM / 2;

  // Cardas Golden Ratio wall offsets: side = 0.276 * W, front = 0.447 * W (clamped cleanly)
  const sideOffsetM = clamp(dims.widthM * CARDAS_SIDE_RATIO, 0.9, halfW - 0.85);
  const frontOffsetM = clamp(dims.widthM * CARDAS_FRONT_RATIO, 1.2, 2.15);

  const speakerX = roundTo(halfW - sideOffsetM, 3);
  const speakerZ = roundTo(-halfL + frontOffsetM, 3);
  const separationM = speakerX * 2;
  // Exact 60-degree equilateral stereo triangle height = separation * sqrt(3)/2
  const triangleDepthM = separationM * (Math.sqrt(3) / 2);
  const listenerZ = roundTo(clamp(speakerZ + triangleDepthM, 0.2, halfL - 0.85), 3);

  return {
    dimensions: { ...dims },
    leftSpeaker: { x: -speakerX, y: TWEETER_HEIGHT_M, z: speakerZ },
    rightSpeaker: { x: speakerX, y: TWEETER_HEIGHT_M, z: speakerZ },
    listener: { x: 0, y: EAR_HEIGHT_M, z: listenerZ },
    walls: {
      front: 'CORNER_BASS_TRAP',
      left: 'OAK_QRD_DIFFUSER',
      right: 'OAK_QRD_DIFFUSER',
      rear: 'BROADBAND_ABSORBER'
    },
    modeFreqHz: 63
  };
}

/** Effective absorption alpha(f) of a room surface accounting for panel coverage ratio */
export function getSurfaceEffectiveAlpha(
  surface: BoundarySurfaceId,
  walls: WallTreatments,
  freqHz: ChamberOctaveHz
): number {
  if (surface === 'floor') {
    // Architectural stone floor + woven wool listening rug
    const map: Record<ChamberOctaveHz, number> = {
      63: 0.08,
      125: 0.12,
      250: 0.16,
      500: 0.21,
      1000: 0.25,
      4000: 0.29
    };
    return map[freqHz];
  }
  if (surface === 'ceiling') {
    // Recessed acoustic plaster ceiling (gains modest broadband cloud damping as walls are treated)
    const treatedWalls = (['front', 'left', 'right', 'rear'] as TreatableWallId[]).filter(
      (w) => walls[w] !== 'BARE_CONCRETE'
    ).length;
    const cloudBonus = treatedWalls >= 3 ? 0.06 : treatedWalls >= 1 ? 0.025 : 0;
    const base: Record<ChamberOctaveHz, number> = {
      63: 0.08,
      125: 0.11,
      250: 0.15,
      500: 0.19,
      1000: 0.21,
      4000: 0.23
    };
    return clamp(base[freqHz] + cloudBonus, 0.02, 0.92);
  }

  const treatment = ACOUSTIC_TREATMENTS[walls[surface]];
  const baseConcrete = ACOUSTIC_TREATMENTS.BARE_CONCRETE.absorption[freqHz];
  if (treatment.id === 'BARE_CONCRETE') {
    return baseConcrete;
  }
  return clamp(
    baseConcrete * (1 - treatment.coverageRatio) + treatment.absorption[freqHz] * treatment.coverageRatio,
    0.02,
    0.96
  );
}

export function getSurfaceScattering(
  surface: BoundarySurfaceId,
  walls: WallTreatments
): number {
  if (surface === 'floor') return 0.16;
  if (surface === 'ceiling') return 0.14;
  return ACOUSTIC_TREATMENTS[walls[surface]].scattering;
}

/** Mirrors a 3D point across an axis-aligned room boundary plane */
function mirrorAcrossSurface(
  p: Vec3,
  surface: BoundarySurfaceId,
  dims: ChamberDimensions
): Vec3 {
  const halfW = dims.widthM / 2;
  const halfL = dims.lengthM / 2;
  switch (surface) {
    case 'left':
      return { x: -2 * halfW - p.x, y: p.y, z: p.z };
    case 'right':
      return { x: 2 * halfW - p.x, y: p.y, z: p.z };
    case 'front':
      return { x: p.x, y: p.y, z: -2 * halfL - p.z };
    case 'rear':
      return { x: p.x, y: p.y, z: 2 * halfL - p.z };
    case 'ceiling':
      return { x: p.x, y: 2 * dims.heightM - p.y, z: p.z };
    case 'floor':
      return { x: p.x, y: -p.y, z: p.z };
  }
}

function getInwardNormal(surface: BoundarySurfaceId): Vec3 {
  switch (surface) {
    case 'left':
      return { x: 1, y: 0, z: 0 };
    case 'right':
      return { x: -1, y: 0, z: 0 };
    case 'front':
      return { x: 0, y: 0, z: 1 };
    case 'rear':
      return { x: 0, y: 0, z: -1 };
    case 'ceiling':
      return { x: 0, y: -1, z: 0 };
    case 'floor':
      return { x: 0, y: 1, z: 0 };
  }
}

/** Intersects segment A -> B with a room boundary plane, returning null if outside room bounds */
function intersectSegmentWithSurface(
  a: Vec3,
  b: Vec3,
  surface: BoundarySurfaceId,
  dims: ChamberDimensions
): Vec3 | null {
  const halfW = dims.widthM / 2;
  const halfL = dims.lengthM / 2;
  const eps = 1e-4;
  let t = -1;

  if (surface === 'left' || surface === 'right') {
    const planeX = surface === 'left' ? -halfW : halfW;
    const dx = b.x - a.x;
    if (Math.abs(dx) < 1e-6) return null;
    t = (planeX - a.x) / dx;
  } else if (surface === 'front' || surface === 'rear') {
    const planeZ = surface === 'front' ? -halfL : halfL;
    const dz = b.z - a.z;
    if (Math.abs(dz) < 1e-6) return null;
    t = (planeZ - a.z) / dz;
  } else {
    const planeY = surface === 'ceiling' ? dims.heightM : 0;
    const dy = b.y - a.y;
    if (Math.abs(dy) < 1e-6) return null;
    t = (planeY - a.y) / dy;
  }

  if (t <= eps || t >= 1 - eps) return null;

  const hit: Vec3 = {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t
  };

  const tol = 0.015;
  if (
    hit.x < -halfW - tol ||
    hit.x > halfW + tol ||
    hit.z < -halfL - tol ||
    hit.z > halfL + tol ||
    hit.y < -tol ||
    hit.y > dims.heightM + tol
  ) {
    return null;
  }

  return {
    x: roundTo(clamp(hit.x, -halfW, halfW), 4),
    y: roundTo(clamp(hit.y, 0, dims.heightM), 4),
    z: roundTo(clamp(hit.z, -halfL, halfL), 4)
  };
}

function surfaceShortName(surface: BoundarySurfaceId): string {
  switch (surface) {
    case 'front':
      return 'Front Wall';
    case 'rear':
      return 'Rear Wall';
    case 'left':
      return 'Left Wall';
    case 'right':
      return 'Right Wall';
    case 'ceiling':
      return 'Ceiling';
    case 'floor':
      return 'Floor';
  }
}

/**
 * Specular reflection amplitude factor for a ray hitting a mounted first-reflection panel.
 * In real studios, diffusers/absorbers are placed directly on the first-reflection mirror zone,
 * so specular rays experience direct panel material absorption & scattering rather than whole-wall average.
 */
function computeBounceReflectionFactor(surface: BoundarySurfaceId, walls: WallTreatments): number {
  let avgAlpha: number;
  if (surface === 'floor' || surface === 'ceiling') {
    const alpha500 = getSurfaceEffectiveAlpha(surface, walls, 500);
    const alpha1k = getSurfaceEffectiveAlpha(surface, walls, 1000);
    avgAlpha = (alpha500 + alpha1k) * 0.5;
  } else {
    const spec = ACOUSTIC_TREATMENTS[walls[surface]];
    avgAlpha = spec.id === 'BARE_CONCRETE' ? spec.midAlpha : spec.midAlpha * 0.88 + 0.045 * 0.12;
  }
  const scatter = getSurfaceScattering(surface, walls);
  // Specular energy retains (1 - alpha) * (1 - 0.58 * scattering) -> amplitude is sqrt
  const specularEnergy = Math.max(0.02, (1 - avgAlpha) * (1 - 0.58 * scatter));
  return Math.sqrt(specularEnergy);
}

/**
 * Traces exact 3D Direct (Order 0), 1st-Order Wall/Ceiling (Order 1),
 * and 2nd-Order Corner Double-Bounce (Order 2) specular acoustic rays.
 */
export function traceAcousticRays3D(state: ChamberSceneState): TracedAcousticRay[] {
  const { dimensions: dims, leftSpeaker, rightSpeaker, listener, walls } = state;
  const rays: TracedAcousticRay[] = [];

  const speakers: Array<{ id: 'left' | 'right'; pos: Vec3; tag: string }> = [
    { id: 'left', pos: leftSpeaker, tag: 'L' },
    { id: 'right', pos: rightSpeaker, tag: 'R' }
  ];

  const firstOrderSurfaces: BoundarySurfaceId[] = ['left', 'right', 'front', 'rear', 'ceiling'];
  const cornerPairs: Array<[BoundarySurfaceId, BoundarySurfaceId]> = [
    ['front', 'left'],
    ['front', 'right'],
    ['left', 'rear'],
    ['right', 'rear']
  ];

  for (const spk of speakers) {
    const directDist = Math.max(0.25, dist3(spk.pos, listener));
    const directArrivalMs = (directDist / SPEED_OF_SOUND_M_S) * 1000;

    // ORDER 0: Direct Coherent Path (Emerald)
    rays.push({
      id: `${spk.id}-direct`,
      speaker: spk.id,
      order: 0,
      surfaces: [],
      label: `${spk.tag} Direct Path`,
      colorHex: RAY_ORDER_COLORS[0],
      points: [{ ...spk.pos }, { ...listener }],
      bounceNormals: [],
      pathLengthM: roundTo(directDist, 3),
      arrivalMs: roundTo(directArrivalMs, 2),
      excessDelayMs: 0,
      intensity: 1,
      attenuationDb: 0
    });

    // ORDER 1: Exact 3D Image-Source 1st-Order Specular Reflections (Amber)
    for (const surf of firstOrderSurfaces) {
      const img1 = mirrorAcrossSurface(spk.pos, surf, dims);
      const hit1 = intersectSegmentWithSurface(img1, listener, surf, dims);
      if (!hit1) continue;

      const pathLen = dist3(spk.pos, hit1) + dist3(hit1, listener);
      const arrivalMs = (pathLen / SPEED_OF_SOUND_M_S) * 1000;
      const excessDelayMs = Math.max(0, arrivalMs - directArrivalMs);
      const geomAtten = directDist / Math.max(directDist, pathLen);
      const reflFactor = computeBounceReflectionFactor(surf, walls);
      const intensity = clamp(geomAtten * reflFactor, 0.04, 0.96);
      const attenuationDb = roundTo(20 * Math.log10(Math.max(0.01, intensity)), 1);

      rays.push({
        id: `${spk.id}-o1-${surf}`,
        speaker: spk.id,
        order: 1,
        surfaces: [surf],
        label: `${spk.tag} → ${surfaceShortName(surf)}`,
        colorHex: RAY_ORDER_COLORS[1],
        points: [{ ...spk.pos }, hit1, { ...listener }],
        bounceNormals: [getInwardNormal(surf)],
        pathLengthM: roundTo(pathLen, 3),
        arrivalMs: roundTo(arrivalMs, 2),
        excessDelayMs: roundTo(excessDelayMs, 2),
        intensity: roundTo(intensity, 3),
        attenuationDb
      });
    }

    // ORDER 2: Exact 3D Corner Double-Bounce Reflections (Crimson)
    for (const [surfA, surfB] of cornerPairs) {
      const img1 = mirrorAcrossSurface(spk.pos, surfA, dims);
      const img2 = mirrorAcrossSurface(img1, surfB, dims);
      const hit2 = intersectSegmentWithSurface(img2, listener, surfB, dims);
      if (!hit2) continue;
      const hit1 = intersectSegmentWithSurface(img1, hit2, surfA, dims);
      if (!hit1) continue;

      const pathLen = dist3(spk.pos, hit1) + dist3(hit1, hit2) + dist3(hit2, listener);
      const arrivalMs = (pathLen / SPEED_OF_SOUND_M_S) * 1000;
      const excessDelayMs = Math.max(0, arrivalMs - directArrivalMs);
      const geomAtten = directDist / Math.max(directDist, pathLen);
      const reflA = computeBounceReflectionFactor(surfA, walls);
      const reflB = computeBounceReflectionFactor(surfB, walls);

      // Corner Bass Traps installed on either boundary of a corner provide extra corner damping
      const cornerTrapBonus =
        (surfA !== 'ceiling' && surfA !== 'floor' && walls[surfA] === 'CORNER_BASS_TRAP') ||
        (surfB !== 'ceiling' && surfB !== 'floor' && walls[surfB] === 'CORNER_BASS_TRAP')
          ? 0.62
          : 1.0;

      const intensity = clamp(geomAtten * reflA * reflB * cornerTrapBonus, 0.02, 0.88);
      const attenuationDb = roundTo(20 * Math.log10(Math.max(0.01, intensity)), 1);

      rays.push({
        id: `${spk.id}-o2-${surfA}-${surfB}`,
        speaker: spk.id,
        order: 2,
        surfaces: [surfA, surfB],
        label: `${spk.tag} → ${surfaceShortName(surfA)} + ${surfaceShortName(surfB)}`,
        colorHex: RAY_ORDER_COLORS[2],
        points: [{ ...spk.pos }, hit1, hit2, { ...listener }],
        bounceNormals: [getInwardNormal(surfA), getInwardNormal(surfB)],
        pathLengthM: roundTo(pathLen, 3),
        arrivalMs: roundTo(arrivalMs, 2),
        excessDelayMs: roundTo(excessDelayMs, 2),
        intensity: roundTo(intensity, 3),
        attenuationDb
      });
    }
  }

  return rays;
}

/**
 * Evaluates full 3D Chamber acoustics: multi-band Sabine & Eyring RT60, C80 Clarity,
 * Phase Coherence, Cardas alignment, Coherent In-Room Frequency Response,
 * Reflectogram Spikes, and Web Audio Binaural HRTF DSP parameters.
 */
export function analyzeAcousticChamber(state: ChamberSceneState): ChamberAcousticAnalysis {
  const { dimensions: dims, leftSpeaker, rightSpeaker, listener, walls } = state;
  const rays = traceAcousticRays3D(state);

  const volumeM3 = dims.lengthM * dims.widthM * dims.heightM;
  const areas: Record<BoundarySurfaceId, number> = {
    front: dims.widthM * dims.heightM,
    rear: dims.widthM * dims.heightM,
    left: dims.lengthM * dims.heightM,
    right: dims.lengthM * dims.heightM,
    floor: dims.lengthM * dims.widthM,
    ceiling: dims.lengthM * dims.widthM
  };
  const totalSurfaceM2 =
    areas.front + areas.rear + areas.left + areas.right + areas.floor + areas.ceiling;

  // Listener chair + twin sculpted enclosures contribute modest acoustic absorption (~2.1 sabins)
  const furnitureSabins = 2.1;

  const octaveRt60: OctaveRt60Band[] = CHAMBER_OCTAVE_BANDS.map((freqHz) => {
    let totalSabins = furnitureSabins;
    for (const surf of Object.keys(areas) as BoundarySurfaceId[]) {
      totalSabins += areas[surf] * getSurfaceEffectiveAlpha(surf, walls, freqHz);
    }
    const avgAlpha = clamp(totalSabins / totalSurfaceM2, 0.03, 0.94);
    const sabineSec = (0.161 * volumeM3) / Math.max(0.5, totalSurfaceM2 * avgAlpha);
    const eyringSec = (0.161 * volumeM3) / Math.max(0.5, -totalSurfaceM2 * Math.log(1 - avgAlpha));
    return {
      freqHz,
      effectiveAlpha: roundTo(avgAlpha, 3),
      sabineSec: roundTo(clamp(sabineSec, 0.14, 2.4), 3),
      eyringSec: roundTo(clamp(eyringSec, 0.12, 2.2), 3)
    };
  });

  // Midband RT60 average (500Hz & 1kHz)
  const band500 = octaveRt60.find((b) => b.freqHz === 500)!;
  const band1k = octaveRt60.find((b) => b.freqHz === 1000)!;
  const band63 = octaveRt60.find((b) => b.freqHz === 63)!;
  const band125 = octaveRt60.find((b) => b.freqHz === 125)!;

  const sabineRt60Sec = roundTo((band500.sabineSec + band1k.sabineSec) * 0.5, 2);
  const eyringRt60Sec = roundTo((band500.eyringSec + band1k.eyringSec) * 0.5, 2);
  // Eyring is preferred for treated spaces; Sabine aligns closely for bare concrete
  const rt60Sec = roundTo(sabineRt60Sec * 0.42 + eyringRt60Sec * 0.58, 2);

  // Ray energy breakdown
  const directRays = rays.filter((r) => r.order === 0);
  const firstOrderRays = rays.filter((r) => r.order === 1);
  const secondOrderRays = rays.filter((r) => r.order === 2);

  const meanFirstOrderIntensity =
    firstOrderRays.length > 0
      ? roundTo(firstOrderRays.reduce((s, r) => s + r.intensity, 0) / firstOrderRays.length, 3)
      : 0;
  const meanSecondOrderIntensity =
    secondOrderRays.length > 0
      ? roundTo(secondOrderRays.reduce((s, r) => s + r.intensity, 0) / secondOrderRays.length, 3)
      : 0;

  // ISO-3382 C80 Clarity (dB) combining traced early energy + diffuse statistical late tail (>80ms)
  const directEnergy = directRays.reduce((s, r) => s + r.intensity * r.intensity, 0);
  const earlyReflectedEnergy = [...firstOrderRays, ...secondOrderRays]
    .filter((r) => r.excessDelayMs <= 80)
    .reduce((s, r) => s + r.intensity * r.intensity, 0);
  // Diffuse reverberant energy decay beyond 80ms: E_late ~ E_rev * exp(-13.8 * 0.08 / RT60)
  const decayFactor80 = Math.exp((-13.8155 * 0.08) / Math.max(0.15, rt60Sec));
  const lateDiffuseEnergy =
    Math.max(0.06, (earlyReflectedEnergy * 1.45 + 0.65) * decayFactor80) *
    (1 + (1 - band500.effectiveAlpha) * 0.9);
  const clarityC80Db = roundTo(
    clamp(10 * Math.log10((directEnergy + earlyReflectedEnergy * 0.65) / lateDiffuseEnergy), -2.5, 16.5),
    1
  );

  // Stereo geometry & Cardas Sweet-Spot metrics
  const leftDist = Math.max(0.25, dist3(leftSpeaker, listener));
  const rightDist = Math.max(0.25, dist3(rightSpeaker, listener));
  const signedItdMs = roundTo(((rightDist - leftDist) / SPEED_OF_SOUND_M_S) * 1000, 2);
  const itdMs = roundTo(Math.abs(signedItdMs), 2);

  // Stereo apex angle at listener between L & R speakers in horizontal plane
  const vLx = leftSpeaker.x - listener.x;
  const vLz = leftSpeaker.z - listener.z;
  const vRx = rightSpeaker.x - listener.x;
  const vRz = rightSpeaker.z - listener.z;
  const dot = vLx * vRx + vLz * vRz;
  const mag = Math.max(1e-5, Math.hypot(vLx, vLz) * Math.hypot(vRx, vRz));
  const stereoApexAngleDeg = roundTo((Math.acos(clamp(dot / mag, -1, 1)) * 180) / Math.PI, 1);
  const angleErr = Math.abs(stereoApexAngleDeg - 60);

  // Front & side wall clearance from Cardas Golden Ratio ideal
  const halfW = dims.widthM / 2;
  const halfL = dims.lengthM / 2;
  const leftSideDist = leftSpeaker.x - -halfW;
  const rightSideDist = halfW - rightSpeaker.x;
  const meanSideDist = (leftSideDist + rightSideDist) * 0.5;
  const meanFrontDist = (leftSpeaker.z - -halfL + (rightSpeaker.z - -halfL)) * 0.5;
  const sideSymmetryErr = Math.abs(leftSideDist - rightSideDist);
  const frontSymmetryErr = Math.abs(leftSpeaker.z - rightSpeaker.z);

  const idealSide = dims.widthM * CARDAS_SIDE_RATIO; // 1.325m
  const idealFront = dims.widthM * CARDAS_FRONT_RATIO; // 2.146m
  const sideRatioErr = Math.abs(meanSideDist - idealSide);
  const frontRatioErr = Math.abs(meanFrontDist - idealFront);

  const itdPenalty = clamp(itdMs * 24, 0, 32);
  const anglePenalty = clamp(angleErr * 1.45, 0, 28);
  const symPenalty = clamp((sideSymmetryErr + frontSymmetryErr) * 18, 0, 18);
  const boundaryPenalty = clamp(sideRatioErr * 16 + frontRatioErr * 11, 0, 22);
  const cardasScore = Math.round(clamp(100 - itdPenalty - anglePenalty - symPenalty - boundaryPenalty, 15, 100));
  const isCardasAligned = cardasScore >= 82 && itdMs <= 0.35 && angleErr <= 8.5;

  const treatedWallCount = (['front', 'left', 'right', 'rear'] as TreatableWallId[]).filter(
    (w) => walls[w] !== 'BARE_CONCRETE'
  ).length;

  // Phase Coherence (%): direct-to-comb clarity + stereo alignment
  const directToCombRatio =
    directEnergy / Math.max(0.1, directEnergy + earlyReflectedEnergy * 0.42);
  const rawCoherence =
    directToCombRatio * 68 +
    (cardasScore / 100) * 30 +
    (treatedWallCount / 4) * 8 -
    itdMs * 9;
  const phaseCoherencePct = Math.round(clamp(rawCoherence, 38, 99));

  // Coherent In-Room Frequency Response (40 log-spaced points from 25 Hz to 16 kHz)
  const lowAlphaAvg = (band63.effectiveAlpha + band125.effectiveAlpha) * 0.5;
  const bassTrapBonus = (['front', 'left', 'right', 'rear'] as TreatableWallId[]).reduce(
    (acc, w) => acc + (walls[w] === 'CORNER_BASS_TRAP' ? 0.18 : walls[w] !== 'BARE_CONCRETE' ? 0.07 : 0),
    0
  );
  const modalDampingQ = clamp(1 - lowAlphaAvg * 1.45 - bassTrapBonus, 0.18, 0.96);
  const freqCount = 40;
  const frequencyResponse: ChamberFrequencyPoint[] = [];
  const lowBandValues: number[] = [];

  // Dominant axial room modes for realistic modal peaks
  const axialModes = [
    { f: SPEED_OF_SOUND_M_S / (2 * dims.lengthM), weight: 1.0 }, // ~26.8 Hz
    { f: SPEED_OF_SOUND_M_S / (2 * dims.widthM), weight: 0.95 }, // ~35.7 Hz
    { f: SPEED_OF_SOUND_M_S / dims.lengthM, weight: 1.05 }, // ~53.6 Hz
    { f: SPEED_OF_SOUND_M_S / (2 * dims.heightM), weight: 0.85 }, // ~59.1 Hz
    { f: SPEED_OF_SOUND_M_S / dims.widthM, weight: 0.9 }, // ~71.5 Hz
    { f: (1.5 * SPEED_OF_SOUND_M_S) / dims.lengthM, weight: 0.72 }, // ~80.4 Hz
    { f: (1.5 * SPEED_OF_SOUND_M_S) / dims.widthM, weight: 0.65 }, // ~107.2 Hz
    { f: (2.0 * SPEED_OF_SOUND_M_S) / dims.lengthM, weight: 0.58 } // ~107.2 Hz
  ];

  const leftDirect = directRays[0];
  const leftReflections = rays.filter((r) => r.speaker === 'left' && r.order > 0);

  for (let i = 0; i < freqCount; i++) {
    const t = i / (freqCount - 1);
    const freqHz = Math.round(25 * Math.pow(16000 / 25, t));

    // Coherent phasor summation of Direct + Traced Specular Reflections (smoothly frequency-weighted)
    let re = 1.0;
    let im = 0.0;
    const hfSmooth = 1 / (1 + Math.pow(freqHz / 1100, 0.75));
    for (const refl of leftReflections) {
      const dtSec = Math.max(0, (refl.pathLengthM - leftDirect.pathLengthM) / SPEED_OF_SOUND_M_S);
      const phase = -2 * Math.PI * freqHz * dtSec;
      // Scale comb weight so acoustic response stays realistic (±8dB bare -> ±2dB treated)
      const w = refl.intensity * (refl.order === 1 ? 0.34 : 0.22) * (0.45 + 0.55 * hfSmooth);
      re += w * Math.cos(phase);
      im += w * Math.sin(phase);
    }
    const combDb = 20 * Math.log10(Math.max(0.22, Math.hypot(re, im)));

    // Modal resonance peaks below Schroeder frequency (~250 Hz), heavily damped by Bass Traps
    let modalDb = 0;
    if (freqHz < 320) {
      for (const m of axialModes) {
        const bw = m.f * (0.1 + lowAlphaAvg * 0.28);
        const df = (freqHz - m.f) / Math.max(4, bw);
        const lor = 1 / (1 + df * df);
        // Listener modal coupling along room axes
        const nxCoupling = Math.cos((Math.PI * (listener.x + halfW)) / dims.widthM);
        const nzCoupling = Math.cos((Math.PI * (listener.z + halfL)) / dims.lengthM);
        const posBias = 0.55 + 0.45 * Math.abs(nxCoupling * nzCoupling);
        modalDb += m.weight * lor * posBias * 5.2 * modalDampingQ;
      }
      // Subtle bass shelf lift near front wall boundary
      const frontBoundaryBoost = Math.max(0, 1.35 - meanFrontDist) * 2.4 * modalDampingQ * Math.exp(-freqHz / 130);
      modalDb += frontBoundaryBoost;
    }

    const totalDb = roundTo(clamp(combDb + modalDb - 1.1 * modalDampingQ, -12, 12), 2);
    frequencyResponse.push({ freqHz, magnitudeDb: totalDb });
    if (freqHz >= 35 && freqHz <= 500) {
      lowBandValues.push(totalDb);
    }
  }

  const modalVarianceDb =
    lowBandValues.length > 0
      ? roundTo(Math.max(...lowBandValues) - Math.min(...lowBandValues), 1)
      : 0;

  // Impulse Response Reflectogram Spikes sorted by arrival time
  const impulseSpikes: ImpulseSpike[] = [...rays]
    .sort((a, b) => a.arrivalMs - b.arrivalMs)
    .map((r) => ({
      id: r.id,
      timeMs: r.arrivalMs,
      excessDelayMs: r.excessDelayMs,
      order: r.order,
      levelDb: r.attenuationDb,
      intensity: r.intensity,
      colorHex: r.colorHex,
      label: r.label
    }));

  // Live Web Audio Binaural HRTF & Room-Mode Biquad DSP parameters
  const midSpkX = (leftSpeaker.x + rightSpeaker.x) * 0.5;
  const midSpkZ = (leftSpeaker.z + rightSpeaker.z) * 0.5;
  // Relative vector from listener to speaker center in Web Audio HRTF coords (-Z is forward)
  const relX = clamp((midSpkX - listener.x) * 1.4, -3.5, 3.5);
  const relZ = clamp(midSpkZ - listener.z, -5.5, -0.6);
  const stereoPan = roundTo(clamp(-listener.x / 1.45 + (midSpkX / 2.2), -0.92, 0.92), 3);

  // Bare room -> lively wet reverb (~0.56) + boomy 60Hz modal lift (+4.2 dB) + bright slap (+2.6 dB)
  // Treated room -> tight studio dry (~0.14 wet) + flat tight low-end (+0.3 dB) + smooth highs (0 dB)
  const wetMix = roundTo(clamp((rt60Sec - 0.18) * 0.92, 0.1, 0.68), 3);
  const dryMix = roundTo(clamp(1.04 - wetMix * 0.42, 0.68, 1.0), 3);
  const bassModeDb = roundTo(clamp((modalDampingQ - 0.25) * 6.4, -1.5, 5.2), 2);
  const presenceGlareDb = roundTo(clamp((meanFirstOrderIntensity - 0.35) * 5.8, -1.2, 3.4), 2);
  const reflectionDensity = roundTo(clamp((meanFirstOrderIntensity + meanSecondOrderIntensity) * 0.68, 0.08, 1.0), 3);

  return {
    state,
    rays,
    directRayCount: directRays.length,
    firstOrderRayCount: firstOrderRays.length,
    secondOrderRayCount: secondOrderRays.length,
    meanFirstOrderIntensity,
    meanSecondOrderIntensity,
    sabineRt60Sec,
    eyringRt60Sec,
    rt60Sec,
    octaveRt60,
    clarityC80Db,
    phaseCoherencePct,
    stereoApexAngleDeg,
    itdMs,
    signedItdMs,
    cardasScore,
    isCardasAligned,
    treatedWallCount,
    frequencyResponse,
    modalVarianceDb,
    impulseSpikes,
    audioDsp: {
      hrtfSourcePos: { x: roundTo(relX, 3), y: 0, z: roundTo(relZ, 3) },
      stereoPan,
      wetMix,
      dryMix,
      rt60Sec,
      bassModeDb,
      presenceGlareDb,
      reflectionDensity
    }
  };
}

/**
 * Evaluates the real-time 2D/3D Floor Standing-Wave Pressure Field P(x, z, f)
 * using axial & tangential room eigenmodes cos(nx*pi*x/W)*cos(nz*pi*z/L),
 * excited by both active speaker coordinates and damped by wall low-frequency absorption.
 */
export function computeFloorStandingWaveField(
  state: ChamberSceneState,
  gridX = 44,
  gridZ = 56,
  phaseRad = 0,
  audioBassBoost = 0
): FloorStandingWaveField {
  const { dimensions: dims, leftSpeaker, rightSpeaker, walls, modeFreqHz } = state;
  const halfW = dims.widthM / 2;
  const halfL = dims.lengthM / 2;

  // Low-frequency damping factor from all 4 walls (Corner Bass Traps dramatically reduce Q!)
  const wallLowAlphas = (['front', 'left', 'right', 'rear'] as TreatableWallId[]).map((w) =>
    getSurfaceEffectiveAlpha(w, walls, modeFreqHz <= 85 ? 63 : 125)
  );
  const meanLowAlpha = wallLowAlphas.reduce((s, a) => s + a, 0) / wallLowAlphas.length;
  const bassTrapCount = (['front', 'left', 'right', 'rear'] as TreatableWallId[]).filter(
    (w) => walls[w] === 'CORNER_BASS_TRAP'
  ).length;

  // Damping ratio zeta increases sharply with bass absorption -> broadens & softens modal hotspots
  const zeta = clamp(0.055 + meanLowAlpha * 0.28 + bassTrapCount * 0.045, 0.055, 0.42);
  const modalIntensityIndex = roundTo(
    clamp(1.0 - meanLowAlpha * 1.15 - bassTrapCount * 0.08 + audioBassBoost * 0.16, 0.26, 1.0),
    3
  );

  // Enumerate axial & tangential floor modes (nx, nz) up to 4th order
  const modes: Array<{
    nx: number;
    nz: number;
    freqHz: number;
    weight: number;
    phaseShift: number;
  }> = [];

  for (let nx = 0; nx <= 4; nx++) {
    for (let nz = 0; nz <= 4; nz++) {
      if (nx === 0 && nz === 0) continue;
      const fMode =
        (SPEED_OF_SOUND_M_S / 2) *
        Math.hypot(nx / dims.widthM, nz / dims.lengthM);

      // Lorentzian excitation weight around active excitation frequency
      const bandwidth = Math.max(7.5, fMode * zeta * 1.85);
      const detune = (modeFreqHz - fMode) / bandwidth;
      const resonance = 1 / (1 + detune * detune);

      if (resonance < 0.08) continue;

      // Speaker modal coupling (sum of L + R speaker position eigenfunctions)
      const cL =
        Math.cos((nx * Math.PI * (leftSpeaker.x + halfW)) / dims.widthM) *
        Math.cos((nz * Math.PI * (leftSpeaker.z + halfL)) / dims.lengthM);
      const cR =
        Math.cos((nx * Math.PI * (rightSpeaker.x + halfW)) / dims.widthM) *
        Math.cos((nz * Math.PI * (rightSpeaker.z + halfL)) / dims.lengthM);
      const drive = (cL + cR) * 0.5;
      const axialBonus = nx === 0 || nz === 0 ? 1.22 : 0.86;
      const weight = resonance * (0.28 + 0.72 * Math.abs(drive)) * axialBonus;

      modes.push({
        nx,
        nz,
        freqHz: roundTo(fMode, 1),
        weight,
        phaseShift: (nx * 0.45 + nz * 0.62) * (drive >= 0 ? 1 : -1)
      });
    }
  }

  modes.sort((a, b) => b.weight - a.weight);
  const topModes = modes.slice(0, 7);

  const values = new Float32Array(gridX * gridZ);
  let maxAbs = 1e-5;

  // Precompute cosine basis tables for ultra-fast 60fps evaluation
  const cosXTables = topModes.map((m) => {
    const arr = new Float32Array(gridX);
    for (let ix = 0; ix < gridX; ix++) {
      const u = ix / Math.max(1, gridX - 1);
      arr[ix] = Math.cos(m.nx * Math.PI * u);
    }
    return arr;
  });
  const cosZTables = topModes.map((m) => {
    const arr = new Float32Array(gridZ);
    for (let iz = 0; iz < gridZ; iz++) {
      const v = iz / Math.max(1, gridZ - 1);
      arr[iz] = Math.cos(m.nz * Math.PI * v);
    }
    return arr;
  });

  // Temporal standing-wave oscillation (modulated cleanly so pressure nodes remain crisp)
  const temporalWeights = topModes.map(
    (m) => m.weight * (0.68 + 0.32 * Math.cos(phaseRad + m.phaseShift))
  );

  for (let iz = 0; iz < gridZ; iz++) {
    const rowOffset = iz * gridX;
    for (let ix = 0; ix < gridX; ix++) {
      let sum = 0;
      for (let k = 0; k < topModes.length; k++) {
        sum += temporalWeights[k] * cosXTables[k][ix] * cosZTables[k][iz];
      }
      values[rowOffset + ix] = sum;
      const a = Math.abs(sum);
      if (a > maxAbs) maxAbs = a;
    }
  }

  // Normalize to [-modalIntensityIndex .. +modalIntensityIndex] so bass traps visibly calm peak red zones!
  const scale = modalIntensityIndex / maxAbs;
  for (let i = 0; i < values.length; i++) {
    values[i] = clamp(values[i] * scale, -1, 1);
  }

  const standingWaveRatioDb = roundTo(clamp(3.2 + modalIntensityIndex * 11.4, 3.0, 15.5), 1);

  return {
    gridX,
    gridZ,
    modeFreqHz,
    values,
    modalIntensityIndex,
    standingWaveRatioDb,
    dominantModes: topModes.slice(0, 4).map((m) => ({
      nx: m.nx,
      nz: m.nz,
      label: `(${m.nx}, 0, ${m.nz})`,
      freqHz: m.freqHz,
      weight: roundTo(m.weight, 3)
    }))
  };
}
