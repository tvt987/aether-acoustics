import React, { useMemo, useRef, useState } from 'react';
import { Activity, Eye, Gauge, Zap } from 'lucide-react';
import type { Locale } from '../i18n/copy';
import type { DspProfileId } from '../engines/audioEngine';
import type { EqBandConfig } from '../engines/acoustics';
import {
  AMP_WATTAGE_LIMITS,
  computeFrequencyResponseSeries,
  computeThdCurveSeries,
  evaluateAmplifierTelemetryAtWattage,
  type RoomAcousticSimulation,
  type SpatialRadarMetrics
} from '../engines/spatialAcoustics';

interface AcousticMeasurementSuiteProps {
  locale: Locale;
  theme: 'obsidian' | 'alabaster';
  roomSim: RoomAcousticSimulation;
  eqBands: EqBandConfig[];
  radarMetrics: SpatialRadarMetrics;
  dspProfile: DspProfileId;
  ampWatts: number;
  onAmpWattsChange: (watts: number) => void;
  onDetentClick: (pitch?: number) => void;
}

const FR_W = 680;
const FR_H = 300;
const FR_PAD = { left: 46, right: 44, top: 22, bottom: 34 };

const THD_W = 460;
const THD_H = 232;
const THD_PAD = { left: 52, right: 18, top: 20, bottom: 32 };

const FR_TICKS = [20, 50, 100, 250, 500, 1000, 2000, 5000, 10000, 20000];
const THD_WATT_TICKS = [1, 5, 10, 50, 100, 250];
const THD_PCT_TICKS = [0.001, 0.002, 0.005, 0.01, 0.02];

function formatFreqLabel(hz: number): string {
  if (hz >= 1000) return `${hz / 1000}k`;
  return `${hz}`;
}

export const AcousticMeasurementSuite: React.FC<AcousticMeasurementSuiteProps> = ({
  locale,
  theme,
  roomSim,
  eqBands,
  radarMetrics,
  dspProfile,
  ampWatts,
  onAmpWattsChange,
  onDetentClick
}) => {
  const isVi = locale === 'vi';
  const isLight = theme === 'alabaster';
  const frSvgRef = useRef<SVGSVGElement | null>(null);

  const [showRaw, setShowRaw] = useState(true);
  const [showDsp, setShowDsp] = useState(true);
  const [showPhase, setShowPhase] = useState(true);
  const [probeIdx, setProbeIdx] = useState<number>(28);

  const frAnalysis = useMemo(
    () =>
      computeFrequencyResponseSeries({
        roomSim,
        eqBands,
        radarMetrics,
        pointCount: 72
      }),
    [roomSim, eqBands, radarMetrics]
  );

  const thdCurve = useMemo(() => computeThdCurveSeries(dspProfile), [dspProfile]);
  const ampTelemetry = useMemo(
    () => evaluateAmplifierTelemetryAtWattage(ampWatts, dspProfile, radarMetrics.centerDistM),
    [ampWatts, dspProfile, radarMetrics.centerDistM]
  );

  // FR SVG coordinate mapping
  const frPlotW = FR_W - FR_PAD.left - FR_PAD.right;
  const frPlotH = FR_H - FR_PAD.top - FR_PAD.bottom;
  const logMinF = Math.log10(20);
  const logMaxF = Math.log10(20000);

  const freqToX = (hz: number) =>
    FR_PAD.left + ((Math.log10(Math.max(20, Math.min(20000, hz))) - logMinF) / (logMaxF - logMinF)) * frPlotW;
  const dbToY = (db: number) =>
    FR_PAD.top + ((12 - Math.max(-12, Math.min(12, db))) / 24) * frPlotH;
  const phaseToY = (deg: number) =>
    FR_PAD.top + ((45 - Math.max(-45, Math.min(45, deg))) / 90) * frPlotH;

  const rawPath = frAnalysis.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${freqToX(p.freqHz).toFixed(1)},${dbToY(p.rawRoomDb).toFixed(1)}`)
    .join(' ');
  const dspPath = frAnalysis.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${freqToX(p.freqHz).toFixed(1)},${dbToY(p.dspCorrectedDb).toFixed(1)}`)
    .join(' ');
  const dspAreaPath =
    `${dspPath} L${freqToX(20000).toFixed(1)},${dbToY(0).toFixed(1)} L${freqToX(20).toFixed(1)},${dbToY(0).toFixed(1)} Z`;
  const phasePath = frAnalysis.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${freqToX(p.freqHz).toFixed(1)},${phaseToY(p.phaseDeg).toFixed(1)}`)
    .join(' ');

  const clampedProbeIdx = Math.max(0, Math.min(frAnalysis.points.length - 1, probeIdx));
  const probePoint = frAnalysis.points[clampedProbeIdx];
  const probeX = freqToX(probePoint.freqHz);

  const handleFrPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = frSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const viewX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * FR_W;
    const norm = Math.max(0, Math.min(1, (viewX - FR_PAD.left) / frPlotW));
    const idx = Math.round(norm * (frAnalysis.points.length - 1));
    setProbeIdx(idx);
  };

  // THD+N SVG coordinate mapping (log X: 1W..250W, log Y: 0.0008%..0.025%)
  const thdPlotW = THD_W - THD_PAD.left - THD_PAD.right;
  const thdPlotH = THD_H - THD_PAD.top - THD_PAD.bottom;
  const logMinW = Math.log10(1);
  const logMaxW = Math.log10(250);
  const logMinThd = Math.log10(0.0008);
  const logMaxThd = Math.log10(0.025);

  const wattToX = (w: number) =>
    THD_PAD.left + ((Math.log10(Math.max(1, Math.min(250, w))) - logMinW) / (logMaxW - logMinW)) * thdPlotW;
  const thdToY = (pct: number) =>
    THD_PAD.top +
    (1 - (Math.log10(Math.max(0.0008, Math.min(0.025, pct))) - logMinThd) / (logMaxThd - logMinThd)) *
      thdPlotH;

  const thdPath = thdCurve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${wattToX(pt.watts).toFixed(1)},${thdToY(pt.thdPct).toFixed(1)}`)
    .join(' ');
  const thdAreaPath = `${thdPath} L${wattToX(250).toFixed(1)},${(THD_PAD.top + thdPlotH).toFixed(1)} L${wattToX(1).toFixed(1)},${(THD_PAD.top + thdPlotH).toFixed(1)} Z`;

  const currentAmpX = wattToX(ampTelemetry.watts);
  const currentAmpY = thdToY(ampTelemetry.thdPct);
  const refThdY = thdToY(0.0018);

  const primaryModes = roomSim.axialModes.filter((m) => m.harmonic === 1);
  const gridStroke = isLight ? 'rgba(18,19,22,0.09)' : 'rgba(244,242,237,0.08)';
  const labelFill = isLight ? 'rgba(18,19,22,0.58)' : 'rgba(244,242,237,0.5)';

  return (
    <div
      id="acoustic-measurement-suite"
      className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      {/* ================================================================= */}
      {/* LEFT (7 COLS): LIVE 20Hz -> 20kHz FREQUENCY RESPONSE & PHASE SVG  */}
      {/* ================================================================= */}
      <div className="surface-card flex flex-col justify-between overflow-hidden rounded-2xl border border-hairline p-5 shadow-[var(--shadow-ambient)] sm:p-6 lg:col-span-7">
        <div>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                  {isVi
                    ? 'ĐỒ THỊ ĐÁP TUYẾN TẦN SỐ 20HZ – 20KHZ & PHA TUYẾN TÍNH'
                    : 'STUDIO MEASUREMENT / 20HZ – 20KHZ LOG FREQUENCY & PHASE'}
                </span>
              </div>
              <h3 className="font-display text-xl font-bold tracking-[-0.015em] sm:text-2xl">
                {isVi ? 'Đáp Tuyến Phòng Thô vs Hiệu Chỉnh DSP' : 'Raw Room vs DSP Room-Corrected Curve'}
              </h3>
            </div>

            {/* Curve Visibility Toggle Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                id="toggle-fr-raw"
                onClick={() => {
                  onDetentClick(1.0);
                  setShowRaw((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-tech text-[9px] font-semibold tracking-[0.1em] uppercase transition-all ${
                  showRaw
                    ? 'border-[#94a3b8] bg-[#94a3b8]/15 text-[var(--text-primary)]'
                    : 'border-hairline text-[var(--text-muted)] opacity-60'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#94a3b8]" />
                <span>{isVi ? 'Phòng Thô' : 'Raw Room'}</span>
              </button>

              <button
                type="button"
                id="toggle-fr-dsp"
                onClick={() => {
                  onDetentClick(1.05);
                  setShowDsp((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-tech text-[9px] font-semibold tracking-[0.1em] uppercase transition-all ${
                  showDsp
                    ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)]/15 text-[var(--accent-vermilion)]'
                    : 'border-hairline text-[var(--text-muted)] opacity-60'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-vermilion)]" />
                <span>{isVi ? 'Đã Lọc DSP' : 'DSP Corrected'}</span>
              </button>

              <button
                type="button"
                id="toggle-fr-phase"
                onClick={() => {
                  onDetentClick(1.08);
                  setShowPhase((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-tech text-[9px] font-semibold tracking-[0.1em] uppercase transition-all ${
                  showPhase
                    ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)]'
                    : 'border-hairline text-[var(--text-muted)] opacity-60'
                }`}
              >
                <Eye className="h-2.5 w-2.5" />
                <span>{isVi ? 'Pha (°)' : 'Phase (°)'}</span>
              </button>
            </div>
          </div>

          {/* Interactive 20Hz -> 20kHz Studio Measurement SVG */}
          <div className="surface-stage overflow-hidden rounded-xl border border-hairline">
            <svg
              ref={frSvgRef}
              id="frequency-response-svg"
              viewBox={`0 0 ${FR_W} ${FR_H}`}
              onPointerMove={handleFrPointerMove}
              onPointerDown={handleFrPointerMove}
              role="img"
              aria-label="20Hz to 20kHz Logarithmic Frequency Response and Phase Coherence Graph"
              className="block h-auto w-full cursor-crosshair select-none"
            >
              <defs>
                <linearGradient id="dspFillGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#e04e2b" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#e04e2b" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Horizontal dB Gridlines (+12.. -12 dB) */}
              {[12, 6, 0, -6, -12].map((db) => {
                const y = dbToY(db);
                return (
                  <g key={`db-${db}`}>
                    <line
                      x1={FR_PAD.left}
                      y1={y}
                      x2={FR_W - FR_PAD.right}
                      y2={y}
                      stroke={db === 0 ? (isLight ? 'rgba(18,19,22,0.28)' : 'rgba(244,242,237,0.24)') : gridStroke}
                      strokeDasharray={db === 0 ? '4 4' : undefined}
                      strokeWidth="1"
                    />
                    <text
                      x={FR_PAD.left - 8}
                      y={y + 3}
                      textAnchor="end"
                      fill={labelFill}
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {db > 0 ? `+${db}` : db}dB
                    </text>
                  </g>
                );
              })}

              {/* Right Axis Phase Labels */}
              {showPhase &&
                [45, 0, -45].map((deg) => (
                  <text
                    key={`ph-${deg}`}
                    x={FR_W - FR_PAD.right + 8}
                    y={phaseToY(deg) + 3}
                    textAnchor="start"
                    fill="#38a87c"
                    fillOpacity="0.78"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {deg > 0 ? `+${deg}°` : `${deg}°`}
                  </text>
                ))}

              {/* Logarithmic Frequency Gridlines */}
              {FR_TICKS.map((hz) => {
                const x = freqToX(hz);
                return (
                  <g key={`f-${hz}`}>
                    <line
                      x1={x}
                      y1={FR_PAD.top}
                      x2={x}
                      y2={FR_H - FR_PAD.bottom}
                      stroke={gridStroke}
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={FR_H - 12}
                      textAnchor="middle"
                      fill={labelFill}
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {formatFreqLabel(hz)}
                    </text>
                  </g>
                );
              })}

              {/* Highlighted Room Primary Axial Mode Markers (L1, W1, H1) */}
              {primaryModes.map((m) => {
                const mx = freqToX(m.freqHz);
                return (
                  <g key={`mode-${m.label}`}>
                    <line
                      x1={mx}
                      y1={FR_PAD.top}
                      x2={mx}
                      y2={FR_H - FR_PAD.bottom}
                      stroke="#c8a97e"
                      strokeOpacity="0.38"
                      strokeDasharray="2 3"
                      strokeWidth="1"
                    />
                    <text
                      x={mx}
                      y={FR_PAD.top - 6}
                      textAnchor="middle"
                      fill="#c8a97e"
                      fontSize="8.5"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {m.label}
                    </text>
                  </g>
                );
              })}

              {/* Phase Coherence Curve */}
              {showPhase && (
                <path
                  d={phasePath}
                  fill="none"
                  stroke="#38a87c"
                  strokeOpacity="0.72"
                  strokeWidth="1.4"
                  strokeDasharray="2 3"
                />
              )}

              {/* Raw Uncorrected Room Response Curve */}
              {showRaw && (
                <path
                  d={rawPath}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1.8"
                  strokeDasharray="5 4"
                />
              )}

              {/* DSP Room-Corrected Response Curve + Gradient Fill */}
              {showDsp && (
                <>
                  <path d={dspAreaPath} fill="url(#dspFillGrad)" />
                  <path
                    d={dspPath}
                    fill="none"
                    stroke="#e04e2b"
                    strokeWidth="2.4"
                  />
                </>
              )}

              {/* Interactive Probe Crosshair */}
              <line
                x1={probeX}
                y1={FR_PAD.top}
                x2={probeX}
                y2={FR_H - FR_PAD.bottom}
                stroke={isLight ? '#121316' : '#f4f2ed'}
                strokeOpacity="0.35"
                strokeWidth="1"
              />
              {showRaw && (
                <circle
                  cx={probeX}
                  cy={dbToY(probePoint.rawRoomDb)}
                  r="4"
                  fill="#94a3b8"
                  stroke={isLight ? '#ffffff' : '#0b0b0d'}
                  strokeWidth="1.5"
                />
              )}
              {showDsp && (
                <circle
                  cx={probeX}
                  cy={dbToY(probePoint.dspCorrectedDb)}
                  r="4.5"
                  fill="#e04e2b"
                  stroke={isLight ? '#ffffff' : '#0b0b0d'}
                  strokeWidth="1.5"
                />
              )}
            </svg>
          </div>
        </div>

        {/* Bottom Live Cursor Telemetry & Flatness KPIs */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/55 px-3 py-2.5">
            <div className="font-mono-tech text-[9px] text-[var(--text-muted)] uppercase">
              {isVi ? 'TẦN SỐ ĐANG SOI' : 'PROBE FREQ'}
            </div>
            <div className="font-mono-tech mt-0.5 text-sm font-bold text-[var(--text-primary)]">
              {probePoint.freqHz >= 1000
                ? `${(probePoint.freqHz / 1000).toFixed(2)} kHz`
                : `${probePoint.freqHz.toFixed(0)} Hz`}
            </div>
          </div>

          <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/55 px-3 py-2.5">
            <div className="font-mono-tech text-[9px] text-[var(--text-muted)] uppercase">
              {isVi ? 'PHÒNG THÔ / DSP' : 'RAW / DSP'}
            </div>
            <div className="font-mono-tech mt-0.5 text-xs font-bold">
              <span className="text-[#94a3b8]">
                {probePoint.rawRoomDb > 0 ? `+${probePoint.rawRoomDb.toFixed(1)}` : probePoint.rawRoomDb.toFixed(1)}
              </span>
              <span className="mx-1 text-[var(--text-muted)]">/</span>
              <span className="text-[var(--accent-vermilion)]">
                {probePoint.dspCorrectedDb > 0
                  ? `+${probePoint.dspCorrectedDb.toFixed(1)}`
                  : probePoint.dspCorrectedDb.toFixed(1)}{' '}
                dB
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/55 px-3 py-2.5">
            <div className="font-mono-tech text-[9px] text-[var(--text-muted)] uppercase">
              {isVi ? 'ĐỘ PHẲNG DSP' : 'DSP FLATNESS'}
            </div>
            <div className="font-mono-tech mt-0.5 text-sm font-bold text-[var(--accent-brass)]">
              ±{frAnalysis.correctedDeviationDb.toFixed(1)} dB
            </div>
          </div>

          <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/55 px-3 py-2.5">
            <div className="font-mono-tech text-[9px] text-[var(--text-muted)] uppercase">
              {isVi ? 'ĐỒNG PHA FIR' : 'PHASE COHERENCE'}
            </div>
            <div className="font-mono-tech mt-0.5 text-sm font-bold text-[var(--accent-emerald)]">
              {frAnalysis.phaseCoherencePct}% ({probePoint.phaseDeg > 0 ? `+${probePoint.phaseDeg}°` : `${probePoint.phaseDeg}°`})
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* RIGHT (5 COLS): THD+N HARMONIC DISTORTION VS WATTAGE (1W -> 250W) */}
      {/* ================================================================= */}
      <div className="surface-card flex flex-col justify-between overflow-hidden rounded-2xl border border-hairline p-5 shadow-[var(--shadow-ambient)] sm:p-6 lg:col-span-5">
        <div>
          <div className="mb-4 flex items-start justify-between gap-2 border-b border-hairline pb-4">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <Gauge className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                  {isVi ? 'PHÂN TÍCH MÉO HÀI THD+N (1W – 250W)' : 'CLASS-D GaN / THD+N VS OUTPUT POWER'}
                </span>
              </div>
              <h3 className="font-display text-xl font-bold tracking-[-0.015em]">
                {isVi ? 'Biểu Đồ Méo Hài Tổng THD+N' : 'THD+N Harmonic Distortion'}
              </h3>
            </div>
            <span className="font-mono-tech shrink-0 rounded-full border border-[var(--accent-emerald)]/40 bg-[var(--accent-emerald)]/12 px-2.5 py-1 text-[9px] font-semibold text-[var(--accent-emerald)]">
              0.0018% REF
            </span>
          </div>

          {/* THD+N vs Wattage Logarithmic SVG */}
          <div className="surface-stage overflow-hidden rounded-xl border border-hairline">
            <svg
              id="thdn-analyzer-svg"
              viewBox={`0 0 ${THD_W} ${THD_H}`}
              role="img"
              aria-label="Total Harmonic Distortion plus Noise versus Amplifier Output Wattage 1W to 250W"
              className="block h-auto w-full select-none"
            >
              <defs>
                <linearGradient id="thdFillGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#c8a97e" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#c8a97e" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal Log THD+N % Gridlines */}
              {THD_PCT_TICKS.map((pct) => {
                const y = thdToY(pct);
                return (
                  <g key={`thd-${pct}`}>
                    <line
                      x1={THD_PAD.left}
                      y1={y}
                      x2={THD_W - THD_PAD.right}
                      y2={y}
                      stroke={gridStroke}
                      strokeWidth="1"
                    />
                    <text
                      x={THD_PAD.left - 6}
                      y={y + 3}
                      textAnchor="end"
                      fill={labelFill}
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {pct}%
                    </text>
                  </g>
                );
              })}

              {/* 0.0018% Flagship Reference Floor Line */}
              <line
                x1={THD_PAD.left}
                y1={refThdY}
                x2={THD_W - THD_PAD.right}
                y2={refThdY}
                stroke="#38a87c"
                strokeOpacity="0.65"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={THD_PAD.left + 6}
                y={refThdY + 12}
                textAnchor="start"
                fill="#38a87c"
                fontSize="8.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                0.0018% BENCHMARK
              </text>

              {/* Vertical Log Wattage Gridlines */}
              {THD_WATT_TICKS.map((w) => {
                const x = wattToX(w);
                return (
                  <g key={`w-${w}`}>
                    <line
                      x1={x}
                      y1={THD_PAD.top}
                      x2={x}
                      y2={THD_H - THD_PAD.bottom}
                      stroke={gridStroke}
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={THD_H - 11}
                      textAnchor="middle"
                      fill={labelFill}
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {w}W
                    </text>
                  </g>
                );
              })}

              {/* THD+N Curve & Fill */}
              <path d={thdAreaPath} fill="url(#thdFillGrad)" />
              <path d={thdPath} fill="none" stroke="#c8a97e" strokeWidth="2.2" />

              {/* Active Output Power Crosshair */}
              <line
                x1={currentAmpX}
                y1={THD_PAD.top}
                x2={currentAmpX}
                y2={THD_H - THD_PAD.bottom}
                stroke="#e04e2b"
                strokeOpacity="0.5"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <circle cx={currentAmpX} cy={currentAmpY} r="9" fill="#e04e2b" fillOpacity="0.22" />
              <circle
                cx={currentAmpX}
                cy={currentAmpY}
                r="4.5"
                fill="#e04e2b"
                stroke={isLight ? '#ffffff' : '#0b0b0d'}
                strokeWidth="1.6"
              />
            </svg>
          </div>

          {/* Amplifier Output Wattage Scrubber (1W -> 250W) */}
          <div className="mt-4 rounded-xl border border-hairline bg-[var(--bg-primary)]/55 p-3.5">
            <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px]">
              <span className="flex items-center gap-1.5 text-[var(--text-muted)] uppercase">
                <Zap className="h-3 w-3 text-[var(--accent-vermilion)]" />
                {isVi ? 'Công Suất Đầu Ra Ampli' : 'Amplifier Output Power'}
              </span>
              <span id="amp-watts-value" className="font-bold text-[var(--accent-vermilion)]">
                {ampTelemetry.watts} W
              </span>
            </div>

            <input
              id="amp-wattage-slider"
              type="range"
              min={AMP_WATTAGE_LIMITS.min}
              max={AMP_WATTAGE_LIMITS.max}
              step={AMP_WATTAGE_LIMITS.step}
              value={ampWatts}
              aria-label="Amplifier output wattage from 1W to 250W"
              onChange={(e) => onAmpWattsChange(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
            />

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {[1, 10, 50, 125, 250].map((presetW) => (
                <button
                  key={presetW}
                  type="button"
                  data-amp-preset={presetW}
                  onClick={() => {
                    onDetentClick(1.04);
                    onAmpWattsChange(presetW);
                  }}
                  className={`font-mono-tech rounded-full border px-2 py-0.5 text-[9px] transition-all ${
                    ampWatts === presetW
                      ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)]/15 font-semibold text-[var(--accent-vermilion)]'
                      : 'border-hairline text-[var(--text-muted)] hover:border-hairline-strong hover:text-[var(--text-primary)]'
                  }`}
                >
                  {presetW === 50 ? '50W REF' : `${presetW}W`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live THD+N / SINAD / SPL Readouts + H2-H5 Harmonic Breakdown */}
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/55 p-2.5 text-center">
              <div className="font-mono-tech text-[8.5px] text-[var(--text-muted)] uppercase">THD+N</div>
              <div
                id="amp-thdn-value"
                className="font-mono-tech mt-0.5 text-xs font-bold text-[var(--accent-emerald)] sm:text-sm"
              >
                {ampTelemetry.thdPct.toFixed(4)}%
              </div>
            </div>
            <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/55 p-2.5 text-center">
              <div className="font-mono-tech text-[8.5px] text-[var(--text-muted)] uppercase">SINAD</div>
              <div className="font-mono-tech mt-0.5 text-xs font-bold text-[var(--accent-brass)] sm:text-sm">
                {ampTelemetry.sinadDb.toFixed(1)} dB
              </div>
            </div>
            <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/55 p-2.5 text-center">
              <div className="font-mono-tech text-[8.5px] text-[var(--text-muted)] uppercase">
                {isVi ? 'SPL TẠI GHẾ' : 'SPL @ SEAT'}
              </div>
              <div className="font-mono-tech mt-0.5 text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                {ampTelemetry.splAtSeatDb.toFixed(1)} dB
              </div>
            </div>
          </div>

          {/* Individual Harmonic Spectrum Bars (H2..H5 dBc) */}
          <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/45 px-3.5 py-2.5">
            <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[9px] text-[var(--text-muted)] uppercase">
              <span>{isVi ? 'HỌA ÂM BẬC CAO (dBc)' : 'HARMONIC FLOOR (dBc)'}</span>
              <span>HEADROOM +{ampTelemetry.headroomDb.toFixed(1)} dB</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { id: 'H2', val: ampTelemetry.harmonicsDbc.h2 },
                  { id: 'H3', val: ampTelemetry.harmonicsDbc.h3 },
                  { id: 'H4', val: ampTelemetry.harmonicsDbc.h4 },
                  { id: 'H5', val: ampTelemetry.harmonicsDbc.h5 }
                ] as const
              ).map((h) => {
                // Map -130..-70 dBc to 10%..100% visual height
                const barPct = Math.max(10, Math.min(100, ((h.val + 130) / 60) * 100));
                return (
                  <div key={h.id} className="text-center">
                    <div className="mx-auto flex h-7 w-full items-end overflow-hidden rounded bg-[var(--border-subtle)] p-0.5">
                      <div
                        className={`w-full rounded-sm transition-all duration-150 ${
                          h.id === 'H2' && dspProfile === 'warm'
                            ? 'bg-[var(--accent-vermilion)]'
                            : 'bg-[var(--accent-brass)]'
                        }`}
                        style={{ height: `${barPct}%` }}
                      />
                    </div>
                    <div className="font-mono-tech mt-1 text-[8.5px] font-semibold text-[var(--text-secondary)]">
                      {h.id} · {h.val}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
