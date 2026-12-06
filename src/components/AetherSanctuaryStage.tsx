import React, { memo, startTransition, useEffect, useMemo, useRef, useState } from 'react';
import {
  Headphones,
  Orbit,
  Pause,
  Play,
  ShieldCheck,
  Volume2,
  VolumeX,
  Waves,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import type { FinishId } from '../data/catalog';
import {
  CHAMBER_DIMENSIONS,
  analyzeAcousticChamber,
  type ModeFreqHz,
  type WallTreatments
} from '../engines/acousticRayTracerEngine';
import {
  ACOUSTICS_ACTIVITY_PHASES,
  advanceActivityDirectorState,
  createInitialActivityDirectorState,
  getActivityPhaseSpec,
  selectActivityPhase,
  toggleActivityAutoCycle,
  type AcousticsActivityDirectorState,
  type AcousticsActivityPhaseId
} from '../engines/acousticsActivityDirector';
import { getSharedAnechoicFoley } from '../engines/aetherAnechoicFoley';
import type { Locale } from '../i18n/copy';
import type { HeroStageModeId, StudioLightingMood } from '../types/studio';
import { AetherSanctuary3D } from './AetherSanctuary3D';

export interface AetherSanctuaryStageProps {
  locale: Locale;
  finishId: FinishId;
  engravingText: string;
  stageMode: HeroStageModeId;
  onStageModeChange: (mode: HeroStageModeId) => void;
  lightingMood: StudioLightingMood;
  onLightingMoodChange: (mood: StudioLightingMood) => void;
}

interface StageTabDef {
  readonly id: HeroStageModeId;
  readonly labelEn: string;
  readonly labelVi: string;
}

const STAGE_TABS: readonly StageTabDef[] = [
  { id: 'sanctuary', labelEn: 'Sanctuary', labelVi: 'Phòng Nghe' },
  { id: 'daylight', labelEn: 'Daylight Noon', labelVi: 'Ban Ngày 12:00' },
  { id: 'cutaway', labelEn: 'Speaker Cutaway', labelVi: 'Mặt Cắt Loa' },
  { id: 'modes', labelEn: 'Acoustic Modes', labelVi: 'Sóng Đứng' },
  { id: 'treated', labelEn: 'Treat Walls + CAD', labelVi: 'Tiêu Âm + EQ' }
];

const MODE_FREQS: readonly ModeFreqHz[] = [63, 85, 125];

export const AetherSanctuaryStage: React.FC<AetherSanctuaryStageProps> = memo(
  function AetherSanctuaryStage({
    locale,
    finishId,
    engravingText,
    stageMode,
    onStageModeChange,
    lightingMood,
    onLightingMoodChange
  }) {
    const [modeFreqHz, setModeFreqHz] = useState<ModeFreqHz>(63);
    const [wallTreatment, setWallTreatment] = useState<boolean>(false);
    const [autoEqEnabled, setAutoEqEnabled] = useState<boolean>(false);
    const [sweetSpotLocked, setSweetSpotLocked] = useState<boolean>(false);
    const [zoomOffset, setZoomOffset] = useState<number>(0);
    const [foleyActiveLabel, setFoleyActiveLabel] = useState<string>('');
    const [foleyMuted, setFoleyMuted] = useState<boolean>(true);
    const [directorState, setDirectorState] = useState<AcousticsActivityDirectorState>(() =>
      createInitialActivityDirectorState()
    );
    const directorRef = useRef<AcousticsActivityDirectorState>(directorState);
    directorRef.current = directorState;

    const fpsPillRef = useRef<HTMLSpanElement | null>(null);
    const hoverReadoutRef = useRef<HTMLSpanElement | null>(null);

    // Zero-wasted-render Auto-Cycle timer: only commits React state on phase transitions
    useEffect(() => {
      if (!directorState.autoCycle) return;
      const intervalId = window.setInterval(() => {
        if (document.hidden) return;
        const prev = directorRef.current;
        const next = advanceActivityDirectorState(prev, 0.25);
        directorRef.current = next;
        if (next.activePhaseId !== prev.activePhaseId) {
          startTransition(() => {
            setDirectorState(next);
          });
        }
      }, 250);
      return () => window.clearInterval(intervalId);
    }, [directorState.autoCycle]);

    const activePhaseSpec = getActivityPhaseSpec(directorState.activePhaseId);

    const effectiveTreated =
      wallTreatment || stageMode === 'treated' || activePhaseSpec.deployQrdDiffusers;
    const effectiveAutoEq =
      autoEqEnabled || stageMode === 'treated' || activePhaseSpec.lockLinearMasterEq;
    const effectiveSweetSpot =
      sweetSpotLocked || stageMode === 'treated' || activePhaseSpec.lockLinearMasterEq;
    const isDaylight = lightingMood === 'daylight' || stageMode === 'daylight';

    const handleSelectActivityPhase = (phaseId: AcousticsActivityPhaseId): void => {
      startTransition(() => {
        const next = selectActivityPhase(directorRef.current, phaseId, { pauseAutoCycle: true });
        directorRef.current = next;
        setDirectorState(next);
      });
      if (!foleyMuted) {
        getSharedAnechoicFoley().triggerTactileClick('pusher');
      }
    };

    const handleToggleAutoCycle = (): void => {
      startTransition(() => {
        const next = toggleActivityAutoCycle(directorRef.current);
        directorRef.current = next;
        setDirectorState(next);
      });
      if (!foleyMuted) {
        getSharedAnechoicFoley().triggerTactileClick('crown');
      }
    };

    const analysis = useMemo(() => {
      const walls: WallTreatments = effectiveTreated
        ? {
            front: 'OAK_QRD_DIFFUSER',
            left: 'OAK_QRD_DIFFUSER',
            right: 'BROADBAND_ABSORBER',
            rear: 'CORNER_BASS_TRAP'
          }
        : {
            front: 'BARE_CONCRETE',
            left: 'BARE_CONCRETE',
            right: 'BARE_CONCRETE',
            rear: 'BARE_CONCRETE'
          };

      return analyzeAcousticChamber({
        dimensions: CHAMBER_DIMENSIONS,
        leftSpeaker: effectiveSweetSpot
          ? { x: -1.32, y: 0.98, z: -1.78 }
          : { x: -1.42, y: 0.98, z: -2.02 },
        rightSpeaker: effectiveSweetSpot
          ? { x: 1.32, y: 0.98, z: -1.78 }
          : { x: 1.42, y: 0.98, z: -2.02 },
        listener: effectiveSweetSpot
          ? { x: 0.0, y: 1.05, z: 0.88 }
          : { x: 0.18, y: 1.05, z: 1.08 },
        walls,
        modeFreqHz
      });
    }, [effectiveTreated, effectiveSweetSpot, modeFreqHz]);

    const handleSelectStageTab = (nextMode: HeroStageModeId): void => {
      startTransition(() => {
        onStageModeChange(nextMode);
        if (nextMode === 'daylight') {
          onLightingMoodChange('daylight');
        } else if (nextMode === 'sanctuary' || nextMode === 'cutaway') {
          onLightingMoodChange('sanctuary');
        }
        if (nextMode === 'treated') {
          setWallTreatment(true);
          setAutoEqEnabled(true);
          setSweetSpotLocked(true);
        }
      });
      if (!foleyMuted) {
        getSharedAnechoicFoley().triggerTactileClick('pusher');
      }
    };

    const handleRunFarinaSweep = async (): Promise<void> => {
      const foley = getSharedAnechoicFoley();
      await foley.unlockFromGesture();
      setFoleyMuted(false);
      const res = foley.triggerAnechoicSweep({
        mode: 'farina-ess',
        startHz: 20,
        endHz: 20000,
        durationSec: 2.2,
        sabineRt60Sec: analysis.sabineRt60Sec,
        eyringRt60Sec: analysis.eyringRt60Sec
      });
      setFoleyActiveLabel(
        res.scheduled
          ? `ESS 20Hz–${Math.round(res.endHz / 1000)}kHz`
          : locale === 'vi'
            ? 'Đã sẵn sàng ESS'
            : 'ESS Ready'
      );
    };

    const handleRunRt60Burst = async (): Promise<void> => {
      const foley = getSharedAnechoicFoley();
      await foley.unlockFromGesture();
      setFoleyMuted(false);
      const res = foley.triggerAnechoicSweep({
        mode: 'rt60-burst',
        sabineRt60Sec: analysis.sabineRt60Sec,
        eyringRt60Sec: analysis.eyringRt60Sec
      });
      setFoleyActiveLabel(`RT60 ${res.effectiveRt60Sec.toFixed(2)}s`);
    };

    const handleToggleFoleyMute = async (): Promise<void> => {
      const foley = getSharedAnechoicFoley();
      if (foleyMuted) {
        await foley.unlockFromGesture();
        foley.triggerTactileClick('crown');
        setFoleyMuted(false);
      } else {
        foley.mute();
        setFoleyMuted(true);
        setFoleyActiveLabel('');
      }
    };

    const frPolyline = useMemo(() => {
      const pts = analysis.frequencyResponse;
      if (pts.length === 0) return '';
      return pts
        .map((pt, idx) => {
          const x = (idx / Math.max(1, pts.length - 1)) * 120;
          const clampedDb = effectiveAutoEq ? pt.magnitudeDb * 0.22 : pt.magnitudeDb;
          const y = 16 - (clampedDb / 12) * 13;
          return `${x.toFixed(1)},${Math.max(2, Math.min(30, y)).toFixed(1)}`;
        })
        .join(' ');
    }, [analysis.frequencyResponse, effectiveAutoEq]);

    const displayedModalDeltaDb = effectiveAutoEq
      ? Number((analysis.modalVarianceDb * 0.24).toFixed(1))
      : analysis.modalVarianceDb;

    const hudSurfaceClass = isDaylight
      ? 'bg-[#f5f1e8]/95 text-[#171614] border-[#171614]/15'
      : 'bg-[#0e0d0c]/92 text-[#f4efe6] border-white/12';

    const modeReadoutText =
      stageMode === 'sanctuary'
        ? locale === 'vi'
          ? 'Không Gian Gỗ Sồi Xông Khói · Tuyến Phản Xạ SBIR'
          : 'Tokyo Smoked-Oak · SBIR Ray Field'
        : stageMode === 'daylight'
          ? locale === 'vi'
            ? 'Ánh Sáng Bắc Âu 12:00 · Phản Chiếu Tự Nhiên'
            : 'Nordic Daylight 12:00 · Natural PMREM'
          : stageMode === 'cutaway'
            ? locale === 'vi'
              ? 'Mặt Cắt Titan Cấp 5 · Cuộn Dây Đồng OFC & Khuếch Đại GaN'
              : 'Grade-5 Ti Cutaway · OFC Voice-Coil & 640W GaN'
            : stageMode === 'modes'
              ? locale === 'vi'
                ? `Bản Đồ Áp Suất Sóng Đứng Helmholtz · ${modeFreqHz} Hz`
                : `Helmholtz Standing-Wave Pressure · ${modeFreqHz} Hz`
              : locale === 'vi'
                ? 'Tán Âm Gỗ Sồi QRD-7 + Bẫy Trầm Góc + Cân Bằng Tuyến Tính'
                : 'Nordic Oak QRD-7 + Corner Traps + Auto-EQ Linearized';

    return (
      <div
        className="relative h-full w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#0c0b0a]"
        data-testid="aether-sanctuary-stage"
      >
        <AetherSanctuary3D
          stageMode={stageMode}
          lightingMood={lightingMood}
          finishId={finishId}
          engravingText={engravingText}
          modeFreqHz={modeFreqHz}
          wallTreatment={effectiveTreated}
          autoEqEnabled={effectiveAutoEq}
          sweetSpotLocked={effectiveSweetSpot}
          activityPhaseId={directorState.activePhaseId}
          zoomOffset={zoomOffset}
          onZoomOffsetChange={setZoomOffset}
          fpsPillTargetRef={fpsPillRef}
          hoverReadoutTargetRef={hoverReadoutRef}
        />

        {/* Top HUD Strip */}
        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5">
          <div
            role="tablist"
            aria-label={locale === 'vi' ? 'Chế độ sân khấu âm học 3D' : '3D acoustic stage modes'}
            className={`pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border px-1.5 py-1 shadow-sm ${hudSurfaceClass}`}
          >
            {STAGE_TABS.map((tab) => {
              const active = stageMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectStageTab(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold tracking-tight transition-colors ${
                    active
                      ? 'bg-[#d9532f] text-white shadow-xs'
                      : isDaylight
                        ? 'text-[#2c2925] hover:bg-black/8'
                        : 'text-[#d8d1c5] hover:bg-white/10'
                  }`}
                >
                  {locale === 'vi' ? tab.labelVi : tab.labelEn}
                </button>
              );
            })}
          </div>

          <div
            className={`pointer-events-auto flex items-center gap-1.5 rounded-xl border px-2.5 py-1 shadow-sm ${hudSurfaceClass}`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            <span
              ref={fpsPillRef}
              data-testid="stage-fps-pill"
              className="font-mono text-[11px] font-semibold tracking-tight"
            >
              WARMUP | SW
            </span>
            <div className="ml-1 flex items-center gap-0.5 border-l border-current/15 pl-1.5">
              <button
                type="button"
                onClick={() =>
                  setZoomOffset((prev) => Math.max(-1.35, Number((prev - 0.25).toFixed(2))))
                }
                aria-label={locale === 'vi' ? 'Phóng to sân khấu 3D' : 'Zoom in 3D stage'}
                title={locale === 'vi' ? 'Giữ Ctrl+Lăn chuột / +' : 'Ctrl+Wheel / +'}
                className="rounded p-1 hover:bg-current/10"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setZoomOffset((prev) => Math.min(1.65, Number((prev + 0.25).toFixed(2))))
                }
                aria-label={locale === 'vi' ? 'Thu nhỏ sân khấu 3D' : 'Zoom out 3D stage'}
                title={locale === 'vi' ? 'Giữ Ctrl+Lăn chuột / -' : 'Ctrl+Wheel / -'}
                className="rounded p-1 hover:bg-current/10"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Sub-strip for Helmholtz 63 / 85 / 125 Hz Standing-Wave Selection */}
        {(stageMode === 'modes' || stageMode === 'treated') && (
          <div className="pointer-events-none absolute left-2.5 top-14 z-10 flex flex-wrap items-center gap-1.5">
            <div
              className={`pointer-events-auto flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] ${hudSurfaceClass}`}
            >
              <span className="font-mono text-[10px] opacity-75">
                {locale === 'vi' ? 'TẦN SỐ PHÒNG' : 'HELMHOLTZ'}
              </span>
              {MODE_FREQS.map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => startTransition(() => setModeFreqHz(hz))}
                  className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors ${
                    modeFreqHz === hz ? 'bg-emerald-600 text-white' : 'hover:bg-current/10'
                  }`}
                >
                  {hz} Hz
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Bottom HUD Stack: Mastering Studio Living Session Bar + Acoustic Physics & Foley Dock */}
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex flex-col gap-1.5">
          {/* Compact Mastering Studio Living Session Bar (4 Phases + Auto-Cycle) */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div
              role="group"
              data-testid="living-session-director-bar"
              aria-label={
                locale === 'vi'
                  ? 'Điều khiển phiên phòng thu Mastering 3D'
                  : '3D Mastering Studio Living Session Director'
              }
              className={`pointer-events-auto flex max-w-full flex-wrap items-center gap-1 rounded-xl border px-2 py-1 shadow-sm ${hudSurfaceClass}`}
            >
              <span className="mr-0.5 hidden items-center gap-1.5 pr-1.5 font-mono text-[10px] font-semibold tracking-wider uppercase sm:inline-flex border-r border-current/15">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: activePhaseSpec.accentHex }}
                  aria-hidden="true"
                />
                <span className="opacity-85">
                  {locale === 'vi' ? 'PHIÊN SỐNG' : 'LIVE SESSION'}
                </span>
              </span>

              {ACOUSTICS_ACTIVITY_PHASES.map((phase) => {
                const active = directorState.activePhaseId === phase.id;
                const PhaseIcon =
                  phase.id === 'sweet-spot-listen'
                    ? Headphones
                    : phase.id === 'qrd-sweep'
                      ? Waves
                      : phase.id === 'hrtf-spatial'
                        ? Orbit
                        : ShieldCheck;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    data-activity-phase={phase.id}
                    aria-pressed={active}
                    onClick={() => handleSelectActivityPhase(phase.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold tracking-tight transition-colors sm:px-2.5 sm:text-[11px] ${
                      active
                        ? 'text-[#0b0b0d] shadow-xs'
                        : isDaylight
                          ? 'text-[#2c2925] hover:bg-black/8'
                          : 'text-[#dfd7ca] hover:bg-white/10'
                    }`}
                    style={active ? { backgroundColor: phase.accentHex } : undefined}
                  >
                    <PhaseIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{locale === 'vi' ? phase.labelVi : phase.labelEn}</span>
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="living-session-autocycle-btn"
                aria-pressed={directorState.autoCycle}
                onClick={handleToggleAutoCycle}
                className={`ml-0.5 inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold uppercase transition-colors ${
                  directorState.autoCycle
                    ? isDaylight
                      ? 'border-[#9a7440]/65 bg-[#c8a97e]/25 text-[#5b3f1a]'
                      : 'border-[#c8a97e]/70 bg-[#c8a97e]/20 text-[#e8cf9f]'
                    : 'border-current/20 opacity-80 hover:bg-current/10'
                }`}
                title={
                  locale === 'vi'
                    ? 'Bật hoặc tắt tự động chuyển pha phòng thu'
                    : 'Toggle automatic mastering studio phase cycle'
                }
              >
                {directorState.autoCycle ? (
                  <Pause className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Play className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                )}
                <span>{locale === 'vi' ? 'Tự Động' : 'Auto'}</span>
              </button>

              <span
                data-testid="living-session-telemetry"
                className="ml-1 hidden border-l border-current/15 pl-2 font-mono text-[10px] font-medium opacity-85 xl:inline"
              >
                {locale === 'vi' ? activePhaseSpec.telemetryVi : activePhaseSpec.telemetryEn}
              </span>
            </div>
          </div>

          {/* Acoustic Physics & Wave 13 Foley Dock */}
          <div className="flex flex-wrap items-end justify-between gap-1.5">
          <div
            className={`pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-xl border px-2.5 py-1 shadow-sm ${hudSurfaceClass}`}
          >
            <div className="flex flex-col">
              <span
                data-testid="stage-mode-status"
                className="text-[10px] font-semibold uppercase tracking-wider text-[#d9532f]"
              >
                {modeReadoutText}
              </span>
              <span ref={hoverReadoutRef} className="hidden text-[10px] opacity-80 2xl:inline">
                {locale === 'vi'
                  ? 'Kéo chuột xoay 3D · Giữ Ctrl+Lăn chuột thu phóng · Rê chuột soi linh kiện'
                  : 'Drag to orbit · Hold Ctrl+Wheel to zoom · Hover hardware to inspect'}
              </span>
            </div>

            <div className="flex items-center gap-2.5 border-l border-current/15 pl-2.5 font-mono text-[10px]">
              <div>
                <span className="block text-[8px] uppercase opacity-65">Sabine / Eyring</span>
                <span className="font-semibold">
                  {analysis.sabineRt60Sec.toFixed(2)}s / {analysis.eyringRt60Sec.toFixed(2)}s
                </span>
              </div>
              <div className="hidden sm:block">
                <span className="block text-[8px] uppercase opacity-65">
                  {locale === 'vi' ? 'Độ Rõ C80 / Sai Lệch' : 'C80 / ΔModal'}
                </span>
                <span
                  className={`font-semibold ${
                    effectiveTreated && effectiveAutoEq ? 'text-emerald-500' : ''
                  }`}
                >
                  +{analysis.clarityC80Db.toFixed(1)}dB · ±{(displayedModalDeltaDb * 0.5).toFixed(1)}dB
                </span>
              </div>
              <svg
                width="74"
                height="24"
                viewBox="0 0 120 32"
                aria-label={locale === 'vi' ? 'Đáp tuyến tần số phòng' : 'In-room frequency response'}
                className="hidden rounded border border-current/15 bg-black/15 px-1 xl:block"
              >
                <line
                  x1="0"
                  y1="16"
                  x2="120"
                  y2="16"
                  stroke="currentColor"
                  strokeOpacity="0.25"
                  strokeDasharray="2 2"
                />
                <polyline
                  fill="none"
                  stroke={effectiveAutoEq ? '#10b981' : '#f59e0b'}
                  strokeWidth="1.8"
                  points={frPolyline}
                />
              </svg>
            </div>
          </div>

          <div
            className={`pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border px-1.5 py-1 shadow-sm ${hudSurfaceClass}`}
          >
            <button
              type="button"
              onClick={() => {
                startTransition(() => {
                  const next = !effectiveTreated;
                  setWallTreatment(next);
                  setAutoEqEnabled(next);
                  setSweetSpotLocked(next);
                  if (!next && stageMode === 'treated') {
                    onStageModeChange('sanctuary');
                  }
                  if (!next && activePhaseSpec.deployQrdDiffusers) {
                    const reset = selectActivityPhase(directorRef.current, 'sweet-spot-listen', {
                      pauseAutoCycle: true
                    });
                    directorRef.current = reset;
                    setDirectorState(reset);
                  }
                });
              }}
              aria-pressed={effectiveTreated}
              className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition-colors ${
                effectiveTreated
                  ? 'bg-emerald-600 text-white'
                  : 'border border-current/20 hover:bg-current/10'
              }`}
            >
              {locale === 'vi'
                ? effectiveTreated
                  ? 'Tán Âm QRD: BẬT'
                  : 'Lắp Tán Âm QRD'
                : effectiveTreated
                  ? 'QRD + Auto-EQ: ON'
                  : 'Mount QRD + Traps'}
            </button>

            <button
              type="button"
              onClick={() => void handleRunFarinaSweep()}
              className="rounded-lg border border-current/20 px-2 py-1 font-mono text-[10px] font-semibold hover:bg-current/10"
            >
              {locale === 'vi' ? 'Quét Tần ESS' : 'ESS Sweep'}
            </button>

            <button
              type="button"
              onClick={() => void handleRunRt60Burst()}
              className="hidden rounded-lg border border-current/20 px-2 py-1 font-mono text-[10px] font-semibold hover:bg-current/10 sm:inline-block"
            >
              {locale === 'vi' ? 'Đo Vang RT60' : 'RT60 Decay'}
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFoleyMute()}
              aria-label={
                foleyMuted
                  ? locale === 'vi'
                    ? 'Bật âm thanh đo kiểm âm học'
                    : 'Unmute acoustic foley probe'
                  : locale === 'vi'
                    ? 'Tắt âm thanh đo kiểm âm học'
                    : 'Mute acoustic foley probe'
              }
              className="flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 font-mono text-[10px] hover:bg-current/10"
            >
              {foleyMuted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-emerald-500" />
              )}
              <span className="hidden 2xl:inline">
                {foleyActiveLabel || (foleyMuted ? (locale === 'vi' ? 'TẮT TIẾNG' : 'MUTED') : 'FOLEY')}
              </span>
            </button>
          </div>
          </div>
        </div>
      </div>
    );
  }
);

export default AetherSanctuaryStage;
