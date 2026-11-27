import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Download,
  Gauge,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Waves
} from 'lucide-react';
import type { Locale } from '../i18n/copy';
import { downloadJsonFile } from '../engines/commerce';
import {
  analyzeRoomAcoustics,
  computeBiquadCoefficients,
  DEFAULT_ROOM_ACOUSTICS_INPUT,
  evaluateBiquadCascade,
  MASTERING_RT60_MAX_SEC,
  MASTERING_RT60_MIN_SEC,
  optimizeRoomTreatment,
  ROOM_PHYSICS_LIMITS,
  ROOM_SURFACE_PRESET_LIST,
  type AcousticTreatmentInput,
  type AutoEqFilter,
  type RoomAcousticsInput,
  type RoomSurfacePresetId,
  type StandingWaveMode
} from '../engines/roomAcousticsEngine';

interface RoomAcousticsLabProps {
  locale: Locale;
  theme: 'obsidian' | 'alabaster';
  onApplyAutoEq: (filters: AutoEqFilter[]) => void;
  onDetentClick: (pitch?: number) => void;
}

const MODE_CHART_W = 640;
const MODE_CHART_H = 268;
const MODE_PAD = { top: 24, right: 20, bottom: 38, left: 46 };

const RT60_CHART_W = 640;
const RT60_CHART_H = 268;
const RT60_PAD = { top: 24, right: 22, bottom: 38, left: 48 };

const MODE_MIN_HZ = 20;
const MODE_MAX_HZ = 300;

const EQ_CURVE_FREQS_80: number[] = Array.from({ length: 80 }, (_, idx) => {
  const ratio = idx / 79;
  return MODE_MIN_HZ * Math.pow(MODE_MAX_HZ / MODE_MIN_HZ, ratio);
});

function logFreqToX(freqHz: number): number {
  const clamped = Math.max(MODE_MIN_HZ, Math.min(MODE_MAX_HZ, freqHz));
  const innerW = MODE_CHART_W - MODE_PAD.left - MODE_PAD.right;
  const t = Math.log10(clamped / MODE_MIN_HZ) / Math.log10(MODE_MAX_HZ / MODE_MIN_HZ);
  return MODE_PAD.left + t * innerW;
}

export const RoomAcousticsLab: React.FC<RoomAcousticsLabProps> = ({
  locale,
  theme,
  onApplyAutoEq,
  onDetentClick
}) => {
  const isVi = locale === 'vi';
  const isLight = theme === 'alabaster';

  const [input, setInput] = useState<RoomAcousticsInput>(() => ({
    dimensions: { ...DEFAULT_ROOM_ACOUSTICS_INPUT.dimensions },
    surfacePreset: DEFAULT_ROOM_ACOUSTICS_INPUT.surfacePreset,
    treatment: { ...DEFAULT_ROOM_ACOUSTICS_INPUT.treatment }
  }));

  const [selectedModeLabel, setSelectedModeLabel] = useState<string | null>(null);
  const [eqSynced, setEqSynced] = useState(false);
  const [jsonExported, setJsonExported] = useState(false);

  const analysis = useMemo(() => analyzeRoomAcoustics(input), [input]);

  const eqCurvePoints = useMemo(
    () => evaluateBiquadCascade(analysis.autoEqFilters, EQ_CURVE_FREQS_80, 48000),
    [analysis.autoEqFilters]
  );

  const activeMode: StandingWaveMode | null = useMemo(() => {
    if (selectedModeLabel) {
      const found = analysis.modes.find((m) => m.label === selectedModeLabel);
      if (found) return found;
    }
    return analysis.topModes[0] ?? null;
  }, [analysis.modes, analysis.topModes, selectedModeLabel]);

  const updateDimension = (key: 'lengthM' | 'widthM' | 'heightM', value: number) => {
    setInput((prev) => ({
      ...prev,
      dimensions: { ...prev.dimensions, [key]: value }
    }));
  };

  const updateSurfacePreset = (presetId: RoomSurfacePresetId) => {
    onDetentClick(1.06);
    setInput((prev) => ({ ...prev, surfacePreset: presetId }));
  };

  const updateTreatment = (key: keyof AcousticTreatmentInput, nextValue: number) => {
    const limits = ROOM_PHYSICS_LIMITS[key];
    const clamped = Math.max(limits.min, Math.min(limits.max, Math.round(nextValue)));
    setInput((prev) => ({
      ...prev,
      treatment: { ...prev.treatment, [key]: clamped }
    }));
  };

  const handleAutoOptimize = () => {
    onDetentClick(1.18);
    const optimized = optimizeRoomTreatment(input.dimensions, input.surfacePreset);
    setInput((prev) => ({
      ...prev,
      treatment: optimized
    }));
  };

  const handleClearPanels = () => {
    onDetentClick(0.92);
    setInput((prev) => ({
      ...prev,
      treatment: { bassTraps: 0, broadbandAbsorbers: 0, qrdDiffusers: 0 }
    }));
  };

  const handleSyncAutoEq = () => {
    onDetentClick(1.15);
    onApplyAutoEq(analysis.autoEqFilters);
    setEqSynced(true);
    window.setTimeout(() => setEqSynced(false), 2600);
  };

  const handleExportRoomEq = () => {
    onDetentClick(1.1);
    const payload = {
      schema: 'aether-acoustics.room-physics.v4',
      exportedAt: new Date().toISOString(),
      geometry: {
        lengthMeters: analysis.dimensions.lengthM,
        widthMeters: analysis.dimensions.widthM,
        heightMeters: analysis.dimensions.heightM,
        volumeM3: analysis.volumeM3,
        surfaceAreaM2: analysis.surfaceAreaM2
      },
      surfacePreset: analysis.surfacePreset.id,
      treatment: analysis.treatment,
      metrics: {
        baselineMidRt60Sec: analysis.baselineMidRt60Sec,
        treatedMidRt60Sec: analysis.treatedMidRt60Sec,
        rt60ReductionPct: analysis.rt60ReductionPct,
        schroederFrequencyHz: analysis.schroederFreqHz,
        boltArea: analysis.bolt
      },
      octaveBandsRt60: analysis.bands,
      topStandingWaveModes: analysis.topModes,
      autoCorrectionIirEq: analysis.autoEqFilters.map((f) => ({
        ...f,
        sampleRateHz: 48000,
        biquadCoefficients: computeBiquadCoefficients(f, 48000)
      }))
    };
    downloadJsonFile(
      `aether-room-eq-${analysis.dimensions.lengthM}x${analysis.dimensions.widthM}x${analysis.dimensions.heightM}.json`,
      payload
    );
    setJsonExported(true);
    window.setTimeout(() => setJsonExported(false), 2400);
  };

  // --- SVG Chart 1: Room-Mode Standing-Wave Frequency Spectrum (20Hz-300Hz) ---
  const modeInnerH = MODE_CHART_H - MODE_PAD.top - MODE_PAD.bottom;
  const modeBaselineY = MODE_PAD.top + modeInnerH * 0.56; // 0 dB line
  const dbToModeY = (db: number): number => {
    // Map +15 dB -> top, 0 dB -> baseline, -12 dB -> bottom
    if (db >= 0) {
      return modeBaselineY - (Math.min(15, db) / 15) * (modeInnerH * 0.56);
    }
    return modeBaselineY + (Math.min(12, Math.abs(db)) / 12) * (modeInnerH * 0.44);
  };

  const eqPathD = eqCurvePoints
    .map((pt, idx) => {
      const x = logFreqToX(pt.freqHz);
      const y = dbToModeY(pt.magnitudeDb);
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const schroederX = logFreqToX(analysis.schroederFreqHz);
  const modeFreqTicks = [25, 40, 63, 100, 160, 250];

  // --- SVG Chart 2: 6-Band Sabine & Eyring RT60 Curve (125Hz-4kHz) ---
  const rtInnerW = RT60_CHART_W - RT60_PAD.left - RT60_PAD.right;
  const rtInnerH = RT60_CHART_H - RT60_PAD.top - RT60_PAD.bottom;
  const maxRtObserved = Math.max(
    1.2,
    ...analysis.bands.map((b) => Math.max(b.baselineEyringSec, b.treatedSabineSec))
  );
  const rtYMax = Math.min(4.5, Math.ceil(maxRtObserved * 2) / 2);

  const rtBandToX = (idx: number) =>
    RT60_PAD.left + (idx / Math.max(1, analysis.bands.length - 1)) * rtInnerW;
  const rtSecToY = (sec: number) =>
    RT60_PAD.top + rtInnerH - (Math.min(rtYMax, Math.max(0, sec)) / rtYMax) * rtInnerH;

  const baselineEyringPath = analysis.bands
    .map((b, i) => `${i === 0 ? 'M' : 'L'} ${rtBandToX(i).toFixed(1)} ${rtSecToY(b.baselineEyringSec).toFixed(1)}`)
    .join(' ');

  const treatedEyringPath = analysis.bands
    .map((b, i) => `${i === 0 ? 'M' : 'L'} ${rtBandToX(i).toFixed(1)} ${rtSecToY(b.treatedEyringSec).toFixed(1)}`)
    .join(' ');

  const treatedSabinePath = analysis.bands
    .map((b, i) => `${i === 0 ? 'M' : 'L'} ${rtBandToX(i).toFixed(1)} ${rtSecToY(b.treatedSabineSec).toFixed(1)}`)
    .join(' ');

  const targetTopY = rtSecToY(MASTERING_RT60_MAX_SEC);
  const targetBottomY = rtSecToY(MASTERING_RT60_MIN_SEC);

  const rtYTicks = [0, rtYMax * 0.25, rtYMax * 0.5, rtYMax * 0.75, rtYMax].map((v) =>
    Number(v.toFixed(2))
  );

  const gridStroke = isLight ? 'rgba(18,19,22,0.09)' : 'rgba(244,242,237,0.08)';
  const axisText = isLight ? '#5a5f6b' : '#969aa6';
  const baselineStroke = isLight ? '#6b7280' : '#7b8090';

  const boltBadgeTone =
    analysis.bolt.grade === 'A+' || analysis.bolt.grade === 'A'
      ? 'border-[var(--accent-emerald)]/45 bg-[var(--accent-emerald)]/12 text-[var(--accent-emerald)]'
      : analysis.bolt.grade === 'B'
        ? 'border-[var(--accent-brass)]/45 bg-[var(--accent-brass)]/12 text-[var(--accent-brass)]'
        : 'border-[var(--accent-vermilion)]/45 bg-[var(--accent-vermilion)]/12 text-[var(--accent-vermilion)]';

  return (
    <section
      id="room-acoustics"
      className="relative border-b border-hairline py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        {/* Section Header */}
        <div className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-vermilion)]" />
              <span className="font-mono-tech text-[11px] tracking-[0.22em] text-[var(--text-muted)] uppercase">
                {isVi
                  ? 'VẬT LÝ SÓNG ĐỨNG & TỐI ƯU TIÊU ÂM PHÒNG V4.0'
                  : 'V4.0 ROOM AXIAL STANDING-WAVE & TREATMENT OPTIMIZER'}
              </span>
            </div>
            <h2 className="font-display text-3xl leading-[1.04] font-bold tracking-[-0.025em] sm:text-5xl">
              <span>{isVi ? 'Giải Phẫu Sóng Đứng ' : 'Room Standing-Wave '}</span>
              <span className="font-editorial font-normal italic text-[var(--accent-brass)]">
                {isVi ? '& Bù Trừ Biquad Tự Động.' : '& Acoustic Physics Lab.'}
              </span>
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {isVi
                ? 'Tính toán thời gian thực các mode cộng hưởng trục/tiếp tuyến Helmholtz, tần số Schroeder, chuẩn tỷ lệ phòng Bolt Area, đường cong RT60 Sabine/Eyring 6 dải quãng tám và tự động sinh bộ lọc Parametric EQ triệt sóng đứng.'
                : 'Real-time Helmholtz axial & tangential room mode synthesis, Schroeder crossover physics, Bolt Area ratio grading, 6-octave Sabine & Eyring RT60 curves, and surgical auto-correction IIR parametric filters.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              id="room-auto-optimize-btn"
              onClick={handleAutoOptimize}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] px-4 py-2 font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-white uppercase transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isVi ? 'Tối Ưu Tấm Tiêu Âm' : 'Auto-Optimize Panels'}</span>
            </button>

            <button
              type="button"
              id="room-clear-panels-btn"
              onClick={handleClearPanels}
              className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-3.5 py-2 font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[var(--text-secondary)] uppercase transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isVi ? 'Về 0 Tấm' : '0 Panels Baseline'}</span>
            </button>
          </div>
        </div>

        {/* Live Telemetry Summary Strip */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="surface-card rounded-2xl border border-hairline p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                {isVi ? 'RT60 EYRING (TRUNG TẦN)' : 'TREATED EYRING RT60 (MID)'}
              </span>
              <Gauge className="h-4 w-4 text-[var(--accent-vermilion)]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span
                id="room-treated-rt60-value"
                className="font-mono-tech text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {analysis.treatedMidRt60Sec.toFixed(2)}s
              </span>
              <span className="font-mono-tech text-xs text-[var(--text-muted)] line-through">
                {analysis.baselineMidRt60Sec.toFixed(2)}s
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between font-mono-tech text-[10px] tracking-[0.12em] uppercase">
              <span
                className={
                  analysis.treatedMidRt60Sec >= MASTERING_RT60_MIN_SEC &&
                  analysis.treatedMidRt60Sec <= MASTERING_RT60_MAX_SEC
                    ? 'text-[var(--accent-emerald)]'
                    : 'text-[var(--accent-brass)]'
                }
              >
                {analysis.treatedMidRt60Sec >= MASTERING_RT60_MIN_SEC &&
                analysis.treatedMidRt60Sec <= MASTERING_RT60_MAX_SEC
                  ? isVi
                    ? 'Đạt Chuẩn Mastering'
                    : 'In Mastering Band (0.25–0.45s)'
                  : isVi
                    ? 'Ngoài Dải 0.25–0.45s'
                    : 'Target: 0.25s – 0.45s'}
              </span>
              <span className="text-[var(--text-muted)]">-{analysis.rt60ReductionPct.toFixed(0)}%</span>
            </div>
          </div>

          <div className="surface-card rounded-2xl border border-hairline p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                {isVi ? 'TẦN SỐ SCHROEDER (fs)' : 'SCHROEDER CROSSOVER (fs)'}
              </span>
              <Waves className="h-4 w-4 text-[var(--accent-brass)]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span
                id="room-schroeder-value"
                className="font-mono-tech text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {analysis.schroederFreqHz.toFixed(1)} Hz
              </span>
            </div>
            <div className="mt-2 font-mono-tech text-[10px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
              {isVi
                ? `Trường sóng đứng < ${Math.round(analysis.schroederFreqHz)}Hz • Trước xử lý: ${analysis.baselineSchroederHz.toFixed(0)}Hz`
                : `Modal region < ${Math.round(analysis.schroederFreqHz)}Hz • Base: ${analysis.baselineSchroederHz.toFixed(0)}Hz`}
            </div>
          </div>

          <div className="surface-card rounded-2xl border border-hairline p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                {isVi ? 'ĐIỂM TỶ LỆ BOLT AREA' : 'BOLT AREA ROOM-RATIO'}
              </span>
              <span
                id="room-bolt-grade"
                className={`font-mono-tech rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] ${boltBadgeTone}`}
              >
                {analysis.bolt.grade}
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span
                id="room-bolt-score"
                className="font-mono-tech text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {analysis.bolt.score}/100
              </span>
              <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
                {analysis.bolt.ratioLabel}
              </span>
            </div>
            <div className="mt-2 font-mono-tech text-[10px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
              {analysis.bolt.insideBoltArea
                ? isVi
                  ? 'Nằm Trong Vùng Tối Ưu Bolt'
                  : 'Inside Optimal Bolt Envelope'
                : analysis.bolt.degenerateWarning
                  ? isVi
                    ? 'Cảnh Báo Trùng Mode Cộng Hưởng'
                    : 'Degenerate Modal Stacking Risk'
                  : isVi
                    ? 'Ngoài Vùng Đa Giác Bolt'
                    : 'Outside Bolt Polygon'}
            </div>
          </div>

          <div className="surface-card rounded-2xl border border-hairline p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                {isVi ? 'HÌNH HỌC & ĐỘ PHỦ DẢI' : 'VOLUME & TARGET LOCK'}
              </span>
              <Layers className="h-4 w-4 text-[var(--accent-emerald)]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span
                id="room-volume-value"
                className="font-mono-tech text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {analysis.volumeM3.toFixed(1)} m³
              </span>
              <span className="font-mono-tech text-xs text-[var(--text-muted)]">
                {analysis.surfaceAreaM2.toFixed(0)} m²
              </span>
            </div>
            <div className="mt-2 font-mono-tech text-[10px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
              {isVi
                ? `${analysis.bandsInMasteringTarget}/6 dải đạt chuẩn • ${analysis.modes.length} modes <= 300Hz`
                : `${analysis.bandsInMasteringTarget}/6 Bands Locked • ${analysis.modes.length} Modes <= 300Hz`}
            </div>
          </div>
        </div>

        {/* Main 12-Col Layout: Controls (5 cols) + Dual SVG Physics Charts & Auto-EQ (7 cols) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Room Geometry, Surface Preset & Panel Treatment Controls */}
          <div className="space-y-6 lg:col-span-5">
            {/* 01 / Dimensions */}
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-brass)] uppercase">
                  {isVi ? '01 / KÍCH THƯỚC PHÒNG NGHE (M)' : '01 / ROOM GEOMETRY (METERS)'}
                </span>
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                  c = 343 m/s
                </span>
              </div>

              <div className="space-y-4">
                {(
                  [
                    {
                      key: 'lengthM',
                      id: 'room-length-slider',
                      labelEn: 'Length (L)',
                      labelVi: 'Chiều Dài (L)',
                      limits: ROOM_PHYSICS_LIMITS.lengthM,
                      val: input.dimensions.lengthM
                    },
                    {
                      key: 'widthM',
                      id: 'room-width-slider',
                      labelEn: 'Width (W)',
                      labelVi: 'Chiều Rộng (W)',
                      limits: ROOM_PHYSICS_LIMITS.widthM,
                      val: input.dimensions.widthM
                    },
                    {
                      key: 'heightM',
                      id: 'room-height-slider',
                      labelEn: 'Height (H)',
                      labelVi: 'Chiều Cao (H)',
                      limits: ROOM_PHYSICS_LIMITS.heightM,
                      val: input.dimensions.heightM
                    }
                  ] as const
                ).map((dim) => (
                  <div key={dim.key}>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor={dim.id}
                        className="text-xs font-medium text-[var(--text-secondary)]"
                      >
                        {isVi ? dim.labelVi : dim.labelEn}
                      </label>
                      <span className="font-mono-tech text-xs font-semibold text-[var(--text-primary)]">
                        {dim.val.toFixed(1)} m
                      </span>
                    </div>
                    <input
                      id={dim.id}
                      type="range"
                      min={dim.limits.min}
                      max={dim.limits.max}
                      step={dim.limits.step}
                      value={dim.val}
                      onChange={(e) => updateDimension(dim.key, Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
                    />
                    <div className="mt-1 flex justify-between font-mono-tech text-[9px] text-[var(--text-muted)]">
                      <span>{dim.limits.min.toFixed(1)}m</span>
                      <span>{dim.limits.max.toFixed(1)}m</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 02 / Surface Absorption Preset */}
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-3 font-mono-tech text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-brass)] uppercase">
                {isVi ? '02 / VẬT LIỆU BỀ MẶT PHÒNG' : '02 / SURFACE ABSORPTION PRESET'}
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                {ROOM_SURFACE_PRESET_LIST.map((preset) => {
                  const active = preset.id === input.surfacePreset;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-surface-preset={preset.id}
                      onClick={() => updateSurfacePreset(preset.id)}
                      className={`rounded-xl border p-3.5 text-left transition-all ${
                        active
                          ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)]/10'
                          : 'border-hairline hover:border-hairline-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">
                          {isVi ? preset.nameVi : preset.nameEn}
                        </span>
                        <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                          α(1kHz) {preset.absorption['1kHz'].toFixed(2)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {isVi ? preset.descVi : preset.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 03 / Acoustic Treatment Panels */}
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-brass)] uppercase">
                  {isVi ? '03 / SỐ LƯỢNG TẤM XỬ LÝ ÂM HỌC' : '03 / ACOUSTIC TREATMENT PANELS'}
                </span>
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                  {input.treatment.bassTraps +
                    input.treatment.broadbandAbsorbers +
                    input.treatment.qrdDiffusers}{' '}
                  {isVi ? 'đơn vị' : 'units'}
                </span>
              </div>

              <div className="space-y-4">
                {(
                  [
                    {
                      key: 'bassTraps',
                      sliderId: 'room-bass-traps-slider',
                      labelEn: 'Bass Traps (Corner LF)',
                      labelVi: 'Bẫy Trầm Góc Phòng (Bass Traps)',
                      hintEn: 'Peak absorption 60Hz–250Hz',
                      hintVi: 'Hấp thụ mạnh dải 60Hz–250Hz',
                      val: input.treatment.bassTraps,
                      max: ROOM_PHYSICS_LIMITS.bassTraps.max
                    },
                    {
                      key: 'broadbandAbsorbers',
                      sliderId: 'room-broadband-slider',
                      labelEn: 'Broadband Absorbers (100mm)',
                      labelVi: 'Tấm Hấp Thụ Băng Rộng (100mm)',
                      hintEn: 'Controls 250Hz–4kHz reflections',
                      hintVi: 'Kiểm soát phản xạ 250Hz–4kHz',
                      val: input.treatment.broadbandAbsorbers,
                      max: ROOM_PHYSICS_LIMITS.broadbandAbsorbers.max
                    },
                    {
                      key: 'qrdDiffusers',
                      sliderId: 'room-diffusers-slider',
                      labelEn: 'QRD Diffusers (Quadratic)',
                      labelVi: 'Tấm Tán Âm QRD (Bậc Hai)',
                      hintEn: 'Scatters upper-mid flutter smoothly',
                      hintVi: 'Tán xạ mượt dải trung cao',
                      val: input.treatment.qrdDiffusers,
                      max: ROOM_PHYSICS_LIMITS.qrdDiffusers.max
                    }
                  ] as const
                ).map((panel) => (
                  <div key={panel.key} className="rounded-xl border border-hairline p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold">
                          {isVi ? panel.labelVi : panel.labelEn}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          {isVi ? panel.hintVi : panel.hintEn}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Decrease ${panel.labelEn}`}
                          onClick={() => {
                            onDetentClick(0.95);
                            updateTreatment(panel.key, panel.val - 1);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-tech w-7 text-center text-xs font-bold">
                          {panel.val}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase ${panel.labelEn}`}
                          onClick={() => {
                            onDetentClick(1.08);
                            updateTreatment(panel.key, panel.val + 1);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <input
                      id={panel.sliderId}
                      type="range"
                      min={0}
                      max={panel.max}
                      step={1}
                      value={panel.val}
                      aria-label={panel.labelEn}
                      onChange={(e) => updateTreatment(panel.key, Number(e.target.value))}
                      className="mt-2.5 h-1 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-brass)]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: Interactive SVG Charts + Auto-Correction IIR Filter Set */}
          <div className="space-y-6 lg:col-span-7">
            {/* SVG CHART 1: Room-Mode Standing-Wave Frequency Spectrum + Auto-EQ Curve */}
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] text-[var(--accent-vermilion)] uppercase">
                    {isVi
                      ? 'PHỔ SÓNG ĐỨNG PHÒNG (20Hz – 300Hz) & ĐƯỜNG BÙ AUTO-EQ'
                      : 'STANDING-WAVE MODE SPECTRUM (20Hz – 300Hz) & AUTO-EQ'}
                  </div>
                  {activeMode && (
                    <div className="mt-1 font-mono-tech text-xs text-[var(--text-secondary)]">
                      {isVi ? 'Mode đang chọn: ' : 'Inspecting: '}
                      <span className="font-semibold text-[var(--text-primary)]">
                        {activeMode.label} {activeMode.axisLabel}
                      </span>{' '}
                      • {activeMode.freqHz.toFixed(1)} Hz • +{activeMode.excessDb.toFixed(1)} dB (
                      {activeMode.type})
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-vermilion)]" />
                    Axial
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-brass)]" />
                    Tangential
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3 bg-[var(--accent-emerald)]" />
                    Auto-EQ IIR
                  </span>
                </div>
              </div>

              <div className="w-full overflow-hidden rounded-xl border border-hairline bg-[var(--bg-secondary)]/60 p-2">
                <svg
                  id="room-mode-spectrum-svg"
                  viewBox={`0 0 ${MODE_CHART_W} ${MODE_CHART_H}`}
                  className="h-auto w-full"
                  role="img"
                  aria-label="Room standing-wave frequency spectrum and auto-correction EQ response"
                >
                  {/* Horizontal dB grid lines */}
                  {[12, 6, 0, -6, -12].map((db) => {
                    const y = dbToModeY(db);
                    return (
                      <g key={db}>
                        <line
                          x1={MODE_PAD.left}
                          y1={y}
                          x2={MODE_CHART_W - MODE_PAD.right}
                          y2={y}
                          stroke={db === 0 ? 'var(--border-strong)' : gridStroke}
                          strokeDasharray={db === 0 ? undefined : '3 4'}
                          strokeWidth={db === 0 ? 1.2 : 1}
                        />
                        <text
                          x={MODE_PAD.left - 8}
                          y={y + 3}
                          textAnchor="end"
                          fill={axisText}
                          fontSize="9.5"
                          fontFamily="var(--font-mono)"
                        >
                          {db > 0 ? `+${db}` : db}dB
                        </text>
                      </g>
                    );
                  })}

                  {/* Vertical log-frequency ticks */}
                  {modeFreqTicks.map((freq) => {
                    const x = logFreqToX(freq);
                    return (
                      <g key={freq}>
                        <line
                          x1={x}
                          y1={MODE_PAD.top}
                          x2={x}
                          y2={MODE_CHART_H - MODE_PAD.bottom}
                          stroke={gridStroke}
                          strokeWidth={1}
                        />
                        <text
                          x={x}
                          y={MODE_CHART_H - MODE_PAD.bottom + 15}
                          textAnchor="middle"
                          fill={axisText}
                          fontSize="9.5"
                          fontFamily="var(--font-mono)"
                        >
                          {freq}Hz
                        </text>
                      </g>
                    );
                  })}

                  {/* Schroeder Crossover Vertical Boundary */}
                  {analysis.schroederFreqHz >= MODE_MIN_HZ &&
                    analysis.schroederFreqHz <= MODE_MAX_HZ && (
                      <g>
                        <line
                          x1={schroederX}
                          y1={MODE_PAD.top}
                          x2={schroederX}
                          y2={MODE_CHART_H - MODE_PAD.bottom}
                          stroke="#38BDF8"
                          strokeWidth={1.3}
                          strokeDasharray="4 3"
                        />
                        <text
                          x={Math.min(MODE_CHART_W - MODE_PAD.right - 4, schroederX + 5)}
                          y={MODE_PAD.top + 11}
                          fill="#38BDF8"
                          fontSize="9"
                          fontFamily="var(--font-mono)"
                          fontWeight="600"
                        >
                          fs {Math.round(analysis.schroederFreqHz)}Hz
                        </text>
                      </g>
                    )}

                  {/* Standing-wave mode spikes */}
                  {analysis.modes.map((mode) => {
                    const x = logFreqToX(mode.freqHz);
                    const yTop = dbToModeY(mode.excessDb);
                    const isSelected = activeMode?.label === mode.label;
                    const barColor =
                      mode.type === 'axial' ? 'var(--accent-vermilion)' : 'var(--accent-brass)';
                    return (
                      <g
                        key={`${mode.nx}-${mode.ny}-${mode.nz}`}
                        className="cursor-pointer"
                        onMouseEnter={() => setSelectedModeLabel(mode.label)}
                        onClick={() => {
                          onDetentClick(1.02);
                          setSelectedModeLabel(mode.label);
                        }}
                      >
                        <line
                          x1={x}
                          y1={modeBaselineY}
                          x2={x}
                          y2={yTop}
                          stroke={barColor}
                          strokeWidth={isSelected ? 4 : mode.type === 'axial' ? 2.6 : 1.7}
                          strokeOpacity={isSelected ? 1 : mode.type === 'axial' ? 0.88 : 0.62}
                          strokeLinecap="round"
                        />
                        {isSelected && (
                          <circle cx={x} cy={yTop} r={4} fill={barColor} stroke="#fff" strokeWidth={1.2} />
                        )}
                      </g>
                    );
                  })}

                  {/* Overlaid Cascaded Biquad Auto-EQ Correction Curve */}
                  <path
                    d={eqPathD}
                    fill="none"
                    stroke="var(--accent-emerald)"
                    strokeWidth={2.2}
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            {/* SVG CHART 2: 6-Band Sabine & Eyring RT60 Before/After Curve */}
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] text-[var(--accent-brass)] uppercase">
                  {isVi
                    ? 'ĐƯỜNG CONG RT60 SABINE & EYRING (125Hz – 4kHz)'
                    : '6-OCTAVE SABINE & EYRING RT60 CURVE (125Hz – 4kHz)'}
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-3 rounded-sm bg-[var(--accent-emerald)]/25 border border-[var(--accent-emerald)]/50" />
                    0.25–0.45s Target
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3 border-t border-dashed border-[var(--text-muted)]" />
                    Before
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3 bg-[var(--accent-vermilion)]" />
                    After Eyring
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3 bg-[var(--accent-brass)]" />
                    After Sabine
                  </span>
                </div>
              </div>

              <div className="w-full overflow-hidden rounded-xl border border-hairline bg-[var(--bg-secondary)]/60 p-2">
                <svg
                  id="room-rt60-curve-svg"
                  viewBox={`0 0 ${RT60_CHART_W} ${RT60_CHART_H}`}
                  className="h-auto w-full"
                  role="img"
                  aria-label="Sabine and Eyring RT60 reverberation curve across six octave bands"
                >
                  {/* Shaded Mastering Studio Target Band (0.25s - 0.45s) */}
                  <rect
                    x={RT60_PAD.left}
                    y={targetTopY}
                    width={rtInnerW}
                    height={Math.max(4, targetBottomY - targetTopY)}
                    fill="rgba(56, 168, 124, 0.16)"
                    stroke="rgba(56, 168, 124, 0.45)"
                    strokeWidth={1}
                  />
                  <text
                    x={RT60_CHART_W - RT60_PAD.right - 4}
                    y={targetTopY - 4}
                    textAnchor="end"
                    fill="var(--accent-emerald)"
                    fontSize="8.5"
                    fontFamily="var(--font-mono)"
                    fontWeight="600"
                  >
                    MASTERING BAND 0.25s – 0.45s
                  </text>

                  {/* Y-axis ticks */}
                  {rtYTicks.map((val) => {
                    const y = rtSecToY(val);
                    return (
                      <g key={val}>
                        <line
                          x1={RT60_PAD.left}
                          y1={y}
                          x2={RT60_CHART_W - RT60_PAD.right}
                          y2={y}
                          stroke={gridStroke}
                          strokeDasharray="3 4"
                        />
                        <text
                          x={RT60_PAD.left - 8}
                          y={y + 3}
                          textAnchor="end"
                          fill={axisText}
                          fontSize="9.5"
                          fontFamily="var(--font-mono)"
                        >
                          {val.toFixed(1)}s
                        </text>
                      </g>
                    );
                  })}

                  {/* X-axis band labels */}
                  {analysis.bands.map((b, idx) => {
                    const x = rtBandToX(idx);
                    return (
                      <g key={b.band}>
                        <line
                          x1={x}
                          y1={RT60_PAD.top}
                          x2={x}
                          y2={RT60_CHART_H - RT60_PAD.bottom}
                          stroke={gridStroke}
                        />
                        <text
                          x={x}
                          y={RT60_CHART_H - RT60_PAD.bottom + 16}
                          textAnchor="middle"
                          fill={axisText}
                          fontSize="10"
                          fontFamily="var(--font-mono)"
                        >
                          {b.band}
                        </text>
                      </g>
                    );
                  })}

                  {/* Before Treatment Baseline Curve */}
                  <path
                    d={baselineEyringPath}
                    fill="none"
                    stroke={baselineStroke}
                    strokeWidth={1.6}
                    strokeDasharray="5 4"
                  />

                  {/* After Treatment Sabine Curve */}
                  <path
                    d={treatedSabinePath}
                    fill="none"
                    stroke="var(--accent-brass)"
                    strokeWidth={1.6}
                    strokeOpacity={0.85}
                  />

                  {/* After Treatment Eyring Curve (Primary) */}
                  <path
                    d={treatedEyringPath}
                    fill="none"
                    stroke="var(--accent-vermilion)"
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                  />

                  {/* Interactive data nodes for Treated Eyring RT60 */}
                  {analysis.bands.map((b, idx) => {
                    const x = rtBandToX(idx);
                    const y = rtSecToY(b.treatedEyringSec);
                    return (
                      <g key={b.band}>
                        <circle
                          cx={x}
                          cy={y}
                          r={4.2}
                          fill={b.inMasteringTarget ? 'var(--accent-emerald)' : 'var(--accent-vermilion)'}
                          stroke={isLight ? '#ffffff' : '#0b0b0d'}
                          strokeWidth={1.5}
                        />
                        <text
                          x={x}
                          y={Math.max(RT60_PAD.top + 10, y - 9)}
                          textAnchor="middle"
                          fill={isLight ? '#121316' : '#f4f2ed'}
                          fontSize="9"
                          fontFamily="var(--font-mono)"
                          fontWeight="600"
                        >
                          {b.treatedEyringSec.toFixed(2)}s
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Auto-Correction Parametric EQ Filter Rack */}
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-[var(--accent-emerald)]" />
                  <span className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] text-[var(--text-primary)] uppercase">
                    {isVi
                      ? `BỘ LỌC AUTO-EQ IIR TRIỆT SÓNG ĐỨNG (${analysis.autoEqFilters.length} BANDS)`
                      : `AUTO-CORRECTION IIR PARAMETRIC EQ (${analysis.autoEqFilters.length} FILTERS)`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    id="room-sync-eq-btn"
                    onClick={handleSyncAutoEq}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] uppercase transition-all ${
                      eqSynced
                        ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)] text-white'
                        : 'border-hairline-strong bg-[var(--surface-inverse)] text-[var(--text-inverse)] hover:opacity-90'
                    }`}
                  >
                    {eqSynced ? <Check className="h-3.5 w-3.5" /> : <Activity className="h-3.5 w-3.5" />}
                    <span>
                      {eqSynced
                        ? isVi
                          ? 'Đã Đồng Bộ EQ Lab'
                          : 'Synced to DSP EQ'
                        : isVi
                          ? 'Áp Dụng Vào DSP EQ'
                          : 'Sync to DSP EQ Lab'}
                    </span>
                  </button>

                  <button
                    type="button"
                    id="room-export-json-btn"
                    onClick={handleExportRoomEq}
                    className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-3.5 py-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--text-secondary)] uppercase transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)]"
                  >
                    {jsonExported ? <Check className="h-3.5 w-3.5 text-[var(--accent-emerald)]" /> : <Download className="h-3.5 w-3.5" />}
                    <span>{jsonExported ? 'JSON Saved' : 'Export IIR (.JSON)'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {analysis.autoEqFilters.map((filter, idx) => (
                  <div
                    key={filter.id}
                    className="rounded-xl border border-hairline bg-[var(--bg-secondary)]/55 p-3"
                  >
                    <div className="flex items-center justify-between font-mono-tech text-[10px]">
                      <span className="font-semibold text-[var(--accent-emerald)]">
                        PEAK #{idx + 1}
                      </span>
                      <span className="text-[var(--text-muted)]">{filter.targetModeLabel}</span>
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between font-mono-tech">
                      <span className="text-sm font-bold text-[var(--text-primary)]">
                        {filter.freqHz.toFixed(1)} Hz
                      </span>
                      <span className="text-xs font-semibold text-[var(--accent-vermilion)]">
                        {filter.gainDb.toFixed(1)} dB
                      </span>
                    </div>
                    <div className="mt-1 font-mono-tech text-[10px] text-[var(--text-muted)]">
                      Q = {filter.q.toFixed(2)} • {filter.targetModeType.toUpperCase()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default RoomAcousticsLab;
