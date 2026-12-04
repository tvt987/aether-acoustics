import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AudioLines,
  CheckCircle2,
  Compass,
  Eye,
  Hand,
  Layers,
  Move,
  Radio,
  RotateCcw,
  Sparkles,
  Volume2,
  Waves
} from 'lucide-react';
import type { FinishId, StandId } from '../data/catalog';
import type { Locale } from '../i18n/copy';
import { getSharedAudioEngine } from '../engines/audioEngine';
import {
  ACOUSTIC_TREATMENTS,
  analyzeAcousticChamber,
  createBareRoomChamberState,
  createOptimalStudioChamberState,
  cycleWallTreatment,
  MODE_FREQ_OPTIONS,
  type ChamberSceneState,
  type ModeFreqHz,
  type TreatableWallId,
  type Vec3
} from '../engines/acousticRayTracerEngine';
import type {
  ChamberCameraViewId,
  ChamberInteractionModeId,
  StudioLightingMoodId
} from '../types/studio';
import { AetherChamber3D } from './AetherChamber3D';
import type { FpsTelemetrySample } from '../utils/studioMotion';

interface AetherChamberStageProps {
  locale: Locale;
  theme: 'obsidian' | 'alabaster';
  finishId: FinishId;
  standId: StandId;
  lightingMood: StudioLightingMoodId;
  audioLive: boolean;
  animationPaused?: boolean;
  resetSignal?: number;
  onToggleAudio: () => void;
  onDetentClick: (pitch?: number) => void;
  onFpsTelemetry?: (sample: FpsTelemetrySample) => void;
}

const WALL_LABELS: Record<TreatableWallId, { en: string; vi: string }> = {
  front: { en: 'Front', vi: 'Trước' },
  left: { en: 'Left', vi: 'Trái' },
  right: { en: 'Right', vi: 'Phải' },
  rear: { en: 'Rear', vi: 'Sau' }
};

export const AetherChamberStage: React.FC<AetherChamberStageProps> = ({
  locale,
  theme,
  finishId,
  standId,
  lightingMood,
  audioLive,
  animationPaused = false,
  resetSignal = 0,
  onToggleAudio,
  onDetentClick,
  onFpsTelemetry
}) => {
  const [chamberState, setChamberState] = useState<ChamberSceneState>(() =>
    createBareRoomChamberState()
  );
  const [cameraView, setCameraView] = useState<ChamberCameraViewId>('overview');
  const [interactionMode, setInteractionMode] = useState<ChamberInteractionModeId>('move');
  const [showRays, setShowRays] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [hoverTarget, setHoverTarget] = useState<string | null>(null);
  const [hudTab, setHudTab] = useState<'fr' | 'impulse'>('fr');

  const analysis = useMemo(() => analyzeAcousticChamber(chamberState), [chamberState]);

  // Synchronize live 3D Chamber acoustics directly into Web Audio Binaural HRTF & Convolution DSP
  useEffect(() => {
    getSharedAudioEngine().setChamberAcousticState({
      hrtfSourcePos: analysis.audioDsp.hrtfSourcePos,
      stereoPan: analysis.audioDsp.stereoPan,
      wetMix: analysis.audioDsp.wetMix,
      dryMix: analysis.audioDsp.dryMix,
      rt60Sec: analysis.audioDsp.rt60Sec,
      bassModeDb: analysis.audioDsp.bassModeDb,
      presenceGlareDb: analysis.audioDsp.presenceGlareDb
    });
  }, [analysis.audioDsp]);

  const handleMoveSpeaker = useCallback((side: 'left' | 'right', nextPos: Vec3) => {
    setChamberState((prev) => ({
      ...prev,
      leftSpeaker: side === 'left' ? nextPos : prev.leftSpeaker,
      rightSpeaker: side === 'right' ? nextPos : prev.rightSpeaker
    }));
  }, []);

  const handleMoveListener = useCallback((nextPos: Vec3) => {
    setChamberState((prev) => ({
      ...prev,
      listener: nextPos
    }));
  }, []);

  const handleClickWall = useCallback(
    (wall: TreatableWallId) => {
      onDetentClick(1.16);
      setChamberState((prev) => ({
        ...prev,
        walls: {
          ...prev.walls,
          [wall]: cycleWallTreatment(prev.walls[wall])
        }
      }));
    },
    [onDetentClick]
  );

  const handleAutoOptimize = () => {
    onDetentClick(1.24);
    setChamberState((prev) => ({
      ...createOptimalStudioChamberState(prev.dimensions),
      modeFreqHz: prev.modeFreqHz
    }));
  };

  const handleResetBare = () => {
    onDetentClick(0.92);
    setChamberState((prev) => ({
      ...createBareRoomChamberState(),
      modeFreqHz: prev.modeFreqHz
    }));
  };

  const handleModeFreq = (freq: ModeFreqHz) => {
    onDetentClick(1.06);
    setChamberState((prev) => ({ ...prev, modeFreqHz: freq }));
  };

  const isLightStage = lightingMood === 'daylight';
  const glassPill = isLightStage
    ? 'border-black/15 bg-white/84 text-[#121316]'
    : 'border-white/15 bg-[#0b0d13]/78 text-[#f4f2ed]';
  const glassCard = isLightStage
    ? 'border-black/15 bg-white/88 text-[#121316] shadow-lg'
    : 'border-white/14 bg-[#0a0c12]/84 text-[#f4f2ed] shadow-2xl';

  // Compute crisp inline SVG path for In-Room Frequency Response (25Hz - 16kHz)
  const frSvgPath = useMemo(() => {
    const pts = analysis.frequencyResponse;
    if (pts.length === 0) return '';
    const w = 216;
    const h = 64;
    return pts
      .map((pt, idx) => {
        const x = (idx / Math.max(1, pts.length - 1)) * w;
        // Map [-12 dB .. +12 dB] -> [h - 4 .. 4]
        const normY = (pt.magnitudeDb + 12) / 24;
        const y = h - 4 - Math.max(0, Math.min(1, normY)) * (h - 8);
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [analysis.frequencyResponse]);

  const rt60InTarget = analysis.rt60Sec >= 0.25 && analysis.rt60Sec <= 0.45;
  const hoverStatusText = useMemo(() => {
    if (!hoverTarget) {
      return interactionMode === 'treat'
        ? locale === 'vi'
          ? 'Chạm tường 3D để gắn Tán âm Sồi QRD / Tiêu âm / Bẫy trầm'
          : 'Click any 3D wall to install Oak QRD Diffusers, Absorbers & Bass Traps'
        : locale === 'vi'
          ? 'Kéo Loa L/R hoặc Ghế nghe trực tiếp trên sàn 3D · Kéo khoảng trống để xoay'
          : 'Drag Speakers or Listener Chair on 3D floor · Drag empty space to orbit';
    }
    if (hoverTarget.startsWith('wall:')) {
      const wId = hoverTarget.slice(5) as TreatableWallId;
      const nextTreat = ACOUSTIC_TREATMENTS[cycleWallTreatment(chamberState.walls[wId])];
      return locale === 'vi'
        ? `Nhấn Tường ${WALL_LABELS[wId].vi} → ${nextTreat.shortLabelVi}`
        : `Click ${WALL_LABELS[wId].en} Wall → ${nextTreat.shortLabelEn}`;
    }
    if (hoverTarget === 'drag:listener') {
      return locale === 'vi' ? 'Kéo Ghế Điểm Ngọt 3D' : 'Drag 3D Listener Chair';
    }
    return locale === 'vi' ? 'Kéo Loa Aether One 3D' : 'Drag 3D Aether One Speaker';
  }, [hoverTarget, interactionMode, chamberState.walls, locale]);

  return (
    <div className="relative h-full w-full">
      {/* 60FPS Three.js Ray-Traced Acoustic Listening Chamber WebGL Canvas */}
      <div className="absolute inset-0">
        <AetherChamber3D
          chamberState={chamberState}
          analysis={analysis}
          finishId={finishId}
          standId={standId}
          lightingMood={lightingMood}
          theme={theme}
          cameraView={cameraView}
          interactionMode={interactionMode}
          showRays={showRays}
          showHeatmap={showHeatmap}
          animationPaused={animationPaused}
          resetSignal={resetSignal}
          onMoveSpeaker={handleMoveSpeaker}
          onMoveListener={handleMoveListener}
          onClickWall={handleClickWall}
          onHoverTargetChange={setHoverTarget}
          onFpsTelemetry={onFpsTelemetry}
        />
      </div>

      {/* TOP INTERACTIVE BAR: Direct Manipulation Modes + Live Acoustics Badges */}
      <div className="pointer-events-none relative z-10 flex flex-col gap-1.5 px-2.5 pt-11 sm:gap-2 sm:px-3.5 sm:pt-12">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          {/* Interaction Mode Switcher: Move Speakers/Chair vs Click Walls to Treat */}
          <div
            className={`pointer-events-auto inline-flex items-center gap-0.5 rounded-full border p-0.5 backdrop-blur-md ${glassPill}`}
            role="group"
            aria-label="3D Chamber interaction mode"
          >
            <button
              type="button"
              id="chamber-mode-move-btn"
              onClick={() => {
                onDetentClick(1.04);
                setInteractionMode('move');
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-mono-tech text-[8.5px] font-semibold tracking-[0.08em] uppercase transition-all sm:px-2.5 sm:text-[9.5px] ${
                interactionMode === 'move'
                  ? 'bg-[#10b981] text-[#051a12] shadow-sm'
                  : 'opacity-78 hover:opacity-100'
              }`}
            >
              <Move className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              <span>
                {locale === 'vi' ? 'Kéo' : 'Move'}
                <span className="hidden sm:inline">
                  {locale === 'vi' ? ' Loa & Ghế' : ' Speakers'}
                </span>
              </span>
            </button>

            <button
              type="button"
              id="chamber-mode-treat-btn"
              onClick={() => {
                onDetentClick(1.12);
                setInteractionMode('treat');
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-mono-tech text-[8.5px] font-semibold tracking-[0.08em] uppercase transition-all sm:px-2.5 sm:text-[9.5px] ${
                interactionMode === 'treat'
                  ? 'bg-[#d4a36a] text-[#140e06] shadow-sm'
                  : 'opacity-78 hover:opacity-100'
              }`}
            >
              <Hand className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              <span>
                {locale === 'vi' ? 'Tường' : 'Treat'}
                <span className="hidden sm:inline">
                  {locale === 'vi' ? ' Tiêu Âm' : ' Walls'}
                </span>
              </span>
            </button>
          </div>

          {/* 1-Click Studio Optimization + Reset Bare + Live Binaural HRTF Audio */}
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              id="chamber-optimize-btn"
              onClick={handleAutoOptimize}
              className="inline-flex items-center gap-1 rounded-full border border-[#10b981]/60 bg-[#10b981]/20 px-2 py-1 font-mono-tech text-[8.5px] font-semibold tracking-[0.08em] text-[#34d399] uppercase backdrop-blur-md transition-all hover:bg-[#10b981] hover:text-[#041811] sm:px-2.5 sm:text-[9.5px]"
            >
              <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              <span>
                {locale === 'vi' ? 'Tối Ưu' : 'Optimize'}
                <span className="hidden sm:inline">
                  {locale === 'vi' ? ' Studio' : ' Studio'}
                </span>
              </span>
            </button>

            <button
              type="button"
              id="chamber-reset-bare-btn"
              onClick={handleResetBare}
              title={locale === 'vi' ? 'Đặt lại phòng bê tông thô' : 'Reset to Bare Concrete Room'}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 font-mono-tech text-[8.5px] font-medium tracking-[0.08em] uppercase backdrop-blur-md transition-all hover:border-[var(--accent-vermilion)] sm:px-2.5 sm:text-[9.5px] ${glassPill}`}
            >
              <RotateCcw className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              <span className="hidden sm:inline">{locale === 'vi' ? 'Phòng Thô' : 'Bare Room'}</span>
            </button>

            <button
              type="button"
              id="chamber-binaural-audio-btn"
              onClick={onToggleAudio}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 font-mono-tech text-[8.5px] font-semibold tracking-[0.08em] uppercase backdrop-blur-md transition-all sm:px-2.5 sm:text-[9.5px] ${
                audioLive
                  ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] text-white shadow-md'
                  : glassPill
              }`}
            >
              {audioLive ? (
                <Activity className="h-2.5 w-2.5 animate-pulse sm:h-3 sm:w-3" />
              ) : (
                <Volume2 className="h-2.5 w-2.5 text-[var(--accent-vermilion)] sm:h-3 sm:w-3" />
              )}
              <span>{audioLive ? 'LIVE' : 'HRTF'}</span>
            </button>
          </div>
        </div>

        {/* Live Context Hint + Live Cardas Sweet-Spot & Acoustic Telemetry Strip */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 backdrop-blur-md xl:inline-flex ${glassPill}`}
          >
            <Radio className="h-2.5 w-2.5 text-[#38bdf8]" />
            <span className="font-mono-tech text-[8.5px] tracking-[0.09em] uppercase">
              {hoverStatusText}
            </span>
          </div>

          {/* Live Metrics Pill Strip: RT60 / C80 / Phase Coherence / Cardas Badge */}
          <div
            id="chamber-metrics-strip"
            className={`pointer-events-auto flex flex-wrap items-center gap-2 rounded-full border px-2.5 py-1 backdrop-blur-md sm:gap-3 sm:px-3 ${glassCard}`}
          >
            <div className="flex items-baseline gap-1">
              <span className="font-mono-tech text-[8px] tracking-[0.14em] opacity-65 uppercase">
                RT60
              </span>
              <span
                id="chamber-rt60-val"
                className={`font-mono-tech text-[11px] font-bold sm:text-xs ${
                  rt60InTarget ? 'text-[#10b981]' : 'text-[#f59e0b]'
                }`}
              >
                {analysis.rt60Sec.toFixed(2)}s
              </span>
            </div>

            <span className="h-3 w-px bg-current opacity-15" />

            <div className="flex items-baseline gap-1">
              <span className="font-mono-tech text-[8px] tracking-[0.14em] opacity-65 uppercase">
                C80
              </span>
              <span
                id="chamber-c80-val"
                className="font-mono-tech text-[11px] font-bold text-[#38bdf8] sm:text-xs"
              >
                {analysis.clarityC80Db >= 0 ? '+' : ''}
                {analysis.clarityC80Db.toFixed(1)}dB
              </span>
            </div>

            <span className="h-3 w-px bg-current opacity-15" />

            <div className="flex items-baseline gap-1">
              <span className="font-mono-tech text-[8px] tracking-[0.14em] opacity-65 uppercase">
                PHASE
              </span>
              <span
                id="chamber-phase-val"
                className="font-mono-tech text-[11px] font-bold sm:text-xs"
                style={{
                  color:
                    analysis.phaseCoherencePct >= 88
                      ? '#10b981'
                      : isLightStage
                        ? '#121316'
                        : '#f4f2ed'
                }}
              >
                {analysis.phaseCoherencePct}%
              </span>
            </div>

            <span className="hidden h-3 w-px bg-current opacity-15 sm:inline-block" />

            <div
              id="chamber-cardas-badge"
              className={`hidden items-center gap-1 rounded-full px-2 py-0.5 font-mono-tech text-[8.5px] font-bold tracking-[0.09em] uppercase sm:inline-flex ${
                analysis.isCardasAligned
                  ? 'bg-[#10b981]/20 text-[#10b981] ring-1 ring-[#10b981]/45'
                  : 'bg-[#f59e0b]/18 text-[#f59e0b] ring-1 ring-[#f59e0b]/40'
              }`}
            >
              <CheckCircle2 className="h-2.5 w-2.5" />
              <span>
                {analysis.isCardasAligned
                  ? 'CARDAS SWEET SPOT'
                  : `${analysis.stereoApexAngleDeg}° / ${analysis.itdMs.toFixed(2)}ms`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM OVERLAYS: Left = Camera Views + Layer Toggles + Wall Chips | Right = Live In-Room FR & Impulse Mini-HUD */}
      <div className="pointer-events-none absolute right-0 bottom-0 left-0 z-10 flex flex-col gap-2 p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          {/* Bottom-Left Controls Stack */}
          <div className="pointer-events-auto flex flex-col gap-1.5">
            {/* Quick Wall Acoustic Treatment Selector Chips (works directly on touch + mirrors 3D wall clicks!) */}
            <div
              className={`inline-flex flex-wrap items-center gap-0.5 rounded-2xl border p-1 backdrop-blur-md sm:rounded-full ${glassPill}`}
              role="group"
              aria-label="Room wall acoustic treatments"
            >
              <span className="hidden items-center gap-1 px-1.5 font-mono-tech text-[8px] tracking-[0.12em] opacity-65 uppercase xl:inline-flex">
                <Layers className="h-2.5 w-2.5 text-[#d4a36a]" />
                {locale === 'vi' ? 'TƯỜNG' : 'WALLS'}
              </span>
              {(['front', 'left', 'right', 'rear'] as TreatableWallId[]).map((wId) => {
                const treat = ACOUSTIC_TREATMENTS[chamberState.walls[wId]];
                const isTreated = treat.id !== 'BARE_CONCRETE';
                return (
                  <button
                    key={wId}
                    type="button"
                    id={`chamber-wall-btn-${wId}`}
                    data-wall-treatment={treat.id}
                    onClick={() => handleClickWall(wId)}
                    className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-mono-tech text-[8px] font-medium tracking-[0.05em] uppercase transition-all sm:px-2 sm:py-0.5 sm:text-[8.5px] ${
                      isTreated
                        ? 'bg-white/12 font-semibold ring-1 ring-inset'
                        : 'opacity-72 hover:opacity-100'
                    }`}
                    style={
                      isTreated
                        ? {
                            borderColor: treat.accentHex,
                            color: isLightStage ? '#121316' : treat.accentHex,
                            boxShadow: `inset 0 0 0 1px ${treat.accentHex}70`
                          }
                        : undefined
                    }
                    title={`Cycle ${WALL_LABELS[wId].en} Wall treatment`}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: treat.accentHex }}
                    />
                    <span>{locale === 'vi' ? WALL_LABELS[wId].vi : WALL_LABELS[wId].en}:</span>
                    <span className="max-w-[66px] truncate">
                      {treat.id === 'BARE_CONCRETE'
                        ? locale === 'vi'
                          ? 'Thô'
                          : 'Bare'
                        : treat.id === 'OAK_QRD_DIFFUSER'
                          ? 'Oak QRD'
                          : treat.id === 'BROADBAND_ABSORBER'
                            ? 'Absorber'
                            : 'Bass Trap'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Camera Viewpoints + Ray/Heatmap/Mode Frequency Toggles */}
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Camera Angles */}
              <div
                className={`inline-flex items-center gap-0.5 rounded-full border p-0.5 backdrop-blur-md ${glassPill}`}
                role="group"
                aria-label="Chamber camera views"
              >
                {(
                  [
                    { id: 'overview', labelEn: 'Overview', labelVi: 'Toàn Cảnh' },
                    { id: 'listener', labelEn: 'Listener POV', labelVi: 'Góc Người Nghe' },
                    { id: 'top', labelEn: 'Top Plan', labelVi: 'Mặt Bằng' }
                  ] as const
                ).map((v) => {
                  const active = cameraView === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      id={`chamber-cam-${v.id}-btn`}
                      onClick={() => {
                        onDetentClick(1.08);
                        setCameraView(v.id);
                      }}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono-tech text-[9px] tracking-[0.09em] uppercase transition-all sm:text-[9.5px] ${
                        active
                          ? 'bg-[var(--accent-vermilion)] font-semibold text-white'
                          : 'opacity-78 hover:opacity-100'
                      }`}
                    >
                      {v.id === 'listener' && <Eye className="h-2.5 w-2.5" />}
                      {v.id === 'overview' && <Compass className="h-2.5 w-2.5" />}
                      <span>{locale === 'vi' ? v.labelVi : v.labelEn}</span>
                    </button>
                  );
                })}
              </div>

              {/* Rays ON/OFF & Heatmap ON/OFF */}
              <button
                type="button"
                id="chamber-toggle-rays-btn"
                onClick={() => {
                  onDetentClick(1.02);
                  setShowRays((r) => !r);
                }}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono-tech text-[9px] font-semibold tracking-[0.09em] uppercase backdrop-blur-md transition-all ${
                  showRays
                    ? 'border-[#10b981]/60 bg-[#10b981]/20 text-[#34d399]'
                    : glassPill
                }`}
              >
                <AudioLines className="h-3 w-3" />
                <span>Rays</span>
              </button>

              <button
                type="button"
                id="chamber-toggle-heatmap-btn"
                onClick={() => {
                  onDetentClick(1.02);
                  setShowHeatmap((h) => !h);
                }}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono-tech text-[9px] font-semibold tracking-[0.09em] uppercase backdrop-blur-md transition-all ${
                  showHeatmap
                    ? 'border-[#38bdf8]/60 bg-[#38bdf8]/20 text-[#38bdf8]'
                    : glassPill
                }`}
              >
                <Waves className="h-3 w-3" />
                <span>Waves</span>
              </button>

              {/* Standing-Wave Excitation Mode Selector: 63Hz / 85Hz / 125Hz */}
              <div
                className={`hidden items-center gap-0.5 rounded-full border p-0.5 backdrop-blur-md sm:inline-flex ${glassPill}`}
                role="group"
                aria-label="Standing wave mode frequency"
              >
                {MODE_FREQ_OPTIONS.map((hz) => (
                  <button
                    key={hz}
                    type="button"
                    data-mode-freq={hz}
                    onClick={() => handleModeFreq(hz)}
                    className={`rounded-full px-2 py-0.5 font-mono-tech text-[8.5px] font-semibold transition-all ${
                      chamberState.modeFreqHz === hz
                        ? 'bg-[#38bdf8] text-[#051422]'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    {hz}Hz
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom-Right Compact In-Room FR + Impulse Reflectogram Mini-HUD (Desktop / Tablet) */}
          <div
            className={`pointer-events-auto hidden w-[228px] shrink-0 rounded-xl border p-2 backdrop-blur-md md:block ${glassCard}`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setHudTab('fr')}
                  className={`rounded px-1.5 py-0.5 font-mono-tech text-[8.5px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                    hudTab === 'fr'
                      ? 'bg-[var(--accent-vermilion)] text-white'
                      : 'opacity-65 hover:opacity-100'
                  }`}
                >
                  IN-ROOM FR
                </button>
                <button
                  type="button"
                  onClick={() => setHudTab('impulse')}
                  className={`rounded px-1.5 py-0.5 font-mono-tech text-[8.5px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                    hudTab === 'impulse'
                      ? 'bg-[#38bdf8] text-[#051422]'
                      : 'opacity-65 hover:opacity-100'
                  }`}
                >
                  IMPULSE
                </button>
              </div>
              <span className="font-mono-tech text-[8.5px] opacity-70">
                ±{(analysis.modalVarianceDb * 0.5).toFixed(1)}dB
              </span>
            </div>

            {hudTab === 'fr' ? (
              <svg viewBox="0 0 216 68" className="h-[64px] w-full overflow-visible">
                {/* 0 dB target studio reference line */}
                <line
                  x1="0"
                  y1="32"
                  x2="216"
                  y2="32"
                  stroke="currentColor"
                  strokeOpacity="0.22"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                {/* ±3 dB studio mastering tolerance band */}
                <rect
                  x="0"
                  y="24"
                  width="216"
                  height="16"
                  fill="#10b981"
                  fillOpacity="0.09"
                />
                <path
                  d={frSvgPath}
                  fill="none"
                  stroke={rt60InTarget ? '#10b981' : '#f59e0b'}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <text x="2" y="65" fill="currentColor" fillOpacity="0.55" fontSize="7" fontFamily="JetBrains Mono, monospace">
                  25Hz
                </text>
                <text x="68" y="65" fill="currentColor" fillOpacity="0.55" fontSize="7" fontFamily="JetBrains Mono, monospace">
                  250Hz
                </text>
                <text x="136" y="65" fill="currentColor" fillOpacity="0.55" fontSize="7" fontFamily="JetBrains Mono, monospace">
                  2kHz
                </text>
                <text x="190" y="65" fill="currentColor" fillOpacity="0.55" fontSize="7" fontFamily="JetBrains Mono, monospace">
                  16kHz
                </text>
              </svg>
            ) : (
              <svg viewBox="0 0 216 68" className="h-[64px] w-full overflow-visible">
                <line
                  x1="0"
                  y1="56"
                  x2="216"
                  y2="56"
                  stroke="currentColor"
                  strokeOpacity="0.24"
                  strokeWidth="1"
                />
                {analysis.impulseSpikes.map((sp) => {
                  const x = Math.min(212, Math.max(4, (sp.timeMs / 36) * 210));
                  const barH = Math.max(4, sp.intensity * 48);
                  return (
                    <line
                      key={sp.id}
                      x1={x}
                      y1="56"
                      x2={x}
                      y2={56 - barH}
                      stroke={sp.colorHex}
                      strokeWidth={sp.order === 0 ? '2.6' : '1.7'}
                      strokeLinecap="round"
                    />
                  );
                })}
                <text x="2" y="66" fill="currentColor" fillOpacity="0.55" fontSize="7" fontFamily="JetBrains Mono, monospace">
                  0ms
                </text>
                <text x="96" y="66" fill="currentColor" fillOpacity="0.55" fontSize="7" fontFamily="JetBrains Mono, monospace">
                  18ms
                </text>
                <text x="186" y="66" fill="currentColor" fillOpacity="0.55" fontSize="7" fontFamily="JetBrains Mono, monospace">
                  36ms
                </text>
              </svg>
            )}

            {/* Ray Color Legend */}
            <div className="mt-1 flex items-center justify-between border-t border-current/10 pt-1 font-mono-tech text-[8px] uppercase opacity-80">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                Direct
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
                1st Bounce
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#f43f5e]" />
                2nd Corner
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AetherChamberStage;
