// =============================================================================
// AETHER ACOUSTICS v5.0 — SPEAKER PLACEMENT & SBIR 2D CAD PHYSICS ENGINE
// Quarter-Wave Speaker Boundary Interference Response (SBIR), Cardas Golden
// Ratio Room Placement Optimization, Equilateral 60° Stereo Geometry & ITD.
// Pure deterministic acoustics mathematics — zero UI or browser dependencies.
// =============================================================================

export const SPEED_OF_SOUND_MS = 343.0;
export const GOLDEN_RATIO = 1.61803398875;
export const CARDAS_SIDE_RATIO = 0.276;
export const CARDAS_FRONT_RATIO = 0.447;
export const PUNCH_BAND_MIN_HZ = 80;
export const PUNCH_BAND_MAX_HZ = 250;

export const PLACEMENT_LIMITS = {
  roomWidthM: { min: 3.5, max: 7.5, step: 0.1 },
  roomLengthM: { min: 4.0, max: 9.0, step: 0.1 },
  frontWallDistanceM: { min: 0.3, max: 2.8, step: 0.02 },
  sideWallDistanceM: { min: 0.3, max: 2.8, step: 0.02 },
  toeInDeg: { min: 0, max: 35, step: 1 }
} as const;

export interface SpeakerPlacementInput {
  roomWidthM: number;
  roomLengthM: number;
  frontWallDistanceM: number;
  sideWallDistanceM: number;
  listenerDistanceFromFrontM: number;
  listenerLateralOffsetM: number;
  toeInDeg: number;
}

export interface Point2DMeters {
  xM: number;
  yM: number;
}

export interface Point2DCm {
  xCm: number;
  yCm: number;
}

export interface SbirDipCurvePoint {
  freqHz: number;
  magnitudeDb: number;
}

export interface OptimalCardasPlacement {
  input: SpeakerPlacementInput;
  leftSpeakerCm: Point2DCm;
  rightSpeakerCm: Point2DCm;
  listenerCm: Point2DCm;
  frontWallDistanceCm: number;
  sideWallDistanceCm: number;
  speakerSeparationCm: number;
  recommendedToeInDeg: number;
  projectedFrontNullHz: number;
  projectedSideNullHz: number;
  projectedCardasScore: number;
}

export type CardasGrade = 'A+' | 'A' | 'B' | 'C' | 'D';

export interface SpeakerPlacementAnalysis {
  input: SpeakerPlacementInput;
  leftSpeakerM: Point2DMeters;
  rightSpeakerM: Point2DMeters;
  listenerM: Point2DMeters;
  idealEquilateralListenerM: Point2DMeters;
  speakerSeparationM: number;
  rearWallClearanceM: number;
  leftPathM: number;
  rightPathM: number;
  meanPathM: number;
  pathDeltaCm: number;
  /** Unsigned Inter-Aural Time Delay in milliseconds */
  itdMs: number;
  /** Signed ITD (+ means Left arrives earlier, - means Right arrives earlier) */
  signedItdMs: number;
  /** Vertex angle at listener between L and R speakers (ideal = 60.0°) */
  stereoApexAngleDeg: number;
  /** |stereoApexAngleDeg - 60| */
  equilateralAngleErrorDeg: number;
  /** Ideal toe-in angle aiming acoustic axes directly at centered listener */
  idealToeInDeg: number;
  /** |toeInDeg - idealToeInDeg| */
  toeInErrorDeg: number;
  /** Stereo imaging symmetry score (0 - 100) */
  stereoSymmetryScore: number;
  /** Primary quarter-wave cancellation null off the front wall: c / (4 * d_front) */
  frontNullHz: number;
  /** First constructive half-wave peak off front wall: c / (2 * d_front) */
  frontPeakHz: number;
  /** Third-order quarter-wave cancellation null off front wall: 3c / (4 * d_front) */
  frontThirdNullHz: number;
  /** Primary quarter-wave cancellation null off the side wall: c / (4 * d_side) */
  sideNullHz: number;
  /** First constructive half-wave peak off side wall: c / (2 * d_side) */
  sidePeakHz: number;
  /** Third-order quarter-wave cancellation null off side wall: 3c / (4 * d_side) */
  sideThirdNullHz: number;
  /** True when front primary null falls inside the critical 80-250 Hz punch band */
  frontNullInPunchBand: boolean;
  /** True when side primary null falls inside the critical 80-250 Hz punch band */
  sideNullInPunchBand: boolean;
  /** True when front and side primary nulls stack within 15% of one another */
  nullOverlapWarning: boolean;
  /** Ratio max(d_front, d_side) / min(d_front, d_side); Golden Ratio = 1.618 */
  boundaryStaggerRatio: number;
  /** Deepest SBIR dip inside the critical 80-250 Hz upper-bass punch band (dB, <= 0) */
  worstPunchBandDipDb: number;
  /** Cardas Golden-Ratio composite placement score (0 - 100) */
  cardasScore: number;
  cardasGrade: CardasGrade;
  /** 72 log-spaced points across 30 Hz - 400 Hz for the live SVG dip curve */
  frequencyDipCurve: SbirDipCurvePoint[];
  /** Optimal Cardas Golden-Ratio placement coordinates & telemetry for this room */
  optimalPlacement: OptimalCardasPlacement;
}

/**
 * Unoptimized realistic living-room starting baseline: speakers parked close
 * to front & side walls (~76cm / 80cm) creating stacked SBIR dips right inside
 * the 80-250 Hz upper-bass punch band, with off-center listener ITD.
 */
export const DEFAULT_SPEAKER_PLACEMENT_INPUT: SpeakerPlacementInput = {
  roomWidthM: 4.8,
  roomLengthM: 6.2,
  frontWallDistanceM: 0.76,
  sideWallDistanceM: 0.8,
  listenerDistanceFromFrontM: 3.92,
  listenerLateralOffsetM: 0.24,
  toeInDeg: 8
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundTo(v: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(v * factor) / factor;
}

/**
 * Primary quarter-wave SBIR boundary cancellation null frequency:
 * f_null = c / (4 * d)
 */
export function computeSbirQuarterWaveNullHz(distanceM: number): number {
  const safeD = Math.max(0.15, distanceM);
  return roundTo(SPEED_OF_SOUND_MS / (4.0 * safeD), 1);
}

/**
 * Computes physical upper/lower bounds for speaker and listener coordinates
 * given a listening room envelope so hardware never overlaps walls or collides.
 */
export function getPlacementBounds(
  roomWidthM: number,
  roomLengthM: number,
  frontWallDistanceM?: number
) {
  const w = clamp(roomWidthM, PLACEMENT_LIMITS.roomWidthM.min, PLACEMENT_LIMITS.roomWidthM.max);
  const l = clamp(roomLengthM, PLACEMENT_LIMITS.roomLengthM.min, PLACEMENT_LIMITS.roomLengthM.max);
  const maxSideM = roundTo(Math.max(0.35, w / 2 - 0.45), 2);
  const maxFrontM = roundTo(Math.min(PLACEMENT_LIMITS.frontWallDistanceM.max, l - 1.5), 2);
  const safeFront = clamp(
    frontWallDistanceM ?? PLACEMENT_LIMITS.frontWallDistanceM.min,
    PLACEMENT_LIMITS.frontWallDistanceM.min,
    maxFrontM
  );
  const minListenerY = roundTo(safeFront + 0.85, 2);
  const maxListenerY = roundTo(l - 0.45, 2);
  const maxLateralOffsetM = roundTo(Math.min(1.2, w / 2 - 0.35), 2);

  return {
    roomWidthM: roundTo(w, 2),
    roomLengthM: roundTo(l, 2),
    minFrontM: PLACEMENT_LIMITS.frontWallDistanceM.min,
    maxFrontM,
    minSideM: PLACEMENT_LIMITS.sideWallDistanceM.min,
    maxSideM,
    minListenerY,
    maxListenerY,
    maxLateralOffsetM
  };
}

export function sanitizePlacementInput(input: SpeakerPlacementInput): SpeakerPlacementInput {
  const baseBounds = getPlacementBounds(input.roomWidthM, input.roomLengthM);
  const frontWallDistanceM = roundTo(
    clamp(input.frontWallDistanceM, baseBounds.minFrontM, baseBounds.maxFrontM),
    2
  );
  const bounds = getPlacementBounds(
    baseBounds.roomWidthM,
    baseBounds.roomLengthM,
    frontWallDistanceM
  );
  const sideWallDistanceM = roundTo(
    clamp(input.sideWallDistanceM, bounds.minSideM, bounds.maxSideM),
    2
  );
  const listenerDistanceFromFrontM = roundTo(
    clamp(input.listenerDistanceFromFrontM, bounds.minListenerY, bounds.maxListenerY),
    2
  );
  const listenerLateralOffsetM = roundTo(
    clamp(input.listenerLateralOffsetM, -bounds.maxLateralOffsetM, bounds.maxLateralOffsetM),
    2
  );
  const toeInDeg = Math.round(
    clamp(input.toeInDeg, PLACEMENT_LIMITS.toeInDeg.min, PLACEMENT_LIMITS.toeInDeg.max)
  );

  return {
    roomWidthM: bounds.roomWidthM,
    roomLengthM: bounds.roomLengthM,
    frontWallDistanceM,
    sideWallDistanceM,
    listenerDistanceFromFrontM,
    listenerLateralOffsetM,
    toeInDeg
  };
}

/**
 * Evaluates complex first-order SBIR comb-filter pressure magnitude (dB)
 * from both front-wall and side-wall acoustic boundary reflections at a frequency.
 *
 * Includes real inverse-distance spherical reflection attenuation
 * r_ref / (r_ref + 2*d) and baffle-step directivity roll-off above ~300 Hz:
 * H(f) = 1 + rho_front(f, d_front) * exp(-j * 4*pi*f*d_front/c)
 *          + rho_side(f, d_side)   * exp(-j * 4*pi*f*d_side/c)
 *
 * At f = c / (4d), phase = pi -> exp(-j*pi) = -1 (quarter-wave cancellation dip).
 */
export function evaluateSbirMagnitudeDb(
  freqHz: number,
  frontWallDistanceM: number,
  sideWallDistanceM: number
): number {
  const f = Math.max(20, freqHz);
  const refPathM = 2.4;
  // Spherical path-length attenuation + baffle-step omnidirectional directivity roll-off
  const attenFront = refPathM / (refPathM + 2.0 * frontWallDistanceM);
  const attenSide = refPathM / (refPathM + 2.0 * sideWallDistanceM);
  const rhoFront = (0.94 * attenFront) / (1.0 + Math.pow(f / 285.0, 2));
  const rhoSide = (0.8 * attenSide) / (1.0 + Math.pow(f / 340.0, 2));

  const phiFront = (4.0 * Math.PI * f * frontWallDistanceM) / SPEED_OF_SOUND_MS;
  const phiSide = (4.0 * Math.PI * f * sideWallDistanceM) / SPEED_OF_SOUND_MS;

  const re = 1.0 + rhoFront * Math.cos(phiFront) + rhoSide * Math.cos(phiSide);
  const im = -rhoFront * Math.sin(phiFront) - rhoSide * Math.sin(phiSide);
  const mag = Math.max(0.06, Math.hypot(re, im));
  const db = 20.0 * Math.log10(mag);
  return roundTo(clamp(db, -24.0, 9.0), 2);
}

/**
 * Generates log-spaced SBIR acoustic frequency dip curve points (30 Hz - 400 Hz).
 */
export function buildSbirFrequencyDipCurve(
  frontWallDistanceM: number,
  sideWallDistanceM: number,
  pointCount = 72
): SbirDipCurvePoint[] {
  const minHz = 30;
  const maxHz = 400;
  const count = Math.max(16, pointCount);
  const points: SbirDipCurvePoint[] = [];

  for (let i = 0; i < count; i++) {
    const ratio = i / (count - 1);
    const freqHz = roundTo(minHz * Math.pow(maxHz / minHz, ratio), 1);
    const magnitudeDb = evaluateSbirMagnitudeDb(freqHz, frontWallDistanceM, sideWallDistanceM);
    points.push({ freqHz, magnitudeDb });
  }

  return points;
}

/**
 * Computes optimal Cardas Golden-Ratio speaker & sweet-spot placement for any
 * rectangular listening room (3.5-7.5m x 4.0-9.0m), guaranteeing:
 * 1. Both primary front & side SBIR cancellation nulls sit cleanly below 80 Hz
 *    (shifted out of the critical 80-250 Hz upper-bass punch band).
 * 2. Front and side distances stay staggered (~Golden Ratio 1.618:1) so dips never stack.
 * 3. Exact 60° equilateral stereo triangle with 0.00 ms ITD and >= 0.65m rear clearance.
 */
export function computeOptimalCardasInput(
  roomWidthM: number,
  roomLengthM: number
): SpeakerPlacementInput {
  const bounds = getPlacementBounds(roomWidthM, roomLengthM);
  const w = bounds.roomWidthM;
  const l = bounds.roomLengthM;

  // Minimum distance required to place quarter-wave null cleanly below 80 Hz:
  // d > 343 / (4 * 80) = 1.071875 m -> use 1.10 m (~78.0 Hz)
  const minSub80M = 1.1;
  const minRearClearanceM = 0.65;
  const equilateralHeightFactor = Math.sqrt(3) / 2;

  // Start from George Cardas Golden Ratio rectangular placement:
  // d_side = 0.276 * W, d_front = 0.447 * W (ratio = 1.6196 ≈ phi)
  let dSide = Math.max(CARDAS_SIDE_RATIO * w, Math.min(minSub80M, (w - 1.24) / 2));
  dSide = clamp(dSide, bounds.minSideM, bounds.maxSideM);

  let dFront = Math.max(CARDAS_FRONT_RATIO * w, dSide * GOLDEN_RATIO);
  dFront = clamp(dFront, minSub80M, bounds.maxFrontM);

  let separation = w - 2 * dSide;
  let listenerY = dFront + equilateralHeightFactor * separation;

  // For wide, shallow rooms where pure 0.447*W pushes the equilateral apex too close to
  // the rear wall, smoothly pull d_front forward (still >= 1.12m, < 80 Hz) and widen d_side
  // so both nulls remain sub-80 Hz, staggered, and the equilateral 60° triangle fits cleanly.
  if (listenerY > l - minRearClearanceM) {
    const availableDepth = l - minRearClearanceM;

    // First try trimming d_front while preserving staggered ratio & sub-80 Hz front null
    const maxFrontForCurrentSep = availableDepth - equilateralHeightFactor * separation;
    if (maxFrontForCurrentSep >= minSub80M && Math.abs(maxFrontForCurrentSep - dSide) >= 0.35) {
      dFront = clamp(maxFrontForCurrentSep, minSub80M, bounds.maxFrontM);
    } else {
      // Wide-shallow geometry: park front at 1.12m (76.6 Hz) and pull speakers inward
      // so d_side >= 1.55 * d_front (non-overlapping Golden stagger in reverse!)
      dFront = clamp(1.12, bounds.minFrontM, bounds.maxFrontM);
      const maxSep = Math.max(1.15, (availableDepth - dFront) / equilateralHeightFactor);
      const neededSide = (w - maxSep) / 2;
      dSide = clamp(Math.max(dSide, neededSide), bounds.minSideM, bounds.maxSideM);

      // Ensure front and side distances never coincide (avoid stacked SBIR null)
      if (Math.abs(dSide - dFront) < 0.36) {
        dSide = clamp(dFront * 1.48, bounds.minSideM, bounds.maxSideM);
      }
    }

    separation = w - 2 * dSide;
    listenerY = dFront + equilateralHeightFactor * separation;
  }

  // Final rounding and exact equilateral Y sync
  dSide = roundTo(clamp(dSide, bounds.minSideM, bounds.maxSideM), 2);
  dFront = roundTo(clamp(dFront, bounds.minFrontM, bounds.maxFrontM), 2);
  separation = w - 2 * dSide;

  const finalBounds = getPlacementBounds(w, l, dFront);
  listenerY = roundTo(
    clamp(dFront + equilateralHeightFactor * separation, finalBounds.minListenerY, finalBounds.maxListenerY),
    2
  );

  // Exact on-axis toe-in toward equilateral apex (~30°)
  const idealToeIn = Math.round(
    clamp(
      (Math.atan2(separation / 2, Math.max(0.1, listenerY - dFront)) * 180) / Math.PI,
      PLACEMENT_LIMITS.toeInDeg.min,
      PLACEMENT_LIMITS.toeInDeg.max
    )
  );

  return sanitizePlacementInput({
    roomWidthM: w,
    roomLengthM: l,
    frontWallDistanceM: dFront,
    sideWallDistanceM: dSide,
    listenerDistanceFromFrontM: listenerY,
    listenerLateralOffsetM: 0,
    toeInDeg: idealToeIn
  });
}

function gradeFromScore(score: number): CardasGrade {
  if (score >= 92) return 'A+';
  if (score >= 82) return 'A';
  if (score >= 68) return 'B';
  if (score >= 52) return 'C';
  return 'D';
}

function computeCoreMetrics(rawInput: SpeakerPlacementInput) {
  const input = sanitizePlacementInput(rawInput);
  const w = input.roomWidthM;
  const l = input.roomLengthM;
  const dFront = input.frontWallDistanceM;
  const dSide = input.sideWallDistanceM;

  const leftSpeakerM: Point2DMeters = { xM: roundTo(dSide, 3), yM: roundTo(dFront, 3) };
  const rightSpeakerM: Point2DMeters = { xM: roundTo(w - dSide, 3), yM: roundTo(dFront, 3) };
  const listenerM: Point2DMeters = {
    xM: roundTo(w / 2 + input.listenerLateralOffsetM, 3),
    yM: roundTo(input.listenerDistanceFromFrontM, 3)
  };

  const speakerSeparationM = roundTo(Math.max(0.5, rightSpeakerM.xM - leftSpeakerM.xM), 3);
  const rearWallClearanceM = roundTo(Math.max(0, l - listenerM.yM), 3);

  const idealEquilateralListenerM: Point2DMeters = {
    xM: roundTo(w / 2, 3),
    yM: roundTo(
      clamp(dFront + (Math.sqrt(3) / 2) * speakerSeparationM, dFront + 0.85, l - 0.45),
      3
    )
  };

  const leftPathM = Math.hypot(listenerM.xM - leftSpeakerM.xM, listenerM.yM - leftSpeakerM.yM);
  const rightPathM = Math.hypot(listenerM.xM - rightSpeakerM.xM, listenerM.yM - rightSpeakerM.yM);
  const meanPathM = (leftPathM + rightPathM) / 2;

  const signedPathDeltaM = rightPathM - leftPathM;
  const pathDeltaCm = roundTo(Math.abs(signedPathDeltaM) * 100, 1);
  const signedItdMs = roundTo((signedPathDeltaM / SPEED_OF_SOUND_MS) * 1000, 2);
  const itdMs = roundTo(Math.abs(signedItdMs), 2);

  // Law of cosines for exact stereo triangle apex angle at listener
  const cosApex = clamp(
    (leftPathM * leftPathM + rightPathM * rightPathM - speakerSeparationM * speakerSeparationM) /
      Math.max(0.0001, 2 * leftPathM * rightPathM),
    -1,
    1
  );
  const stereoApexAngleDeg = roundTo((Math.acos(cosApex) * 180) / Math.PI, 1);
  const equilateralAngleErrorDeg = roundTo(Math.abs(stereoApexAngleDeg - 60.0), 1);

  const depthToListener = Math.max(0.15, listenerM.yM - dFront);
  const idealToeInDeg = roundTo(
    clamp((Math.atan2(speakerSeparationM / 2, depthToListener) * 180) / Math.PI, 0, 35),
    1
  );
  const toeInErrorDeg = roundTo(Math.abs(input.toeInDeg - idealToeInDeg), 1);

  // SBIR primary quarter-wave nulls, half-wave peaks & 3rd-order nulls
  const frontNullHz = computeSbirQuarterWaveNullHz(dFront);
  const frontPeakHz = roundTo(SPEED_OF_SOUND_MS / (2.0 * dFront), 1);
  const frontThirdNullHz = roundTo((3.0 * SPEED_OF_SOUND_MS) / (4.0 * dFront), 1);

  const sideNullHz = computeSbirQuarterWaveNullHz(dSide);
  const sidePeakHz = roundTo(SPEED_OF_SOUND_MS / (2.0 * dSide), 1);
  const sideThirdNullHz = roundTo((3.0 * SPEED_OF_SOUND_MS) / (4.0 * dSide), 1);

  const frontNullInPunchBand = frontNullHz >= PUNCH_BAND_MIN_HZ && frontNullHz <= PUNCH_BAND_MAX_HZ;
  const sideNullInPunchBand = sideNullHz >= PUNCH_BAND_MIN_HZ && sideNullHz <= PUNCH_BAND_MAX_HZ;

  const minD = Math.min(dFront, dSide);
  const maxD = Math.max(dFront, dSide);
  const boundaryStaggerRatio = roundTo(maxD / Math.max(0.1, minD), 2);
  const nullOverlapWarning =
    Math.abs(frontNullHz - sideNullHz) / Math.max(frontNullHz, sideNullHz) < 0.16;

  // Full SBIR comb-filter response curve (30 - 400 Hz)
  const frequencyDipCurve = buildSbirFrequencyDipCurve(dFront, dSide, 72);

  // Evaluate worst dip across the critical 80-250 Hz upper-bass punch band
  let worstPunchBandDipDb = 0;
  for (let f = PUNCH_BAND_MIN_HZ; f <= PUNCH_BAND_MAX_HZ; f += 5) {
    const db = evaluateSbirMagnitudeDb(f, dFront, dSide);
    if (db < worstPunchBandDipDb) worstPunchBandDipDb = db;
  }
  worstPunchBandDipDb = roundTo(worstPunchBandDipDb, 2);

  // --- Stereo Imaging Symmetry Score (0 - 100) ---
  // Penalize ITD Haas shift, equilateral apex angle error, toe-in misalignment, and rear-wall closeness
  const itdScore = clamp(1.0 - itdMs / 1.4, 0, 1);
  const apexSymScore = clamp(1.0 - equilateralAngleErrorDeg / 28.0, 0, 1);
  const toeScore = clamp(1.0 - Math.max(0, toeInErrorDeg - 3.0) / 28.0, 0, 1);
  const rearScore = clamp((rearWallClearanceM - 0.35) / 0.85, 0.2, 1.0);
  const stereoSymmetryScore = Math.round(
    clamp(itdScore * 52 + apexSymScore * 24 + toeScore * 14 + rearScore * 10, 0, 100)
  );

  // --- Cardas Golden-Ratio Placement Score (0 - 100) ---
  // 1. Punch-band SBIR clearance (36 pts)
  let sbirClearancePts = 36;
  if (frontNullInPunchBand) sbirClearancePts -= 15;
  if (sideNullInPunchBand) sbirClearancePts -= 12;
  if (nullOverlapWarning) sbirClearancePts -= 9;
  const punchDipPenalty = clamp((Math.abs(worstPunchBandDipDb) - 4.5) * 0.9, 0, 8);
  sbirClearancePts = clamp(sbirClearancePts - punchDipPenalty, 0, 36);

  // 2. Boundary stagger / Cardas Golden Ratio geometry (24 pts)
  const staggerDelta = Math.abs(boundaryStaggerRatio - GOLDEN_RATIO);
  const staggerPts = clamp(16 * (1 - staggerDelta / 0.95), 0, 16);
  const cardasTargetSide = CARDAS_SIDE_RATIO * w;
  const cardasTargetFront = CARDAS_FRONT_RATIO * w;
  const sideRatioProximity = clamp(1 - Math.abs(dSide - cardasTargetSide) / (w * 0.25), 0, 1);
  const frontRatioProximity = clamp(1 - Math.abs(dFront - cardasTargetFront) / (w * 0.3), 0, 1);
  const cardasRatioPts = staggerPts + (sideRatioProximity * 4 + frontRatioProximity * 4);

  // 3. Equilateral 60° triangle & toe-in lock (25 pts)
  const equilateralPts = clamp(18 * (1 - equilateralAngleErrorDeg / 22.0), 0, 18);
  const toeInPts = clamp(7 * (1 - Math.max(0, toeInErrorDeg - 2.5) / 25.0), 0, 7);

  // 4. Stereo symmetry (ITD) & rear-wall clearance (15 pts)
  const symmetryPts = clamp(11 * itdScore, 0, 11);
  const rearPts = clamp(4 * clamp((rearWallClearanceM - 0.35) / 0.45, 0, 1), 0, 4);

  const cardasScore = Math.round(
    clamp(sbirClearancePts + cardasRatioPts + equilateralPts + toeInPts + symmetryPts + rearPts, 0, 100)
  );
  const cardasGrade = gradeFromScore(cardasScore);

  return {
    input,
    leftSpeakerM,
    rightSpeakerM,
    listenerM,
    idealEquilateralListenerM,
    speakerSeparationM,
    rearWallClearanceM,
    leftPathM: roundTo(leftPathM, 3),
    rightPathM: roundTo(rightPathM, 3),
    meanPathM: roundTo(meanPathM, 3),
    pathDeltaCm,
    itdMs,
    signedItdMs,
    stereoApexAngleDeg,
    equilateralAngleErrorDeg,
    idealToeInDeg,
    toeInErrorDeg,
    stereoSymmetryScore,
    frontNullHz,
    frontPeakHz,
    frontThirdNullHz,
    sideNullHz,
    sidePeakHz,
    sideThirdNullHz,
    frontNullInPunchBand,
    sideNullInPunchBand,
    nullOverlapWarning,
    boundaryStaggerRatio,
    worstPunchBandDipDb,
    cardasScore,
    cardasGrade,
    frequencyDipCurve
  };
}

/**
 * Full deterministic Speaker Placement & SBIR analysis including
 * optimal Cardas Golden-Ratio target coordinates in centimeters.
 */
export function analyzeSpeakerPlacement(rawInput: SpeakerPlacementInput): SpeakerPlacementAnalysis {
  const core = computeCoreMetrics(rawInput);
  const optimalInput = computeOptimalCardasInput(core.input.roomWidthM, core.input.roomLengthM);
  const optimalCore = computeCoreMetrics(optimalInput);

  const optimalPlacement: OptimalCardasPlacement = {
    input: optimalCore.input,
    leftSpeakerCm: {
      xCm: roundTo(optimalCore.leftSpeakerM.xM * 100, 1),
      yCm: roundTo(optimalCore.leftSpeakerM.yM * 100, 1)
    },
    rightSpeakerCm: {
      xCm: roundTo(optimalCore.rightSpeakerM.xM * 100, 1),
      yCm: roundTo(optimalCore.rightSpeakerM.yM * 100, 1)
    },
    listenerCm: {
      xCm: roundTo(optimalCore.listenerM.xM * 100, 1),
      yCm: roundTo(optimalCore.listenerM.yM * 100, 1)
    },
    frontWallDistanceCm: roundTo(optimalCore.input.frontWallDistanceM * 100, 1),
    sideWallDistanceCm: roundTo(optimalCore.input.sideWallDistanceM * 100, 1),
    speakerSeparationCm: roundTo(optimalCore.speakerSeparationM * 100, 1),
    recommendedToeInDeg: optimalCore.input.toeInDeg,
    projectedFrontNullHz: optimalCore.frontNullHz,
    projectedSideNullHz: optimalCore.sideNullHz,
    projectedCardasScore: optimalCore.cardasScore
  };

  return {
    ...core,
    optimalPlacement
  };
}
