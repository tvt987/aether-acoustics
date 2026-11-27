import { describe, expect, it } from 'vitest';
import { DEFAULT_EQ_BANDS } from '../acoustics';
import {
  analyzeRoomAcoustics,
  computeBiquadCoefficients,
  computeRoomStandingWaveModes,
  computeSchroederFrequencyHz,
  computeSixBandRt60,
  computeStandingWaveFrequencyHz,
  DEFAULT_ROOM_ACOUSTICS_INPUT,
  evaluateBoltAreaScore,
  evaluateBiquadCascade,
  generateAutoCorrectionEqFilters,
  ISO_THIRD_OCTAVE_FREQS_HZ,
  mapAutoEqToFiveBandStudioEq,
  MASTERING_RT60_MAX_SEC,
  MASTERING_RT60_MIN_SEC,
  OCTAVE_BANDS,
  optimizeRoomTreatment,
  ROOM_SURFACE_PRESETS,
  sanitizeRoomAcousticsInput,
  SPEED_OF_SOUND_M_S
} from '../roomAcousticsEngine';

describe('Room Axial Standing-Wave & Acoustic Treatment Optimizer Engine', () => {
  it('computes exact first-order axial mode frequencies using f = (c/2)*sqrt((nx/L)^2 + (ny/W)^2 + (nz/H)^2)', () => {
    const dims = { lengthM: 6.86, widthM: 5.0, heightM: 3.43 };
    expect(computeStandingWaveFrequencyHz(1, 0, 0, dims)).toBeCloseTo(SPEED_OF_SOUND_M_S / (2 * 6.86), 4);
    expect(computeStandingWaveFrequencyHz(0, 1, 0, dims)).toBeCloseTo(SPEED_OF_SOUND_M_S / (2 * 5.0), 4);
    expect(computeStandingWaveFrequencyHz(0, 0, 1, dims)).toBeCloseTo(SPEED_OF_SOUND_M_S / (2 * 3.43), 4);
  });

  it('computes exact second-order axial and tangential mode frequencies', () => {
    const dims = { lengthM: 6.0, widthM: 4.0, heightM: 3.0 };
    const f200 = computeStandingWaveFrequencyHz(2, 0, 0, dims);
    const f110 = computeStandingWaveFrequencyHz(1, 1, 0, dims);
    const expected110 = (SPEED_OF_SOUND_M_S / 2) * Math.sqrt((1 / 6) ** 2 + (1 / 4) ** 2);
    expect(f200).toBeCloseTo(SPEED_OF_SOUND_M_S / 6.0, 4);
    expect(f110).toBeCloseTo(expected110, 4);
  });

  it('scales standing-wave modes inversely when room dimensions double', () => {
    const small = { lengthM: 4.0, widthM: 3.0, heightM: 2.5 };
    const large = { lengthM: 8.0, widthM: 6.0, heightM: 5.0 };
    const fSmall = computeStandingWaveFrequencyHz(1, 1, 0, small);
    const fLarge = computeStandingWaveFrequencyHz(1, 1, 0, large);
    expect(fSmall / fLarge).toBeCloseTo(2.0, 5);
  });

  it('computes exact Schroeder frequency fs = 2000 * sqrt(RT60 / V)', () => {
    const fs = computeSchroederFrequencyHz(0.4, 100);
    expect(fs).toBeCloseTo(2000 * Math.sqrt(0.4 / 100), 1);
    expect(computeSchroederFrequencyHz(0.9, 60)).toBeGreaterThan(computeSchroederFrequencyHz(0.3, 60));
    expect(computeSchroederFrequencyHz(0.4, 40)).toBeGreaterThan(computeSchroederFrequencyHz(0.4, 120));
  });

  it('computes exact baseline Sabine and Eyring RT60 equations across all 6 octave bands', () => {
    const dims = { lengthM: 5.0, widthM: 4.0, heightM: 3.0 };
    const V = 60;
    const S = 2 * (20 + 15 + 12); // 94 m^2
    const preset = ROOM_SURFACE_PRESETS['timber-living-room'];
    const { volumeM3, surfaceAreaM2, bands } = computeSixBandRt60(dims, preset, {
      bassTraps: 0,
      broadbandAbsorbers: 0,
      qrdDiffusers: 0
    });

    expect(volumeM3).toBe(V);
    expect(surfaceAreaM2).toBe(S);
    expect(bands).toHaveLength(6);
    expect(bands.map((b) => b.band)).toEqual(OCTAVE_BANDS.map((b) => b.key));

    for (const band of bands) {
      const alpha = preset.absorption[band.band];
      const expectedSabine = (0.161 * V) / (S * alpha);
      const expectedEyring = (0.161 * V) / (-S * Math.log(1 - alpha));
      expect(band.baselineSabineSec).toBeCloseTo(expectedSabine, 2);
      expect(band.baselineEyringSec).toBeCloseTo(expectedEyring, 2);
      expect(band.treatedSabineSec).toBe(band.baselineSabineSec);
      expect(band.treatedEyringSec).toBe(band.baselineEyringSec);
    }
  });

  it('enforces physical Eyring <= Sabine invariant across all presets and treatment levels', () => {
    const presets = ['bare-concrete', 'timber-living-room', 'treated-mastering-suite'] as const;
    for (const surfacePreset of presets) {
      for (const panelLevel of [0, 4, 12]) {
        const result = analyzeRoomAcoustics({
          dimensions: { lengthM: 6.2, widthM: 4.6, heightM: 3.1 },
          surfacePreset,
          treatment: {
            bassTraps: panelLevel,
            broadbandAbsorbers: panelLevel,
            qrdDiffusers: Math.min(panelLevel, 8)
          }
        });
        for (const band of result.bands) {
          expect(band.baselineEyringSec).toBeLessThanOrEqual(band.baselineSabineSec);
          expect(band.treatedEyringSec).toBeLessThanOrEqual(band.treatedSabineSec);
        }
      }
    }
  });

  it('strictly decreases Sabine and Eyring RT60 monotonically as Bass Traps increase', () => {
    let prevSabine125 = Number.POSITIVE_INFINITY;
    let prevEyring125 = Number.POSITIVE_INFINITY;
    for (let traps = 0; traps <= 16; traps += 2) {
      const res = analyzeRoomAcoustics({
        dimensions: { lengthM: 5.6, widthM: 4.2, heightM: 2.9 },
        surfacePreset: 'bare-concrete',
        treatment: { bassTraps: traps, broadbandAbsorbers: 0, qrdDiffusers: 0 }
      });
      const band125 = res.bands[0];
      expect(band125.treatedSabineSec).toBeLessThan(prevSabine125);
      expect(band125.treatedEyringSec).toBeLessThan(prevEyring125);
      prevSabine125 = band125.treatedSabineSec;
      prevEyring125 = band125.treatedEyringSec;
    }
  });

  it('strictly decreases Sabine and Eyring RT60 monotonically as Broadband Absorbers increase', () => {
    let prevMidSabine = Number.POSITIVE_INFINITY;
    let prevMidEyring = Number.POSITIVE_INFINITY;
    for (let panels = 0; panels <= 24; panels += 3) {
      const res = analyzeRoomAcoustics({
        dimensions: { lengthM: 6.0, widthM: 4.5, heightM: 3.0 },
        surfacePreset: 'timber-living-room',
        treatment: { bassTraps: 2, broadbandAbsorbers: panels, qrdDiffusers: 0 }
      });
      const band1k = res.bands[3];
      expect(band1k.treatedSabineSec).toBeLessThan(prevMidSabine);
      expect(band1k.treatedEyringSec).toBeLessThan(prevMidEyring);
      prevMidSabine = band1k.treatedSabineSec;
      prevMidEyring = band1k.treatedEyringSec;
    }
  });

  it('strictly decreases RT60 monotonically as QRD Diffusers increase', () => {
    let prevMidEyring = Number.POSITIVE_INFINITY;
    for (let diffusers = 0; diffusers <= 16; diffusers += 4) {
      const res = analyzeRoomAcoustics({
        dimensions: { lengthM: 5.5, widthM: 4.1, heightM: 2.8 },
        surfacePreset: 'bare-concrete',
        treatment: { bassTraps: 0, broadbandAbsorbers: 0, qrdDiffusers: diffusers }
      });
      expect(res.treatedMidRt60Sec).toBeLessThan(prevMidEyring);
      prevMidEyring = res.treatedMidRt60Sec;
    }
  });

  it('orders baseline RT60 strictly as Bare Concrete > Timber Living Room > Treated Mastering Suite', () => {
    const dims = { lengthM: 5.8, widthM: 4.3, heightM: 3.0 };
    const zeroTreatment = { bassTraps: 0, broadbandAbsorbers: 0, qrdDiffusers: 0 };
    const concrete = analyzeRoomAcoustics({ dimensions: dims, surfacePreset: 'bare-concrete', treatment: zeroTreatment });
    const timber = analyzeRoomAcoustics({ dimensions: dims, surfacePreset: 'timber-living-room', treatment: zeroTreatment });
    const mastering = analyzeRoomAcoustics({ dimensions: dims, surfacePreset: 'treated-mastering-suite', treatment: zeroTreatment });

    expect(concrete.baselineMidRt60Sec).toBeGreaterThan(timber.baselineMidRt60Sec);
    expect(timber.baselineMidRt60Sec).toBeGreaterThan(mastering.baselineMidRt60Sec);
    for (let i = 0; i < 6; i++) {
      expect(concrete.bands[i].baselineEyringSec).toBeGreaterThan(timber.bands[i].baselineEyringSec);
      expect(timber.bands[i].baselineEyringSec).toBeGreaterThan(mastering.bands[i].baselineEyringSec);
    }
  });

  it('reduces Schroeder crossover frequency when acoustic treatment lowers RT60', () => {
    const untreated = analyzeRoomAcoustics({
      dimensions: { lengthM: 5.6, widthM: 4.2, heightM: 2.9 },
      surfacePreset: 'bare-concrete',
      treatment: { bassTraps: 0, broadbandAbsorbers: 0, qrdDiffusers: 0 }
    });
    const treated = analyzeRoomAcoustics({
      dimensions: { lengthM: 5.6, widthM: 4.2, heightM: 2.9 },
      surfacePreset: 'bare-concrete',
      treatment: { bassTraps: 8, broadbandAbsorbers: 12, qrdDiffusers: 4 }
    });
    expect(treated.schroederFreqHz).toBeLessThan(untreated.schroederFreqHz);
    expect(treated.rt60ReductionPct).toBeGreaterThan(40);
  });

  it('grades classic Bolt Area optimal room ratios inside the Bolt polygon as A / A+', () => {
    // Ratio 1 : 1.45 : 1.93 (well inside Bolt Area)
    const boltOptimal = evaluateBoltAreaScore({ lengthM: 5.6, widthM: 4.2, heightM: 2.9 });
    expect(boltOptimal.insideBoltArea).toBe(true);
    expect(boltOptimal.score).toBeGreaterThanOrEqual(85);
    expect(['A+', 'A']).toContain(boltOptimal.grade);
    expect(boltOptimal.degenerateWarning).toBe(false);
  });

  it('heavily penalizes cubic / degenerate room dimensions (L = W = H)', () => {
    const cube = evaluateBoltAreaScore({ lengthM: 3.5, widthM: 3.5, heightM: 3.5 });
    expect(cube.insideBoltArea).toBe(false);
    expect(cube.degenerateWarning).toBe(true);
    expect(cube.score).toBeLessThan(45);
    expect(cube.grade).toBe('D');
  });

  it('treats Length/Width transposition symmetrically in Bolt Area evaluation', () => {
    const a = evaluateBoltAreaScore({ lengthM: 5.8, widthM: 4.2, heightM: 2.9 });
    const b = evaluateBoltAreaScore({ lengthM: 4.2, widthM: 5.8, heightM: 2.9 });
    expect(a.score).toBe(b.score);
    expect(a.grade).toBe(b.grade);
    expect(a.ratioLabel).toBe(b.ratioLabel);
  });

  it('produces only axial and tangential modes (never oblique) sorted ascending by frequency', () => {
    const modes = computeRoomStandingWaveModes({ lengthM: 5.6, widthM: 4.2, heightM: 2.9 }, 0.25, 0.30);
    expect(modes.length).toBeGreaterThan(15);
    for (let i = 0; i < modes.length; i++) {
      const m = modes[i];
      const nonZero = (m.nx > 0 ? 1 : 0) + (m.ny > 0 ? 1 : 0) + (m.nz > 0 ? 1 : 0);
      expect([1, 2]).toContain(nonZero);
      expect(m.type).toBe(nonZero === 1 ? 'axial' : 'tangential');
      if (i > 0) {
        expect(m.freqHz).toBeGreaterThanOrEqual(modes[i - 1].freqHz);
      }
    }
  });

  it('detects modal clustering in square/cubic rooms with elevated excess dB', () => {
    const cubeModes = computeRoomStandingWaveModes({ lengthM: 4.0, widthM: 4.0, heightM: 4.0 }, 0.05, 0.06);
    const primaryCube = cubeModes.find((m) => m.nx === 1 && m.ny === 0 && m.nz === 0);
    expect(primaryCube).toBeDefined();
    expect(primaryCube!.clustered).toBe(true);
    expect(primaryCube!.excessDb).toBeGreaterThan(10);
  });

  it('returns exactly 10 top standing-wave modes ordered by descending severity', () => {
    const analysis = analyzeRoomAcoustics(DEFAULT_ROOM_ACOUSTICS_INPUT);
    expect(analysis.topModes).toHaveLength(10);
    for (let i = 1; i < analysis.topModes.length; i++) {
      expect(analysis.topModes[i - 1].excessDb).toBeGreaterThanOrEqual(analysis.topModes[i].excessDb);
    }
  });

  it('generates 3 to 5 strictly negative peaking Auto-Correction EQ filters with narrow surgical Q', () => {
    const analysis = analyzeRoomAcoustics(DEFAULT_ROOM_ACOUSTICS_INPUT);
    expect(analysis.autoEqFilters.length).toBeGreaterThanOrEqual(3);
    expect(analysis.autoEqFilters.length).toBeLessThanOrEqual(5);

    for (const f of analysis.autoEqFilters) {
      expect(f.type).toBe('peaking');
      expect(f.gainDb).toBeLessThanOrEqual(-2.0);
      expect(f.gainDb).toBeGreaterThanOrEqual(-9.5);
      expect(f.q).toBeGreaterThanOrEqual(4.0);
      expect(f.q).toBeLessThanOrEqual(10.0);
    }
  });

  it('returns Auto-EQ filters sorted in ascending frequency order with spaced center frequencies', () => {
    const analysis = analyzeRoomAcoustics({
      dimensions: { lengthM: 6.4, widthM: 4.7, heightM: 3.1 },
      surfacePreset: 'bare-concrete',
      treatment: { bassTraps: 0, broadbandAbsorbers: 0, qrdDiffusers: 0 }
    });
    const filters = analysis.autoEqFilters;
    for (let i = 1; i < filters.length; i++) {
      expect(filters[i].freqHz).toBeGreaterThan(filters[i - 1].freqHz);
    }
  });

  it('evaluates Audio EQ Cookbook biquad peaking filter to match exact center gain and 0 dB unity away from f0', () => {
    const points = evaluateBiquadCascade(
      [{ type: 'peaking', freqHz: 1000, gainDb: -6.0, q: 5.0 }],
      [40, 1000, 16000],
      48000
    );
    expect(points[0].magnitudeDb).toBeCloseTo(0, 1);
    expect(points[1].magnitudeDb).toBeCloseTo(-6.0, 2);
    expect(points[2].magnitudeDb).toBeCloseTo(0, 1);
  });

  it('evaluates biquad lowshelf and highshelf filters accurately across ISO 1/3-octave grid', () => {
    expect(ISO_THIRD_OCTAVE_FREQS_HZ).toHaveLength(31);
    const low = evaluateBiquadCascade(
      [{ type: 'lowshelf', freqHz: 200, gainDb: 6.0, q: 0.707 }],
      ISO_THIRD_OCTAVE_FREQS_HZ,
      48000
    );
    const high = evaluateBiquadCascade(
      [{ type: 'highshelf', freqHz: 4000, gainDb: -6.0, q: 0.707 }],
      ISO_THIRD_OCTAVE_FREQS_HZ,
      48000
    );
    expect(low[0].magnitudeDb).toBeGreaterThan(5.5); // 20 Hz near full +6dB shelf
    expect(low[low.length - 1].magnitudeDb).toBeCloseTo(0, 1); // 20 kHz near 0dB
    expect(high[0].magnitudeDb).toBeCloseTo(0, 1);
    expect(high[high.length - 1].magnitudeDb).toBeLessThan(-5.0);
  });

  it('produces finite, stable normalized biquad coefficients for extreme valid parameters', () => {
    const coeffs = computeBiquadCoefficients(
      { type: 'peaking', freqHz: 32.5, gainDb: -9.5, q: 8.5 },
      48000
    );
    expect(Number.isFinite(coeffs.b0)).toBe(true);
    expect(Number.isFinite(coeffs.a1)).toBe(true);
    expect(Number.isFinite(coeffs.a2)).toBe(true);
    // Jury stability criterion for 2nd-order IIR: |a2| < 1 and |a1| < 1 + a2
    expect(Math.abs(coeffs.a2)).toBeLessThan(1);
    expect(Math.abs(coeffs.a1)).toBeLessThan(1 + coeffs.a2);
  });

  it('sanitizes out-of-range dimensions and panel counts safely to specification bounds', () => {
    const clean = sanitizeRoomAcousticsInput({
      dimensions: { lengthM: 1.0, widthM: 99.0, heightM: 0.5 },
      surfacePreset: 'timber-living-room',
      treatment: { bassTraps: -5, broadbandAbsorbers: 100, qrdDiffusers: 42 }
    });
    expect(clean.dimensions.lengthM).toBe(3.0);
    expect(clean.dimensions.widthM).toBe(8.0);
    expect(clean.dimensions.heightM).toBe(2.4);
    expect(clean.treatment.bassTraps).toBe(0);
    expect(clean.treatment.broadbandAbsorbers).toBe(24);
    expect(clean.treatment.qrdDiffusers).toBe(16);
  });

  it('optimizes panel counts for a reflective room to achieve Mastering Band target RT60 (0.25s - 0.45s)', () => {
    const dims = { lengthM: 5.6, widthM: 4.2, heightM: 2.9 };
    const recommended = optimizeRoomTreatment(dims, 'timber-living-room');
    const result = analyzeRoomAcoustics({
      dimensions: dims,
      surfacePreset: 'timber-living-room',
      treatment: recommended
    });
    expect(result.treatedMidRt60Sec).toBeGreaterThanOrEqual(MASTERING_RT60_MIN_SEC);
    expect(result.treatedMidRt60Sec).toBeLessThanOrEqual(MASTERING_RT60_MAX_SEC);
    expect(result.bandsInMasteringTarget).toBeGreaterThanOrEqual(4);
  });

  it('projects Auto-Correction EQ cleanly onto the 5-band live studio EQ within safe [-12, +12] dB limits', () => {
    const analysis = analyzeRoomAcoustics({
      dimensions: { lengthM: 5.6, widthM: 4.2, heightM: 2.9 },
      surfacePreset: 'bare-concrete',
      treatment: { bassTraps: 0, broadbandAbsorbers: 0, qrdDiffusers: 0 }
    });
    const synced = mapAutoEqToFiveBandStudioEq(analysis.autoEqFilters, DEFAULT_EQ_BANDS);
    expect(synced).toHaveLength(DEFAULT_EQ_BANDS.length);
    for (const band of synced) {
      expect(band.gainDb).toBeGreaterThanOrEqual(-12);
      expect(band.gainDb).toBeLessThanOrEqual(12);
    }
    // At least sub or warmth band should receive a negative cut matching low-frequency room modes
    expect(Math.min(synced[0].gainDb, synced[1].gainDb)).toBeLessThan(0);
  });

  it('falls back cleanly if generateAutoCorrectionEqFilters receives tightly clustered modes', () => {
    const fakeModes = [
      { nx: 1, ny: 0, nz: 0, label: '(1,0,0)', type: 'axial' as const, axisLabel: 'L1', freqHz: 42.9, order: 1, excessDb: 12.1, clustered: true },
      { nx: 0, ny: 1, nz: 0, label: '(0,1,0)', type: 'axial' as const, axisLabel: 'W1', freqHz: 43.1, order: 1, excessDb: 12.0, clustered: true },
      { nx: 0, ny: 0, nz: 1, label: '(0,0,1)', type: 'axial' as const, axisLabel: 'H1', freqHz: 43.2, order: 1, excessDb: 11.9, clustered: true }
    ];
    const filters = generateAutoCorrectionEqFilters(fakeModes, 180);
    expect(filters).toHaveLength(3);
    expect(filters.every((f) => f.gainDb < 0)).toBe(true);
  });
});
