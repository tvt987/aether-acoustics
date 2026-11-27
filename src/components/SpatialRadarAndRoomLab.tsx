import React, { useRef, useState } from 'react';
import {
  Crosshair,
  Headphones,
  Layers,
  Radar,
  ShieldCheck,
  Sliders,
  Sparkles,
  Waves
} from 'lucide-react';
import type { Locale } from '../i18n/copy';
import type { ListenerPosition } from '../engines/acoustics';
import {
  DEFAULT_ROOM_DIMENSIONS,
  ROOM_DIMENSION_LIMITS,
  SPEAKER_SEPARATION_LIMITS,
  SPEAKER_TOE_IN_LIMITS,
  SURFACE_MATERIAL_LIST,
  type RoomAcousticSimulation,
  type RoomDimensionsM,
  type SpatialRadarMetrics,
  type SurfaceMaterialId
} from '../engines/spatialAcoustics';
import { formatPrice, type CurrencyCode } from '../engines/commerce';

interface SpatialRadarAndRoomLabProps {
  locale: Locale;
  currency: CurrencyCode;
  theme: 'obsidian' | 'alabaster';
  listenerPos: ListenerPosition;
  onListenerPosChange: (pos: ListenerPosition) => void;
  speakerToeInDeg: number;
  onSpeakerToeInChange: (deg: number) => void;
  speakerSeparationM: number;
  onSpeakerSeparationChange: (sepM: number) => void;
  hrtfEnabled: boolean;
  onHrtfToggle: () => void;
  audioPlaying: boolean;
  roomDimensions: RoomDimensionsM;
  onRoomDimensionsChange: (dim: RoomDimensionsM) => void;
  surfaceMaterialId: SurfaceMaterialId;
  onSurfaceMaterialChange: (id: SurfaceMaterialId) => void;
  radarMetrics: SpatialRadarMetrics;
  roomSim: RoomAcousticSimulation;
  onDetentClick: (pitch?: number) => void;
}

const RADAR_VIEW_W = 640;
const RADAR_VIEW_H = 420;
const RADAR_PAD = 42;

export const SpatialRadarAndRoomLab: React.FC<SpatialRadarAndRoomLabProps> = ({
  locale,
  currency,
  theme,
  onListenerPosChange,
  speakerToeInDeg,
  onSpeakerToeInChange,
  speakerSeparationM,
  onSpeakerSeparationChange,
  hrtfEnabled,
  onHrtfToggle,
  audioPlaying,
  roomDimensions,
  onRoomDimensionsChange,
  surfaceMaterialId,
  onSurfaceMaterialChange,
  radarMetrics,
  roomSim,
  onDetentClick
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const isLight = theme === 'alabaster';
  const isVi = locale === 'vi';

  // Fit room aspect ratio cleanly inside the SVG viewport
  const maxInnerW = RADAR_VIEW_W - RADAR_PAD * 2;
  const maxInnerH = RADAR_VIEW_H - RADAR_PAD * 2;
  const aspect = roomDimensions.width / Math.max(1, roomDimensions.length);
  let roomPxW = maxInnerW;
  let roomPxH = roomPxW / aspect;
  if (roomPxH > maxInnerH) {
    roomPxH = maxInnerH;
    roomPxW = roomPxH * aspect;
  }
  const roomX = (RADAR_VIEW_W - roomPxW) / 2;
  const roomY = (RADAR_VIEW_H - roomPxH) / 2;

  const toSvg = (nx: number, ny: number) => ({
    x: roomX + nx * roomPxW,
    y: roomY + ny * roomPxH
  });

  const leftSpk = toSvg(radarMetrics.leftSpeakerNorm.x, radarMetrics.leftSpeakerNorm.y);
  const rightSpk = toSvg(radarMetrics.rightSpeakerNorm.x, radarMetrics.rightSpeakerNorm.y);
  const headPt = toSvg(radarMetrics.listenerNorm.x, radarMetrics.listenerNorm.y);

  // Sweet-spot geometric apex (equilateral ideal Y)
  const idealDepthNorm = Math.min(
    0.82,
    Math.max(
      0.34,
      radarMetrics.leftSpeakerNorm.y +
        (radarMetrics.effectiveSeparationM * 0.866) / Math.max(1, roomDimensions.length)
    )
  );
  const sweetPt = toSvg(0.5, idealDepthNorm);

  // Speaker beam cones rotated by speakerToeInDeg (0 deg = straight down +Y, positive = angled inward)
  const beamLen = Math.min(roomPxH * 0.78, 250);
  const halfSpreadRad = (20 * Math.PI) / 180;
  const toeRad = (speakerToeInDeg * Math.PI) / 180;

  const buildBeamPolygon = (origin: { x: number; y: number }, side: 'left' | 'right') => {
    // Base axis points straight down (+Y => angle = PI/2 in SVG coordinates)
    // Left speaker toes inward toward +X (smaller angle: PI/2 - toeRad)
    // Right speaker toes inward toward -X (larger angle: PI/2 + toeRad)
    const axisAngle = side === 'left' ? Math.PI / 2 - toeRad : Math.PI / 2 + toeRad;
    const a1 = axisAngle - halfSpreadRad;
    const a2 = axisAngle + halfSpreadRad;
    const p1 = { x: origin.x + Math.cos(a1) * beamLen, y: origin.y + Math.sin(a1) * beamLen };
    const p2 = { x: origin.x + Math.cos(a2) * beamLen, y: origin.y + Math.sin(a2) * beamLen };
    const axisEnd = {
      x: origin.x + Math.cos(axisAngle) * beamLen * 0.96,
      y: origin.y + Math.sin(axisAngle) * beamLen * 0.96
    };
    return {
      poly: `${origin.x.toFixed(1)},${origin.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`,
      axisEnd
    };
  };

  const leftBeam = buildBeamPolygon(leftSpk, 'left');
  const rightBeam = buildBeamPolygon(rightSpk, 'right');

  // Beam focal crossing point along X = roomCenter
  const tanToe = Math.tan(Math.max(0.03, toeRad));
  const focalY =
    speakerToeInDeg > 1
      ? Math.min(roomY + roomPxH - 18, leftSpk.y + (roomX + roomPxW * 0.5 - leftSpk.x) / tanToe)
      : sweetPt.y;

  const updateFromClient = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const viewX = ((clientX - rect.left) / Math.max(1, rect.width)) * RADAR_VIEW_W;
    const viewY = ((clientY - rect.top) / Math.max(1, rect.height)) * RADAR_VIEW_H;
    const nx = Math.max(0.1, Math.min(0.9, (viewX - roomX) / Math.max(1, roomPxW)));
    const ny = Math.max(0.24, Math.min(0.9, (viewY - roomY) / Math.max(1, roomPxH)));
    onListenerPosChange({ x: Math.round(nx * 1000) / 1000, y: Math.round(ny * 1000) / 1000 });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    draggingRef.current = true;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events
    }
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    draggingRef.current = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleAutoAlign = () => {
    onDetentClick(1.18);
    onListenerPosChange({ x: 0.5, y: Math.round(idealDepthNorm * 1000) / 1000 });
    const optimalToe = Math.min(25, Math.max(0, Math.round(radarMetrics.idealToeInDeg * 0.72)));
    onSpeakerToeInChange(optimalToe);
  };

  const itdDisplay =
    Math.abs(radarMetrics.itdUs) < 10
      ? '0 µs'
      : radarMetrics.itdUs < 0
        ? `-${Math.abs(radarMetrics.itdUs)} µs (L)`
        : `+${radarMetrics.itdUs} µs (R)`;

  const headColor = radarMetrics.sweetSpotLocked ? '#38a87c' : '#e04e2b';
  const maxRt60Bar = 2.6;

  return (
    <div
      id="spatial-radar-studio"
      className="mt-8 rounded-2xl border border-hairline bg-[var(--bg-card)] p-5 shadow-[var(--shadow-ambient)] sm:p-6"
    >
      {/* Top Studio Header Bar */}
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-hairline pb-5 lg:flex-row lg:items-end">
        <div>
          <div className="mb-1.5 flex items-center gap-2.5">
            <Radar className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
            <span className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
              {isVi
                ? 'RADAR TRƯỜNG ÂM BINAURAL HRTF 3D & VẬT LÝ PHÒNG EYRING-SABINE'
                : 'BINAURAL 3D HRTF SOUNDSTAGE RADAR & SABINE / EYRING ROOM PHYSICS'}
            </span>
          </div>
          <h3 className="font-display text-2xl font-bold tracking-[-0.015em] sm:text-3xl">
            {isVi ? 'Radar Điểm Ngọt & Mô Phỏng Vật Liệu Phòng Nghe' : 'Binaural Sweet-Spot Radar & Room Material Simulator'}
          </h3>
          <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            {isVi
              ? 'Kéo hoặc chạm vị trí ghế nghe, điều chỉnh góc xoay loa Toe-In (0°–25°) và khoảng cách hai loa (1.8m–4.5m) để tính ITD (µs), độ ổn định Phantom Center và điều hướng Web Audio PannerNode HRTF trực tiếp.'
              : 'Click or drag the listener seat, dial speaker toe-in (0°–25°) and separation (1.8m–4.5m) to compute microsecond ITD, phantom center stability, multi-band RT60 decay, axial standing waves, and drive real Web Audio HRTF PannerNode spatialization.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            id="hrtf-toggle-btn"
            onClick={() => {
              onDetentClick(hrtfEnabled ? 0.94 : 1.15);
              onHrtfToggle();
            }}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.14em] uppercase transition-all ${
              hrtfEnabled
                ? 'border-[var(--accent-brass)] bg-[var(--accent-brass)]/15 text-[var(--accent-brass)]'
                : 'border-hairline text-[var(--text-muted)] hover:border-hairline-strong'
            }`}
          >
            <Headphones className="h-3.5 w-3.5" />
            <span>
              {hrtfEnabled
                ? isVi
                  ? 'HRTF 3D ĐANG BẬT'
                  : 'HRTF 3D PANNER ON'
                : isVi
                  ? 'STEREO CƠ BẢN'
                  : 'STEREO PANNER'}
            </span>
            {audioPlaying && hrtfEnabled && (
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--accent-vermilion)]" />
            )}
          </button>

          <span
            id="room-sweetspot-badge"
            className={`font-mono-tech inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.15em] uppercase ${
              radarMetrics.sweetSpotLocked
                ? 'border-[var(--accent-emerald)]/50 bg-[var(--accent-emerald)]/12 text-[var(--accent-emerald)]'
                : 'border-[var(--accent-vermilion)]/50 bg-[var(--accent-vermilion)]/12 text-[var(--accent-vermilion)]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                radarMetrics.sweetSpotLocked
                  ? 'bg-[var(--accent-emerald)]'
                  : 'bg-[var(--accent-vermilion)]'
              }`}
            />
            <span>
              {radarMetrics.sweetSpotLocked
                ? isVi
                  ? 'KHÓA ĐIỂM NGỌT'
                  : 'SWEET SPOT LOCKED'
                : isVi
                  ? 'LỆCH TRỤC NGHE'
                  : 'OFF-AXIS IMAGING'}
            </span>
          </span>

          <button
            type="button"
            id="room-snap-sweetspot-btn"
            onClick={handleAutoAlign}
            className="inline-flex items-center gap-1.5 rounded-full border border-hairline-strong px-3.5 py-1.5 font-mono-tech text-[10px] font-medium tracking-[0.14em] uppercase transition-colors hover:bg-[var(--surface-inverse)] hover:text-[var(--text-inverse)]"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>{isVi ? 'Căn Chuẩn Điểm Ngọt' : 'Auto-Align Sweet Spot'}</span>
          </button>
        </div>
      </div>

      {/* Main 12-Col Architectural Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* =================================================================== */}
        {/* LEFT (7 COLS): BINAURAL 3D SPATIAL SOUNDSTAGE RADAR & TOE-IN RIG    */}
        {/* =================================================================== */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          <div className="surface-stage overflow-hidden rounded-2xl border border-hairline">
            {/* Radar Sub-Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-[var(--bg-glass)] px-4 py-2.5 font-mono-tech text-[9px] tracking-[0.16em] text-[var(--text-secondary)] uppercase backdrop-blur-md">
              <span>
                {isVi
                  ? 'CHẠM HOẶC KÉO VỊ TRÍ GHẾ NGHE TRÊN RADAR'
                  : 'CLICK OR DRAG LISTENER SEAT TO STEER 3D HRTF SOUNDSTAGE'}
              </span>
              <span className="text-[var(--accent-brass)]">
                HRTF ({radarMetrics.hrtfSourcePos.x.toFixed(2)}, {radarMetrics.hrtfSourcePos.y.toFixed(2)},{' '}
                {radarMetrics.hrtfSourcePos.z.toFixed(2)})
              </span>
            </div>

            {/* Interactive SVG Binaural Soundstage Radar */}
            <div className="relative w-full">
              <svg
                ref={svgRef}
                id="binaural-radar-svg"
                viewBox={`0 0 ${RADAR_VIEW_W} ${RADAR_VIEW_H}`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                role="application"
                aria-label="Interactive Binaural 3D Spatial Soundstage Radar"
                className={`block h-auto w-full touch-none select-none ${
                  isDragging ? 'cursor-grabbing' : 'cursor-crosshair'
                }`}
              >
                <defs>
                  <radialGradient id="aetherSweetGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#38a87c" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#38a87c" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="aetherFocalGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#c8a97e" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#c8a97e" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="aetherBeamGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#e04e2b" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#e04e2b" stopOpacity="0.02" />
                  </linearGradient>
                  <clipPath id="aetherRoomClip">
                    <rect x={roomX} y={roomY} width={roomPxW} height={roomPxH} rx="4" />
                  </clipPath>
                </defs>

                {/* Interior Acoustic Room Blueprint */}
                <g clipPath="url(#aetherRoomClip)">
                  {/* 1m Blueprint Grid */}
                  {Array.from({ length: Math.max(2, Math.floor(roomDimensions.width)) }).map((_, i) => {
                    const gx = roomX + ((i + 1) / roomDimensions.width) * roomPxW;
                    return (
                      <line
                        key={`vx-${i}`}
                        x1={gx}
                        y1={roomY}
                        x2={gx}
                        y2={roomY + roomPxH}
                        stroke={isLight ? 'rgba(18,19,22,0.07)' : 'rgba(244,242,237,0.06)'}
                        strokeWidth="1"
                      />
                    );
                  })}
                  {Array.from({ length: Math.max(2, Math.floor(roomDimensions.length)) }).map((_, i) => {
                    const gy = roomY + ((i + 1) / roomDimensions.length) * roomPxH;
                    return (
                      <line
                        key={`hy-${i}`}
                        x1={roomX}
                        y1={gy}
                        x2={roomX + roomPxW}
                        y2={gy}
                        stroke={isLight ? 'rgba(18,19,22,0.07)' : 'rgba(244,242,237,0.06)'}
                        strokeWidth="1"
                      />
                    );
                  })}

                  {/* Center Acoustic Symmetry Axis */}
                  <line
                    x1={roomX + roomPxW * 0.5}
                    y1={roomY}
                    x2={roomX + roomPxW * 0.5}
                    y2={roomY + roomPxH}
                    stroke={isLight ? 'rgba(18,19,22,0.16)' : 'rgba(244,242,237,0.14)'}
                    strokeDasharray="4 6"
                    strokeWidth="1"
                  />

                  {/* Concentric Acoustic Wavefront Rings from L & R Monoliths */}
                  {[48, 96, 150, 210].map((r) => (
                    <g key={`wave-${r}`}>
                      <circle
                        cx={leftSpk.x}
                        cy={leftSpk.y}
                        r={r}
                        fill="none"
                        stroke="#e04e2b"
                        strokeOpacity={audioPlaying ? 0.24 : 0.13}
                        strokeWidth="1"
                      />
                      <circle
                        cx={rightSpk.x}
                        cy={rightSpk.y}
                        r={r}
                        fill="none"
                        stroke="#e04e2b"
                        strokeOpacity={audioPlaying ? 0.24 : 0.13}
                        strokeWidth="1"
                      />
                    </g>
                  ))}

                  {/* Speaker Dispersion Cones (Live Rotated by Toe-In Angle) */}
                  <polygon points={leftBeam.poly} fill="url(#aetherBeamGrad)" />
                  <polygon points={rightBeam.poly} fill="url(#aetherBeamGrad)" />
                  <line
                    x1={leftSpk.x}
                    y1={leftSpk.y}
                    x2={leftBeam.axisEnd.x}
                    y2={leftBeam.axisEnd.y}
                    stroke="#e04e2b"
                    strokeOpacity="0.65"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />
                  <line
                    x1={rightSpk.x}
                    y1={rightSpk.y}
                    x2={rightBeam.axisEnd.x}
                    y2={rightBeam.axisEnd.y}
                    stroke="#e04e2b"
                    strokeOpacity="0.65"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />

                  {/* Phantom Center Beam Crossing Focus */}
                  <circle cx={roomX + roomPxW * 0.5} cy={focalY} r="36" fill="url(#aetherFocalGlow)" />
                  <circle
                    cx={roomX + roomPxW * 0.5}
                    cy={focalY}
                    r="5"
                    fill="none"
                    stroke="#c8a97e"
                    strokeWidth="1.2"
                  />

                  {/* Equilateral Sweet-Spot Reference Zone */}
                  <circle cx={sweetPt.x} cy={sweetPt.y} r="44" fill="url(#aetherSweetGlow)" />
                  <circle
                    cx={sweetPt.x}
                    cy={sweetPt.y}
                    r="22"
                    fill="none"
                    stroke="#38a87c"
                    strokeOpacity="0.5"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />

                  {/* Direct Arrival Vectors L -> Head <- R */}
                  <polyline
                    points={`${leftSpk.x},${leftSpk.y} ${headPt.x},${headPt.y} ${rightSpk.x},${rightSpk.y}`}
                    fill="none"
                    stroke={isLight ? 'rgba(18,19,22,0.4)' : 'rgba(244,242,237,0.4)'}
                    strokeWidth="1.35"
                    strokeDasharray="3 3"
                  />

                  {/* Distance Readouts */}
                  <text
                    x={(leftSpk.x + headPt.x) * 0.5 - 16}
                    y={(leftSpk.y + headPt.y) * 0.5}
                    textAnchor="middle"
                    fill={isLight ? '#121316' : '#f4f2ed'}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    opacity="0.82"
                  >
                    {radarMetrics.leftDistM.toFixed(2)}m
                  </text>
                  <text
                    x={(rightSpk.x + headPt.x) * 0.5 + 16}
                    y={(rightSpk.y + headPt.y) * 0.5}
                    textAnchor="middle"
                    fill={isLight ? '#121316' : '#f4f2ed'}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    opacity="0.82"
                  >
                    {radarMetrics.rightDistM.toFixed(2)}m
                  </text>

                  {/* Speaker Separation Dimension Bar */}
                  <line
                    x1={leftSpk.x}
                    y1={leftSpk.y - 20}
                    x2={rightSpk.x}
                    y2={rightSpk.y - 20}
                    stroke="#c8a97e"
                    strokeOpacity="0.7"
                    strokeWidth="1"
                  />
                  <text
                    x={(leftSpk.x + rightSpk.x) * 0.5}
                    y={leftSpk.y - 24}
                    textAnchor="middle"
                    fill="#c8a97e"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                  >
                    {radarMetrics.effectiveSeparationM.toFixed(1)}m · {speakerToeInDeg}° TOE-IN
                  </text>

                  {/* Left & Right AETHER ONE Monoliths (Rotated by Toe-In) */}
                  {[
                    { pt: leftSpk, tag: 'L', rot: -speakerToeInDeg },
                    { pt: rightSpk, tag: 'R', rot: speakerToeInDeg }
                  ].map(({ pt, tag, rot }) => (
                    <g key={tag} transform={`translate(${pt.x}, ${pt.y}) rotate(${rot})`}>
                      <rect
                        x="-12"
                        y="-10"
                        width="24"
                        height="20"
                        rx="6"
                        fill={isLight ? '#181a20' : '#0f1014'}
                        stroke="#c8a97e"
                        strokeWidth="1.8"
                      />
                      <circle cx="0" cy="4" r="4.5" fill="#e04e2b" />
                      <line x1="0" y1="10" x2="0" y2="17" stroke="#e04e2b" strokeWidth="1.6" />
                    </g>
                  ))}

                  {/* Interactive Draggable Binaural Listener Head */}
                  <g transform={`translate(${headPt.x}, ${headPt.y})`}>
                    <circle r="24" fill={headColor} fillOpacity="0.16" />
                    {/* Binaural ear capsules */}
                    <rect x="-15" y="-5" width="4" height="10" rx="1.5" fill={headColor} />
                    <rect x="11" y="-5" width="4" height="10" rx="1.5" fill={headColor} />
                    {/* Head dome */}
                    <circle
                      r="11.5"
                      fill={isLight ? '#ffffff' : '#14161c'}
                      stroke={headColor}
                      strokeWidth="2.4"
                    />
                    {/* Forward nose orientation */}
                    <polygon points="0,-16 -4.5,-10.5 4.5,-10.5" fill={headColor} />
                    <text
                      x="0"
                      y="25"
                      textAnchor="middle"
                      fill={isLight ? '#121316' : '#f4f2ed'}
                      fontSize="10"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {radarMetrics.imagingCoherencePct}%
                    </text>
                  </g>
                </g>

                {/* Architectural Room Wall Border Colored by Selected Surface Material */}
                <rect
                  x={roomX}
                  y={roomY}
                  width={roomPxW}
                  height={roomPxH}
                  rx="4"
                  fill="none"
                  stroke={roomSim.material.accentHex}
                  strokeWidth="2.4"
                />

                {/* Exterior Metric Dimension Labels */}
                <text
                  x={roomX + roomPxW * 0.5}
                  y={roomY - 10}
                  textAnchor="middle"
                  fill={isLight ? 'rgba(18,19,22,0.62)' : 'rgba(244,242,237,0.58)'}
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  WIDTH {roomDimensions.width.toFixed(1)} M
                </text>
                <text
                  x={roomX + roomPxW}
                  y={roomY + roomPxH + 18}
                  textAnchor="end"
                  fill={isLight ? 'rgba(18,19,22,0.62)' : 'rgba(244,242,237,0.58)'}
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  DEPTH {roomDimensions.length.toFixed(1)} M · H {roomDimensions.height.toFixed(1)} M
                </text>
                <text
                  x={roomX}
                  y={roomY + roomPxH + 18}
                  textAnchor="start"
                  fill={roomSim.material.accentHex}
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {(isVi ? roomSim.material.nameVi : roomSim.material.nameEn).toUpperCase()}
                </text>
              </svg>
            </div>
          </div>

          {/* Speaker Toe-In & Separation Geometry Controls */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/60 p-4">
              <div className="mb-2 flex items-center justify-between font-mono-tech text-[10px]">
                <span className="tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  {isVi ? 'Góc Xoay Loa (Toe-In)' : 'Speaker Toe-In Angle'}
                </span>
                <span id="radar-toein-value" className="font-semibold text-[var(--accent-vermilion)]">
                  {speakerToeInDeg}°
                </span>
              </div>
              <input
                id="speaker-toein-slider"
                type="range"
                min={SPEAKER_TOE_IN_LIMITS.min}
                max={SPEAKER_TOE_IN_LIMITS.max}
                step={SPEAKER_TOE_IN_LIMITS.step}
                value={speakerToeInDeg}
                aria-label="Speaker toe-in angle degrees"
                onChange={(e) => onSpeakerToeInChange(Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
              />
              <div className="mt-1.5 flex items-center justify-between font-mono-tech text-[9px] text-[var(--text-muted)]">
                <span>0° (Parallel)</span>
                <span className="text-[var(--accent-brass)]">
                  {isVi ? 'Tối ưu' : 'Ideal'}: ~{Math.round(radarMetrics.idealToeInDeg * 0.72)}°
                </span>
                <span>25°</span>
              </div>
            </div>

            <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/60 p-4">
              <div className="mb-2 flex items-center justify-between font-mono-tech text-[10px]">
                <span className="tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  {isVi ? 'Khoảng Cách Hai Loa' : 'Speaker Separation'}
                </span>
                <span id="radar-separation-value" className="font-semibold text-[var(--accent-brass)]">
                  {radarMetrics.effectiveSeparationM.toFixed(1)} m
                </span>
              </div>
              <input
                id="speaker-separation-slider"
                type="range"
                min={SPEAKER_SEPARATION_LIMITS.min}
                max={SPEAKER_SEPARATION_LIMITS.max}
                step={SPEAKER_SEPARATION_LIMITS.step}
                value={speakerSeparationM}
                aria-label="Speaker separation distance meters"
                onChange={(e) => onSpeakerSeparationChange(Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-brass)]"
              />
              <div className="mt-1.5 flex items-center justify-between font-mono-tech text-[9px] text-[var(--text-muted)]">
                <span>1.8 m</span>
                <span>
                  {isVi ? 'Tỷ lệ tam giác' : 'Triangle'}: {radarMetrics.triangleRatio.toFixed(2)}
                </span>
                <span>4.5 m</span>
              </div>
            </div>
          </div>

          {/* 4 Binaural Spatial Telemetry Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/60 p-3.5">
              <div className="font-mono-tech text-[9px] tracking-[0.16em] text-[var(--text-muted)] uppercase">
                {isVi ? 'ĐỒNG PHA ÂM HÌNH' : 'IMAGING COHERENCE'}
              </div>
              <div
                id="radar-coherence-value"
                className={`font-mono-tech mt-1 text-lg font-bold ${
                  radarMetrics.imagingCoherencePct >= 82
                    ? 'text-[var(--accent-emerald)]'
                    : 'text-[var(--accent-vermilion)]'
                }`}
              >
                {radarMetrics.imagingCoherencePct}%
              </div>
              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-emerald)] transition-all duration-150"
                  style={{ width: `${radarMetrics.imagingCoherencePct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/60 p-3.5">
              <div className="font-mono-tech text-[9px] tracking-[0.16em] text-[var(--text-muted)] uppercase">
                ITD (µs)
              </div>
              <div
                id="radar-itd-value"
                className="font-mono-tech mt-1 text-sm font-bold text-[var(--text-primary)] sm:text-base"
              >
                {itdDisplay}
              </div>
              <div className="mt-1 font-mono-tech text-[9px] text-[var(--text-muted)]">
                Δ {radarMetrics.pathDeltaM.toFixed(2)} m
              </div>
            </div>

            <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/60 p-3.5">
              <div className="font-mono-tech text-[9px] tracking-[0.16em] text-[var(--text-muted)] uppercase">
                {isVi ? 'PHANTOM CENTER' : 'PHANTOM CENTER'}
              </div>
              <div
                id="radar-phantom-value"
                className={`font-mono-tech mt-1 text-lg font-bold ${
                  radarMetrics.phantomCenterPct >= 82
                    ? 'text-[var(--accent-brass)]'
                    : 'text-[var(--accent-vermilion)]'
                }`}
              >
                {radarMetrics.phantomCenterPct}%
              </div>
              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-brass)] transition-all duration-150"
                  style={{ width: `${radarMetrics.phantomCenterPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/60 p-3.5">
              <div className="font-mono-tech text-[9px] tracking-[0.16em] text-[var(--text-muted)] uppercase">
                {isVi ? 'SAI SỐ TOE-IN' : 'TOE-IN DELTA'}
              </div>
              <div className="font-mono-tech mt-1 text-lg font-bold text-[var(--text-primary)]">
                ±{radarMetrics.toeInErrorDeg.toFixed(1)}°
              </div>
              <div className="mt-1 font-mono-tech text-[9px] text-[var(--text-muted)]">
                AZ {radarMetrics.azimuthDeg > 0 ? `+${radarMetrics.azimuthDeg}°` : `${radarMetrics.azimuthDeg}°`}
              </div>
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* RIGHT (5 COLS): ROOM DIMENSIONS + 5 MATERIALS + MULTI-BAND RT60     */}
        {/* =================================================================== */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          {/* Room Dimensions Controls (L x W x H) */}
          <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/55 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.16em] uppercase">
                  {isVi ? 'Kích Thước Phòng (D × R × C)' : 'Room Geometry (L × W × H)'}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono-tech text-[10px] text-[var(--accent-brass)]">
                <span id="room-volume-value">{roomSim.volumeM3.toFixed(1)} m³</span>
                <button
                  type="button"
                  onClick={() => {
                    onDetentClick(1.0);
                    onRoomDimensionsChange({ ...DEFAULT_ROOM_DIMENSIONS });
                  }}
                  className="rounded-full border border-hairline px-2 py-0.5 text-[9px] text-[var(--text-muted)] hover:border-hairline-strong hover:text-[var(--text-primary)]"
                >
                  {isVi ? 'Mặc định' : 'Reset'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  { key: 'length', labelEn: 'Length', labelVi: 'Dài', lim: ROOM_DIMENSION_LIMITS.length },
                  { key: 'width', labelEn: 'Width', labelVi: 'Rộng', lim: ROOM_DIMENSION_LIMITS.width },
                  { key: 'height', labelEn: 'Height', labelVi: 'Cao', lim: ROOM_DIMENSION_LIMITS.height }
                ] as const
              ).map(({ key, labelEn, labelVi, lim }) => (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between font-mono-tech text-[9px]">
                    <span className="text-[var(--text-muted)] uppercase">
                      {isVi ? labelVi : labelEn}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {roomDimensions[key].toFixed(1)}m
                    </span>
                  </div>
                  <input
                    id={`room-dim-${key}`}
                    type="range"
                    min={lim.min}
                    max={lim.max}
                    step={lim.step}
                    value={roomDimensions[key]}
                    aria-label={`Room ${labelEn} in meters`}
                    onChange={(e) =>
                      onRoomDimensionsChange({
                        ...roomDimensions,
                        [key]: Number(e.target.value)
                      })
                    }
                    className="h-1 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 5 Architectural Surface Materials */}
          <div>
            <div className="mb-2 flex items-center justify-between font-mono-tech text-[10px] tracking-[0.16em] text-[var(--text-muted)] uppercase">
              <span className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                {isVi ? 'Vật Liệu Bề Mặt Âm Học (5 Chuẩn)' : 'Acoustic Surface Material (5 Presets)'}
              </span>
              <span className="text-[var(--accent-brass)]">
                RT60 MID: <strong id="room-rt60-value">{roomSim.rt60MidSec.toFixed(2)}s</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {SURFACE_MATERIAL_LIST.map((mat, idx) => {
                const active = mat.id === surfaceMaterialId;
                const isLastOdd = idx === SURFACE_MATERIAL_LIST.length - 1 && SURFACE_MATERIAL_LIST.length % 2 === 1;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    data-surface-material={mat.id}
                    onClick={() => {
                      onDetentClick(1.06);
                      onSurfaceMaterialChange(mat.id);
                    }}
                    className={`rounded-xl border px-3 py-2 text-left transition-all ${
                      isLastOdd ? 'sm:col-span-2' : ''
                    } ${
                      active
                        ? 'border-[var(--accent-vermilion)] bg-[var(--bg-elevated)] shadow-sm'
                        : 'border-hairline hover:border-hairline-strong'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 truncate text-[11px] font-semibold">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: mat.accentHex }}
                        />
                        <span className="truncate">{isVi ? mat.nameVi : mat.nameEn}</span>
                      </span>
                      <span className="font-mono-tech shrink-0 text-[9px] text-[var(--text-muted)]">
                        α {mat.absorption['1kHz'].toFixed(2)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Multi-Band Sabine/Eyring RT60 Decay Chart (125Hz / 500Hz / 1kHz / 4kHz) */}
          <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/55 p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-mono-tech flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase">
                <Waves className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                {isVi ? 'RT60 Đa Dải (Eyring / Sabine)' : 'Multi-Band RT60 (Eyring / Sabine)'}
              </span>
              <span className="font-mono-tech text-[9px] text-[var(--accent-emerald)]">
                {isVi ? 'Chuẩn: 0.25–0.58s' : 'Target: 0.25–0.58s'}
              </span>
            </div>

            <div className="space-y-2">
              {roomSim.bands.map((b) => {
                const widthPct = Math.min(100, (b.eyringSec / maxRt60Bar) * 100);
                return (
                  <div key={b.band} data-rt60-band={b.band} className="flex items-center gap-2.5">
                    <span className="font-mono-tech w-11 text-[10px] font-semibold text-[var(--text-secondary)]">
                      {b.band}
                    </span>
                    <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                      {/* Target reference window indicator (0.25s..0.58s) */}
                      <div
                        className="absolute top-0 bottom-0 bg-[var(--accent-emerald)]/15"
                        style={{
                          left: `${(0.25 / maxRt60Bar) * 100}%`,
                          width: `${((0.58 - 0.25) / maxRt60Bar) * 100}%`
                        }}
                      />
                      <div
                        className={`relative h-full rounded-full transition-all duration-200 ${
                          b.inTargetZone
                            ? 'bg-[var(--accent-emerald)]'
                            : b.eyringSec > 0.9
                              ? 'bg-[var(--accent-vermilion)]'
                              : 'bg-[var(--accent-brass)]'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="font-mono-tech w-24 text-right text-[10px]">
                      <strong className="text-[var(--text-primary)]">{b.eyringSec.toFixed(2)}s</strong>
                      <span className="text-[var(--text-muted)]"> / {b.sabineSec.toFixed(2)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Room Axial Standing-Wave Modes (Hz) & Schroeder Crossover */}
          <div className="rounded-xl border border-hairline bg-[var(--bg-primary)]/55 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] uppercase">
                {isVi ? 'Sóng Đứng Trục Phòng (Axial Modes)' : 'Axial Standing-Wave Modes (Hz)'}
              </span>
              <span className="font-mono-tech text-[9px] text-[var(--accent-brass)]">
                Schroeder: {roomSim.schroederFreqHz} Hz
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {roomSim.axialModes.slice(0, 6).map((mode) => (
                <div
                  key={mode.label}
                  className="rounded-lg border border-hairline bg-[var(--bg-card)] px-2 py-1.5 text-center"
                >
                  <div className="font-mono-tech text-[9px] font-bold text-[var(--accent-vermilion)]">
                    {mode.label}
                  </div>
                  <div className="font-mono-tech text-[10px] text-[var(--text-primary)]">
                    {mode.freqHz.toFixed(0)}Hz
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recommended Acoustic Treatment Kit */}
          <div
            id="recommended-treatment-kit"
            className="rounded-xl border border-[var(--accent-brass)]/40 bg-[var(--bg-elevated)] p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono-tech flex items-center gap-1.5 text-[9px] tracking-[0.18em] text-[var(--accent-brass)] uppercase">
                  <Sparkles className="h-3 w-3" />
                  <span>
                    {isVi ? 'GÓI XỬ LÝ ÂM HỌC ĐỀ XUẤT' : 'RECOMMENDED ACOUSTIC TREATMENT KIT'}
                  </span>
                </div>
                <div className="font-display mt-0.5 text-sm font-bold text-[var(--text-primary)]">
                  {isVi ? roomSim.treatmentKit.nameVi : roomSim.treatmentKit.nameEn}
                </div>
              </div>
              <span className="font-mono-tech shrink-0 rounded-full border border-[var(--accent-emerald)]/40 bg-[var(--accent-emerald)]/12 px-2.5 py-0.5 text-[9px] font-semibold text-[var(--accent-emerald)]">
                → {roomSim.treatmentKit.predictedRt60MidSec.toFixed(2)}s
              </span>
            </div>

            <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {isVi ? roomSim.treatmentKit.summaryVi : roomSim.treatmentKit.summaryEn}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5 font-mono-tech text-[10px]">
              <div className="flex flex-wrap items-center gap-2 text-[var(--text-secondary)]">
                <span>
                  {roomSim.treatmentKit.bassTrapsCount}× {isVi ? 'Bẫy Trầm' : 'Bass Traps'}
                </span>
                <span>·</span>
                <span>
                  {roomSim.treatmentKit.walnutSlatPanelsCount}× {isVi ? 'Nan Óc Chó' : 'Walnut Slats'}
                </span>
                <span>·</span>
                <span>
                  {roomSim.treatmentKit.broadbandCloudsCount}× {isVi ? 'Mây Trần' : 'Clouds'}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-brass)]">
                <ShieldCheck className="h-3 w-3" />
                {formatPrice(roomSim.treatmentKit.estimatedPriceUsd, currency)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
