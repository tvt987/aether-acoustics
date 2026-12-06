import { describe, expect, it } from 'vitest';
import {
  ACOUSTICS_ACTIVITY_PHASES,
  advanceActivityDirectorState,
  clampAnimationDt,
  createInitialActivityDirectorState,
  getActivityPhaseSpec,
  getNextActivityPhaseId,
  getPreviousActivityPhaseId,
  sampleDirectorChoreography,
  selectActivityPhase,
  toggleActivityAutoCycle
} from '../acousticsActivityDirector';

const UI_EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe('Wave 18 Acoustics Living World Activity Director Engine', () => {
  it('defines exactly 4 bilingual mastering phases with zero UI emojis', () => {
    expect(ACOUSTICS_ACTIVITY_PHASES).toHaveLength(4);
    expect(ACOUSTICS_ACTIVITY_PHASES.map((p) => p.id)).toEqual([
      'sweet-spot-listen',
      'qrd-sweep',
      'hrtf-spatial',
      'master-signoff'
    ]);

    expect(ACOUSTICS_ACTIVITY_PHASES[0].labelEn).toBe('Sweet-Spot Listen');
    expect(ACOUSTICS_ACTIVITY_PHASES[0].labelVi).toBe('Nghe Điểm Ngọt');
    expect(ACOUSTICS_ACTIVITY_PHASES[1].labelEn).toBe('QRD Sweep');
    expect(ACOUSTICS_ACTIVITY_PHASES[1].labelVi).toBe('Đo Tán Âm QRD');
    expect(ACOUSTICS_ACTIVITY_PHASES[2].labelEn).toBe('HRTF Spatial');
    expect(ACOUSTICS_ACTIVITY_PHASES[2].labelVi).toBe('Âm Hình 3D HRTF');
    expect(ACOUSTICS_ACTIVITY_PHASES[3].labelEn).toBe('Master Sign-Off');
    expect(ACOUSTICS_ACTIVITY_PHASES[3].labelVi).toBe('Chốt Master Audiophile');

    for (const phase of ACOUSTICS_ACTIVITY_PHASES) {
      expect(UI_EMOJI_RE.test(phase.labelEn)).toBe(false);
      expect(UI_EMOJI_RE.test(phase.labelVi)).toBe(false);
      expect(UI_EMOJI_RE.test(phase.captionEn)).toBe(false);
      expect(UI_EMOJI_RE.test(phase.captionVi)).toBe(false);
      expect(UI_EMOJI_RE.test(phase.telemetryEn)).toBe(false);
      expect(UI_EMOJI_RE.test(phase.telemetryVi)).toBe(false);
      expect(phase.targetDurationSec).toBeGreaterThan(0);
    }
  });

  it('cycles phase IDs forward and backward cleanly with circular wrap-around', () => {
    expect(getNextActivityPhaseId('sweet-spot-listen')).toBe('qrd-sweep');
    expect(getNextActivityPhaseId('qrd-sweep')).toBe('hrtf-spatial');
    expect(getNextActivityPhaseId('hrtf-spatial')).toBe('master-signoff');
    expect(getNextActivityPhaseId('master-signoff')).toBe('sweet-spot-listen');

    expect(getPreviousActivityPhaseId('sweet-spot-listen')).toBe('master-signoff');
    expect(getPreviousActivityPhaseId('qrd-sweep')).toBe('sweet-spot-listen');
    expect(getPreviousActivityPhaseId('hrtf-spatial')).toBe('qrd-sweep');
    expect(getPreviousActivityPhaseId('master-signoff')).toBe('hrtf-spatial');
  });

  it('initializes at Sweet-Spot Listen with Auto-Cycle active and supports manual phase lock', () => {
    const init = createInitialActivityDirectorState();
    expect(init.activePhaseId).toBe('sweet-spot-listen');
    expect(init.autoCycle).toBe(true);
    expect(init.phaseElapsedSec).toBe(0);
    expect(init.cycleCount).toBe(0);
    expect(init.lastTransitionSource).toBe('init');

    const manual = selectActivityPhase(init, 'qrd-sweep');
    expect(manual.activePhaseId).toBe('qrd-sweep');
    expect(manual.autoCycle).toBe(false);
    expect(manual.phaseElapsedSec).toBe(0);
    expect(manual.lastTransitionSource).toBe('manual');

    const resumed = toggleActivityAutoCycle(manual);
    expect(resumed.autoCycle).toBe(true);
    expect(resumed.activePhaseId).toBe('qrd-sweep');
  });

  it('advances deterministically through all 4 phases and increments cycleCount on full loop', () => {
    let state = createInitialActivityDirectorState({ autoCycle: true });

    const d1 = getActivityPhaseSpec('sweet-spot-listen').targetDurationSec;
    const d2 = getActivityPhaseSpec('qrd-sweep').targetDurationSec;
    const d3 = getActivityPhaseSpec('hrtf-spatial').targetDurationSec;
    const d4 = getActivityPhaseSpec('master-signoff').targetDurationSec;

    state = advanceActivityDirectorState(state, d1 + 0.1);
    expect(state.activePhaseId).toBe('qrd-sweep');
    expect(state.lastTransitionSource).toBe('auto');
    expect(state.cycleCount).toBe(0);

    state = advanceActivityDirectorState(state, d2);
    expect(state.activePhaseId).toBe('hrtf-spatial');

    state = advanceActivityDirectorState(state, d3);
    expect(state.activePhaseId).toBe('master-signoff');

    state = advanceActivityDirectorState(state, d4);
    expect(state.activePhaseId).toBe('sweet-spot-listen');
    expect(state.cycleCount).toBe(1);
  });

  it('keeps the selected phase locked while autoCycle is false even as elapsed time progresses', () => {
    const locked = selectActivityPhase(createInitialActivityDirectorState(), 'hrtf-spatial', {
      pauseAutoCycle: true
    });
    const advanced = advanceActivityDirectorState(locked, 25.0);
    expect(advanced.activePhaseId).toBe('hrtf-spatial');
    expect(advanced.phaseElapsedSec).toBeCloseTo(25.0, 5);
    expect(advanced.cycleCount).toBe(0);
  });

  it('clamps animation dt safely into [0, 0.05] for smooth SwiftShader & 60 FPS motion', () => {
    expect(clampAnimationDt(-0.2)).toBe(0);
    expect(clampAnimationDt(0)).toBe(0);
    expect(clampAnimationDt(Number.NaN)).toBe(0);
    expect(clampAnimationDt(0.016)).toBeCloseTo(0.016, 6);
    expect(clampAnimationDt(0.13)).toBe(0.05);
    expect(clampAnimationDt(2.5)).toBe(0.05);
  });

  it('assigns distinct physical choreography weights per studio phase and bounded fader/VU telemetry', () => {
    const listen = getActivityPhaseSpec('sweet-spot-listen');
    const qrd = getActivityPhaseSpec('qrd-sweep');
    const hrtf = getActivityPhaseSpec('hrtf-spatial');
    const signoff = getActivityPhaseSpec('master-signoff');

    expect(qrd.deployQrdDiffusers).toBe(true);
    expect(qrd.qrdBeamIntensity).toBe(1.0);
    expect(qrd.qrdBeamIntensity).toBeGreaterThan(listen.qrdBeamIntensity);

    expect(hrtf.hrtfOrbitIntensity).toBe(1.0);
    expect(hrtf.hrtfOrbitIntensity).toBeGreaterThan(qrd.hrtfOrbitIntensity);

    expect(signoff.approvalHaloIntensity).toBe(1.0);
    expect(signoff.approvalGesture).toBe(1.0);
    expect(signoff.lockLinearMasterEq).toBe(true);

    for (const phase of ACOUSTICS_ACTIVITY_PHASES) {
      const state = selectActivityPhase(createInitialActivityDirectorState(), phase.id);
      const sample = sampleDirectorChoreography(state, 2.35);
      expect(sample.faderLevels).toHaveLength(8);
      for (const lvl of sample.faderLevels) {
        expect(lvl).toBeGreaterThanOrEqual(0.08);
        expect(lvl).toBeLessThanOrEqual(0.95);
      }
      expect(sample.vuLeft).toBeGreaterThanOrEqual(0.12);
      expect(sample.vuLeft).toBeLessThanOrEqual(1.0);
      expect(sample.vuRight).toBeGreaterThanOrEqual(0.12);
      expect(sample.vuRight).toBeLessThanOrEqual(1.0);
      expect(sample.sweepProgress).toBeGreaterThanOrEqual(0);
      expect(sample.sweepProgress).toBeLessThan(1);
    }
  });
});
