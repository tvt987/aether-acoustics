import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AudioWaveform,
  BarChart3,
  Crosshair,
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
  clampListenerPosition,
  computeParametricEqCurve,
  computeRoomCalibrationMetrics,
  createEqBandsForProfile,
  DEFAULT_EQ_BANDS,
  EQ_MAX_DB,
  EQ_MIN_DB,
  generateLogFrequencies,
  ROOM_DIMENSIONS_M,
  ROOM_MATERIAL_LIST,
  ROOM_MATERIALS,
  SPEAKER_POSITIONS_NORM,
  SWEET_SPOT_POSITION,
  type AudioStemId,
  type EqBandConfig,
  type EqBandId,
  type ListenerPosition,
  type RoomMaterialId,
  type VisualizerMode
} from '../engines/acoustics';

interface SpatialAuditionLabProps {
  copy: CopyBundle['audition'];
  locale: Locale;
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
  onDetentClick: (pitch?: number) => void;
}

const LOG_FREQS_64 = generateLogFrequencies(64, 20, 20000);

export const SpatialAuditionLab: React.FC<SpatialAuditionLabProps> = ({
  copy,
  locale,
  theme,
  dspProfile,
  onDspProfileChange,
  stemId,
  onStemChange,
  eqBands,
  onEqBandsChange,
  roomMaterial,
  onRoomMaterialChange,
  listenerPos,
  onListenerPosChange,
  onDetentClick
}) => {
  const analyzerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const roomCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingListenerRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(() => getSharedAudioEngine().getIsPlaying());
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>('spectrum');
  const [volume, setVolume] = useState(0.72);
  const [energyDb, setEnergyDb] = useState(-52);
  const [sampleRate, setSampleRate] = useState(48000);
  const [isDraggingHead, setIsDraggingHead] = useState(false);

  // Refs synced for 60fps canvas animation loops without recreating RAFs
  const eqBandsRef = useRef(eqBands);
  const eqCurveRef = useRef<number[]>(computeParametricEqCurve(eqBands, LOG_FREQS_64));
  const visualizerModeRef = useRef(visualizerMode);
  const themeRef = useRef(theme);
  const roomMaterialRef = useRef(roomMaterial);
  const listenerPosRef = useRef(listenerPos);

  const roomMetrics = useMemo(
    () => computeRoomCalibrationMetrics(listenerPos, roomMaterial),
    [listenerPos, roomMaterial]
  );
  const roomMetricsRef = useRef(roomMetrics);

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

  useEffect(() => {
    roomMaterialRef.current = roomMaterial;
    listenerPosRef.current = listenerPos;
    roomMetricsRef.current = roomMetrics;
    getSharedAudioEngine().setRoomCalibration(roomMaterial, listenerPos);
  }, [roomMaterial, listenerPos, roomMetrics]);

  // Sync shared engine playback state & initial parameters
  useEffect(() => {
    const engine = getSharedAudioEngine();
    engine.setProfile(dspProfile);
    engine.setStem(stemId);
    engine.setEqBands(eqBands);
    engine.setRoomCalibration(roomMaterial, listenerPos);
    setIsPlaying(engine.getIsPlaying());
    return engine.subscribe((playing) => {
      setIsPlaying(playing);
      if (playing) setSampleRate(engine.getSampleRate());
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ===========================================================================
  // 60FPS CANVAS 1: DUAL-MODE 64-BAR HARMONIC SPECTRUM / PHOSPHOR OSCILLOSCOPE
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

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(canvas);

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      if (!isVisible) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(240, Math.floor(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      t += 0.02;
      const telemetry = engine.getTelemetry(freqData, waveData);

      if (now - lastUiTick > 140) {
        lastUiTick = now;
        const db = telemetry.active ? Math.round(-46 + telemetry.energy * 44) : -54;
        setEnergyDb(db);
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

      // Vertical decade divisions
      for (let i = 0; i <= 4; i++) {
        const x = padL + (i / 4) * plotW;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.stroke();
      }

      if (mode === 'spectrum') {
        // =====================================================================
        // MODE A: 64-BAR HARMONIC SPECTRUM + OVERLAID 5-BAND PARAMETRIC EQ CURVE
        // =====================================================================
        const barCount = 64;
        const stepW = plotW / barCount;
        const barW = Math.max(2, stepW - 2.2);

        for (let i = 0; i < barCount; i++) {
          const u = i / (barCount - 1);
          // Log-skewed FFT bin mapping so low-end & mids have rich visual spread
          const binIdx = Math.min(115, Math.floor(Math.pow(u, 1.42) * 104));
          const rawFft = telemetry.active ? freqData[binIdx] / 255 : 0;

          // Subtle sculpted standby wave shaped by the live EQ curve when paused
          const eqNormBoost = Math.max(-0.35, Math.min(0.45, (eqCurve[i] ?? 0) / 24));
          const idleRipple =
            0.12 +
            Math.sin(u * Math.PI * 3.5 + t * 1.4) * 0.045 +
            Math.cos(u * Math.PI * 7 - t * 0.9) * 0.025 +
            eqNormBoost * 0.35;

          const level = telemetry.active
            ? Math.max(0.03, Math.min(1, rawFft * 0.92 + Math.max(0, eqNormBoost * 0.25)))
            : Math.max(0.03, Math.min(0.62, idleRipple));

          // Smooth peak-hold tracker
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

          // Crisp peak-hold needle cap
          const peakY = padT + plotH - peakHold[i] * plotH;
          ctx.fillStyle = telemetry.active
            ? '#e04e2b'
            : isLight
              ? 'rgba(18,19,22,0.45)'
              : 'rgba(244,242,237,0.45)';
          ctx.fillRect(x, Math.max(padT, peakY - 2), barW, 1.8);
        }

        // Overlaid Live 5-Band Parametric EQ Transfer Response Curve (RBJ Biquad Math)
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

        // Plot the 5 EQ band anchor dots locked directly onto the composite RBJ biquad transfer curve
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

        // Frequency axis labels
        ctx.fillStyle = isLight ? 'rgba(18,19,22,0.55)' : 'rgba(244,242,237,0.48)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ['20Hz', '120Hz', '1kHz', '4kHz', '20kHz'].forEach((lbl, idx, arr) => {
          const lx = padL + (idx / (arr.length - 1)) * plotW;
          ctx.textAlign = idx === 0 ? 'left' : idx === arr.length - 1 ? 'right' : 'center';
          ctx.fillText(lbl, lx, height - 12);
        });
      } else {
        // =====================================================================
        // MODE B: DUAL-TRACE PHOSPHOR OSCILLOSCOPE WAVEFORM + PHASE METER
        // =====================================================================
        // Zero-crossing trigger index so live waveform locks crisply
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
        const panBias = roomMetricsRef.current.stereoPan;

        // Secondary Brass Stereo Reference Shadow Trace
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

        // Primary Vermilion Live Oscilloscope Phosphor Trace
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

        // Timebase axis labels
        ctx.fillStyle = isLight ? 'rgba(18,19,22,0.55)' : 'rgba(244,242,237,0.48)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ['0.0ms', '2.5ms', '5.0ms', '7.5ms', '10.0ms'].forEach((lbl, idx, arr) => {
          const lx = padL + (idx / (arr.length - 1)) * plotW;
          ctx.textAlign = idx === 0 ? 'left' : idx === arr.length - 1 ? 'right' : 'center';
          ctx.fillText(lbl, lx, height - 12);
        });
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
    };
  }, []);

  // ===========================================================================
  // 60FPS CANVAS 2: INTERACTIVE TOP-DOWN ROOM CALIBRATION STUDIO
  // ===========================================================================
  useEffect(() => {
    const canvas = roomCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const engine = getSharedAudioEngine();
    let rafId = 0;
    let waveTime = 0;

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(canvas);

    const drawRoom = () => {
      rafId = requestAnimationFrame(drawRoom);
      if (!isVisible) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(260, Math.floor(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const isLight = themeRef.current === 'alabaster';
      const matCfg = ROOM_MATERIALS[roomMaterialRef.current];
      const pos = listenerPosRef.current;
      const metrics = roomMetricsRef.current;
      const bandTel = engine.getBandTelemetry();

      waveTime += bandTel.active ? 0.022 + bandTel.bassEnergy * 0.026 : 0.012;

      const pad = 26;
      const roomX = pad;
      const roomY = pad;
      const roomW = width - pad * 2;
      const roomH = height - pad * 2;

      const toPx = (nx: number, ny: number) => ({
        x: roomX + nx * roomW,
        y: roomY + ny * roomH
      });

      // Clip interior acoustic field to room boundaries
      ctx.save();
      ctx.beginPath();
      ctx.rect(roomX, roomY, roomW, roomH);
      ctx.clip();

      // Subtle architectural 1m floor grid
      ctx.strokeStyle = isLight ? 'rgba(18,19,22,0.07)' : 'rgba(244,242,237,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 1; gx < 8; gx++) {
        const x = roomX + (gx / 8) * roomW;
        ctx.beginPath();
        ctx.moveTo(x, roomY);
        ctx.lineTo(x, roomY + roomH);
        ctx.stroke();
      }
      for (let gy = 1; gy < 6; gy++) {
        const y = roomY + (gy / 6) * roomH;
        ctx.beginPath();
        ctx.moveTo(roomX, y);
        ctx.lineTo(roomX + roomW, y);
        ctx.stroke();
      }

      const leftSpk = toPx(SPEAKER_POSITIONS_NORM.left.x, SPEAKER_POSITIONS_NORM.left.y);
      const rightSpk = toPx(SPEAKER_POSITIONS_NORM.right.x, SPEAKER_POSITIONS_NORM.right.y);
      const sweetPt = toPx(SWEET_SPOT_POSITION.x, SWEET_SPOT_POSITION.y);
      const headPt = toPx(pos.x, pos.y);

      // Direct Expanding Acoustic Interference Wavefronts from Left & Right Monoliths
      const maxWaveR = Math.hypot(roomW, roomH) * 0.95;
      const waveCount = 6;
      const audioBoost = bandTel.active ? 0.3 + bandTel.energy * 0.55 : 0.24;

      for (const spk of [leftSpk, rightSpk]) {
        for (let i = 0; i < waveCount; i++) {
          const phase = (waveTime * 0.42 + i / waveCount) % 1;
          const r = 14 + phase * maxWaveR;
          const alpha = (1 - phase) * audioBoost;
          ctx.beginPath();
          ctx.arc(spk.x, spk.y, r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(224,78,43,${alpha.toFixed(3)})`;
          ctx.lineWidth = bandTel.active ? 1.6 : 1.15;
          ctx.stroke();
        }
      }

      // Secondary Boundary Reflection Wavefronts (scaled by Room Material reflectivity!)
      if (matCfg.reflectionCoeff > 0.08) {
        const mirrorSources = [
          { x: roomX - (leftSpk.x - roomX), y: leftSpk.y },
          { x: roomX + roomW + (roomX + roomW - rightSpk.x), y: rightSpk.y },
          { x: roomX + roomW * 0.5, y: roomY + roomH + 40 }
        ];
        for (const ms of mirrorSources) {
          for (let i = 0; i < 4; i++) {
            const phase = (waveTime * 0.34 + i / 4 + 0.15) % 1;
            const r = 40 + phase * maxWaveR * 0.85;
            const alpha = (1 - phase) * matCfg.reflectionCoeff * (bandTel.active ? 0.34 : 0.22);
            ctx.beginPath();
            ctx.arc(ms.x, ms.y, r, 0, Math.PI * 2);
            ctx.strokeStyle =
              roomMaterialRef.current === 'glass'
                ? `rgba(56,189,248,${alpha.toFixed(3)})`
                : `rgba(200,169,126,${alpha.toFixed(3)})`;
            ctx.setLineDash([4, 6]);
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
        }
        ctx.setLineDash([]);
      }

      // Sweet-spot reference zone glow
      const sweetGrad = ctx.createRadialGradient(sweetPt.x, sweetPt.y, 4, sweetPt.x, sweetPt.y, 52);
      sweetGrad.addColorStop(0, 'rgba(56,168,124,0.22)');
      sweetGrad.addColorStop(1, 'rgba(56,168,124,0)');
      ctx.fillStyle = sweetGrad;
      ctx.beginPath();
      ctx.arc(sweetPt.x, sweetPt.y, 52, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(56,168,124,0.45)';
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sweetPt.x, sweetPt.y, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Equilateral Stereo Acoustic Vectors from L/R Monoliths to Listener Head
      ctx.strokeStyle = isLight ? 'rgba(18,19,22,0.34)' : 'rgba(244,242,237,0.32)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(leftSpk.x, leftSpk.y);
      ctx.lineTo(headPt.x, headPt.y);
      ctx.lineTo(rightSpk.x, rightSpk.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Distance readouts along L/R acoustic rays
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.fillStyle = isLight ? 'rgba(18,19,22,0.72)' : 'rgba(244,242,237,0.75)';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${metrics.leftDistM.toFixed(2)}m`,
        (leftSpk.x + headPt.x) * 0.5 - 16,
        (leftSpk.y + headPt.y) * 0.5
      );
      ctx.fillText(
        `${metrics.rightDistM.toFixed(2)}m`,
        (rightSpk.x + headPt.x) * 0.5 + 16,
        (rightSpk.y + headPt.y) * 0.5
      );

      // Draw Left & Right AETHER ONE Monoliths
      [
        { pt: leftSpk, tag: 'L' },
        { pt: rightSpk, tag: 'R' }
      ].forEach(({ pt, tag }) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = isLight ? '#181a20' : '#0f1014';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#c8a97e';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#e04e2b';
        ctx.fill();

        ctx.fillStyle = isLight ? '#121316' : '#f4f2ed';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`AETH-01 ${tag}`, pt.x, pt.y - 18);
      });

      // Draw Interactive Draggable Listener Head (Binaural Acoustic Marker)
      const headColor = metrics.inSweetSpot ? '#38a87c' : '#e04e2b';
      const headHalo = ctx.createRadialGradient(headPt.x, headPt.y, 4, headPt.x, headPt.y, 32);
      headHalo.addColorStop(
        0,
        metrics.inSweetSpot ? 'rgba(56,168,124,0.42)' : 'rgba(224,78,43,0.42)'
      );
      headHalo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = headHalo;
      ctx.beginPath();
      ctx.arc(headPt.x, headPt.y, 32, 0, Math.PI * 2);
      ctx.fill();

      // Forward acoustic listening orientation arc
      ctx.beginPath();
      ctx.arc(headPt.x, headPt.y, 19, -Math.PI * 0.78, -Math.PI * 0.22);
      ctx.strokeStyle = headColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Binaural ear capsules
      ctx.fillStyle = headColor;
      ctx.fillRect(headPt.x - 14, headPt.y - 4, 4, 8);
      ctx.fillRect(headPt.x + 10, headPt.y - 4, 4, 8);

      // Listener head circle
      ctx.beginPath();
      ctx.arc(headPt.x, headPt.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = isLight ? '#ffffff' : '#14161c';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = headColor;
      ctx.stroke();

      // Nose pointer triangle facing front speakers
      ctx.beginPath();
      ctx.moveTo(headPt.x, headPt.y - 15);
      ctx.lineTo(headPt.x - 4, headPt.y - 10);
      ctx.lineTo(headPt.x + 4, headPt.y - 10);
      ctx.closePath();
      ctx.fillStyle = headColor;
      ctx.fill();

      ctx.fillStyle = isLight ? '#121316' : '#f4f2ed';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${metrics.phaseCoherencePct}%`, headPt.x, headPt.y + 24);

      ctx.restore(); // end interior room clip

      // Architectural Outer Room Wall Border Styled per Selected Room Material
      ctx.strokeStyle = matCfg.accentHex;
      ctx.lineWidth = roomMaterialRef.current === 'anechoic' ? 3 : 2;
      ctx.strokeRect(roomX, roomY, roomW, roomH);

      // Anechoic wedge notches or Cedar timber slat accents along side walls
      if (roomMaterialRef.current === 'anechoic') {
        ctx.fillStyle = 'rgba(224,78,43,0.45)';
        for (let wy = roomY + 8; wy < roomY + roomH - 8; wy += 14) {
          ctx.beginPath();
          ctx.moveTo(roomX, wy);
          ctx.lineTo(roomX + 7, wy + 5);
          ctx.lineTo(roomX, wy + 10);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(roomX + roomW, wy);
          ctx.lineTo(roomX + roomW - 7, wy + 5);
          ctx.lineTo(roomX + roomW, wy + 10);
          ctx.fill();
        }
      } else if (roomMaterialRef.current === 'cedar') {
        ctx.fillStyle = 'rgba(200,169,126,0.45)';
        for (let wx = roomX + 12; wx < roomX + roomW - 12; wx += 18) {
          ctx.fillRect(wx, roomY - 3, 6, 3);
          ctx.fillRect(wx, roomY + roomH, 6, 3);
        }
      }

      // Metric room blueprint dimension callouts
      ctx.fillStyle = isLight ? 'rgba(18,19,22,0.5)' : 'rgba(244,242,237,0.48)';
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${ROOM_DIMENSIONS_M.width.toFixed(1)} m`, roomX + roomW * 0.5, roomY - 8);
      ctx.textAlign = 'right';
      ctx.fillText(
        `${ROOM_DIMENSIONS_M.depth.toFixed(1)} m`,
        roomX + roomW,
        roomY + roomH + 16
      );
      ctx.textAlign = 'left';
      ctx.fillText(
        matCfg.nameEn.toUpperCase(),
        roomX,
        roomY + roomH + 16
      );

      ctx.restore();
    };

    rafId = requestAnimationFrame(drawRoom);
    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
    };
  }, []);

  const updateListenerFromPointer = (clientX: number, clientY: number) => {
    const canvas = roomCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const pad = 26;
    const roomW = Math.max(1, rect.width - pad * 2);
    const roomH = Math.max(1, rect.height - pad * 2);
    const nx = (clientX - rect.left - pad) / roomW;
    const ny = (clientY - rect.top - pad) / roomH;
    onListenerPosChange(clampListenerPosition({ x: nx, y: ny }));
  };

  const handleRoomPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingListenerRef.current = true;
    setIsDraggingHead(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateListenerFromPointer(e.clientX, e.clientY);
  };

  const handleRoomPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingListenerRef.current) return;
    updateListenerFromPointer(e.clientX, e.clientY);
  };

  const handleRoomPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingListenerRef.current = false;
    setIsDraggingHead(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if not captured
    }
  };

  const handleTogglePlay = async () => {
    onDetentClick(isPlaying ? 0.9 : 1.2);
    const engine = getSharedAudioEngine();
    if (isPlaying) {
      engine.stop();
    } else {
      engine.setProfile(dspProfile);
      engine.setStem(stemId);
      engine.setEqBands(eqBands);
      engine.setRoomCalibration(roomMaterial, listenerPos);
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

  const formattedPan =
    Math.abs(roomMetrics.stereoPan) < 0.05
      ? copy.room.panCenter
      : roomMetrics.stereoPan < 0
        ? `L ${Math.round(Math.abs(roomMetrics.stereoPan) * 100)}%`
        : `R ${Math.round(roomMetrics.stereoPan * 100)}%`;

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
            {/* Top Analyzer Toolbar: Status + Dual-Mode Visualizer Switch */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-[var(--bg-glass)] px-5 py-3.5 backdrop-blur-md">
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

              {/* Dual-Mode Visualizer Toggle: 64-Bar Spectrum vs Oscilloscope */}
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

            {/* 3 Audiophile Synthesized Stem Selector Strip */}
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

            {/* 60fps High-DPI Spectrum / Oscilloscope Canvas */}
            <div className="relative h-[300px] w-full sm:h-[360px]" data-cursor="audition">
              <canvas ref={analyzerCanvasRef} className="h-full w-full" />
            </div>

            {/* Bottom Master Transport Bar + Live Telemetry */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline bg-[var(--bg-glass)] px-5 py-4 backdrop-blur-md">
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
                    {energyDb} dBFS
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
            {/* 5-Band Parametric EQ Hardware Rack */}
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
                          {/* Center 0dB tick mark */}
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

            {/* 3 DSP Voicing Preset Selector Strip */}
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
        {/* ROW 2: INTERACTIVE TOP-DOWN ROOM CALIBRATION STUDIO               */}
        {/* ================================================================= */}
        <div className="mt-8 rounded-2xl border border-hairline bg-[var(--bg-card)] p-5 shadow-[var(--shadow-ambient)] sm:p-6">
          <div className="mb-5 flex flex-col justify-between gap-4 border-b border-hairline pb-5 lg:flex-row lg:items-end">
            <div>
              <div className="mb-1.5 flex items-center gap-2.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-brass)]" />
                <span className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                  {copy.room.eyebrow}
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold tracking-[-0.015em]">
                {copy.room.title}
              </h3>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                {copy.room.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span
                id="room-sweetspot-badge"
                className={`font-mono-tech inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.16em] uppercase ${
                  roomMetrics.inSweetSpot
                    ? 'border-[var(--accent-emerald)]/50 bg-[var(--accent-emerald)]/12 text-[var(--accent-emerald)]'
                    : 'border-[var(--accent-vermilion)]/50 bg-[var(--accent-vermilion)]/12 text-[var(--accent-vermilion)]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    roomMetrics.inSweetSpot
                      ? 'bg-[var(--accent-emerald)]'
                      : 'bg-[var(--accent-vermilion)]'
                  }`}
                />
                <span>
                  {roomMetrics.inSweetSpot
                    ? copy.room.sweetSpotLocked
                    : copy.room.sweetSpotOffAxis}
                </span>
              </span>

              <button
                type="button"
                id="room-snap-sweetspot-btn"
                onClick={() => {
                  onDetentClick(1.12);
                  onListenerPosChange({ ...SWEET_SPOT_POSITION });
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline-strong px-3.5 py-1.5 font-mono-tech text-[10px] font-medium tracking-[0.14em] uppercase transition-colors hover:bg-[var(--surface-inverse)] hover:text-[var(--text-inverse)]"
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>{copy.room.centerBtn}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LEFT: Interactive Top-Down 60fps Wavefront & Draggable Listener Canvas */}
            <div className="surface-stage flex flex-col overflow-hidden rounded-2xl border border-hairline lg:col-span-7">
              <div className="flex items-center justify-between border-b border-hairline bg-[var(--bg-glass)] px-4 py-2.5 font-mono-tech text-[9px] tracking-[0.16em] text-[var(--text-secondary)] uppercase backdrop-blur-md">
                <span>{copy.room.dragHint}</span>
                <span className="hidden text-[var(--accent-brass)] sm:inline">
                  {ROOM_DIMENSIONS_M.width.toFixed(1)}M × {ROOM_DIMENSIONS_M.depth.toFixed(1)}M
                </span>
              </div>

              <div className="h-[310px] w-full flex-1 sm:h-[360px]">
                <canvas
                  ref={roomCanvasRef}
                  id="room-calibration-canvas"
                  onPointerDown={handleRoomPointerDown}
                  onPointerMove={handleRoomPointerMove}
                  onPointerUp={handleRoomPointerUp}
                  onPointerCancel={handleRoomPointerUp}
                  aria-label="Interactive top-down acoustic room calibration canvas"
                  className={`h-full w-full touch-none select-none ${
                    isDraggingHead ? 'cursor-grabbing' : 'cursor-grab'
                  }`}
                />
              </div>
            </div>

            {/* RIGHT: 4 Room Materials + 4 Live Acoustic Telemetry Readouts */}
            <div className="flex flex-col justify-between gap-5 lg:col-span-5">
              <div>
                <div className="mb-3 font-mono-tech text-[10px] font-medium tracking-[0.18em] text-[var(--text-muted)] uppercase">
                  {copy.room.materialsTitle}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {ROOM_MATERIAL_LIST.map((mat) => {
                    const active = mat.id === roomMaterial;
                    return (
                      <button
                        key={mat.id}
                        type="button"
                        data-room-material={mat.id}
                        onClick={() => {
                          onDetentClick(1.06);
                          onRoomMaterialChange(mat.id);
                        }}
                        className={`rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? 'border-[var(--accent-vermilion)] bg-[var(--bg-elevated)] shadow-sm'
                            : 'border-hairline hover:border-hairline-strong'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-xs font-semibold">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: mat.accentHex }}
                            />
                            {locale === 'en' ? mat.nameEn : mat.nameVi}
                          </span>
                          <span className="font-mono-tech text-[9px] text-[var(--text-muted)]">
                            {copy.room.absorptionTag} {mat.absorptionAlpha.toFixed(2)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                          {locale === 'en' ? mat.descEn : mat.descVi}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Precision Room Telemetry Metrics */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/60 p-3.5">
                  <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                    {copy.room.rt60Label}
                  </div>
                  <div
                    id="room-rt60-value"
                    className="font-mono-tech mt-1 text-xl font-semibold text-[var(--accent-brass)]"
                  >
                    {roomMetrics.rt60Sec.toFixed(2)} s
                  </div>
                </div>

                <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/60 p-3.5">
                  <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                    {copy.room.coherenceLabel}
                  </div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span
                      id="room-coherence-value"
                      className={`font-mono-tech text-xl font-semibold ${
                        roomMetrics.inSweetSpot
                          ? 'text-[var(--accent-emerald)]'
                          : 'text-[var(--accent-vermilion)]'
                      }`}
                    >
                      {roomMetrics.phaseCoherencePct}%
                    </span>
                  </div>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                    <div
                      className={`h-full rounded-full transition-all duration-150 ${
                        roomMetrics.inSweetSpot
                          ? 'bg-[var(--accent-emerald)]'
                          : 'bg-[var(--accent-vermilion)]'
                      }`}
                      style={{ width: `${roomMetrics.phaseCoherencePct}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/60 p-3.5">
                  <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                    {copy.room.panLabel}
                  </div>
                  <div
                    id="room-pan-value"
                    className="font-mono-tech mt-1 text-sm font-semibold text-[var(--text-primary)]"
                  >
                    {formattedPan}
                  </div>
                </div>

                <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/60 p-3.5">
                  <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                    {copy.room.pathDeltaLabel}
                  </div>
                  <div className="font-mono-tech mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {roomMetrics.pathDeltaM.toFixed(2)} m
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
