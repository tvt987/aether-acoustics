import React, { Suspense, lazy, startTransition, useEffect, useMemo, useRef, useState } from 'react';
import {
  clampFrameDelta,
  shouldRunRafLoop,
  subscribeReducedMotion
} from '../utils/studioMotion';
import {
  Activity,
  AudioWaveform,
  BarChart3,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Volume2
} from 'lucide-react';
import type { CopyBundle, Locale } from '../i18n/copy';
import { getSharedAudioEngine, type DspProfileId } from '../engines/audioEngine';
import {
  AUDIO_STEMS,
  computeParametricEqCurve,
  createEqBandsForProfile,
  DEFAULT_EQ_BANDS,
  EQ_MAX_DB,
  EQ_MIN_DB,
  generateLogFrequencies,
  type AudioStemId,
  type EqBandConfig,
  type EqBandId,
  type ListenerPosition,
  type RoomMaterialId,
  type VisualizerMode
} from '../engines/acoustics';
import {
  computeSpatialRadarMetrics,
  simulateRoomAcoustics,
  type RoomDimensionsM,
  type SurfaceMaterialId
} from '../engines/spatialAcoustics';
import type { CurrencyCode } from '../engines/commerce';

const SpatialRadarAndRoomLab = lazy(() =>
  import('./SpatialRadarAndRoomLab').then((m) => ({ default: m.SpatialRadarAndRoomLab }))
);
const AcousticMeasurementSuite = lazy(() =>
  import('./AcousticMeasurementSuite').then((m) => ({ default: m.AcousticMeasurementSuite }))
);

type AuditionSubTabId = 'dsp-eq' | 'spatial-radar' | 'measurement-suite';

interface SpatialAuditionLabProps {
  copy: CopyBundle['audition'];
  locale: Locale;
  currency: CurrencyCode;
  theme: 'obsidian' | 'alabaster';
  dspProfile: DspProfileId;
  onDspProfileChange: (p: DspProfileId) => void;
  stemId: AudioStemId;
  onStemChange: (s: AudioStemId) => void;
  eqBands: EqBandConfig[];
  onEqBandsChange: (bands: EqBandConfig[]) => void;
  roomMaterial: RoomMaterialId;
  onRoomMaterialChange: (m: RoomMaterialId) => void;
  listenerPos: ListenerPosition;
  onListenerPosChange: (pos: ListenerPosition) => void;
  speakerToeInDeg: number;
  onSpeakerToeInChange: (deg: number) => void;
  speakerSeparationM: number;
  onSpeakerSeparationChange: (sepM: number) => void;
  hrtfEnabled: boolean;
  onHrtfToggle: () => void;
  roomDimensions: RoomDimensionsM;
  onRoomDimensionsChange: (dim: RoomDimensionsM) => void;
  surfaceMaterialId: SurfaceMaterialId;
  onSurfaceMaterialChange: (id: SurfaceMaterialId) => void;
  ampWatts: number;
  onAmpWattsChange: (watts: number) => void;
  onDetentClick: (pitch?: number) => void;
}

const LOG_FREQS_64 = generateLogFrequencies(64, 20, 20000);

export const SpatialAuditionLab: React.FC<SpatialAuditionLabProps> = ({
  copy,
  locale,
  currency,
  theme,
  dspProfile,
  onDspProfileChange,
  stemId,
  onStemChange,
  eqBands,
  onEqBandsChange,
  onRoomMaterialChange,
  listenerPos,
  onListenerPosChange,
  speakerToeInDeg,
  onSpeakerToeInChange,
  speakerSeparationM,
  onSpeakerSeparationChange,
  hrtfEnabled,
  onHrtfToggle,
  roomDimensions,
  onRoomDimensionsChange,
  surfaceMaterialId,
  onSurfaceMaterialChange,
  ampWatts,
  onAmpWattsChange,
  onDetentClick
}) => {
  const analyzerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const energyDbRef = useRef<HTMLSpanElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(() => getSharedAudioEngine().getIsPlaying());
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>('spectrum');
  const [volume, setVolume] = useState(0.72);
  const [sampleRate, setSampleRate] = useState(48000);
  const [subTab, setSubTab] = useState<AuditionSubTabId>('dsp-eq');

  const roomSim = useMemo(
    () => simulateRoomAcoustics(roomDimensions, surfaceMaterialId),
    [roomDimensions, surfaceMaterialId]
  );

  const radarMetrics = useMemo(
    () =>
      computeSpatialRadarMetrics({
        listenerNorm: listenerPos,
        speakerToeInDeg,
        speakerSeparationM,
        room: roomDimensions,
        surfaceMaterialId
      }),
    [listenerPos, speakerToeInDeg, speakerSeparationM, roomDimensions, surfaceMaterialId]
  );

  // Refs synced for 60fps canvas animation loops without recreating RAFs
  const eqBandsRef = useRef(eqBands);
  const eqCurveRef = useRef<number[]>(computeParametricEqCurve(eqBands, LOG_FREQS_64));
  const visualizerModeRef = useRef(visualizerMode);
  const themeRef = useRef(theme);
  const stereoPanRef = useRef(radarMetrics.stereoPan);

  useEffect(() => {
    eqBandsRef.current = eqBands;
    eqCurveRef.current = computeParametricEqCurve(eqBands, LOG_FREQS_64);
  }, [eqBands]);

  useEffect(() => {
    visualizerModeRef.current = visualizerMode;
  }, [visualizerMode]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  // Sync HRTF 3D PannerNode + Convolver Room Material whenever radar/room changes
  useEffect(() => {
    stereoPanRef.current = radarMetrics.stereoPan;
    onRoomMaterialChange(roomSim.material.legacyRoomId);
    getSharedAudioEngine().setSpatialRadarState({
      hrtfSourcePos: radarMetrics.hrtfSourcePos,
      stereoPan: radarMetrics.stereoPan,
      legacyRoomMaterial: roomSim.material.legacyRoomId,
      hrtfEnabled
    });
  }, [radarMetrics, roomSim.material.legacyRoomId, hrtfEnabled, onRoomMaterialChange]);

  // Sync shared engine playback state & initial parameters
  useEffect(() => {
    const engine = getSharedAudioEngine();
    engine.setProfile(dspProfile);
    engine.setStem(stemId);
    engine.setEqBands(eqBands);
    engine.setSpatialRadarState({
      hrtfSourcePos: radarMetrics.hrtfSourcePos,
      stereoPan: radarMetrics.stereoPan,
      legacyRoomMaterial: roomSim.material.legacyRoomId,
      hrtfEnabled
    });
    setIsPlaying(engine.getIsPlaying());
    return engine.subscribe((playing) => {
      setIsPlaying(playing);
      if (playing) setSampleRate(engine.getSampleRate());
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ===========================================================================
  // 60FPS CANVAS: DUAL-MODE 64-BAR HARMONIC SPECTRUM / PHOSPHOR OSCILLOSCOPE
  // ===========================================================================
  useEffect(() => {
    const canvas = analyzerCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const engine = getSharedAudioEngine();
    const freqData = new Uint8Array(128);
    const waveData = new Uint8Array(128);
    const peakHold = new Float32Array(64);
    let rafId = 0;
    let t = 0;
    let lastUiTick = 0;
    let lastTime = performance.now();
    let isVisible = true;
    let isDisposed = false;
    let reducedMotion = false;
    let scrollingUntilMs = 0;
    let cachedW = Math.max(280, Math.floor(canvas.clientWidth || 560));
    let cachedH = Math.max(240, Math.floor(canvas.clientHeight || 280));

    const refreshCanvasDims = () => {
      cachedW = Math.max(280, Math.floor(canvas.clientWidth || 560));
      cachedH = Math.max(240, Math.floor(canvas.clientHeight || 280));
    };
    refreshCanvasDims();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refreshCanvasDims) : null;
    ro?.observe(canvas);

    const onScrollActivity = () => {
      scrollingUntilMs = performance.now() + 220;
    };
    window.addEventListener('wheel', onScrollActivity, { passive: true });
    window.addEventListener('scroll', onScrollActivity, { passive: true });

    const unsubReduced = subscribeReducedMotion((reduced) => {
      reducedMotion = reduced;
    });

    const draw = (now: number) => {
      rafId = 0;
      if (isDisposed || !shouldRunRafLoop({ isVisible, isDocumentHidden: document.hidden })) {
        return;
      }
      if (now < scrollingUntilMs) {
        lastTime = now;
        rafId = requestAnimationFrame(draw);
        return;
      }

      const dt = clampFrameDelta(now, lastTime, 0.05);
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const width = cachedW;
      const height = cachedH;

      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      t += dt * (reducedMotion ? 0.35 : 1.2);
      const telemetry = engine.getTelemetry(freqData, waveData);

      if (now - lastUiTick > 140) {
        lastUiTick = now;
        const db = telemetry.active ? Math.round(-46 + telemetry.energy * 44) : -54;
        if (energyDbRef.current) {
          energyDbRef.current.textContent = `${db} dBFS`;
        }
      }

      const isLight = themeRef.current === 'alabaster';
      const mode = visualizerModeRef.current;
      const eqCurve = eqCurveRef.current;

      const padL = 36;
      const padR = 18;
      const padT = 22;
      const padB = 34;
      const plotW = width - padL - padR;
      const plotH = height - padT - padB;
      const midY = padT + plotH * 0.5;

      // Subtle architectural graticule
      ctx.strokeStyle = isLight ? 'rgba(18,19,22,0.08)' : 'rgba(244,242,237,0.07)';
      ctx.lineWidth = 1;

      const dbLines = [12, 6, 0, -6, -12];
      dbLines.forEach((db) => {
        const y = padT + ((12 - db) / 24) * plotH;
        ctx.save();
        if (db === 0) {
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = isLight ? 'rgba(18,19,22,0.22)' : 'rgba(244,242,237,0.2)';
        }
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(width - padR, y);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = isLight ? 'rgba(18,19,22,0.48)' : 'rgba(244,242,237,0.42)';
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(db > 0 ? `+${db}` : `${db}`, padL - 6, y + 3);
      });

      for (let i = 0; i <= 4; i++) {
        const x = padL + (i / 4) * plotW;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.stroke();
      }

      if (mode === 'spectrum') {
        const barCount = 64;
        const stepW = plotW / barCount;
        const barW = Math.max(2, stepW - 2.2);

        for (let i = 0; i < barCount; i++) {
          const u = i / (barCount - 1);
          const binIdx = Math.min(115, Math.floor(Math.pow(u, 1.42) * 104));
          const rawFft = telemetry.active ? freqData[binIdx] / 255 : 0;

          const eqNormBoost = Math.max(-0.35, Math.min(0.45, (eqCurve[i] ?? 0) / 24));
          const idleRipple =
            0.12 +
            Math.sin(u * Math.PI * 3.5 + t * 1.4) * 0.045 +
            Math.cos(u * Math.PI * 7 - t * 0.9) * 0.025 +
            eqNormBoost * 0.35;

          const level = telemetry.active
            ? Math.max(0.03, Math.min(1, rawFft * 0.92 + Math.max(0, eqNormBoost * 0.25)))
            : Math.max(0.03, Math.min(0.62, idleRipple));

          if (level >= peakHold[i]) {
            peakHold[i] = level;
          } else {
            peakHold[i] = Math.max(level, peakHold[i] - 0.009);
          }

          const x = padL + i * stepW + 1;
          const barH = level * plotH;
          const y = padT + plotH - barH;

          const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
          grad.addColorStop(0, '#e04e2b');
          grad.addColorStop(0.55, '#c8a97e');
          grad.addColorStop(1, isLight ? 'rgba(18,19,22,0.28)' : 'rgba(200,169,126,0.28)');
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, barW, barH);

          const peakY = padT + plotH - peakHold[i] * plotH;
          ctx.fillStyle = telemetry.active
            ? '#e04e2b'
            : isLight
              ? 'rgba(18,19,22,0.45)'
              : 'rgba(244,242,237,0.45)';
          ctx.fillRect(x, Math.max(padT, peakY - 2), barW, 1.8);
        }

        // Overlaid Live 5-Band Parametric EQ Transfer Response Curve
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < eqCurve.length; i++) {
          const u = i / (eqCurve.length - 1);
          const x = padL + u * plotW;
          const db = Math.max(-14, Math.min(14, eqCurve[i] ?? 0));
          const y = padT + ((12 - db) / 24) * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = isLight ? '#121316' : '#f4f2ed';
        ctx.lineWidth = 2.2;
        ctx.shadowColor = 'rgba(224,78,43,0.45)';
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.restore();

        const logMin = Math.log10(20);
        const logMax = Math.log10(20000);
        const bandCurveValues = computeParametricEqCurve(
          eqBandsRef.current,
          eqBandsRef.current.map((b) => b.freqHz)
        );
        eqBandsRef.current.forEach((band, bIdx) => {
          const u = (Math.log10(band.freqHz) - logMin) / (logMax - logMin);
          const bx = padL + u * plotW;
          const exactDb = Math.max(-14, Math.min(14, bandCurveValues[bIdx] ?? band.gainDb));
          const by = padT + ((12 - exactDb) / 24) * plotH;

          ctx.beginPath();
          ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#e04e2b';
          ctx.fill();
          ctx.strokeStyle = isLight ? '#ffffff' : '#0b0b0d';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        });

        ctx.fillStyle = isLight ? 'rgba(18,19,22,0.55)' : 'rgba(244,242,237,0.48)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ['20Hz', '120Hz', '1kHz', '4kHz', '20kHz'].forEach((lbl, idx, arr) => {
          const lx = padL + (idx / (arr.length - 1)) * plotW;
          ctx.textAlign = idx === 0 ? 'left' : idx === arr.length - 1 ? 'right' : 'center';
          ctx.fillText(lbl, lx, height - 12);
        });
      } else {
        let triggerIdx = 0;
        if (telemetry.active) {
          for (let i = 1; i < waveData.length - 64; i++) {
            if (waveData[i - 1] < 128 && waveData[i] >= 128) {
              triggerIdx = i;
              break;
            }
          }
        }

        const sampleCount = 80;
        const panBias = stereoPanRef.current;

        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < sampleCount; i++) {
          const u = i / (sampleCount - 1);
          const x = padL + u * plotW;
          let sample = 0;
          if (telemetry.active) {
            const idx = Math.min(waveData.length - 1, triggerIdx + i + 3);
            sample = ((waveData[idx] - 128) / 128) * 1.15;
          } else {
            sample =
              Math.sin(u * Math.PI * 4 - t * 2.1 + 0.55) * 0.22 +
              Math.sin(u * Math.PI * 8 - t * 1.3) * 0.08;
          }
          const y = midY - sample * (plotH * 0.42) * (1 - panBias * 0.18);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(200,169,126,0.58)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i < sampleCount; i++) {
          const u = i / (sampleCount - 1);
          const x = padL + u * plotW;
          let sample = 0;
          if (telemetry.active) {
            const idx = Math.min(waveData.length - 1, triggerIdx + i);
            sample = ((waveData[idx] - 128) / 128) * 1.25;
          } else {
            sample =
              Math.sin(u * Math.PI * 4 - t * 2.1) * 0.28 +
              Math.sin(u * Math.PI * 10 - t * 3.1) * 0.06;
          }
          const y = midY - sample * (plotH * 0.44);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#e04e2b';
        ctx.lineWidth = 2.4;
        ctx.shadowColor = 'rgba(224,78,43,0.65)';
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = isLight ? 'rgba(18,19,22,0.55)' : 'rgba(244,242,237,0.48)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ['0.0ms', '2.5ms', '5.0ms', '7.5ms', '10.0ms'].forEach((lbl, idx, arr) => {
          const lx = padL + (idx / (arr.length - 1)) * plotW;
          ctx.textAlign = idx === 0 ? 'left' : idx === arr.length - 1 ? 'right' : 'center';
          ctx.fillText(lbl, lx, height - 12);
        });
      }

      ctx.restore();

      if (!isDisposed && shouldRunRafLoop({ isVisible, isDocumentHidden: document.hidden })) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const syncLoop = () => {
      if (isDisposed) return;
      if (shouldRunRafLoop({ isVisible, isDocumentHidden: document.hidden })) {
        if (rafId === 0) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(draw);
        }
      } else if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = entries[0]?.isIntersecting ?? true;
              syncLoop();
            },
            { threshold: 0.05 }
          )
        : null;
    io?.observe(canvas);

    const onVisibilityChange = () => {
      syncLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    syncLoop();

    return () => {
      isDisposed = true;
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
      }
      window.removeEventListener('wheel', onScrollActivity);
      window.removeEventListener('scroll', onScrollActivity);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      ro?.disconnect();
      io?.disconnect();
      unsubReduced();
    };
  }, []);

  const handleTogglePlay = async () => {
    onDetentClick(isPlaying ? 0.9 : 1.2);
    const engine = getSharedAudioEngine();
    if (isPlaying) {
      engine.stop();
    } else {
      engine.setProfile(dspProfile);
      engine.setStem(stemId);
      engine.setEqBands(eqBands);
      engine.setSpatialRadarState({
        hrtfSourcePos: radarMetrics.hrtfSourcePos,
        stereoPan: radarMetrics.stereoPan,
        legacyRoomMaterial: roomSim.material.legacyRoomId,
        hrtfEnabled
      });
      engine.setVolume(volume);
      await engine.start();
      setSampleRate(engine.getSampleRate());
    }
  };

  const handleProfileChange = (next: DspProfileId) => {
    onDetentClick(next === 'flat' ? 1.0 : next === 'warm' ? 0.92 : 1.15);
    onDspProfileChange(next);
    const presetBands = createEqBandsForProfile(next);
    onEqBandsChange(presetBands);
    const engine = getSharedAudioEngine();
    engine.setProfile(next);
    engine.setEqBands(presetBands);
  };

  const handleStemChange = (nextStem: AudioStemId) => {
    onDetentClick(1.1);
    onStemChange(nextStem);
    getSharedAudioEngine().setStem(nextStem);
  };

  const handleBandGainChange = (bandId: EqBandId, gainDb: number) => {
    const nextBands = eqBands.map((b) => (b.id === bandId ? { ...b, gainDb } : b));
    onEqBandsChange(nextBands);
    getSharedAudioEngine().setEqBandGain(bandId, gainDb);
  };

  const handleResetEq = () => {
    onDetentClick(1.0);
    const flatBands = DEFAULT_EQ_BANDS.map((b) => ({ ...b, gainDb: 0 }));
    onEqBandsChange(flatBands);
    getSharedAudioEngine().setEqBands(flatBands);
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    getSharedAudioEngine().setVolume(val);
  };

  const profileOrder: DspProfileId[] = ['flat', 'warm', 'spatial'];

  return (
    <section id="audition" className="relative border-b border-hairline py-20 sm:py-28">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        {/* Section Masthead */}
        <div className="mb-10 grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-3 flex items-center gap-3">
              <span
                className={`h-2 w-2 rounded-full ${
                  isPlaying ? 'animate-pulse bg-[var(--accent-vermilion)]' : 'bg-[var(--accent-brass)]'
                }`}
              />
              <span className="font-mono-tech text-[11px] tracking-[0.22em] text-[var(--text-muted)] uppercase">
                {copy.eyebrow}
              </span>
            </div>
            <h2 className="font-display text-3xl leading-[1.04] font-bold tracking-[-0.025em] sm:text-5xl">
              <span>{copy.title} </span>
              <span className="font-editorial font-normal italic text-[var(--accent-brass)]">
                {copy.titleItalic}
              </span>
            </h2>
          </div>

          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base lg:col-span-5">
            {copy.subtitle}
          </p>
        </div>

        {/* ================================================================= */}
        {/* ROW 1: SPECTRUM / OSCILLOSCOPE + 3 STEMS + 5-BAND PARAMETRIC EQ   */}
        {/* ================================================================= */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Dual-Mode Visualizer & Reference Stem Console */}
          <div className="surface-stage relative flex flex-col justify-between overflow-hidden rounded-2xl border border-hairline shadow-[var(--shadow-ambient)] lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-[var(--bg-primary)] px-5 py-3.5">
              <div className="flex items-center gap-2.5 font-mono-tech text-[10px] tracking-[0.16em] uppercase">
                <Radio
                  className={`h-3.5 w-3.5 ${
                    isPlaying ? 'text-[var(--accent-vermilion)]' : 'text-[var(--text-muted)]'
                  }`}
                />
                <span className={isPlaying ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}>
                  {isPlaying ? copy.statusActive : copy.statusIdle}
                </span>
              </div>

              <div
                className="flex items-center rounded-full border border-hairline bg-[var(--bg-primary)]/70 p-0.5"
                role="group"
                aria-label="Visualizer mode"
              >
                <button
                  type="button"
                  id="viz-mode-spectrum"
                  onClick={() => {
                    onDetentClick(1.05);
                    setVisualizerMode('spectrum');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tech text-[10px] tracking-[0.12em] uppercase transition-all ${
                    visualizerMode === 'spectrum'
                      ? 'bg-[var(--surface-inverse)] font-semibold text-[var(--text-inverse)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <BarChart3 className="h-3 w-3" />
                  <span>{copy.visualizerSpectrum}</span>
                </button>
                <button
                  type="button"
                  id="viz-mode-oscilloscope"
                  onClick={() => {
                    onDetentClick(1.05);
                    setVisualizerMode('oscilloscope');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tech text-[10px] tracking-[0.12em] uppercase transition-all ${
                    visualizerMode === 'oscilloscope'
                      ? 'bg-[var(--surface-inverse)] font-semibold text-[var(--text-inverse)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <AudioWaveform className="h-3 w-3" />
                  <span>{copy.visualizerOscilloscope}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-[var(--bg-secondary)]/70 px-5 py-2.5">
              <span className="font-mono-tech text-[9px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                {copy.stemLabel}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {AUDIO_STEMS.map((stem) => {
                  const active = stem.id === stemId;
                  return (
                    <button
                      key={stem.id}
                      type="button"
                      data-audio-stem={stem.id}
                      onClick={() => handleStemChange(stem.id)}
                      className={`rounded-full border px-3 py-1 font-mono-tech text-[10px] tracking-[0.1em] uppercase transition-all ${
                        active
                          ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)]/15 font-semibold text-[var(--accent-vermilion)]'
                          : 'border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {locale === 'en' ? stem.nameEn : stem.nameVi}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative h-[300px] w-full sm:h-[360px]" data-cursor="audition">
              <canvas ref={analyzerCanvasRef} className="h-full w-full" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline bg-[var(--bg-primary)] px-5 py-4">
              <button
                type="button"
                id="audition-play-btn"
                onClick={handleTogglePlay}
                data-cursor="audition"
                className={`inline-flex items-center gap-2.5 rounded-full px-6 py-3 text-xs font-semibold tracking-[0.16em] uppercase transition-all ${
                  isPlaying
                    ? 'bg-[var(--accent-vermilion)] text-white shadow-lg'
                    : 'bg-[var(--surface-inverse)] text-[var(--text-inverse)] hover:opacity-95'
                }`}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isPlaying ? copy.pauseBtn : copy.playBtn}</span>
              </button>

              <div className="flex flex-wrap items-center gap-4">
                <div className="hidden items-center gap-3 font-mono-tech text-[10px] text-[var(--text-muted)] xl:flex">
                  <span>{(sampleRate / 1000).toFixed(1)} kHz</span>
                  <span className="h-3 w-px bg-[var(--border-strong)]" />
                  <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                    <Activity className="h-3 w-3 text-[var(--accent-vermilion)]" />
                    <span ref={energyDbRef}>-52 dBFS</span>
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <Volume2 className="h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(volume * 100)}
                    aria-label={copy.volumeLabel}
                    onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                    className="h-1 w-24 cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)] sm:w-28"
                  />
                  <span className="font-mono-tech w-9 text-right text-[11px] text-[var(--text-secondary)]">
                    {Math.round(volume * 100)}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: 5-Band Parametric EQ Console + 3 DSP Voicing Profiles */}
          <div className="flex flex-col justify-between gap-5 lg:col-span-5">
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-4 flex items-center justify-between border-b border-hairline pb-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[var(--accent-vermilion)]" />
                  <span className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] text-[var(--text-primary)] uppercase">
                    {copy.eqTitle}
                  </span>
                </div>
                <button
                  type="button"
                  id="eq-reset-btn"
                  onClick={handleResetEq}
                  className="inline-flex items-center gap-1 rounded-full border border-hairline px-2.5 py-1 font-mono-tech text-[10px] tracking-[0.12em] text-[var(--text-secondary)] uppercase transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{copy.eqReset}</span>
                </button>
              </div>

              <div className="space-y-3">
                {eqBands.map((band) => {
                  const pct = ((band.gainDb - EQ_MIN_DB) / (EQ_MAX_DB - EQ_MIN_DB)) * 100;
                  const formattedDb =
                    band.gainDb > 0
                      ? `+${band.gainDb.toFixed(1)} dB`
                      : `${band.gainDb.toFixed(1)} dB`;

                  return (
                    <div
                      key={band.id}
                      data-eq-band={band.id}
                      className="rounded-xl border border-hairline bg-[var(--bg-primary)]/50 px-3.5 py-2.5"
                    >
                      <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px]">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[var(--accent-brass)]">
                            {band.freqLabel}
                          </span>
                          <span className="text-[var(--text-secondary)] uppercase">
                            {locale === 'en' ? band.labelEn : band.labelVi}
                          </span>
                        </div>
                        <span
                          className={`font-semibold ${
                            band.gainDb > 0.2
                              ? 'text-[var(--accent-vermilion)]'
                              : band.gainDb < -0.2
                                ? 'text-[#38bdf8]'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {formattedDb}
                        </span>
                      </div>

                      <div className="relative flex items-center gap-3">
                        <span className="font-mono-tech text-[9px] text-[var(--text-muted)]">-12</span>
                        <div className="relative flex-1">
                          <span className="pointer-events-none absolute top-1/2 left-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-[var(--border-strong)]" />
                          <input
                            type="range"
                            min={EQ_MIN_DB}
                            max={EQ_MAX_DB}
                            step={0.5}
                            value={band.gainDb}
                            aria-label={`${band.freqLabel} ${band.labelEn} EQ Gain`}
                            onChange={(e) => handleBandGainChange(band.id, Number(e.target.value))}
                            className="relative z-10 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-subtle)] accent-[var(--accent-vermilion)]"
                            style={{
                              background: `linear-gradient(to right, rgba(200,169,126,0.22) 0%, rgba(200,169,126,0.22) ${Math.min(
                                50,
                                pct
                              )}%, rgba(224,78,43,0.75) ${Math.min(
                                50,
                                pct
                              )}%, rgba(224,78,43,0.75) ${Math.max(
                                50,
                                pct
                              )}%, rgba(200,169,126,0.22) ${Math.max(50, pct)}%, rgba(200,169,126,0.22) 100%)`
                            }}
                          />
                        </div>
                        <span className="font-mono-tech text-[9px] text-[var(--text-muted)]">+12</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono-tech text-[10px] font-medium tracking-[0.18em] text-[var(--text-muted)] uppercase">
                  {copy.profileTitle}
                </span>
                <span className="font-mono-tech text-[10px] text-[var(--accent-brass)] uppercase">
                  {copy.profiles[dspProfile].eqTag}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {profileOrder.map((pid) => {
                  const p = copy.profiles[pid];
                  const active = pid === dspProfile;
                  return (
                    <button
                      key={pid}
                      type="button"
                      data-dsp-profile={pid}
                      onClick={() => handleProfileChange(pid)}
                      data-cursor="audition"
                      className={`rounded-xl border p-3 text-left transition-all ${
                        active
                          ? 'border-[var(--accent-vermilion)] bg-[var(--bg-elevated)] shadow-sm'
                          : 'border-hairline hover:border-hairline-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-mono-tech text-[10px] font-semibold ${
                            active ? 'text-[var(--accent-vermilion)]' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {p.code}.
                        </span>
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? 'bg-[var(--accent-vermilion)]' : 'bg-[var(--border-strong)]'
                          }`}
                        />
                      </div>
                      <div className="font-display mt-1.5 text-xs font-semibold leading-snug">
                        {p.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* SUB-MODULE TABS: HRTF SPATIAL RADAR vs 20Hz-20kHz MEASUREMENT     */}
        {/* ================================================================= */}
        <div className="mt-10 border-t border-hairline pt-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] text-[var(--text-muted)] uppercase">
              {locale === 'vi'
                ? 'PHÂN HỆ ĐO KIỂM BỔ SUNG (TẢI TỨC THỜI THEO TAB)'
                : 'DEEP TELEMETRY MODULES (ON-DEMAND TAB)'}
            </span>
            <div className="flex flex-wrap items-center gap-2" role="tablist">
              {[
                {
                  id: 'dsp-eq' as const,
                  label: locale === 'vi' ? 'Chỉ Bộ EQ & Phổ FFT' : 'FFT & Parametric EQ Only'
                },
                {
                  id: 'spatial-radar' as const,
                  label: locale === 'vi' ? 'Radar Âm Học HRTF 3D' : 'Binaural 3D HRTF Radar'
                },
                {
                  id: 'measurement-suite' as const,
                  label: locale === 'vi' ? 'Đo Đáp Tuyến 20Hz–20kHz' : '20Hz–20kHz THD+N Analyzer'
                }
              ].map((item) => {
                const active = subTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      onDetentClick(1.04);
                      startTransition(() => setSubTab(item.id));
                    }}
                    className={`rounded-full border px-3.5 py-1.5 font-mono-tech text-[11px] font-semibold tracking-[0.06em] uppercase transition-colors ${
                      active
                        ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] text-white'
                        : 'border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Suspense
            fallback={
              <div className="min-h-[420px] rounded-2xl border border-hairline py-16 text-center font-mono-tech text-xs tracking-widest text-[var(--text-muted)] uppercase">
                {locale === 'vi' ? 'Đang nạp mô-đun đo kiểm...' : 'Loading measurement module...'}
              </div>
            }
          >
            {subTab === 'spatial-radar' && (
              <SpatialRadarAndRoomLab
                locale={locale}
                currency={currency}
                theme={theme}
                listenerPos={listenerPos}
                onListenerPosChange={onListenerPosChange}
                speakerToeInDeg={speakerToeInDeg}
                onSpeakerToeInChange={onSpeakerToeInChange}
                speakerSeparationM={speakerSeparationM}
                onSpeakerSeparationChange={onSpeakerSeparationChange}
                hrtfEnabled={hrtfEnabled}
                onHrtfToggle={onHrtfToggle}
                audioPlaying={isPlaying}
                roomDimensions={roomDimensions}
                onRoomDimensionsChange={onRoomDimensionsChange}
                surfaceMaterialId={surfaceMaterialId}
                onSurfaceMaterialChange={onSurfaceMaterialChange}
                radarMetrics={radarMetrics}
                roomSim={roomSim}
                onDetentClick={onDetentClick}
              />
            )}

            {subTab === 'measurement-suite' && (
              <AcousticMeasurementSuite
                locale={locale}
                theme={theme}
                roomSim={roomSim}
                eqBands={eqBands}
                radarMetrics={radarMetrics}
                dspProfile={dspProfile}
                ampWatts={ampWatts}
                onAmpWattsChange={onAmpWattsChange}
                onDetentClick={onDetentClick}
              />
            )}
          </Suspense>
        </div>
      </div>
    </section>
  );
};
