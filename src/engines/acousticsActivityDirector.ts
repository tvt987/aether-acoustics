export type AcousticsActivityPhaseId =
  | 'sweet-spot-listen'
  | 'qrd-sweep'
  | 'hrtf-spatial'
  | 'master-signoff';

export type LivingWavefrontMode =
  | 'golden-converge'
  | 'cyan-qrd-sweep'
  | 'hrtf-binaural'
  | 'emerald-flat-master';

export type MicFeedbackMode =
  | 'standby-emerald'
  | 'calibration-cyan'
  | 'spatial-pulse'
  | 'verified-emerald';

export interface AcousticsActivityPhaseSpec {
  readonly id: AcousticsActivityPhaseId;
  readonly stepNumber: number;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly badgeEn: string;
  readonly badgeVi: string;
  readonly captionEn: string;
  readonly captionVi: string;
  readonly telemetryEn: string;
  readonly telemetryVi: string;
  readonly accentHex: string;
  readonly secondaryHex: string;
  readonly targetDurationSec: number;
  readonly deployQrdDiffusers: boolean;
  readonly lockLinearMasterEq: boolean;
  readonly wavefrontMode: LivingWavefrontMode;
  readonly micMode: MicFeedbackMode;
  readonly headNodAmp: number;
  readonly headYawBias: number;
  readonly faderActivity: number;
  readonly approvalGesture: number;
  readonly qrdBeamIntensity: number;
  readonly hrtfOrbitIntensity: number;
  readonly approvalHaloIntensity: number;
}

export const ACOUSTICS_ACTIVITY_PHASES: readonly AcousticsActivityPhaseSpec[] = [
  {
    id: 'sweet-spot-listen',
    stepNumber: 1,
    labelEn: 'Sweet-Spot Listen',
    labelVi: 'Nghe Điểm Ngọt',
    badgeEn: '01 LISTEN',
    badgeVi: '01 THẨM ÂM',
    captionEn:
      'Chief mastering engineer audits stereo depth while warm golden wavefronts converge at the sweet-spot chair.',
    captionVi:
      'Kỹ sư trưởng thẩm âm trường stereo khi sóng âm vàng ấm hội tụ chuẩn xác tại ghế điểm ngọt.',
    telemetryEn: 'ITD 0.00ms · 60° Apex',
    telemetryVi: 'ITD 0.00ms · Đỉnh 60°',
    accentHex: '#eab308',
    secondaryHex: '#f59e0b',
    targetDurationSec: 7.5,
    deployQrdDiffusers: false,
    lockLinearMasterEq: false,
    wavefrontMode: 'golden-converge',
    micMode: 'standby-emerald',
    headNodAmp: 0.095,
    headYawBias: -0.08,
    faderActivity: 0.42,
    approvalGesture: 0,
    qrdBeamIntensity: 0.16,
    hrtfOrbitIntensity: 0.14,
    approvalHaloIntensity: 0
  },
  {
    id: 'qrd-sweep',
    stepNumber: 2,
    labelEn: 'QRD Sweep',
    labelVi: 'Đo Tán Âm QRD',
    badgeEn: '02 QRD SWEEP',
    badgeVi: '02 ĐO QRD',
    captionEn:
      'Cyan calibration sweep rings bounce off the Nordic Oak QRD-7 diffusers to the tripod mic as the engineer trims the desk.',
    captionVi:
      'Vòng sóng hiệu chuẩn xanh lam phản xạ từ tán âm gỗ sồi QRD-7 về micro chân đế khi kỹ sư tinh chỉnh bàn trộn.',
    telemetryEn: 'QRD-7 n² mod 7 · 500Hz–4.2kHz',
    telemetryVi: 'QRD-7 n² mod 7 · 500Hz–4.2kHz',
    accentHex: '#22d3ee',
    secondaryHex: '#06b6d4',
    targetDurationSec: 8.0,
    deployQrdDiffusers: true,
    lockLinearMasterEq: false,
    wavefrontMode: 'cyan-qrd-sweep',
    micMode: 'calibration-cyan',
    headNodAmp: 0.045,
    headYawBias: 0.24,
    faderActivity: 0.96,
    approvalGesture: 0,
    qrdBeamIntensity: 1.0,
    hrtfOrbitIntensity: 0.18,
    approvalHaloIntensity: 0
  },
  {
    id: 'hrtf-spatial',
    stepNumber: 3,
    labelEn: 'HRTF Spatial',
    labelVi: 'Âm Hình 3D HRTF',
    badgeEn: '03 HRTF 360',
    badgeVi: '03 HRTF 360',
    captionEn:
      '360-degree binaural acoustic rings orbit the listener head cleanly while the engineer trims console faders.',
    captionVi:
      'Vòng âm hình 3D HRTF xoay 360 độ quanh đầu người nghe khi kỹ sư cân chỉnh thanh gạt bàn điều khiển.',
    telemetryEn: 'HRTF 360° · Phase 98.4%',
    telemetryVi: 'HRTF 360° · Đồng Pha 98.4%',
    accentHex: '#38bdf8',
    secondaryHex: '#f5b841',
    targetDurationSec: 8.0,
    deployQrdDiffusers: true,
    lockLinearMasterEq: false,
    wavefrontMode: 'hrtf-binaural',
    micMode: 'spatial-pulse',
    headNodAmp: 0.075,
    headYawBias: 0.06,
    faderActivity: 0.78,
    approvalGesture: 0,
    qrdBeamIntensity: 0.42,
    hrtfOrbitIntensity: 1.0,
    approvalHaloIntensity: 0
  },
  {
    id: 'master-signoff',
    stepNumber: 4,
    labelEn: 'Master Sign-Off',
    labelVi: 'Chốt Master Audiophile',
    badgeEn: '04 SIGN-OFF',
    badgeVi: '04 CHỐT MASTER',
    captionEn:
      'Emerald room-flatness verification halo lights up desk and tripod mic as the engineer approves the ±1.2 dB curve.',
    captionVi:
      'Vòng xác thực tuyến tính xanh ngọc sáng quanh bàn trộn và micro khi kỹ sư phê duyệt đường cong ±1.2 dB.',
    telemetryEn: 'FLAT ±1.2dB · RT60 0.31s PASS',
    telemetryVi: 'PHẲNG ±1.2dB · RT60 0.31s ĐẠT',
    accentHex: '#10b981',
    secondaryHex: '#34d399',
    targetDurationSec: 7.5,
    deployQrdDiffusers: true,
    lockLinearMasterEq: true,
    wavefrontMode: 'emerald-flat-master',
    micMode: 'verified-emerald',
    headNodAmp: 0.115,
    headYawBias: 0.03,
    faderActivity: 0.28,
    approvalGesture: 1.0,
    qrdBeamIntensity: 0.56,
    hrtfOrbitIntensity: 0.46,
    approvalHaloIntensity: 1.0
  }
];

const PHASE_INDEX_MAP: Record<AcousticsActivityPhaseId, number> = {
  'sweet-spot-listen': 0,
  'qrd-sweep': 1,
  'hrtf-spatial': 2,
  'master-signoff': 3
};

export interface AcousticsActivityDirectorState {
  readonly activePhaseId: AcousticsActivityPhaseId;
  readonly autoCycle: boolean;
  readonly phaseElapsedSec: number;
  readonly cycleCount: number;
  readonly lastTransitionSource: 'init' | 'manual' | 'auto';
}

export interface DirectorChoreographySample {
  readonly phaseId: AcousticsActivityPhaseId;
  readonly phaseProgress: number;
  readonly faderLevels: readonly number[];
  readonly vuLeft: number;
  readonly vuRight: number;
  readonly sweepProgress: number;
  readonly headNodRad: number;
  readonly headYawRad: number;
}

export function clampAnimationDt(rawDtSec: number): number {
  if (!Number.isFinite(rawDtSec) || rawDtSec <= 0) return 0;
  return Math.min(0.05, rawDtSec);
}

export function getActivityPhaseSpec(phaseId: AcousticsActivityPhaseId): AcousticsActivityPhaseSpec {
  const idx = PHASE_INDEX_MAP[phaseId] ?? 0;
  return ACOUSTICS_ACTIVITY_PHASES[idx];
}

export function getNextActivityPhaseId(phaseId: AcousticsActivityPhaseId): AcousticsActivityPhaseId {
  const idx = PHASE_INDEX_MAP[phaseId] ?? 0;
  return ACOUSTICS_ACTIVITY_PHASES[(idx + 1) % ACOUSTICS_ACTIVITY_PHASES.length].id;
}

export function getPreviousActivityPhaseId(
  phaseId: AcousticsActivityPhaseId
): AcousticsActivityPhaseId {
  const idx = PHASE_INDEX_MAP[phaseId] ?? 0;
  const prevIdx =
    (idx - 1 + ACOUSTICS_ACTIVITY_PHASES.length) % ACOUSTICS_ACTIVITY_PHASES.length;
  return ACOUSTICS_ACTIVITY_PHASES[prevIdx].id;
}

export function createInitialActivityDirectorState(
  overrides: Partial<AcousticsActivityDirectorState> = {}
): AcousticsActivityDirectorState {
  return {
    activePhaseId: overrides.activePhaseId ?? 'sweet-spot-listen',
    autoCycle: overrides.autoCycle ?? true,
    phaseElapsedSec: overrides.phaseElapsedSec ?? 0,
    cycleCount: overrides.cycleCount ?? 0,
    lastTransitionSource: overrides.lastTransitionSource ?? 'init'
  };
}

export function selectActivityPhase(
  state: AcousticsActivityDirectorState,
  phaseId: AcousticsActivityPhaseId,
  options: { pauseAutoCycle?: boolean } = {}
): AcousticsActivityDirectorState {
  const pauseAutoCycle = options.pauseAutoCycle ?? true;
  return {
    ...state,
    activePhaseId: phaseId,
    autoCycle: pauseAutoCycle ? false : state.autoCycle,
    phaseElapsedSec: 0,
    lastTransitionSource: 'manual'
  };
}

export function toggleActivityAutoCycle(
  state: AcousticsActivityDirectorState
): AcousticsActivityDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle
  };
}

export function advanceActivityDirectorState(
  state: AcousticsActivityDirectorState,
  dtSec: number
): AcousticsActivityDirectorState {
  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return state;
  }

  const nextElapsed = state.phaseElapsedSec + dtSec;
  if (!state.autoCycle) {
    return {
      ...state,
      phaseElapsedSec: nextElapsed
    };
  }

  let currentPhaseId = state.activePhaseId;
  let remaining = nextElapsed;
  let cycleCount = state.cycleCount;
  let transitioned = false;

  // Bounded loop protects against huge artificial step sizes
  for (let guard = 0; guard < 16; guard++) {
    const spec = getActivityPhaseSpec(currentPhaseId);
    if (remaining < spec.targetDurationSec) {
      break;
    }
    remaining -= spec.targetDurationSec;
    const prevIdx = PHASE_INDEX_MAP[currentPhaseId];
    currentPhaseId = getNextActivityPhaseId(currentPhaseId);
    if (prevIdx === ACOUSTICS_ACTIVITY_PHASES.length - 1) {
      cycleCount += 1;
    }
    transitioned = true;
  }

  return {
    ...state,
    activePhaseId: currentPhaseId,
    phaseElapsedSec: remaining,
    cycleCount,
    lastTransitionSource: transitioned ? 'auto' : state.lastTransitionSource
  };
}

export function sampleDirectorChoreography(
  state: AcousticsActivityDirectorState,
  totalTimeSec: number
): DirectorChoreographySample {
  const spec = getActivityPhaseSpec(state.activePhaseId);
  const t = Number.isFinite(totalTimeSec) ? totalTimeSec : 0;
  const phaseProgress = Math.min(1, Math.max(0, state.phaseElapsedSec / spec.targetDurationSec));

  const faderLevels: number[] = [];
  for (let ch = 0; ch < 8; ch++) {
    const base =
      spec.id === 'master-signoff'
        ? 0.68 + Math.sin(ch * 0.5) * 0.04
        : spec.id === 'qrd-sweep'
          ? 0.48 + Math.sin(t * 2.8 - ch * 0.68) * 0.36
          : spec.id === 'hrtf-spatial'
            ? 0.54 + Math.cos(t * 2.1 + ch * 0.82) * 0.28
            : 0.58 + Math.sin(t * 1.45 + ch * 0.55) * 0.18;
    const weighted = 0.55 + (base - 0.55) * (0.35 + spec.faderActivity * 0.65);
    faderLevels.push(Math.min(0.95, Math.max(0.08, weighted)));
  }

  const vuBase = spec.id === 'master-signoff' ? 0.72 : 0.62;
  const vuLeft = Math.min(1, Math.max(0.12, vuBase + Math.sin(t * 5.2) * 0.18));
  const vuRight = Math.min(1, Math.max(0.12, vuBase + Math.sin(t * 5.2 + 0.6) * 0.18));
  const sweepProgress = (t * (spec.id === 'qrd-sweep' ? 0.58 : 0.32)) % 1;

  const headNodRad =
    Math.sin(t * (spec.id === 'master-signoff' ? 3.2 : 2.35)) * spec.headNodAmp;
  const headYawRad =
    spec.headYawBias +
    Math.sin(t * (spec.id === 'hrtf-spatial' ? 1.6 : 0.9)) *
      (spec.id === 'hrtf-spatial' ? 0.22 : 0.08);

  return {
    phaseId: state.activePhaseId,
    phaseProgress,
    faderLevels,
    vuLeft,
    vuRight,
    sweepProgress: sweepProgress < 0 ? sweepProgress + 1 : sweepProgress,
    headNodRad,
    headYawRad
  };
}
