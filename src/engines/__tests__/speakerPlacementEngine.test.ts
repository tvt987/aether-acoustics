import { describe, expect, it } from 'vitest';
import {
  analyzeSpeakerPlacement,
  buildSbirFrequencyDipCurve,
  computeOptimalCardasInput,
  computeSbirQuarterWaveNullHz,
  DEFAULT_SPEAKER_PLACEMENT_INPUT,
  evaluateSbirMagnitudeDb,
  getPlacementBounds,
  PUNCH_BAND_MAX_HZ,
  PUNCH_BAND_MIN_HZ,
  sanitizePlacementInput,
  SPEED_OF_SOUND_MS,
  type SpeakerPlacementInput
} from '../speakerPlacementEngine';

describe('speakerPlacementEngine — SBIR quarter-wave physics & Cardas Golden Ratio', () => {
  it('computes exact quarter-wave cancellation null f = c / (4 * d)', () => {
    expect(computeSbirQuarterWaveNullHz(1.0)).toBeCloseTo(SPEED_OF_SOUND_MS / 4, 1);
    expect(computeSbirQuarterWaveNullHz(0.8575)).toBeCloseTo(100.0, 1);
    expect(computeSbirQuarterWaveNullHz(2.0)).toBeCloseTo(42.9, 1);
    expect(computeSbirQuarterWaveNullHz(0.5)).toBeCloseTo(171.5, 1);
  });

  it('guards minimum distance floor to prevent division-by-zero or infinite Hz', () => {
    const f = computeSbirQuarterWaveNullHz(0);
    expect(Number.isFinite(f)).toBe(true);
    expect(f).toBeGreaterThan(500);
  });

  it('clamps room dimensions, speaker spacing, listener bounds, and toe-in safely', () => {
    const sanitized = sanitizePlacementInput({
      roomWidthM: 1.0,
      roomLengthM: 20.0,
      frontWallDistanceM: -5.0,
      sideWallDistanceM: 9.0,
      listenerDistanceFromFrontM: 50.0,
      listenerLateralOffsetM: 12.0,
      toeInDeg: 99
    });

    expect(sanitized.roomWidthM).toBe(3.5);
    expect(sanitized.roomLengthM).toBe(9.0);
    expect(sanitized.frontWallDistanceM).toBe(0.3);
    expect(sanitized.sideWallDistanceM).toBeLessThanOrEqual(3.5 / 2 - 0.45);
    expect(sanitized.listenerDistanceFromFrontM).toBeLessThanOrEqual(9.0 - 0.45);
    expect(sanitized.listenerLateralOffsetM).toBeLessThanOrEqual(1.2);
    expect(sanitized.toeInDeg).toBe(35);
  });

  it('guarantees minimum 0.90m stereo separation across all valid room widths', () => {
    for (const width of [3.5, 4.2, 5.5, 7.5]) {
      const bounds = getPlacementBounds(width, 6.0);
      expect(width - 2 * bounds.maxSideM).toBeGreaterThanOrEqual(0.89);
    }
  });

  it('identifies front & side SBIR punch-band nulls and stacked overlap on baseline setup', () => {
    const analysis = analyzeSpeakerPlacement(DEFAULT_SPEAKER_PLACEMENT_INPUT);
    expect(analysis.frontNullHz).toBeCloseTo(112.8, 1);
    expect(analysis.sideNullHz).toBeCloseTo(107.2, 1);
    expect(analysis.frontNullInPunchBand).toBe(true);
    expect(analysis.sideNullInPunchBand).toBe(true);
    expect(analysis.nullOverlapWarning).toBe(true);
    expect(analysis.worstPunchBandDipDb).toBeLessThan(-8.0);
    expect(analysis.cardasScore).toBeLessThan(60);
  });

  it('computes exact symmetric left/right speaker coordinates inside room envelope', () => {
    const analysis = analyzeSpeakerPlacement({
      roomWidthM: 5.0,
      roomLengthM: 6.5,
      frontWallDistanceM: 1.4,
      sideWallDistanceM: 1.1,
      listenerDistanceFromFrontM: 3.8,
      listenerLateralOffsetM: 0,
      toeInDeg: 25
    });

    expect(analysis.leftSpeakerM).toEqual({ xM: 1.1, yM: 1.4 });
    expect(analysis.rightSpeakerM).toEqual({ xM: 3.9, yM: 1.4 });
    expect(analysis.speakerSeparationM).toBeCloseTo(2.8, 2);
    expect(analysis.listenerM).toEqual({ xM: 2.5, yM: 3.8 });
    expect(analysis.rearWallClearanceM).toBeCloseTo(2.7, 2);
  });

  it('achieves exact 60.0 deg equilateral stereo apex and 0.00 ms ITD on geometric sweet spot', () => {
    const width = 5.0;
    const dSide = 1.3;
    const dFront = 1.8;
    const separation = width - 2 * dSide; // 2.4 m
    const eqListenerY = dFront + (Math.sqrt(3) / 2) * separation;

    const analysis = analyzeSpeakerPlacement({
      roomWidthM: width,
      roomLengthM: 6.5,
      frontWallDistanceM: dFront,
      sideWallDistanceM: dSide,
      listenerDistanceFromFrontM: eqListenerY,
      listenerLateralOffsetM: 0,
      toeInDeg: 30
    });

    expect(analysis.stereoApexAngleDeg).toBeCloseTo(60.0, 0);
    expect(analysis.equilateralAngleErrorDeg).toBeLessThanOrEqual(0.3);
    expect(analysis.itdMs).toBe(0);
    expect(analysis.signedItdMs).toBe(0);
    expect(analysis.pathDeltaCm).toBe(0);
    expect(analysis.idealToeInDeg).toBeCloseTo(30.0, 0);
    expect(analysis.stereoSymmetryScore).toBeGreaterThanOrEqual(98);
  });

  it('computes positive ITD (left ear earlier) when listener shifts toward left speaker', () => {
    const centered = analyzeSpeakerPlacement({
      roomWidthM: 4.8,
      roomLengthM: 6.2,
      frontWallDistanceM: 1.6,
      sideWallDistanceM: 1.2,
      listenerDistanceFromFrontM: 3.7,
      listenerLateralOffsetM: 0,
      toeInDeg: 28
    });

    const leftShifted = analyzeSpeakerPlacement({
      ...centered.input,
      listenerLateralOffsetM: -0.4
    });

    expect(leftShifted.leftPathM).toBeLessThan(leftShifted.rightPathM);
    expect(leftShifted.signedItdMs).toBeGreaterThan(0.5);
    expect(leftShifted.itdMs).toBeCloseTo(leftShifted.signedItdMs, 2);
    expect(leftShifted.stereoSymmetryScore).toBeLessThan(centered.stereoSymmetryScore);
  });

  it('computes negative signed ITD (right ear earlier) when listener shifts right', () => {
    const rightShifted = analyzeSpeakerPlacement({
      roomWidthM: 4.8,
      roomLengthM: 6.2,
      frontWallDistanceM: 1.6,
      sideWallDistanceM: 1.2,
      listenerDistanceFromFrontM: 3.7,
      listenerLateralOffsetM: 0.45,
      toeInDeg: 28
    });

    expect(rightShifted.rightPathM).toBeLessThan(rightShifted.leftPathM);
    expect(rightShifted.signedItdMs).toBeLessThan(-0.5);
    expect(rightShifted.itdMs).toBeCloseTo(Math.abs(rightShifted.signedItdMs), 2);
  });

  it('reduces stereo symmetry score monotonically as lateral offset grows', () => {
    const base: SpeakerPlacementInput = {
      roomWidthM: 5.0,
      roomLengthM: 6.4,
      frontWallDistanceM: 2.0,
      sideWallDistanceM: 1.38,
      listenerDistanceFromFrontM: 3.94,
      listenerLateralOffsetM: 0,
      toeInDeg: 30
    };

    const s0 = analyzeSpeakerPlacement({ ...base, listenerLateralOffsetM: 0.0 }).stereoSymmetryScore;
    const s1 = analyzeSpeakerPlacement({ ...base, listenerLateralOffsetM: 0.25 }).stereoSymmetryScore;
    const s2 = analyzeSpeakerPlacement({ ...base, listenerLateralOffsetM: 0.6 }).stereoSymmetryScore;
    const s3 = analyzeSpeakerPlacement({ ...base, listenerLateralOffsetM: 1.0 }).stereoSymmetryScore;

    expect(s0).toBeGreaterThan(s1);
    expect(s1).toBeGreaterThan(s2);
    expect(s2).toBeGreaterThan(s3);
  });

  it('narrows stereo apex angle when listener moves further back and widens when moving closer', () => {
    const base: SpeakerPlacementInput = {
      roomWidthM: 4.8,
      roomLengthM: 6.8,
      frontWallDistanceM: 1.5,
      sideWallDistanceM: 1.2,
      listenerDistanceFromFrontM: 3.6,
      listenerLateralOffsetM: 0,
      toeInDeg: 26
    };

    const near = analyzeSpeakerPlacement({ ...base, listenerDistanceFromFrontM: 2.8 });
    const mid = analyzeSpeakerPlacement(base);
    const far = analyzeSpeakerPlacement({ ...base, listenerDistanceFromFrontM: 5.4 });

    expect(near.stereoApexAngleDeg).toBeGreaterThan(mid.stereoApexAngleDeg);
    expect(mid.stereoApexAngleDeg).toBeGreaterThan(far.stereoApexAngleDeg);
  });

  it('produces deep SBIR notch right at quarter-wave null when front and side distances coincide', () => {
    const d = 0.8575; // exact 100 Hz quarter-wave null
    const dipAt100 = evaluateSbirMagnitudeDb(100, d, d);
    const peakAt200 = evaluateSbirMagnitudeDb(200, d, d);

    expect(dipAt100).toBeLessThan(-10.0);
    expect(peakAt200).toBeGreaterThan(2.0);
  });

  it('shows smaller worst-case dip when front & side walls are staggered vs stacked', () => {
    const stackedDip = evaluateSbirMagnitudeDb(100, 0.86, 0.86);
    const staggeredDip = evaluateSbirMagnitudeDb(100, 1.85, 1.14);

    expect(staggeredDip).toBeGreaterThan(stackedDip + 6.0);
  });

  it('generates 72 ascending log-spaced SBIR frequency dip curve points from 30Hz to 400Hz', () => {
    const curve = buildSbirFrequencyDipCurve(1.4, 1.0, 72);
    expect(curve).toHaveLength(72);
    expect(curve[0].freqHz).toBeCloseTo(30, 0);
    expect(curve[curve.length - 1].freqHz).toBeCloseTo(400, 0);
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i].freqHz).toBeGreaterThan(curve[i - 1].freqHz);
      expect(curve[i].magnitudeDb).toBeGreaterThanOrEqual(-24);
      expect(curve[i].magnitudeDb).toBeLessThanOrEqual(9);
    }
  });

  it('computes half-wave peak (2x null) and 3rd harmonic null (3x null) accurately', () => {
    const analysis = analyzeSpeakerPlacement({
      ...DEFAULT_SPEAKER_PLACEMENT_INPUT,
      frontWallDistanceM: 1.5,
      sideWallDistanceM: 1.0
    });

    expect(analysis.frontPeakHz).toBeCloseTo(analysis.frontNullHz * 2, 0);
    expect(analysis.frontThirdNullHz).toBeCloseTo(analysis.frontNullHz * 3, 0);
    expect(analysis.sidePeakHz).toBeCloseTo(analysis.sideNullHz * 2, 0);
    expect(analysis.sideThirdNullHz).toBeCloseTo(analysis.sideNullHz * 3, 0);
  });

  it('Cardas optimizer dramatically improves score and clears 80-250 Hz punch band on default room', () => {
    const baseline = analyzeSpeakerPlacement(DEFAULT_SPEAKER_PLACEMENT_INPUT);
    const optimizedInput = computeOptimalCardasInput(
      DEFAULT_SPEAKER_PLACEMENT_INPUT.roomWidthM,
      DEFAULT_SPEAKER_PLACEMENT_INPUT.roomLengthM
    );
    const optimized = analyzeSpeakerPlacement(optimizedInput);

    expect(optimized.frontNullHz).toBeLessThan(PUNCH_BAND_MIN_HZ);
    expect(optimized.sideNullHz).toBeLessThan(PUNCH_BAND_MIN_HZ);
    expect(optimized.frontNullInPunchBand).toBe(false);
    expect(optimized.sideNullInPunchBand).toBe(false);
    expect(optimized.nullOverlapWarning).toBe(false);
    expect(optimized.equilateralAngleErrorDeg).toBeLessThanOrEqual(0.5);
    expect(optimized.itdMs).toBe(0);
    expect(optimized.cardasScore).toBeGreaterThanOrEqual(94);
    expect(optimized.cardasGrade).toBe('A+');
    expect(optimized.cardasScore).toBeGreaterThan(baseline.cardasScore + 40);
    expect(optimized.worstPunchBandDipDb).toBeGreaterThan(baseline.worstPunchBandDipDb);
  });

  it('Cardas optimizer keeps BOTH primary SBIR nulls below 80 Hz across narrow, medium, and large rooms', () => {
    const testRooms: [number, number][] = [
      [3.5, 4.0],
      [3.8, 5.2],
      [4.6, 6.0],
      [5.4, 7.2],
      [6.5, 8.5],
      [7.5, 9.0]
    ];

    for (const [w, l] of testRooms) {
      const opt = analyzeSpeakerPlacement(computeOptimalCardasInput(w, l));
      expect(opt.frontNullHz).toBeLessThan(PUNCH_BAND_MIN_HZ);
      expect(opt.sideNullHz).toBeLessThan(PUNCH_BAND_MIN_HZ);
      expect(opt.frontNullInPunchBand).toBe(false);
      expect(opt.sideNullInPunchBand).toBe(false);
      expect(opt.nullOverlapWarning).toBe(false);
      expect(opt.equilateralAngleErrorDeg).toBeLessThanOrEqual(0.8);
      expect(opt.itdMs).toBe(0);
      expect(opt.rearWallClearanceM).toBeGreaterThanOrEqual(0.6);
      expect(opt.cardasScore).toBeGreaterThanOrEqual(88);
    }
  });

  it('Cardas optimizer handles extreme wide-shallow rooms (7.5m x 4.0m) without clipping walls', () => {
    const optInput = computeOptimalCardasInput(7.5, 4.0);
    const opt = analyzeSpeakerPlacement(optInput);

    expect(opt.frontNullHz).toBeLessThan(PUNCH_BAND_MIN_HZ);
    expect(opt.sideNullHz).toBeLessThan(PUNCH_BAND_MIN_HZ);
    expect(opt.nullOverlapWarning).toBe(false);
    expect(opt.equilateralAngleErrorDeg).toBeLessThanOrEqual(1.0);
    expect(opt.rearWallClearanceM).toBeGreaterThanOrEqual(0.6);
    expect(opt.leftSpeakerM.xM).toBeGreaterThan(0.3);
    expect(opt.rightSpeakerM.xM).toBeLessThan(7.2);
    expect(opt.listenerM.yM).toBeLessThan(4.0);
  });

  it('Cardas optimizer matches golden-ratio 0.276*W & 0.447*W proportions in standard studio rooms', () => {
    const w = 5.0;
    const l = 7.0;
    const opt = computeOptimalCardasInput(w, l);

    expect(opt.sideWallDistanceM).toBeCloseTo(0.276 * w, 1);
    expect(opt.frontWallDistanceM).toBeCloseTo(0.447 * w, 1);
    expect(opt.frontWallDistanceM / opt.sideWallDistanceM).toBeCloseTo(1.618, 1);
  });

  it('returns consistent optimalPlacement centimeter coordinates matching meter analysis', () => {
    const analysis = analyzeSpeakerPlacement(DEFAULT_SPEAKER_PLACEMENT_INPUT);
    const opt = analysis.optimalPlacement;

    expect(opt.leftSpeakerCm.xCm).toBeCloseTo(opt.sideWallDistanceCm, 1);
    expect(opt.leftSpeakerCm.yCm).toBeCloseTo(opt.frontWallDistanceCm, 1);
    expect(opt.rightSpeakerCm.xCm).toBeCloseTo(
      DEFAULT_SPEAKER_PLACEMENT_INPUT.roomWidthM * 100 - opt.sideWallDistanceCm,
      1
    );
    expect(opt.speakerSeparationCm).toBeCloseTo(
      opt.rightSpeakerCm.xCm - opt.leftSpeakerCm.xCm,
      1
    );
    expect(opt.listenerCm.xCm).toBeCloseTo((DEFAULT_SPEAKER_PLACEMENT_INPUT.roomWidthM * 100) / 2, 1);
    expect(opt.projectedCardasScore).toBeGreaterThanOrEqual(94);
  });

  it('applying optimalPlacement.input back into analyzeSpeakerPlacement reproduces projected score exactly', () => {
    const initial = analyzeSpeakerPlacement(DEFAULT_SPEAKER_PLACEMENT_INPUT);
    const reanalyzed = analyzeSpeakerPlacement(initial.optimalPlacement.input);

    expect(reanalyzed.cardasScore).toBe(initial.optimalPlacement.projectedCardasScore);
    expect(reanalyzed.frontNullHz).toBe(initial.optimalPlacement.projectedFrontNullHz);
    expect(reanalyzed.sideNullHz).toBe(initial.optimalPlacement.projectedSideNullHz);
  });

  it('penalizes toe-in error when speakers fire straight ahead (0 deg) vs aimed at equilateral sweet spot', () => {
    const optInput = computeOptimalCardasInput(4.8, 6.2);
    const aimed = analyzeSpeakerPlacement({ ...optInput, toeInDeg: 30 });
    const parallel = analyzeSpeakerPlacement({ ...optInput, toeInDeg: 0 });

    expect(aimed.toeInErrorDeg).toBeLessThan(1.0);
    expect(parallel.toeInErrorDeg).toBeGreaterThan(25.0);
    expect(aimed.cardasScore).toBeGreaterThan(parallel.cardasScore);
    expect(aimed.stereoSymmetryScore).toBeGreaterThan(parallel.stereoSymmetryScore);
  });

  it('detects when a boundary null crosses above 250 Hz (flush-wall regime)', () => {
    const flush = analyzeSpeakerPlacement({
      roomWidthM: 4.8,
      roomLengthM: 6.2,
      frontWallDistanceM: 0.3,
      sideWallDistanceM: 1.3,
      listenerDistanceFromFrontM: 3.5,
      listenerLateralOffsetM: 0,
      toeInDeg: 22
    });

    expect(flush.frontNullHz).toBeGreaterThan(PUNCH_BAND_MAX_HZ);
    expect(flush.frontNullInPunchBand).toBe(false);
    expect(flush.sideNullHz).toBeLessThan(PUNCH_BAND_MIN_HZ);
    expect(flush.sideNullInPunchBand).toBe(false);
  });

  it('penalizes sitting pressed against the rear wall compared to adequate rear clearance', () => {
    const base: SpeakerPlacementInput = {
      roomWidthM: 4.6,
      roomLengthM: 5.5,
      frontWallDistanceM: 1.4,
      sideWallDistanceM: 1.25,
      listenerDistanceFromFrontM: 3.3,
      listenerLateralOffsetM: 0,
      toeInDeg: 28
    };
    const breathable = analyzeSpeakerPlacement(base);
    const rearWallHug = analyzeSpeakerPlacement({
      ...base,
      listenerDistanceFromFrontM: 5.05 // only 0.45m clearance
    });

    expect(rearWallHug.rearWallClearanceM).toBeLessThan(0.5);
    expect(breathable.cardasScore).toBeGreaterThan(rearWallHug.cardasScore);
  });

  it('computes boundaryStaggerRatio >= 1.0 regardless of whether front or side distance is larger', () => {
    const frontLarger = analyzeSpeakerPlacement({
      ...DEFAULT_SPEAKER_PLACEMENT_INPUT,
      roomWidthM: 5.4,
      frontWallDistanceM: 2.0,
      sideWallDistanceM: 1.0
    });
    const sideLarger = analyzeSpeakerPlacement({
      ...DEFAULT_SPEAKER_PLACEMENT_INPUT,
      roomWidthM: 5.4,
      frontWallDistanceM: 1.0,
      sideWallDistanceM: 2.0
    });

    expect(frontLarger.boundaryStaggerRatio).toBe(2.0);
    expect(sideLarger.boundaryStaggerRatio).toBe(2.0);
  });
});
