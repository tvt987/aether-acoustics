import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Crosshair,
  Download,
  Move,
  RotateCcw,
  Ruler,
  Sliders,
  Sparkles,
  Triangle
} from 'lucide-react';
import type { Locale } from '../i18n/copy';
import { downloadJsonFile } from '../engines/commerce';
import {
  analyzeSpeakerPlacement,
  buildSbirFrequencyDipCurve,
  CARDAS_FRONT_RATIO,
  CARDAS_SIDE_RATIO,
  computeOptimalCardasInput,
  DEFAULT_SPEAKER_PLACEMENT_INPUT,
  getPlacementBounds,
  PLACEMENT_LIMITS,
  PUNCH_BAND_MAX_HZ,
  PUNCH_BAND_MIN_HZ,
  sanitizePlacementInput,
  type SpeakerPlacementInput
} from '../engines/speakerPlacementEngine';

interface SpeakerPlacementLabProps {
  locale: Locale;
  theme: 'obsidian' | 'alabaster';
  onDetentClick: (pitch?: number) => void;
}

const CAD_W = 640;
const CAD_H = 430;
const CAD_PAD_TOP = 46;
const CAD_PAD_BOTTOM = 36;
const CAD_PAD_LEFT = 54;
const CAD_PAD_RIGHT = 44;

const DIP_W = 640;
const DIP_H = 248;
const DIP_PAD = { top: 26, right: 20, bottom: 38, left: 48 };
const DIP_MIN_HZ = 30;
const DIP_MAX_HZ = 400;
const DIP_DB_MAX = 9;
const DIP_DB_MIN = -21;

type DragTarget = 'left-speaker' | 'right-speaker' | 'listener' | null;

function dipFreqToX(freqHz: number): number {
  const clamped = Math.max(DIP_MIN_HZ, Math.min(DIP_MAX_HZ, freqHz));
  const innerW = DIP_W - DIP_PAD.left - DIP_PAD.right;
  const t = Math.log10(clamped / DIP_MIN_HZ) / Math.log10(DIP_MAX_HZ / DIP_MIN_HZ);
  return DIP_PAD.left + t * innerW;
}

function dipDbToY(db: number): number {
  const clamped = Math.max(DIP_DB_MIN, Math.min(DIP_DB_MAX, db));
  const innerH = DIP_H - DIP_PAD.top - DIP_PAD.bottom;
  const ratio = (DIP_DB_MAX - clamped) / (DIP_DB_MAX - DIP_DB_MIN);
  return DIP_PAD.top + ratio * innerH;
}

export const SpeakerPlacementLab: React.FC<SpeakerPlacementLabProps> = ({
  locale,
  theme,
  onDetentClick
}) => {
  const isVi = locale === 'vi';
  const isLight = theme === 'alabaster';

  const [input, setInput] = useState<SpeakerPlacementInput>(() => ({
    ...DEFAULT_SPEAKER_PLACEMENT_INPUT
  }));
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);
  const [cardasApplied, setCardasApplied] = useState(false);
  const [jsonExported, setJsonExported] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragTargetRef = useRef<DragTarget>(null);

  const analysis = useMemo(() => analyzeSpeakerPlacement(input), [input]);
  const bounds = useMemo(
    () =>
      getPlacementBounds(
        analysis.input.roomWidthM,
        analysis.input.roomLengthM,
        analysis.input.frontWallDistanceM
      ),
    [analysis.input.roomWidthM, analysis.input.roomLengthM, analysis.input.frontWallDistanceM]
  );

  // Reference ghost curve for Cardas optimal target response
  const optimalCurve = useMemo(
    () =>
      buildSbirFrequencyDipCurve(
        analysis.optimalPlacement.input.frontWallDistanceM,
        analysis.optimalPlacement.input.sideWallDistanceM,
        72
      ),
    [
      analysis.optimalPlacement.input.frontWallDistanceM,
      analysis.optimalPlacement.input.sideWallDistanceM
    ]
  );

  const updateInput = (patch: Partial<SpeakerPlacementInput>) => {
    setCardasApplied(false);
    setInput((prev) => sanitizePlacementInput({ ...prev, ...patch }));
  };

  const handleOptimizeCardas = () => {
    onDetentClick(1.22);
    const optimized = computeOptimalCardasInput(
      analysis.input.roomWidthM,
      analysis.input.roomLengthM
    );
    setInput(optimized);
    setCardasApplied(true);
  };

  const handleResetBaseline = () => {
    onDetentClick(0.92);
    setInput({ ...DEFAULT_SPEAKER_PLACEMENT_INPUT });
    setCardasApplied(false);
  };

  const handleCenterListener = () => {
    onDetentClick(1.08);
    updateInput({ listenerLateralOffsetM: 0 });
  };

  const handleExportPlacementJson = () => {
    onDetentClick(1.12);
    const payload = {
      schema: 'aether-acoustics.speaker-placement-sbir.v5',
      exportedAt: new Date().toISOString(),
      roomMeters: {
        width: analysis.input.roomWidthM,
        length: analysis.input.roomLengthM
      },
      placement: {
        frontWallDistanceM: analysis.input.frontWallDistanceM,
        sideWallDistanceM: analysis.input.sideWallDistanceM,
        speakerSeparationM: analysis.speakerSeparationM,
        listenerDistanceFromFrontM: analysis.input.listenerDistanceFromFrontM,
        listenerLateralOffsetM: analysis.input.listenerLateralOffsetM,
        toeInDeg: analysis.input.toeInDeg
      },
      sbirTelemetry: {
        frontNullHz: analysis.frontNullHz,
        frontPeakHz: analysis.frontPeakHz,
        sideNullHz: analysis.sideNullHz,
        sidePeakHz: analysis.sidePeakHz,
        frontNullInPunchBand: analysis.frontNullInPunchBand,
        sideNullInPunchBand: analysis.sideNullInPunchBand,
        nullOverlapWarning: analysis.nullOverlapWarning,
        worstPunchBandDipDb: analysis.worstPunchBandDipDb
      },
      stereoImaging: {
        stereoApexAngleDeg: analysis.stereoApexAngleDeg,
        equilateralAngleErrorDeg: analysis.equilateralAngleErrorDeg,
        idealToeInDeg: analysis.idealToeInDeg,
        itdMs: analysis.itdMs,
        signedItdMs: analysis.signedItdMs,
        stereoSymmetryScore: analysis.stereoSymmetryScore,
        cardasScore: analysis.cardasScore,
        cardasGrade: analysis.cardasGrade
      },
      optimalCardasCm: analysis.optimalPlacement
    };
    downloadJsonFile(
      `aether-sbir-cad-${analysis.input.roomWidthM}x${analysis.input.roomLengthM}.json`,
      payload
    );
    setJsonExported(true);
    window.setTimeout(() => setJsonExported(false), 2400);
  };

  // --- 2D CAD Floorplan Projection (Meters -> SVG Pixels) ---
  const availW = CAD_W - CAD_PAD_LEFT - CAD_PAD_RIGHT;
  const availH = CAD_H - CAD_PAD_TOP - CAD_PAD_BOTTOM;
  const scale = Math.min(availW / analysis.input.roomWidthM, availH / analysis.input.roomLengthM);
  const roomPxW = analysis.input.roomWidthM * scale;
  const roomPxH = analysis.input.roomLengthM * scale;
  const roomX = CAD_PAD_LEFT + (availW - roomPxW) / 2;
  const roomY = CAD_PAD_TOP + (availH - roomPxH) / 2;

  const toCadPx = (xM: number, yM: number) => ({
    x: roomX + xM * scale,
    y: roomY + yM * scale
  });

  const leftPx = toCadPx(analysis.leftSpeakerM.xM, analysis.leftSpeakerM.yM);
  const rightPx = toCadPx(analysis.rightSpeakerM.xM, analysis.rightSpeakerM.yM);
  const listenerPx = toCadPx(analysis.listenerM.xM, analysis.listenerM.yM);
  const idealEqPx = toCadPx(
    analysis.idealEquilateralListenerM.xM,
    analysis.idealEquilateralListenerM.yM
  );

  // Cardas Golden Ratio visual guide lines inside CAD floorplan
  const cardasLeftX = roomX + CARDAS_SIDE_RATIO * analysis.input.roomWidthM * scale;
  const cardasRightX = roomX + (1 - CARDAS_SIDE_RATIO) * analysis.input.roomWidthM * scale;
  const cardasFrontY =
    roomY +
    Math.min(bounds.maxFrontM, CARDAS_FRONT_RATIO * analysis.input.roomWidthM) * scale;

  // Pointer drag handling directly on the CAD SVG
  const clientToRoomMeters = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * CAD_W;
    const svgY = ((clientY - rect.top) / Math.max(1, rect.height)) * CAD_H;
    return {
      xM: (svgX - roomX) / scale,
      yM: (svgY - roomY) / scale
    };
  };

  const applyDragCoords = (target: DragTarget, clientX: number, clientY: number) => {
    if (!target) return;
    const pt = clientToRoomMeters(clientX, clientY);
    if (!pt) return;

    if (target === 'left-speaker') {
      updateInput({
        sideWallDistanceM: pt.xM,
        frontWallDistanceM: pt.yM
      });
    } else if (target === 'right-speaker') {
      updateInput({
        sideWallDistanceM: analysis.input.roomWidthM - pt.xM,
        frontWallDistanceM: pt.yM
      });
    } else if (target === 'listener') {
      updateInput({
        listenerDistanceFromFrontM: pt.yM,
        listenerLateralOffsetM: pt.xM - analysis.input.roomWidthM / 2
      });
    }
  };

  const handleNodePointerDown = (
    target: Exclude<DragTarget, null>,
    e: React.PointerEvent<SVGGElement>
  ) => {
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    dragTargetRef.current = target;
    setDragTarget(target);
    onDetentClick(1.04);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTargetRef.current) return;
    applyDragCoords(dragTargetRef.current, e.clientX, e.clientY);
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTargetRef.current) return;
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    dragTargetRef.current = null;
    setDragTarget(null);
  };

  // Directional speaker acoustic axis & dispersion cone geometry
  const toeRad = (analysis.input.toeInDeg * Math.PI) / 180;
  const beamLen = Math.min(roomPxH * 0.62, Math.max(110, analysis.meanPathM * scale * 0.92));
  const halfBeamRad = (13 * Math.PI) / 180;

  const buildDispersionCone = (origin: { x: number; y: number }, side: 'left' | 'right') => {
    const centerAngle = side === 'left' ? Math.PI / 2 - toeRad : Math.PI / 2 + toeRad;
    const a1 = centerAngle - halfBeamRad;
    const a2 = centerAngle + halfBeamRad;
    const p1 = { x: origin.x + Math.cos(a1) * beamLen, y: origin.y + Math.sin(a1) * beamLen };
    const p2 = { x: origin.x + Math.cos(a2) * beamLen, y: origin.y + Math.sin(a2) * beamLen };
    const axisEnd = {
      x: origin.x + Math.cos(centerAngle) * beamLen,
      y: origin.y + Math.sin(centerAngle) * beamLen
    };
    return {
      conePoints: `${origin.x.toFixed(1)},${origin.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`,
      axisEnd
    };
  };

  const leftBeam = buildDispersionCone(leftPx, 'left');
  const rightBeam = buildDispersionCone(rightPx, 'right');

  // Stereo vertex angle arc at Listener position
  const angleToLeft = Math.atan2(leftPx.y - listenerPx.y, leftPx.x - listenerPx.x);
  const angleToRight = Math.atan2(rightPx.y - listenerPx.y, rightPx.x - listenerPx.x);
  const arcR = 28;
  const arcStart = {
    x: listenerPx.x + Math.cos(angleToLeft) * arcR,
    y: listenerPx.y + Math.sin(angleToLeft) * arcR
  };
  const arcEnd = {
    x: listenerPx.x + Math.cos(angleToRight) * arcR,
    y: listenerPx.y + Math.sin(angleToRight) * arcR
  };
  const angleArcPath = `M ${arcStart.x.toFixed(1)} ${arcStart.y.toFixed(1)} A ${arcR} ${arcR} 0 0 1 ${arcEnd.x.toFixed(1)} ${arcEnd.y.toFixed(1)}`;

  // 0.5m CAD architectural grid lines inside room
  const verticalGridLines: number[] = [];
  for (let xm = 0.5; xm < analysis.input.roomWidthM - 0.01; xm += 0.5) {
    verticalGridLines.push(roomX + xm * scale);
  }
  const horizontalGridLines: number[] = [];
  for (let ym = 0.5; ym < analysis.input.roomLengthM - 0.01; ym += 0.5) {
    horizontalGridLines.push(roomY + ym * scale);
  }

  // --- SVG Frequency Dip Curve Paths ---
  const activeDipPath = analysis.frequencyDipCurve
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${dipFreqToX(pt.freqHz).toFixed(1)} ${dipDbToY(pt.magnitudeDb).toFixed(1)}`
    )
    .join(' ');

  const optimalDipPath = optimalCurve
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${dipFreqToX(pt.freqHz).toFixed(1)} ${dipDbToY(pt.magnitudeDb).toFixed(1)}`
    )
    .join(' ');

  const zeroDbY = dipDbToY(0);
  const dipAreaPath = `${activeDipPath} L ${dipFreqToX(DIP_MAX_HZ).toFixed(1)} ${zeroDbY.toFixed(1)} L ${dipFreqToX(DIP_MIN_HZ).toFixed(1)} ${zeroDbY.toFixed(1)} Z`;

  const punchX1 = dipFreqToX(PUNCH_BAND_MIN_HZ);
  const punchX2 = dipFreqToX(PUNCH_BAND_MAX_HZ);
  const punchBandClear = !analysis.frontNullInPunchBand && !analysis.sideNullInPunchBand;

  const frontNullX = dipFreqToX(analysis.frontNullHz);
  const sideNullX = dipFreqToX(analysis.sideNullHz);

  // Theme-adaptive CAD palette (Obsidian Studio vs Alabaster Daylight Gallery)
  const gridStroke = isLight ? 'rgba(18, 19, 22, 0.08)' : 'rgba(244, 242, 237, 0.075)';
  const wallStroke = isLight ? '#181a20' : '#ece9e1';
  const roomFloorFill = isLight ? '#f9f7f2' : '#101218';
  const axisText = isLight ? '#525763' : '#969aa6';
  const dimText = isLight ? '#181a20' : '#e6e3db';
  const speakerBodyFill = isLight ? '#181a20' : '#f4f2ed';
  const speakerInnerFill = isLight ? '#faf8f4' : '#14161d';
  const frontWaveColor = analysis.frontNullInPunchBand
    ? 'var(--accent-vermilion)'
    : 'var(--accent-emerald)';
  const sideWaveColor = analysis.sideNullInPunchBand
    ? 'var(--accent-vermilion)'
    : 'var(--accent-emerald)';

  const cardasBadgeTone =
    analysis.cardasGrade === 'A+' || analysis.cardasGrade === 'A'
      ? 'border-[var(--accent-emerald)]/45 bg-[var(--accent-emerald)]/12 text-[var(--accent-emerald)]'
      : analysis.cardasGrade === 'B'
        ? 'border-[var(--accent-brass)]/45 bg-[var(--accent-brass)]/12 text-[var(--accent-brass)]'
        : 'border-[var(--accent-vermilion)]/45 bg-[var(--accent-vermilion)]/12 text-[var(--accent-vermilion)]';

  return (
    <section
      id="speaker-placement"
      className="relative border-b border-hairline py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        {/* Section Masthead */}
        <div className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-vermilion)]" />
              <span className="font-mono-tech text-[11px] tracking-[0.22em] text-[var(--text-muted)] uppercase">
                {isVi
                  ? 'V5.0 BẢN VẼ CAD BỐ TRÍ LOA & TRIỆT SÓNG PHẢN XẠ SBIR'
                  : 'V5.0 SPEAKER PLACEMENT 2D CAD & SBIR ACOUSTIC STUDIO'}
              </span>
            </div>
            <h2 className="font-display text-3xl leading-[1.04] font-bold tracking-[-0.025em] sm:text-5xl">
              <span>{isVi ? 'Bố Trí Loa Chuẩn Cardas ' : 'SBIR Placement CAD '}</span>
              <span className="font-editorial font-normal italic text-[var(--accent-brass)]">
                {isVi ? '& Tam Giác Stereo 60°.' : '& Stereo Imaging Precision.'}
              </span>
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {isVi
                ? 'Kéo trực tiếp loa trái/phải và vị trí ghế nghe trên mặt bằng CAD để đo tần số triệt tiêu 1/4 bước sóng SBIR từ tường trước & tường bên, độ trễ liên tai ITD (ms), tam giác đều 60° và tối ưu theo tỷ lệ vàng Cardas chỉ với một chạm.'
                : 'Drag speakers and listener sweet-spot directly across the architectural floorplan to model front/side-wall quarter-wave SBIR cancellation nulls (f = c / 4d), equilateral 60° stereo geometry, Inter-Aural Time Delay (ITD), and 1-click Cardas Golden-Ratio optimization.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              id="sbir-optimize-cardas-btn"
              onClick={handleOptimizeCardas}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] px-4 py-2.5 font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-white uppercase shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              {cardasApplied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                {isVi
                  ? 'Tối Ưu Tỷ Lệ Vàng Cardas'
                  : 'Optimize Cardas Golden-Ratio Placement'}
              </span>
            </button>

            <button
              type="button"
              id="sbir-reset-btn"
              onClick={handleResetBaseline}
              className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-3.5 py-2.5 font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[var(--text-secondary)] uppercase transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isVi ? 'Mặc Định Phòng Khách' : 'Living-Room Baseline'}</span>
            </button>
          </div>
        </div>

        {/* 4 Live Acoustic Telemetry Cards */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* KPI 1: Cardas Golden-Ratio Score */}
          <div className="surface-card rounded-2xl border border-hairline p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                {isVi ? 'ĐIỂM TỶ LỆ VÀNG CARDAS' : 'CARDAS GOLDEN-RATIO SCORE'}
              </span>
              <span
                id="sbir-cardas-grade"
                className={`font-mono-tech rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] ${cardasBadgeTone}`}
              >
                {analysis.cardasGrade}
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span
                id="sbir-cardas-score"
                className="font-mono-tech text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {analysis.cardasScore}/100
              </span>
              <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
                {analysis.boundaryStaggerRatio.toFixed(2)}:1
              </span>
            </div>
            <div className="mt-2 font-mono-tech text-[10px] tracking-[0.12em] uppercase">
              <span
                className={
                  punchBandClear
                    ? 'text-[var(--accent-emerald)]'
                    : 'text-[var(--accent-vermilion)]'
                }
              >
                {punchBandClear
                  ? isVi
                    ? 'Sạch Dải Upper-Bass 80–250Hz'
                    : '80–250 Hz Punch Band Clear'
                  : analysis.nullOverlapWarning
                    ? isVi
                      ? 'Cảnh Báo Chồng Hõm SBIR'
                      : 'Stacked SBIR Null Conflict'
                    : isVi
                      ? 'Hõm SBIR Trong Dải 80–250Hz'
                      : 'SBIR Dip Inside 80–250 Hz'}
              </span>
            </div>
          </div>

          {/* KPI 2: Front & Side Quarter-Wave SBIR Nulls */}
          <div className="surface-card rounded-2xl border border-hairline p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                {isVi ? 'TẦN SỐ TRIỆT SBIR (c / 4d)' : 'SBIR QUARTER-WAVE NULLS'}
              </span>
              <Ruler className="h-4 w-4 text-[var(--accent-vermilion)]" />
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <div>
                <span className="font-mono-tech mr-1.5 text-[10px] text-[var(--text-muted)] uppercase">
                  FRONT
                </span>
                <span
                  id="sbir-front-null-hz"
                  className="font-mono-tech text-xl font-bold tracking-tight sm:text-2xl"
                  style={{ color: frontWaveColor }}
                >
                  {analysis.frontNullHz.toFixed(1)} Hz
                </span>
              </div>
              <div>
                <span className="font-mono-tech mr-1.5 text-[10px] text-[var(--text-muted)] uppercase">
                  SIDE
                </span>
                <span
                  id="sbir-side-null-hz"
                  className="font-mono-tech text-xl font-bold tracking-tight sm:text-2xl"
                  style={{ color: sideWaveColor }}
                >
                  {analysis.sideNullHz.toFixed(1)} Hz
                </span>
              </div>
            </div>
            <div className="mt-2 font-mono-tech text-[10px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
              {isVi
                ? `Hõm sâu nhất 80–250Hz: ${analysis.worstPunchBandDipDb.toFixed(1)} dB`
                : `Worst 80–250Hz Dip: ${analysis.worstPunchBandDipDb.toFixed(1)} dB`}
            </div>
          </div>

          {/* KPI 3: Equilateral 60° Stereo Triangle & Toe-In */}
          <div className="surface-card rounded-2xl border border-hairline p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                {isVi ? 'TAM GIÁC STEREO & GÓC TOE-IN' : 'STEREO TRIANGLE & TOE-IN'}
              </span>
              <Triangle className="h-4 w-4 text-[var(--accent-brass)]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span
                id="sbir-stereo-angle"
                className="font-mono-tech text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {analysis.stereoApexAngleDeg.toFixed(1)}°
              </span>
              <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
                Δ {analysis.equilateralAngleErrorDeg.toFixed(1)}°
              </span>
            </div>
            <div className="mt-2 font-mono-tech text-[10px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
              {isVi
                ? `Toe-In: ${analysis.input.toeInDeg}° (Lý tưởng ${analysis.idealToeInDeg.toFixed(0)}°) • Đáy ${analysis.speakerSeparationM.toFixed(2)}m`
                : `Toe-In: ${analysis.input.toeInDeg}° (Ideal ${analysis.idealToeInDeg.toFixed(0)}°) • Base ${analysis.speakerSeparationM.toFixed(2)}m`}
            </div>
          </div>

          {/* KPI 4: Stereo Imaging Symmetry & Inter-Aural Time Delay */}
          <div className="surface-card rounded-2xl border border-hairline p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                {isVi ? 'ĐỐI XỨNG ÂM HÌNH & ITD' : 'IMAGING SYMMETRY & ITD'}
              </span>
              <Compass className="h-4 w-4 text-[var(--accent-emerald)]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span
                id="sbir-itd-ms"
                className="font-mono-tech text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {analysis.itdMs.toFixed(2)} ms
              </span>
              <span
                id="sbir-symmetry-score"
                className="font-mono-tech text-xs font-semibold text-[var(--accent-emerald)]"
              >
                {analysis.stereoSymmetryScore}%
              </span>
            </div>
            <div className="mt-2 font-mono-tech text-[10px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
              {isVi
                ? `Lệch đường truyền: ${analysis.pathDeltaCm.toFixed(1)}cm • Cách tường sau ${analysis.rearWallClearanceM.toFixed(2)}m`
                : `L/R Delta: ${analysis.pathDeltaCm.toFixed(1)}cm • Rear Clearance ${analysis.rearWallClearanceM.toFixed(2)}m`}
            </div>
          </div>
        </div>

        {/* Main 12-Col Architectural Blueprint Studio */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT 7 COLS: Interactive 2D CAD Floorplan SVG + SBIR Acoustic Dip Curve */}
          <div className="space-y-6 lg:col-span-7">
            {/* 2D Top-Down Listening Room CAD SVG */}
            <div className="surface-card rounded-2xl border border-hairline p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Move className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                  <span className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] text-[var(--text-primary)] uppercase">
                    {isVi
                      ? 'MẶT BẰNG CAD 2D — KÉO LOA HOẶC GHẾ NGHE TRỰC TIẾP'
                      : 'INTERACTIVE 2D LISTENING ROOM CAD — DRAG SPEAKERS OR SWEET-SPOT'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-brass)]" />
                    Cardas 0.276/0.447
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-vermilion)]" />
                    60° Triangle
                  </span>
                </div>
              </div>

              <div className="cad-viewport w-full overflow-hidden rounded-xl border border-hairline p-1.5 sm:p-2">
                <svg
                  ref={svgRef}
                  id="sbir-cad-floorplan-svg"
                  viewBox={`0 0 ${CAD_W} ${CAD_H}`}
                  className="h-auto w-full select-none touch-none"
                  role="img"
                  aria-label="Interactive 2D top-down listening room speaker placement CAD floorplan"
                  onPointerMove={handleSvgPointerMove}
                  onPointerUp={handleSvgPointerUp}
                  onPointerCancel={handleSvgPointerUp}
                >
                  <defs>
                    <linearGradient id="sbir-beam-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop
                        offset="0%"
                        stopColor="var(--accent-brass)"
                        stopOpacity={isLight ? '0.28' : '0.24'}
                      />
                      <stop offset="100%" stopColor="var(--accent-brass)" stopOpacity="0.02" />
                    </linearGradient>
                    <linearGradient id="sbir-tri-grad" x1="50%" y1="0%" x2="50%" y2="100%">
                      <stop
                        offset="0%"
                        stopColor="var(--accent-vermilion)"
                        stopOpacity={isLight ? '0.12' : '0.16'}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--accent-vermilion)"
                        stopOpacity={isLight ? '0.03' : '0.04'}
                      />
                    </linearGradient>
                  </defs>

                  {/* Outer Architectural Dimension Brackets: Width (Top) & Length (Left) */}
                  <g stroke={axisText} strokeWidth={1} opacity={0.85}>
                    {/* Width bracket */}
                    <line x1={roomX} y1={roomY - 18} x2={roomX + roomPxW} y2={roomY - 18} />
                    <line x1={roomX} y1={roomY - 23} x2={roomX} y2={roomY - 13} />
                    <line
                      x1={roomX + roomPxW}
                      y1={roomY - 23}
                      x2={roomX + roomPxW}
                      y2={roomY - 13}
                    />
                    {/* Length bracket */}
                    <line x1={roomX - 18} y1={roomY} x2={roomX - 18} y2={roomY + roomPxH} />
                    <line x1={roomX - 23} y1={roomY} x2={roomX - 13} y2={roomY} />
                    <line
                      x1={roomX - 23}
                      y1={roomY + roomPxH}
                      x2={roomX - 13}
                      y2={roomY + roomPxH}
                    />
                  </g>

                  <text
                    x={roomX + roomPxW / 2}
                    y={roomY - 24}
                    textAnchor="middle"
                    fill={dimText}
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                    fontWeight="600"
                  >
                    FRONT WALL • W = {analysis.input.roomWidthM.toFixed(1)} m
                  </text>

                  <text
                    x={roomX - 26}
                    y={roomY + roomPxH / 2}
                    textAnchor="middle"
                    fill={dimText}
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                    fontWeight="600"
                    transform={`rotate(-90 ${roomX - 26} ${roomY + roomPxH / 2})`}
                  >
                    LENGTH L = {analysis.input.roomLengthM.toFixed(1)} m
                  </text>

                  <text
                    x={roomX + roomPxW / 2}
                    y={roomY + roomPxH + 18}
                    textAnchor="middle"
                    fill={axisText}
                    fontSize="9"
                    fontFamily="var(--font-mono)"
                  >
                    REAR WALL • CLEARANCE {analysis.rearWallClearanceM.toFixed(2)} m
                  </text>

                  {/* Room Architectural Floor Envelope */}
                  <rect
                    x={roomX}
                    y={roomY}
                    width={roomPxW}
                    height={roomPxH}
                    rx={4}
                    fill={roomFloorFill}
                    stroke={wallStroke}
                    strokeWidth={2}
                  />

                  {/* 0.5m CAD Construction Grid */}
                  {verticalGridLines.map((gx, i) => (
                    <line
                      key={`vg-${i}`}
                      x1={gx}
                      y1={roomY}
                      x2={gx}
                      y2={roomY + roomPxH}
                      stroke={gridStroke}
                      strokeWidth={1}
                    />
                  ))}
                  {horizontalGridLines.map((gy, i) => (
                    <line
                      key={`hg-${i}`}
                      x1={roomX}
                      y1={gy}
                      x2={roomX + roomPxW}
                      y2={gy}
                      stroke={gridStroke}
                      strokeWidth={1}
                    />
                  ))}

                  {/* Room Acoustic Centerline */}
                  <line
                    x1={roomX + roomPxW / 2}
                    y1={roomY}
                    x2={roomX + roomPxW / 2}
                    y2={roomY + roomPxH}
                    stroke={axisText}
                    strokeOpacity={0.28}
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />

                  {/* Cardas Golden-Ratio Guide Lines (0.276*W and 0.447*W) */}
                  <g
                    stroke="var(--accent-brass)"
                    strokeOpacity={isLight ? 0.55 : 0.42}
                    strokeWidth={1}
                    strokeDasharray="3 4"
                  >
                    <line x1={cardasLeftX} y1={roomY} x2={cardasLeftX} y2={roomY + roomPxH} />
                    <line x1={cardasRightX} y1={roomY} x2={cardasRightX} y2={roomY + roomPxH} />
                    <line x1={roomX} y1={cardasFrontY} x2={roomX + roomPxW} y2={cardasFrontY} />
                  </g>

                  {/* Speaker Dispersion Cones (Rotated by Toe-In) */}
                  <polygon points={leftBeam.conePoints} fill="url(#sbir-beam-grad)" />
                  <polygon points={rightBeam.conePoints} fill="url(#sbir-beam-grad)" />
                  <line
                    x1={leftPx.x}
                    y1={leftPx.y}
                    x2={leftBeam.axisEnd.x}
                    y2={leftBeam.axisEnd.y}
                    stroke="var(--accent-brass)"
                    strokeOpacity={0.65}
                    strokeWidth={1}
                    strokeDasharray="4 3"
                  />
                  <line
                    x1={rightPx.x}
                    y1={rightPx.y}
                    x2={rightBeam.axisEnd.x}
                    y2={rightBeam.axisEnd.y}
                    stroke="var(--accent-brass)"
                    strokeOpacity={0.65}
                    strokeWidth={1}
                    strokeDasharray="4 3"
                  />

                  {/* Equilateral 60° Stereo Triangle */}
                  <polygon
                    points={`${leftPx.x.toFixed(1)},${leftPx.y.toFixed(1)} ${rightPx.x.toFixed(1)},${rightPx.y.toFixed(1)} ${listenerPx.x.toFixed(1)},${listenerPx.y.toFixed(1)}`}
                    fill="url(#sbir-tri-grad)"
                    stroke="var(--accent-vermilion)"
                    strokeOpacity={0.78}
                    strokeWidth={1.6}
                  />

                  {/* Ideal 60° Equilateral Apex Target Crosshair */}
                  <g opacity={0.72}>
                    <circle
                      cx={idealEqPx.x}
                      cy={idealEqPx.y}
                      r={7}
                      fill="none"
                      stroke="var(--accent-emerald)"
                      strokeWidth={1.2}
                      strokeDasharray="2 2"
                    />
                    <line
                      x1={idealEqPx.x - 10}
                      y1={idealEqPx.y}
                      x2={idealEqPx.x + 10}
                      y2={idealEqPx.y}
                      stroke="var(--accent-emerald)"
                      strokeWidth={1}
                    />
                    <line
                      x1={idealEqPx.x}
                      y1={idealEqPx.y - 10}
                      x2={idealEqPx.x}
                      y2={idealEqPx.y + 10}
                      stroke="var(--accent-emerald)"
                      strokeWidth={1}
                    />
                  </g>

                  {/* Stereo Apex Vertex Angle Arc + Readout */}
                  <path
                    d={angleArcPath}
                    fill="none"
                    stroke="var(--accent-vermilion)"
                    strokeWidth={1.5}
                  />
                  <text
                    x={listenerPx.x}
                    y={listenerPx.y - 34}
                    textAnchor="middle"
                    fill="var(--accent-vermilion)"
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                    fontWeight="700"
                  >
                    {analysis.stereoApexAngleDeg.toFixed(1)}°
                  </text>

                  {/* SBIR Front-Wall Bounce Vector (d_front) */}
                  <g>
                    <line
                      x1={leftPx.x}
                      y1={roomY + 2}
                      x2={leftPx.x}
                      y2={leftPx.y - 11}
                      stroke={frontWaveColor}
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                    <circle cx={leftPx.x} cy={roomY + 3} r={3} fill={frontWaveColor} />
                    <rect
                      x={leftPx.x + 6}
                      y={(roomY + leftPx.y) / 2 - 10}
                      width={86}
                      height={18}
                      rx={4}
                      fill={isLight ? 'rgba(255,255,255,0.92)' : 'rgba(14,15,20,0.88)'}
                      stroke={frontWaveColor}
                      strokeWidth={0.9}
                    />
                    <text
                      x={leftPx.x + 49}
                      y={(roomY + leftPx.y) / 2 + 2}
                      textAnchor="middle"
                      fill={frontWaveColor}
                      fontSize="8.5"
                      fontFamily="var(--font-mono)"
                      fontWeight="600"
                    >
                      dF {analysis.input.frontWallDistanceM.toFixed(2)}m • {Math.round(analysis.frontNullHz)}Hz
                    </text>
                  </g>

                  {/* SBIR Side-Wall Bounce Vector (d_side) */}
                  <g>
                    <line
                      x1={roomX + 2}
                      y1={leftPx.y}
                      x2={leftPx.x - 11}
                      y2={leftPx.y}
                      stroke={sideWaveColor}
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                    <circle cx={roomX + 3} cy={leftPx.y} r={3} fill={sideWaveColor} />
                    <rect
                      x={Math.max(roomX + 6, (roomX + leftPx.x) / 2 - 42)}
                      y={leftPx.y + 14}
                      width={86}
                      height={18}
                      rx={4}
                      fill={isLight ? 'rgba(255,255,255,0.92)' : 'rgba(14,15,20,0.88)'}
                      stroke={sideWaveColor}
                      strokeWidth={0.9}
                    />
                    <text
                      x={Math.max(roomX + 49, (roomX + leftPx.x) / 2 + 1)}
                      y={leftPx.y + 26}
                      textAnchor="middle"
                      fill={sideWaveColor}
                      fontSize="8.5"
                      fontFamily="var(--font-mono)"
                      fontWeight="600"
                    >
                      dS {analysis.input.sideWallDistanceM.toFixed(2)}m • {Math.round(analysis.sideNullHz)}Hz
                    </text>
                  </g>

                  {/* Stereo Separation Base Label (Centered cleanly below speaker baseline) */}
                  <g className="pointer-events-none">
                    <rect
                      x={(leftPx.x + rightPx.x) / 2 - 48}
                      y={leftPx.y + 6}
                      width={96}
                      height={16}
                      rx={4}
                      fill={isLight ? 'rgba(255,255,255,0.88)' : 'rgba(14,15,20,0.82)'}
                      stroke="var(--border-subtle)"
                      strokeWidth={0.8}
                    />
                    <text
                      x={(leftPx.x + rightPx.x) / 2}
                      y={leftPx.y + 17}
                      textAnchor="middle"
                      fill={dimText}
                      fontSize="8.5"
                      fontFamily="var(--font-mono)"
                      fontWeight="600"
                    >
                      BASE S = {analysis.speakerSeparationM.toFixed(2)} m
                    </text>
                  </g>

                  {/* DRAGGABLE LEFT SPEAKER CABINET */}
                  <g
                    data-cad-handle="left-speaker"
                    className="cursor-grab active:cursor-grabbing"
                    transform={`translate(${leftPx.x.toFixed(1)}, ${leftPx.y.toFixed(1)}) rotate(${-analysis.input.toeInDeg})`}
                    onPointerDown={(e) => handleNodePointerDown('left-speaker', e)}
                  >
                    <circle
                      r={20}
                      fill="transparent"
                      stroke={dragTarget === 'left-speaker' ? 'var(--accent-vermilion)' : 'transparent'}
                      strokeWidth={1.5}
                      strokeDasharray="3 2"
                    />
                    <rect
                      x={-11}
                      y={-9}
                      width={22}
                      height={18}
                      rx={4}
                      fill={speakerBodyFill}
                      stroke="var(--accent-vermilion)"
                      strokeWidth={1.8}
                    />
                    <circle cx={0} cy={1} r={4.5} fill={speakerInnerFill} stroke="var(--accent-brass)" strokeWidth={1.2} />
                    {/* Front Acoustic Baffle Indicator */}
                    <line x1={-7} y1={9} x2={7} y2={9} stroke="var(--accent-vermilion)" strokeWidth={2.4} strokeLinecap="round" />
                  </g>
                  <text
                    x={leftPx.x}
                    y={leftPx.y - 15}
                    textAnchor="middle"
                    fill={dimText}
                    fontSize="8.5"
                    fontFamily="var(--font-mono)"
                    fontWeight="700"
                    className="pointer-events-none"
                  >
                    L
                  </text>

                  {/* DRAGGABLE RIGHT SPEAKER CABINET */}
                  <g
                    data-cad-handle="right-speaker"
                    className="cursor-grab active:cursor-grabbing"
                    transform={`translate(${rightPx.x.toFixed(1)}, ${rightPx.y.toFixed(1)}) rotate(${analysis.input.toeInDeg})`}
                    onPointerDown={(e) => handleNodePointerDown('right-speaker', e)}
                  >
                    <circle
                      r={20}
                      fill="transparent"
                      stroke={dragTarget === 'right-speaker' ? 'var(--accent-vermilion)' : 'transparent'}
                      strokeWidth={1.5}
                      strokeDasharray="3 2"
                    />
                    <rect
                      x={-11}
                      y={-9}
                      width={22}
                      height={18}
                      rx={4}
                      fill={speakerBodyFill}
                      stroke="var(--accent-vermilion)"
                      strokeWidth={1.8}
                    />
                    <circle cx={0} cy={1} r={4.5} fill={speakerInnerFill} stroke="var(--accent-brass)" strokeWidth={1.2} />
                    <line x1={-7} y1={9} x2={7} y2={9} stroke="var(--accent-vermilion)" strokeWidth={2.4} strokeLinecap="round" />
                  </g>
                  <text
                    x={rightPx.x}
                    y={rightPx.y - 15}
                    textAnchor="middle"
                    fill={dimText}
                    fontSize="8.5"
                    fontFamily="var(--font-mono)"
                    fontWeight="700"
                    className="pointer-events-none"
                  >
                    R
                  </text>

                  {/* DRAGGABLE LISTENER SWEET-SPOT CHAIR */}
                  <g
                    data-cad-handle="listener"
                    className="cursor-grab active:cursor-grabbing"
                    transform={`translate(${listenerPx.x.toFixed(1)}, ${listenerPx.y.toFixed(1)})`}
                    onPointerDown={(e) => handleNodePointerDown('listener', e)}
                  >
                    <circle
                      r={23}
                      fill={
                        analysis.itdMs <= 0.05 && analysis.equilateralAngleErrorDeg <= 2
                          ? 'rgba(56, 168, 124, 0.14)'
                          : 'rgba(224, 78, 43, 0.12)'
                      }
                      stroke={
                        dragTarget === 'listener'
                          ? 'var(--accent-vermilion)'
                          : analysis.itdMs <= 0.05 && analysis.equilateralAngleErrorDeg <= 2
                            ? 'var(--accent-emerald)'
                            : 'var(--accent-brass)'
                      }
                      strokeWidth={1.5}
                    />
                    {/* Architectural Studio Lounge Chair Backrest */}
                    <path
                      d="M -14 4 Q -14 14 0 14 Q 14 14 14 4"
                      fill="none"
                      stroke={wallStroke}
                      strokeWidth={2.4}
                      strokeLinecap="round"
                    />
                    {/* Ear Markers */}
                    <circle cx={-9} cy={-1} r={2.2} fill="var(--accent-brass)" />
                    <circle cx={9} cy={-1} r={2.2} fill="var(--accent-brass)" />
                    {/* Listener Head */}
                    <circle
                      cx={0}
                      cy={-1}
                      r={7.2}
                      fill={speakerBodyFill}
                      stroke="var(--accent-vermilion)"
                      strokeWidth={1.8}
                    />
                    {/* Nose Facing Front Wall */}
                    <polygon points="0,-11 -2.8,-7 2.8,-7" fill="var(--accent-vermilion)" />
                  </g>
                </svg>
              </div>

              {/* Coordinates Strip beneath 2D CAD */}
              <div className="mt-3 grid grid-cols-2 gap-2 font-mono-tech text-[10px] sm:grid-cols-4">
                <div className="rounded-lg border border-hairline bg-[var(--bg-secondary)]/55 px-2.5 py-2">
                  <div className="text-[var(--text-muted)]">LEFT SPK</div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    ({Math.round(analysis.leftSpeakerM.xM * 100)}, {Math.round(analysis.leftSpeakerM.yM * 100)}) cm
                  </div>
                </div>
                <div className="rounded-lg border border-hairline bg-[var(--bg-secondary)]/55 px-2.5 py-2">
                  <div className="text-[var(--text-muted)]">RIGHT SPK</div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    ({Math.round(analysis.rightSpeakerM.xM * 100)}, {Math.round(analysis.rightSpeakerM.yM * 100)}) cm
                  </div>
                </div>
                <div className="rounded-lg border border-hairline bg-[var(--bg-secondary)]/55 px-2.5 py-2">
                  <div className="text-[var(--text-muted)]">LISTENER</div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    ({Math.round(analysis.listenerM.xM * 100)}, {Math.round(analysis.listenerM.yM * 100)}) cm
                  </div>
                </div>
                <div className="rounded-lg border border-hairline bg-[var(--bg-secondary)]/55 px-2.5 py-2">
                  <div className="text-[var(--text-muted)]">L / R PATHS</div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    {analysis.leftPathM.toFixed(2)}m / {analysis.rightPathM.toFixed(2)}m
                  </div>
                </div>
              </div>
            </div>

            {/* SVG Acoustic Frequency Dip Curve (30Hz - 400Hz) */}
            <div className="surface-card rounded-2xl border border-hairline p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] text-[var(--accent-vermilion)] uppercase">
                    {isVi
                      ? 'ĐỒ THỊ HÕM TẦN SỐ SBIR (30Hz – 400Hz) & VÙNG UPPER-BASS'
                      : 'SBIR ACOUSTIC FREQUENCY DIP CURVE (30Hz – 400Hz)'}
                  </div>
                  <div className="mt-0.5 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                    {isVi
                      ? `Hõm Tường Trước ${analysis.frontNullHz.toFixed(1)}Hz • Hõm Tường Bên ${analysis.sideNullHz.toFixed(1)}Hz`
                      : `Front Null ${analysis.frontNullHz.toFixed(1)}Hz • Side Null ${analysis.sideNullHz.toFixed(1)}Hz`}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3 bg-[var(--accent-vermilion)]" />
                    Active SBIR
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3 border-t border-dashed border-[var(--accent-emerald)]" />
                    Cardas Target
                  </span>
                </div>
              </div>

              <div className="cad-viewport w-full overflow-hidden rounded-xl border border-hairline p-2">
                <svg
                  id="sbir-dip-curve-svg"
                  viewBox={`0 0 ${DIP_W} ${DIP_H}`}
                  className="h-auto w-full"
                  role="img"
                  aria-label="SBIR acoustic boundary interference frequency dip curve from 30Hz to 400Hz"
                >
                  <defs>
                    <linearGradient id="sbir-dip-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--accent-vermilion)"
                        stopOpacity={isLight ? '0.16' : '0.2'}
                      />
                      <stop offset="100%" stopColor="var(--accent-vermilion)" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {/* Critical 80-250 Hz Upper-Bass Punch Band Highlight */}
                  <rect
                    x={punchX1}
                    y={DIP_PAD.top}
                    width={Math.max(4, punchX2 - punchX1)}
                    height={DIP_H - DIP_PAD.top - DIP_PAD.bottom}
                    fill={
                      punchBandClear
                        ? isLight
                          ? 'rgba(31, 127, 92, 0.10)'
                          : 'rgba(56, 168, 124, 0.12)'
                        : isLight
                          ? 'rgba(207, 63, 30, 0.09)'
                          : 'rgba(224, 78, 43, 0.12)'
                    }
                    stroke={
                      punchBandClear
                        ? 'var(--accent-emerald)'
                        : 'var(--accent-vermilion)'
                    }
                    strokeOpacity={0.35}
                    strokeWidth={1}
                  />
                  <text
                    x={(punchX1 + punchX2) / 2}
                    y={DIP_PAD.top - 7}
                    textAnchor="middle"
                    fill={punchBandClear ? 'var(--accent-emerald)' : 'var(--accent-vermilion)'}
                    fontSize="8.5"
                    fontFamily="var(--font-mono)"
                    fontWeight="700"
                  >
                    {punchBandClear
                      ? '80–250 Hz PUNCH BAND CLEAR'
                      : 'CRITICAL 80–250 Hz UPPER-BASS PUNCH BAND'}
                  </text>

                  {/* Horizontal dB Grid Lines */}
                  {[6, 0, -6, -12, -18].map((db) => {
                    const y = dipDbToY(db);
                    return (
                      <g key={db}>
                        <line
                          x1={DIP_PAD.left}
                          y1={y}
                          x2={DIP_W - DIP_PAD.right}
                          y2={y}
                          stroke={db === 0 ? 'var(--border-strong)' : gridStroke}
                          strokeDasharray={db === 0 ? undefined : '3 4'}
                          strokeWidth={db === 0 ? 1.2 : 1}
                        />
                        <text
                          x={DIP_PAD.left - 8}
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

                  {/* Log Frequency Ticks */}
                  {[30, 50, 80, 125, 200, 250, 400].map((hz) => {
                    const x = dipFreqToX(hz);
                    return (
                      <g key={hz}>
                        <line
                          x1={x}
                          y1={DIP_PAD.top}
                          x2={x}
                          y2={DIP_H - DIP_PAD.bottom}
                          stroke={gridStroke}
                        />
                        <text
                          x={x}
                          y={DIP_H - DIP_PAD.bottom + 15}
                          textAnchor="middle"
                          fill={axisText}
                          fontSize="9.5"
                          fontFamily="var(--font-mono)"
                        >
                          {hz}Hz
                        </text>
                      </g>
                    );
                  })}

                  {/* Cardas Optimal Reference Overlay */}
                  <path
                    d={optimalDipPath}
                    fill="none"
                    stroke="var(--accent-emerald)"
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    strokeOpacity={0.85}
                  />

                  {/* Active SBIR Dip Area + Stroke */}
                  <path d={dipAreaPath} fill="url(#sbir-dip-fill)" />
                  <path
                    id="sbir-active-dip-path"
                    d={activeDipPath}
                    fill="none"
                    stroke="var(--accent-vermilion)"
                    strokeWidth={2.4}
                    strokeLinejoin="round"
                  />

                  {/* Primary Front-Wall Null Marker Pin */}
                  {analysis.frontNullHz >= DIP_MIN_HZ && analysis.frontNullHz <= DIP_MAX_HZ && (
                    <g>
                      <line
                        x1={frontNullX}
                        y1={DIP_PAD.top + 4}
                        x2={frontNullX}
                        y2={DIP_H - DIP_PAD.bottom}
                        stroke={frontWaveColor}
                        strokeWidth={1.3}
                        strokeDasharray="3 2"
                      />
                      <text
                        x={Math.min(DIP_W - DIP_PAD.right - 26, Math.max(DIP_PAD.left + 26, frontNullX))}
                        y={DIP_PAD.top + 14}
                        textAnchor="middle"
                        fill={frontWaveColor}
                        fontSize="8.5"
                        fontFamily="var(--font-mono)"
                        fontWeight="700"
                      >
                        F {analysis.frontNullHz.toFixed(0)}Hz
                      </text>
                    </g>
                  )}

                  {/* Primary Side-Wall Null Marker Pin */}
                  {analysis.sideNullHz >= DIP_MIN_HZ && analysis.sideNullHz <= DIP_MAX_HZ && (
                    <g>
                      <line
                        x1={sideNullX}
                        y1={DIP_PAD.top + 18}
                        x2={sideNullX}
                        y2={DIP_H - DIP_PAD.bottom}
                        stroke={sideWaveColor}
                        strokeWidth={1.3}
                        strokeDasharray="3 2"
                      />
                      <text
                        x={Math.min(DIP_W - DIP_PAD.right - 26, Math.max(DIP_PAD.left + 26, sideNullX))}
                        y={DIP_PAD.top + 28}
                        textAnchor="middle"
                        fill={sideWaveColor}
                        fontSize="8.5"
                        fontFamily="var(--font-mono)"
                        fontWeight="700"
                      >
                        S {analysis.sideNullHz.toFixed(0)}Hz
                      </text>
                    </g>
                  )}
                </svg>
              </div>
            </div>
          </div>

          {/* RIGHT 5 COLS: Precision Placement Sliders & Cardas Target Coordinates Blueprint */}
          <div className="space-y-5 lg:col-span-5">
            {/* 01 / Listening Room Envelope */}
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-brass)] uppercase">
                  {isVi ? '01 / KÍCH THƯỚC PHÒNG (M)' : '01 / ROOM ENVELOPE (METERS)'}
                </span>
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                  {(analysis.input.roomWidthM * analysis.input.roomLengthM).toFixed(1)} m²
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="sbir-room-width-slider"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {isVi ? 'Chiều Rộng Phòng (W)' : 'Room Width (W)'}
                    </label>
                    <span className="font-mono-tech text-xs font-semibold text-[var(--text-primary)]">
                      {analysis.input.roomWidthM.toFixed(1)} m
                    </span>
                  </div>
                  <input
                    id="sbir-room-width-slider"
                    type="range"
                    min={PLACEMENT_LIMITS.roomWidthM.min}
                    max={PLACEMENT_LIMITS.roomWidthM.max}
                    step={PLACEMENT_LIMITS.roomWidthM.step}
                    value={analysis.input.roomWidthM}
                    onChange={(e) => updateInput({ roomWidthM: Number(e.target.value) })}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
                  />
                  <div className="mt-1 flex justify-between font-mono-tech text-[9px] text-[var(--text-muted)]">
                    <span>3.5m</span>
                    <span>7.5m</span>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="sbir-room-length-slider"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {isVi ? 'Chiều Dài Phòng (L)' : 'Room Length (L)'}
                    </label>
                    <span className="font-mono-tech text-xs font-semibold text-[var(--text-primary)]">
                      {analysis.input.roomLengthM.toFixed(1)} m
                    </span>
                  </div>
                  <input
                    id="sbir-room-length-slider"
                    type="range"
                    min={PLACEMENT_LIMITS.roomLengthM.min}
                    max={PLACEMENT_LIMITS.roomLengthM.max}
                    step={PLACEMENT_LIMITS.roomLengthM.step}
                    value={analysis.input.roomLengthM}
                    onChange={(e) => updateInput({ roomLengthM: Number(e.target.value) })}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
                  />
                  <div className="mt-1 flex justify-between font-mono-tech text-[9px] text-[var(--text-muted)]">
                    <span>4.0m</span>
                    <span>9.0m</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 02 / Speaker Distances & Toe-In */}
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-brass)] uppercase">
                  {isVi ? '02 / KHOẢNG CÁCH TƯỜNG & GÓC TOE-IN' : '02 / BOUNDARY DISTANCES & TOE-IN'}
                </span>
                <Sliders className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="sbir-front-dist-slider"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {isVi ? 'Khoảng Cách Tường Trước (d_front)' : 'Front-Wall Distance (d_front)'}
                    </label>
                    <span className="font-mono-tech text-xs font-semibold text-[var(--text-primary)]">
                      {analysis.input.frontWallDistanceM.toFixed(2)} m
                    </span>
                  </div>
                  <input
                    id="sbir-front-dist-slider"
                    type="range"
                    min={bounds.minFrontM}
                    max={bounds.maxFrontM}
                    step={0.02}
                    value={analysis.input.frontWallDistanceM}
                    onChange={(e) => updateInput({ frontWallDistanceM: Number(e.target.value) })}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="sbir-side-dist-slider"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {isVi ? 'Khoảng Cách Tường Bên (d_side)' : 'Side-Wall Distance (d_side)'}
                    </label>
                    <span className="font-mono-tech text-xs font-semibold text-[var(--text-primary)]">
                      {analysis.input.sideWallDistanceM.toFixed(2)} m
                    </span>
                  </div>
                  <input
                    id="sbir-side-dist-slider"
                    type="range"
                    min={bounds.minSideM}
                    max={bounds.maxSideM}
                    step={0.02}
                    value={analysis.input.sideWallDistanceM}
                    onChange={(e) => updateInput({ sideWallDistanceM: Number(e.target.value) })}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="sbir-toe-in-slider"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {isVi ? 'Góc Xoay Loa Vào Trong (Toe-In)' : 'Speaker Toe-In Angle'}
                    </label>
                    <span className="font-mono-tech text-xs font-semibold text-[var(--text-primary)]">
                      {analysis.input.toeInDeg}°
                    </span>
                  </div>
                  <input
                    id="sbir-toe-in-slider"
                    type="range"
                    min={PLACEMENT_LIMITS.toeInDeg.min}
                    max={PLACEMENT_LIMITS.toeInDeg.max}
                    step={1}
                    value={analysis.input.toeInDeg}
                    onChange={(e) => updateInput({ toeInDeg: Number(e.target.value) })}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-brass)]"
                  />
                  <div className="mt-1 flex justify-between font-mono-tech text-[9px] text-[var(--text-muted)]">
                    <span>0° Parallel</span>
                    <span>35° Convergent</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 03 / Listener Sweet-Spot Geometry */}
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-brass)] uppercase">
                  {isVi ? '03 / VỊ TRÍ ĐIỂM NGỌT NGƯỜI NGHE' : '03 / LISTENER SWEET-SPOT'}
                </span>
                <button
                  type="button"
                  id="sbir-center-listener-btn"
                  onClick={handleCenterListener}
                  className="inline-flex items-center gap-1 rounded-full border border-hairline px-2.5 py-0.5 font-mono-tech text-[9px] font-semibold tracking-[0.12em] text-[var(--text-secondary)] uppercase transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)]"
                >
                  <Crosshair className="h-2.5 w-2.5 text-[var(--accent-emerald)]" />
                  <span>{isVi ? 'Căn Giữa 0.00m' : 'Center 0.00m'}</span>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="sbir-listener-depth-slider"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {isVi ? 'Khoảng Cách Từ Tường Trước' : 'Distance From Front Wall'}
                    </label>
                    <span className="font-mono-tech text-xs font-semibold text-[var(--text-primary)]">
                      {analysis.input.listenerDistanceFromFrontM.toFixed(2)} m
                    </span>
                  </div>
                  <input
                    id="sbir-listener-depth-slider"
                    type="range"
                    min={bounds.minListenerY}
                    max={bounds.maxListenerY}
                    step={0.02}
                    value={analysis.input.listenerDistanceFromFrontM}
                    onChange={(e) =>
                      updateInput({ listenerDistanceFromFrontM: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="sbir-listener-offset-slider"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {isVi ? 'Độ Lệch Trục Ngang (ITD)' : 'Lateral Offset (ITD)'}
                    </label>
                    <span className="font-mono-tech text-xs font-semibold text-[var(--text-primary)]">
                      {analysis.input.listenerLateralOffsetM > 0 ? '+' : ''}
                      {analysis.input.listenerLateralOffsetM.toFixed(2)} m
                    </span>
                  </div>
                  <input
                    id="sbir-listener-offset-slider"
                    type="range"
                    min={-bounds.maxLateralOffsetM}
                    max={bounds.maxLateralOffsetM}
                    step={0.02}
                    value={analysis.input.listenerLateralOffsetM}
                    onChange={(e) =>
                      updateInput({ listenerLateralOffsetM: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-brass)]"
                  />
                </div>
              </div>
            </div>

            {/* 04 / Cardas Golden-Ratio Target Blueprint (cm) */}
            <div className="surface-card rounded-2xl border border-hairline p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] text-[var(--accent-emerald)] uppercase">
                  {isVi
                    ? '04 / TỌA ĐỘ MỤC TIÊU CARDAS (CM)'
                    : '04 / OPTIMAL CARDAS COORDINATES (CM)'}
                </span>
                <button
                  type="button"
                  id="sbir-export-json-btn"
                  onClick={handleExportPlacementJson}
                  className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-3 py-1 font-mono-tech text-[9px] font-semibold tracking-[0.12em] text-[var(--text-secondary)] uppercase transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)]"
                >
                  {jsonExported ? (
                    <Check className="h-3 w-3 text-[var(--accent-emerald)]" />
                  ) : (
                    <Download className="h-3 w-3" />
                  )}
                  <span>{jsonExported ? 'Saved' : 'CAD (.JSON)'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 font-mono-tech text-[11px]">
                <div className="rounded-xl border border-hairline bg-[var(--bg-secondary)]/55 p-3">
                  <div className="text-[9px] text-[var(--text-muted)] uppercase">
                    d_front / d_side
                  </div>
                  <div className="mt-1 font-bold text-[var(--text-primary)]">
                    {analysis.optimalPlacement.frontWallDistanceCm.toFixed(0)} /{' '}
                    {analysis.optimalPlacement.sideWallDistanceCm.toFixed(0)} cm
                  </div>
                </div>
                <div className="rounded-xl border border-hairline bg-[var(--bg-secondary)]/55 p-3">
                  <div className="text-[9px] text-[var(--text-muted)] uppercase">
                    TARGET NULLS
                  </div>
                  <div className="mt-1 font-bold text-[var(--accent-emerald)]">
                    {analysis.optimalPlacement.projectedFrontNullHz.toFixed(0)} /{' '}
                    {analysis.optimalPlacement.projectedSideNullHz.toFixed(0)} Hz
                  </div>
                </div>
                <div className="rounded-xl border border-hairline bg-[var(--bg-secondary)]/55 p-3">
                  <div className="text-[9px] text-[var(--text-muted)] uppercase">
                    LISTENER (X, Y)
                  </div>
                  <div className="mt-1 font-bold text-[var(--text-primary)]">
                    ({analysis.optimalPlacement.listenerCm.xCm.toFixed(0)},{' '}
                    {analysis.optimalPlacement.listenerCm.yCm.toFixed(0)}) cm
                  </div>
                </div>
                <div className="rounded-xl border border-hairline bg-[var(--bg-secondary)]/55 p-3">
                  <div className="text-[9px] text-[var(--text-muted)] uppercase">
                    TOE-IN / SCORE
                  </div>
                  <div className="mt-1 font-bold text-[var(--accent-brass)]">
                    {analysis.optimalPlacement.recommendedToeInDeg}° •{' '}
                    {analysis.optimalPlacement.projectedCardasScore}/100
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

export default SpeakerPlacementLab;
