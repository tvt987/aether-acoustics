import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  analyzeRoomAcoustics,
  computeBiquadCoefficients,
  computeSchroederFrequencyHz,
  computeStandingWaveFrequencyHz,
  evaluateBiquadCascade,
  evaluateBoltAreaScore,
  ISO_THIRD_OCTAVE_FREQS_HZ,
  MASTERING_RT60_MAX_SEC,
  MASTERING_RT60_MIN_SEC,
  SPEED_OF_SOUND_M_S,
  type BiquadFilterType,
  type RoomAcousticsInput
} from '../roomAcousticsEngine';

interface GoldenVectors {
  schemaVersion: string;
  constants: {
    speedOfSoundMs: number;
    masteringRt60MinSec: number;
    masteringRt60MaxSec: number;
    isoThirdOctaveFreqsHz: number[];
  };
  helmholtzCases: Array<{
    id: string;
    nx: number;
    ny: number;
    nz: number;
    lengthM: number;
    widthM: number;
    heightM: number;
    expectedFreqHz: number;
  }>;
  schroederCases: Array<{
    rt60Sec: number;
    volumeM3: number;
    expectedSchroederHz: number;
  }>;
  boltCases: Array<{
    id: string;
    lengthM: number;
    widthM: number;
    heightM: number;
    expected: ReturnType<typeof evaluateBoltAreaScore>;
  }>;
  roomAnalysisCases: Array<{
    id: string;
    input: RoomAcousticsInput;
    expected: {
      volumeM3: number;
      surfaceAreaM2: number;
      baselineMidRt60Sec: number;
      treatedMidRt60Sec: number;
      rt60ReductionPct: number;
      bandsInMasteringTarget: number;
      baselineSchroederHz: number;
      schroederFreqHz: number;
      bolt: ReturnType<typeof evaluateBoltAreaScore>;
      bands: ReturnType<typeof analyzeRoomAcoustics>['bands'];
      topModes: ReturnType<typeof analyzeRoomAcoustics>['topModes'];
      autoEqFilters: ReturnType<typeof analyzeRoomAcoustics>['autoEqFilters'];
    };
  }>;
  biquadCascadeCases: Array<{
    id: string;
    sampleRateHz: number;
    filters: Array<{ type: BiquadFilterType; freqHz: number; gainDb: number; q: number }>;
    expectedCoefficients: Array<{
      b0: number;
      b1: number;
      b2: number;
      a1: number;
      a2: number;
      juryStable: boolean;
    }>;
    expectedPoints: ReturnType<typeof evaluateBiquadCascade>;
  }>;
}

const goldenPath = resolve(__dirname, '../../../tests/golden_vectors.json');
const golden: GoldenVectors = JSON.parse(readFileSync(goldenPath, 'utf-8')) as GoldenVectors;

describe('Cross-Language Golden Vectors Parity (TS <-> .NET 10)', () => {
  it('matches physical acoustic constants and 31 ISO 1/3-octave center frequencies', () => {
    expect(SPEED_OF_SOUND_M_S).toBe(golden.constants.speedOfSoundMs);
    expect(MASTERING_RT60_MIN_SEC).toBe(golden.constants.masteringRt60MinSec);
    expect(MASTERING_RT60_MAX_SEC).toBe(golden.constants.masteringRt60MaxSec);
    expect(ISO_THIRD_OCTAVE_FREQS_HZ).toEqual(golden.constants.isoThirdOctaveFreqsHz);
    expect(ISO_THIRD_OCTAVE_FREQS_HZ).toHaveLength(31);
  });

  it('matches closed-form Helmholtz room modes across axial and tangential vectors', () => {
    for (const c of golden.helmholtzCases) {
      const freq = computeStandingWaveFrequencyHz(c.nx, c.ny, c.nz, {
        lengthM: c.lengthM,
        widthM: c.widthM,
        heightM: c.heightM
      });
      expect(freq, c.id).toBeCloseTo(c.expectedFreqHz, 6);
    }
  });

  it('matches Schroeder crossover frequencies and Bolt Area polygon evaluations', () => {
    for (const s of golden.schroederCases) {
      expect(computeSchroederFrequencyHz(s.rt60Sec, s.volumeM3)).toBe(s.expectedSchroederHz);
    }
    for (const b of golden.boltCases) {
      const actual = evaluateBoltAreaScore({
        lengthM: b.lengthM,
        widthM: b.widthM,
        heightM: b.heightM
      });
      expect(actual, b.id).toEqual(b.expected);
    }
  });

  it('matches full 6-octave Sabine/Eyring RT60, top-10 modes, Auto-EQ, and monotonicity invariants', () => {
    for (const rc of golden.roomAnalysisCases) {
      const actual = analyzeRoomAcoustics(rc.input);
      expect(actual.volumeM3, rc.id).toBe(rc.expected.volumeM3);
      expect(actual.surfaceAreaM2, rc.id).toBe(rc.expected.surfaceAreaM2);
      expect(actual.baselineMidRt60Sec, rc.id).toBe(rc.expected.baselineMidRt60Sec);
      expect(actual.treatedMidRt60Sec, rc.id).toBe(rc.expected.treatedMidRt60Sec);
      expect(actual.rt60ReductionPct, rc.id).toBe(rc.expected.rt60ReductionPct);
      expect(actual.bandsInMasteringTarget, rc.id).toBe(rc.expected.bandsInMasteringTarget);
      expect(actual.baselineSchroederHz, rc.id).toBe(rc.expected.baselineSchroederHz);
      expect(actual.schroederFreqHz, rc.id).toBe(rc.expected.schroederFreqHz);
      expect(actual.bolt, rc.id).toEqual(rc.expected.bolt);
      expect(actual.bands, rc.id).toEqual(rc.expected.bands);
      expect(actual.topModes, rc.id).toEqual(rc.expected.topModes);
      expect(actual.autoEqFilters, rc.id).toEqual(rc.expected.autoEqFilters);

      for (const band of actual.bands) {
        expect(band.baselineEyringSec).toBeLessThanOrEqual(band.baselineSabineSec);
        expect(band.treatedEyringSec).toBeLessThanOrEqual(band.treatedSabineSec);
      }
    }

    // Strict per-unit panel monotonicity across Bass Traps, Broadband Absorbers, and QRD Diffusers
    for (const panelKey of ['bassTraps', 'broadbandAbsorbers', 'qrdDiffusers'] as const) {
      let prevSabine = Number.POSITIVE_INFINITY;
      let prevEyring = Number.POSITIVE_INFINITY;
      for (let count = 0; count <= 12; count++) {
        const res = analyzeRoomAcoustics({
          dimensions: { lengthM: 5.6, widthM: 4.2, heightM: 2.9 },
          surfacePreset: 'bare-concrete',
          treatment: {
            bassTraps: panelKey === 'bassTraps' ? count : 0,
            broadbandAbsorbers: panelKey === 'broadbandAbsorbers' ? count : 0,
            qrdDiffusers: panelKey === 'qrdDiffusers' ? count : 0
          }
        });
        const band500 = res.bands[2];
        expect(band500.treatedEyringSec).toBeLessThanOrEqual(band500.treatedSabineSec);
        expect(band500.treatedSabineSec).toBeLessThan(prevSabine);
        expect(band500.treatedEyringSec).toBeLessThan(prevEyring);
        prevSabine = band500.treatedSabineSec;
        prevEyring = band500.treatedEyringSec;
      }
    }
  });

  it('matches RBJ Audio EQ Cookbook 31-band biquad cascade and enforces Jury IIR stability', () => {
    for (const bc of golden.biquadCascadeCases) {
      bc.filters.forEach((f, idx) => {
        const c = computeBiquadCoefficients(f, bc.sampleRateHz);
        const exp = bc.expectedCoefficients[idx];
        expect(c.b0, `${bc.id}[${idx}].b0`).toBeCloseTo(exp.b0, 6);
        expect(c.b1, `${bc.id}[${idx}].b1`).toBeCloseTo(exp.b1, 6);
        expect(c.b2, `${bc.id}[${idx}].b2`).toBeCloseTo(exp.b2, 6);
        expect(c.a1, `${bc.id}[${idx}].a1`).toBeCloseTo(exp.a1, 6);
        expect(c.a2, `${bc.id}[${idx}].a2`).toBeCloseTo(exp.a2, 6);
        expect(Math.abs(c.a2) < 1 && Math.abs(c.a1) < 1 + c.a2).toBe(true);
        expect(exp.juryStable).toBe(true);
      });

      const points = evaluateBiquadCascade(bc.filters, ISO_THIRD_OCTAVE_FREQS_HZ, bc.sampleRateHz);
      expect(points, bc.id).toEqual(bc.expectedPoints);
    }
  });
});
