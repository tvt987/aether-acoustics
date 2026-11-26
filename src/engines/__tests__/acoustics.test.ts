import { describe, expect, it } from 'vitest';
import {
  AUDIO_STEMS,
  clampEqGain,
  clampListenerPosition,
  computeParametricEqCurve,
  computeRoomCalibrationMetrics,
  createEqBandsForProfile,
  DEFAULT_EQ_BANDS,
  evaluateBiquadMagnitudeDb,
  generateLogFrequencies,
  ROOM_MATERIAL_LIST,
  SWEET_SPOT_POSITION
} from '../acoustics';

describe('Room Acoustics & 5-Band Parametric EQ DSP Engine', () => {
  it('computes physically ordered Eyring-Sabine RT60 decay across all 4 room materials', () => {
    const anechoic = computeRoomCalibrationMetrics(SWEET_SPOT_POSITION, 'anechoic');
    const cedar = computeRoomCalibrationMetrics(SWEET_SPOT_POSITION, 'cedar');
    const glass = computeRoomCalibrationMetrics(SWEET_SPOT_POSITION, 'glass');
    const concrete = computeRoomCalibrationMetrics(SWEET_SPOT_POSITION, 'concrete');

    expect(ROOM_MATERIAL_LIST).toHaveLength(4);
    expect(anechoic.rt60Sec).toBeLessThan(cedar.rt60Sec);
    expect(cedar.rt60Sec).toBeLessThan(glass.rt60Sec);
    expect(glass.rt60Sec).toBeLessThan(concrete.rt60Sec);

    // Physical sanity bounds for a 6.4m x 5.2m x 3.1m room
    expect(anechoic.rt60Sec).toBeGreaterThanOrEqual(0.08);
    expect(anechoic.rt60Sec).toBeLessThan(0.25);
    expect(concrete.rt60Sec).toBeGreaterThan(0.8);
  });

  it('locks sweet spot with symmetric path lengths at center and drops coherence off-axis', () => {
    const center = computeRoomCalibrationMetrics(SWEET_SPOT_POSITION, 'cedar');
    expect(center.inSweetSpot).toBe(true);
    expect(center.pathDeltaM).toBe(0);
    expect(center.stereoPan).toBe(0);
    expect(center.phaseCoherencePct).toBeGreaterThanOrEqual(88);

    const farLeftCorner = computeRoomCalibrationMetrics({ x: 0.1, y: 0.88 }, 'concrete');
    expect(farLeftCorner.inSweetSpot).toBe(false);
    expect(farLeftCorner.pathDeltaM).toBeGreaterThan(0.8);
    expect(farLeftCorner.phaseCoherencePct).toBeLessThan(center.phaseCoherencePct - 25);
  });

  it('steers StereoPannerNode proportionally left/right and clamps listener inside room walls', () => {
    const leftMetrics = computeRoomCalibrationMetrics({ x: 0.15, y: 0.6 }, 'cedar');
    const rightMetrics = computeRoomCalibrationMetrics({ x: 0.85, y: 0.6 }, 'cedar');

    expect(leftMetrics.stereoPan).toBeLessThan(-0.6);
    expect(rightMetrics.stereoPan).toBeGreaterThan(0.6);
    expect(leftMetrics.stereoPan).toBeGreaterThanOrEqual(-0.95);
    expect(rightMetrics.stereoPan).toBeLessThanOrEqual(0.95);

    const clamped = clampListenerPosition({ x: -1.5, y: 4.2 });
    expect(clamped.x).toBe(0.08);
    expect(clamped.y).toBe(0.9);
  });

  it('evaluates RBJ Biquad 5-band parametric EQ frequency curve accurately', () => {
    const testFreqs = [30, 60, 250, 1000, 4000, 12000, 18000];

    // All bands at 0 dB must yield exact 0 dB across entire audible spectrum
    const flatCurve = computeParametricEqCurve(DEFAULT_EQ_BANDS, testFreqs);
    expect(flatCurve.every((db) => Math.abs(db) < 0.001)).toBe(true);

    // Boosting 60Hz Sub lowshelf by +8 dB strongly lifts 30Hz/60Hz while leaving 4kHz+ untouched
    const subBoostBands = DEFAULT_EQ_BANDS.map((b) =>
      b.id === 'sub' ? { ...b, gainDb: 8 } : b
    );
    const subCurve = computeParametricEqCurve(subBoostBands, testFreqs);
    expect(subCurve[0]).toBeGreaterThan(6.0); // 30Hz deep inside lowshelf passband
    expect(subCurve[1]).toBeGreaterThan(3.0); // 60Hz corner frequency (~half gain in dB)
    expect(Math.abs(subCurve[4])).toBeLessThan(0.2); // 4kHz unaffected

    // Peaking filter at 1kHz with -6 dB cuts ~-6 dB at center 1kHz and stays near 0 dB at 60Hz & 12kHz
    const presenceBand = { ...DEFAULT_EQ_BANDS[2], gainDb: -6 };
    expect(evaluateBiquadMagnitudeDb(presenceBand, 1000)).toBeCloseTo(-6, 1);
    expect(Math.abs(evaluateBiquadMagnitudeDb(presenceBand, 60))).toBeLessThan(0.25);
    expect(Math.abs(evaluateBiquadMagnitudeDb(presenceBand, 12000))).toBeLessThan(0.25);

    // Highshelf brilliance boost at 12kHz lifts 18kHz cleanly
    const airBands = DEFAULT_EQ_BANDS.map((b) =>
      b.id === 'brilliance' ? { ...b, gainDb: 6 } : b
    );
    const airCurve = computeParametricEqCurve(airBands, testFreqs);
    expect(airCurve[6]).toBeGreaterThan(3.5);
    expect(Math.abs(airCurve[1])).toBeLessThan(0.15);
  });

  it('clamps parametric EQ gain to [-12, +12] dB and builds distinct DSP voicing presets', () => {
    expect(clampEqGain(24)).toBe(12);
    expect(clampEqGain(-30)).toBe(-12);
    expect(clampEqGain(3.26)).toBe(3.5);
    expect(clampEqGain(Number.NaN)).toBe(0);

    const warm = createEqBandsForProfile('warm');
    const spatial = createEqBandsForProfile('spatial');
    expect(warm).toHaveLength(5);
    expect(warm[0].gainDb).toBeGreaterThan(0); // +4.5 dB sub
    expect(warm[4].gainDb).toBeLessThan(0); // silky rolled-off brilliance
    expect(spatial[4].gainDb).toBeGreaterThan(0); // elevated air/brilliance
  });

  it('generates monotonic logarithmic frequency grids and exposes 3 audiophile stems', () => {
    const freqs = generateLogFrequencies(64, 20, 20000);
    expect(freqs).toHaveLength(64);
    expect(freqs[0]).toBeCloseTo(20, 2);
    expect(freqs[63]).toBeCloseTo(20000, 1);
    for (let i = 1; i < freqs.length; i++) {
      expect(freqs[i]).toBeGreaterThan(freqs[i - 1]);
    }
    expect(AUDIO_STEMS.map((s) => s.id)).toEqual([
      'sub-bass',
      'chamber-rhodes',
      'spatial-arpeggio'
    ]);
  });
});
