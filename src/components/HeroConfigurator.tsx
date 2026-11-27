import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Box,
  Check,
  Compass,
  Download,
  Layers,
  Move3d,
  Plus,
  QrCode,
  ShieldCheck,
  Sliders,
  Sparkles,
  SunMedium
} from 'lucide-react';
import {
  FINISH_LIST,
  FINISH_OPTIONS,
  STAND_OPTIONS,
  type FinishId,
  type StandId
} from '../data/catalog';
import type { CopyBundle, Locale } from '../i18n/copy';
import {
  buildBespokeLineId,
  calculateBespokePrice,
  MAX_ENGRAVING_LENGTH,
  sanitizeEngraving
} from '../engines/configurator';
import { FREE_COURIER_THRESHOLD, type CartItem } from '../engines/cart';
import {
  formatPrice,
  formatPriceDelta,
  type CurrencyCode
} from '../engines/commerce';
import { getSharedAudioEngine } from '../engines/audioEngine';
import type { CameraPresetId, StudioLightingMoodId } from '../types/studio';

const AetherStage3D = lazy(() => import('./AetherStage3D'));

interface HeroConfiguratorProps {
  copy: CopyBundle['hero'];
  locale: Locale;
  theme: 'obsidian' | 'alabaster';
  currency: CurrencyCode;
  finishId: FinishId;
  onFinishChange: (f: FinishId) => void;
  standId: StandId;
  onStandChange: (s: StandId) => void;
  engraving: string;
  onEngravingChange: (text: string) => void;
  lightingMood: StudioLightingMoodId;
  onLightingMoodChange: (mood: StudioLightingMoodId) => void;
  onAddBespoke: (item: Omit<CartItem, 'quantity'>) => void;
  onReserveVietQr: (item: Omit<CartItem, 'quantity'>) => void;
  onExportSpecSheet: () => void;
  onDetentClick: (pitch?: number) => void;
}

const STAGE_MOOD_BACKGROUNDS: Record<StudioLightingMoodId, React.CSSProperties> = {
  obsidian: {
    background:
      'radial-gradient(circle at 50% 42%, #282d3a 0%, #151821 52%, #0c0d12 100%)'
  },
  daylight: {
    background:
      'radial-gradient(circle at 50% 38%, #ffffff 0%, #f1ede4 56%, #dfd9cc 100%)'
  },
  amber: {
    background:
      'radial-gradient(circle at 50% 44%, #3d2417 0%, #1f140f 55%, #0e0a09 100%)'
  },
  blueprint: {
    backgroundColor: '#091526',
    backgroundImage:
      'radial-gradient(circle at 50% 44%, rgba(56,189,248,0.22) 0%, rgba(14,32,58,0.75) 56%, rgba(7,16,30,0.98) 100%), linear-gradient(rgba(56,189,248,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.09) 1px, transparent 1px)',
    backgroundSize: '100% 100%, 28px 28px, 28px 28px'
  }
};

export const HeroConfigurator: React.FC<HeroConfiguratorProps> = ({
  copy,
  locale,
  theme,
  currency,
  finishId,
  onFinishChange,
  standId,
  onStandChange,
  engraving,
  onEngravingChange,
  lightingMood,
  onLightingMoodChange,
  onAddBespoke,
  onReserveVietQr,
  onExportSpecSheet,
  onDetentClick
}) => {
  const [exploded, setExploded] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [justAdded, setJustAdded] = useState(false);
  const [justExported, setJustExported] = useState(false);
  const [audioLive, setAudioLive] = useState(() => getSharedAudioEngine().getIsPlaying());

  useEffect(() => {
    const engine = getSharedAudioEngine();
    setAudioLive(engine.getIsPlaying());
    return engine.subscribe((playing) => setAudioLive(playing));
  }, []);

  const selectedFinish = FINISH_OPTIONS[finishId];
  const priceBreakdown = useMemo(
    () => calculateBespokePrice({ finishId, standId, engraving }),
    [finishId, standId, engraving]
  );

  // Core Cutaway opens a sleek partial cutaway so internal copper coils & planar stator show crisply
  const effectiveExplodeFactor = exploded ? 1 : cameraPreset === 'core' ? 0.42 : 0;

  const handlePreset = (preset: Exclude<CameraPresetId, 'exploded'>) => {
    onDetentClick(1.1);
    setCameraPreset(preset);
    if (preset === 'hero' || preset === 'pedestal' || preset === 'crown') {
      setExploded(false);
    }
  };

  const handleToggleExploded = () => {
    onDetentClick(exploded ? 0.92 : 1.16);
    const next = !exploded;
    setExploded(next);
    setCameraPreset(next ? 'exploded' : 'hero');
  };

  const handleToggleAudioPulse = async () => {
    onDetentClick(audioLive ? 0.92 : 1.2);
    const engine = getSharedAudioEngine();
    if (audioLive) {
      engine.stop();
    } else {
      await engine.start();
    }
  };

  const handleAddToBag = () => {
    onDetentClick(1.25);
    const cleanEngraving = sanitizeEngraving(engraving).trim();
    const lineId = buildBespokeLineId({ finishId, standId, engraving: cleanEngraving });

    onAddBespoke({
      lineId,
      productId: 'aether-one',
      code: 'AETH-01',
      name: 'AETHER ONE',
      finishId,
      standId,
      engraving: cleanEngraving || undefined,
      unitPrice: priceBreakdown.totalPrice
    });

    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  const handleReserveVietQr = () => {
    onDetentClick(1.28);
    const cleanEngraving = sanitizeEngraving(engraving).trim();
    const lineId = buildBespokeLineId({ finishId, standId, engraving: cleanEngraving });

    onReserveVietQr({
      lineId,
      productId: 'aether-one',
      code: 'AETH-01',
      name: 'AETHER ONE',
      finishId,
      standId,
      engraving: cleanEngraving || undefined,
      unitPrice: priceBreakdown.totalPrice
    });
  };

  const handleExportClick = () => {
    onDetentClick(1.14);
    onExportSpecSheet();
    setJustExported(true);
    window.setTimeout(() => setJustExported(false), 1800);
  };

  const plateDisplay = engraving.trim() || copy.engravingPlaceholder;
  const finishSvg = selectedFinish.svg;
  const isDaylightStage = lightingMood === 'daylight';

  const lightingOptions: { id: StudioLightingMoodId; label: string; dot: string }[] = [
    { id: 'obsidian', label: copy.lightingMoods.obsidian, dot: '#282d3a' },
    { id: 'daylight', label: copy.lightingMoods.daylight, dot: '#f5f2eb' },
    { id: 'amber', label: copy.lightingMoods.amber, dot: '#f59e0b' },
    { id: 'blueprint', label: copy.lightingMoods.blueprint, dot: '#38bdf8' }
  ];

  const cameraOptions: { id: Exclude<CameraPresetId, 'exploded'>; label: string }[] = [
    { id: 'hero', label: copy.presets.hero },
    { id: 'crown', label: copy.presets.crown },
    { id: 'core', label: copy.presets.core },
    { id: 'pedestal', label: copy.presets.pedestal }
  ];

  return (
    <section
      id="studio"
      className="relative overflow-hidden border-b border-hairline pt-20 pb-14 sm:pt-24 sm:pb-20"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        {/* Top Editorial Masthead Row */}
        <div className="mb-7 grid grid-cols-1 items-end gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-2.5 flex items-center gap-3">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-vermilion)]" />
              <span className="font-mono-tech text-[11px] tracking-[0.22em] text-[var(--text-muted)] uppercase">
                {copy.eyebrow}
              </span>
            </div>
            <h1 className="font-display text-5xl leading-[0.94] font-bold tracking-[-0.03em] sm:text-6xl xl:text-[68px]">
              <span>{copy.titleLine1} </span>
              <span className="font-editorial font-normal italic text-[var(--accent-brass)]">
                {copy.titleItalic}
              </span>
            </h1>
          </div>

          <div className="lg:col-span-5 lg:pb-1">
            <p className="max-w-lg text-sm leading-relaxed text-[var(--text-secondary)]">
              {copy.subtitle}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3.5 font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
              <span>24 HZ — 38 KHZ</span>
              <span className="h-3 w-px bg-[var(--border-strong)]" />
              <span>0.0018% THD+N GaN</span>
              <span className="h-3 w-px bg-[var(--border-strong)]" />
              <span>HRTF 3D DSP V5.0</span>
            </div>
          </div>
        </div>

        {/* Flagship 3D PBR Stage + Bespoke Studio Configurator Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* LEFT: Real-Time Three.js 3D Product Stage */}
          <div
            className="relative flex min-h-[520px] flex-col justify-between overflow-hidden rounded-2xl border border-hairline shadow-[var(--shadow-ambient)] transition-all duration-500 sm:min-h-[620px] lg:col-span-7"
            style={STAGE_MOOD_BACKGROUNDS[lightingMood]}
          >
            {/* Top-left telemetry & top-right engineering + audio reactive toggles */}
            <div className="pointer-events-none relative z-10 flex flex-wrap items-start justify-between gap-2 p-3.5 sm:p-5">
              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                <div
                  className={`hidden items-center gap-2 rounded-full border px-3 py-1.5 backdrop-blur-md sm:flex ${
                    isDaylightStage
                      ? 'border-black/15 bg-white/75 text-[#121316]'
                      : 'border-white/15 bg-black/50 text-[#f4f2ed]'
                  }`}
                >
                  <Move3d className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                  <span className="font-mono-tech text-[10px] tracking-[0.14em] uppercase">
                    {copy.interactiveHint}
                  </span>
                </div>

                {/* Live Audio-Reactive 3D Ripple Trigger */}
                <button
                  type="button"
                  id="hero-audio-pulse-btn"
                  onClick={handleToggleAudioPulse}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono-tech text-[9px] font-semibold tracking-[0.12em] uppercase backdrop-blur-md transition-all sm:px-3 sm:text-[10px] sm:tracking-[0.14em] ${
                    audioLive
                      ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] text-white shadow-md'
                      : isDaylightStage
                        ? 'border-black/15 bg-white/75 text-[#121316] hover:border-black/35'
                        : 'border-white/15 bg-black/50 text-[#f4f2ed] hover:border-white/35'
                  }`}
                >
                  <Activity className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${audioLive ? 'animate-pulse' : 'text-[var(--accent-vermilion)]'}`} />
                  <span>{audioLive ? copy.audioPulseOn : copy.audioPulseOff}</span>
                </button>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  id="toggle-exploded-btn"
                  onClick={handleToggleExploded}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono-tech text-[9px] font-medium tracking-[0.11em] uppercase backdrop-blur-md transition-all sm:px-3 sm:text-[10px] sm:tracking-[0.13em] ${
                    exploded
                      ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] text-white'
                      : isDaylightStage
                        ? 'border-black/15 bg-white/75 text-[#121316] hover:border-black/35'
                        : 'border-white/15 bg-black/50 text-[#f4f2ed] hover:border-white/35'
                  }`}
                >
                  <Layers className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>{exploded ? copy.explodeOn : copy.explodeOff}</span>
                </button>

                <button
                  type="button"
                  id="toggle-wireframe-btn"
                  onClick={() => {
                    onDetentClick(1.05);
                    setWireframe((w) => !w);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono-tech text-[9px] font-medium tracking-[0.11em] uppercase backdrop-blur-md transition-all sm:px-3 sm:text-[10px] sm:tracking-[0.13em] ${
                    wireframe
                      ? 'border-[var(--accent-brass)] bg-[var(--accent-brass)] text-[#0b0b0d]'
                      : isDaylightStage
                        ? 'border-black/15 bg-white/75 text-[#121316] hover:border-black/35'
                        : 'border-white/15 bg-black/50 text-[#f4f2ed] hover:border-white/35'
                  }`}
                >
                  <Box className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>{wireframe ? copy.wireframeOn : copy.wireframeOff}</span>
                </button>
              </div>
            </div>

            {/* Interactive Three.js WebGL2 Canvas (Lazy Code-Split Chunk) */}
            <div className="absolute inset-0">
              <Suspense
                fallback={
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3">
                    <div className="h-12 w-12 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--accent-vermilion)]" />
                    <span className="font-mono-tech text-[10px] tracking-[0.22em] text-[var(--text-muted)] uppercase">
                      INITIALIZING 3D ACOUSTIC STAGE
                    </span>
                  </div>
                }
              >
                <AetherStage3D
                  finishId={finishId}
                  standId={standId}
                  explodeFactor={effectiveExplodeFactor}
                  wireframeMode={wireframe}
                  cameraPreset={cameraPreset}
                  lightingMood={lightingMood}
                  engravingText={engraving}
                  theme={theme}
                  interactive
                  cursorHint="drag3d"
                />
              </Suspense>
            </div>

            {/* Bottom Controls: 4 Studio Lighting Moods + 4 Smooth Camera Angles + Finish Readout */}
            <div className="pointer-events-none relative z-10 flex flex-col gap-2 p-3.5 sm:gap-2.5 sm:p-5">
              {/* Lighting Mood Switcher Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className={`pointer-events-auto inline-flex flex-wrap items-center gap-1 rounded-2xl border p-1 backdrop-blur-md sm:rounded-full ${
                    isDaylightStage
                      ? 'border-black/15 bg-white/80 text-[#121316]'
                      : 'border-white/15 bg-black/55 text-[#f4f2ed]'
                  }`}
                  role="group"
                  aria-label={copy.lightingLabel}
                >
                  <span className="hidden items-center gap-1 px-2 font-mono-tech text-[9px] tracking-[0.16em] opacity-65 uppercase sm:inline-flex">
                    <SunMedium className="h-3 w-3 text-[var(--accent-brass)]" />
                    {copy.lightingLabel}
                  </span>
                  {lightingOptions.map((mood) => {
                    const active = mood.id === lightingMood;
                    return (
                      <button
                        key={mood.id}
                        type="button"
                        data-lighting-mood={mood.id}
                        onClick={() => {
                          onDetentClick(1.08);
                          onLightingMoodChange(mood.id);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-mono-tech text-[9px] tracking-[0.08em] uppercase transition-all sm:px-2.5 sm:text-[10px] sm:tracking-[0.1em] ${
                          active
                            ? mood.id === 'blueprint'
                              ? 'bg-[#38bdf8] font-semibold text-[#07101e]'
                              : mood.id === 'amber'
                                ? 'bg-[#f59e0b] font-semibold text-[#160d07]'
                                : isDaylightStage
                                  ? 'bg-[#121316] font-semibold text-[#f4f1ea]'
                                  : 'bg-[#f4f2ed] font-semibold text-[#0b0b0d]'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full border border-white/30"
                          style={{ backgroundColor: mood.dot }}
                        />
                        <span>{mood.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Camera Angles + Active Finish Pill Row */}
              <div className="flex flex-wrap items-end justify-between gap-2.5 sm:gap-3">
                <div
                  className={`pointer-events-auto flex flex-wrap items-center gap-1 rounded-2xl border p-1 backdrop-blur-md sm:rounded-full ${
                    isDaylightStage
                      ? 'border-black/15 bg-white/80 text-[#121316]'
                      : 'border-white/15 bg-black/55 text-[#f4f2ed]'
                  }`}
                  role="group"
                  aria-label="Camera angles"
                >
                  {cameraOptions.map((preset) => {
                    const active = cameraPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-camera-preset={preset.id}
                        onClick={() => handlePreset(preset.id)}
                        className={`rounded-full px-2.5 py-1 font-mono-tech text-[9px] tracking-[0.1em] uppercase transition-all sm:px-3 sm:py-1.5 sm:text-[10px] sm:tracking-[0.12em] ${
                          active
                            ? 'bg-[var(--accent-vermilion)] font-semibold text-white'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div
                  className={`hidden items-center gap-3 rounded-xl border px-3.5 py-2 backdrop-blur-md sm:flex ${
                    isDaylightStage
                      ? 'border-black/15 bg-white/80 text-[#121316]'
                      : 'border-white/15 bg-black/55 text-[#f4f2ed]'
                  }`}
                >
                  <Compass className="h-4 w-4 text-[var(--accent-brass)]" />
                  <div className="text-right">
                    <div className="font-mono-tech text-[9px] tracking-[0.18em] opacity-65 uppercase">
                      AETH-01 V5.0 / {selectedFinish.id.toUpperCase()}
                    </div>
                    <div className="text-xs font-medium">
                      {locale === 'en' ? selectedFinish.nameEn : selectedFinish.nameVi}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Bespoke Studio Configurator Panel */}
          <div className="surface-card flex flex-col justify-between rounded-2xl border border-hairline p-5 sm:p-6 lg:col-span-5">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-hairline pb-3.5">
                <div>
                  <span className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--accent-vermilion)] uppercase">
                    AETHER ONE · SERIES 05 PRO
                  </span>
                  <h2 className="font-display mt-0.5 text-xl font-semibold tracking-[-0.01em]">
                    {copy.configuratorTitle}
                  </h2>
                </div>
                <Sliders className="h-4 w-4 text-[var(--text-muted)]" />
              </div>

              {/* 01 / Luxury Finish Selector */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono-tech text-[11px] font-medium tracking-[0.16em] text-[var(--text-muted)] uppercase">
                    {copy.finishLabel}
                  </span>
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    {locale === 'en' ? selectedFinish.nameEn : selectedFinish.nameVi}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {FINISH_LIST.map((finish) => {
                    const active = finish.id === finishId;
                    return (
                      <button
                        key={finish.id}
                        type="button"
                        data-finish-option={finish.id}
                        onClick={() => {
                          onDetentClick(1.0);
                          onFinishChange(finish.id);
                        }}
                        className={`group flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                          active
                            ? 'border-[var(--accent-vermilion)] bg-[var(--bg-elevated)] shadow-sm'
                            : 'border-hairline hover:border-hairline-strong'
                        }`}
                      >
                        <span
                          className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 shadow-inner"
                          style={{
                            background: `linear-gradient(135deg, ${finish.svg.bodyLight}, ${finish.swatchHex} 55%, ${finish.svg.bodyDark})`
                          }}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: finish.accentHex }}
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold">
                            {locale === 'en' ? finish.nameEn : finish.nameVi}
                          </div>
                          <div className="font-mono-tech mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
                            {formatPrice(finish.basePriceOne, currency)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
                  {locale === 'en' ? selectedFinish.subtitleEn : selectedFinish.subtitleVi}
                </p>
              </div>

              {/* 02 / Acoustic Stand Edition */}
              <div>
                <div className="mb-3 font-mono-tech text-[11px] font-medium tracking-[0.16em] text-[var(--text-muted)] uppercase">
                  {copy.standLabel}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(['isolator', 'pedestal'] as StandId[]).map((sid) => {
                    const st = STAND_OPTIONS[sid];
                    const active = sid === standId;
                    return (
                      <button
                        key={sid}
                        type="button"
                        data-stand-option={sid}
                        onClick={() => {
                          onDetentClick(sid === 'pedestal' ? 1.15 : 0.95);
                          onStandChange(sid);
                        }}
                        className={`rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? 'border-[var(--accent-vermilion)] bg-[var(--bg-elevated)]'
                            : 'border-hairline hover:border-hairline-strong'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">
                            {locale === 'en' ? st.nameEn : st.nameVi}
                          </span>
                          <span className="font-mono-tech shrink-0 text-[10px] font-medium text-[var(--accent-brass)]">
                            {formatPriceDelta(st.priceDelta, currency)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                          {locale === 'en' ? st.descEn : st.descVi}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 03 / Custom Laser Spec-Plate Engraving (Live Mapped to 3D Chassis) */}
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <label
                    htmlFor="bespoke-engraving-input"
                    className="font-mono-tech text-[11px] font-medium tracking-[0.16em] text-[var(--text-muted)] uppercase"
                  >
                    {copy.engravingLabel}
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech inline-flex items-center gap-1 rounded-full border border-[var(--accent-brass)]/40 px-2 py-0.5 text-[9px] tracking-[0.14em] text-[var(--accent-brass)] uppercase">
                      <Sparkles className="h-2.5 w-2.5" />
                      {copy.plate3dLiveBadge}
                    </span>
                    <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                      {engraving.length}/{MAX_ENGRAVING_LENGTH}
                    </span>
                  </div>
                </div>

                <input
                  id="bespoke-engraving-input"
                  type="text"
                  value={engraving}
                  maxLength={MAX_ENGRAVING_LENGTH}
                  onChange={(e) => onEngravingChange(sanitizeEngraving(e.target.value))}
                  placeholder={copy.engravingPlaceholder}
                  className="font-mono-tech w-full rounded-xl border border-hairline bg-[var(--bg-primary)] px-4 py-2.5 text-xs tracking-[0.22em] text-[var(--text-primary)] uppercase outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent-vermilion)]"
                />
                <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">{copy.engravingHint}</p>

                {/* Real-Time Brushed Metal Spec Plate Preview */}
                <div
                  className="relative mt-3 overflow-hidden rounded-xl border border-hairline-strong px-5 py-3.5"
                  style={{
                    background: `linear-gradient(120deg, ${finishSvg.bodyDark} 0%, ${finishSvg.bodyMid} 42%, ${finishSvg.bodyLight} 62%, ${finishSvg.bodyDark} 100%)`
                  }}
                >
                  <span className="absolute top-2.5 left-2.5 h-1.5 w-1.5 rounded-full bg-black/50 ring-1 ring-white/25" />
                  <span className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-black/50 ring-1 ring-white/25" />
                  <span className="absolute bottom-2.5 left-2.5 h-1.5 w-1.5 rounded-full bg-black/50 ring-1 ring-white/25" />
                  <span className="absolute right-2.5 bottom-2.5 h-1.5 w-1.5 rounded-full bg-black/50 ring-1 ring-white/25" />

                  <div className="flex items-center justify-between text-[9px] font-mono-tech tracking-[0.2em] uppercase opacity-75">
                    <span
                      style={{
                        color: finishId !== 'obsidian' ? '#121316' : '#f4f2ed'
                      }}
                    >
                      {copy.platePreview}
                    </span>
                    <span
                      style={{
                        color: finishId !== 'obsidian' ? '#121316' : '#f4f2ed'
                      }}
                    >
                      AETH-01 / V5.0
                    </span>
                  </div>
                  <div
                    className="font-mono-tech mt-1.5 truncate text-center text-sm font-semibold tracking-[0.32em] uppercase"
                    style={{
                      color: finishId !== 'obsidian' ? '#121316' : '#f4f2ed',
                      textShadow:
                        finishId !== 'obsidian'
                          ? '0 1px 0 rgba(255,255,255,0.65)'
                          : '0 -1px 0 rgba(0,0,0,0.75)'
                    }}
                  >
                    {plateDisplay}
                  </div>
                </div>
              </div>
            </div>

            {/* Pricing, Bespoke Add to Bag CTA & Collector Spec Sheet JSON Export */}
            <div className="mt-5 border-t border-hairline pt-4">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                    {copy.totalLabel}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                    {locale === 'en' ? selectedFinish.nameEn : selectedFinish.nameVi} ·{' '}
                    {locale === 'en' ? STAND_OPTIONS[standId].nameEn : STAND_OPTIONS[standId].nameVi}
                  </div>
                </div>
                <div
                  id="configurator-total-price"
                  className={`font-mono-tech shrink-0 font-semibold tracking-tight ${
                    currency === 'VND' ? 'text-xl sm:text-2xl' : 'text-3xl'
                  }`}
                >
                  {formatPrice(priceBreakdown.totalPrice, currency)}
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  id="add-bespoke-bag-btn"
                  onClick={handleAddToBag}
                  data-cursor="addtobag"
                  className="group relative flex w-full items-center justify-center gap-2.5 overflow-hidden rounded-full bg-[var(--surface-inverse)] px-6 py-3.5 text-xs font-semibold tracking-[0.18em] text-[var(--text-inverse)] uppercase transition-all hover:opacity-95 active:scale-[0.99]"
                >
                  {justAdded ? (
                    <>
                      <Check className="h-4 w-4 text-[var(--accent-vermilion)]" />
                      <span>{copy.addedConfirm}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 text-[var(--accent-vermilion)] transition-transform duration-300 group-hover:rotate-90" />
                      <span>{copy.addToBag}</span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    id="reserve-vietqr-btn"
                    onClick={handleReserveVietQr}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--accent-vermilion)]/60 bg-[var(--accent-vermilion)]/10 px-4 py-2.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-vermilion)] uppercase transition-colors hover:bg-[var(--accent-vermilion)] hover:text-white"
                  >
                    <QrCode className="h-3.5 w-3.5 shrink-0" />
                    <span>{locale === 'vi' ? 'Đặt Cọc VietQR' : 'VietQR Reserve'}</span>
                  </button>

                  <button
                    type="button"
                    id="export-spec-sheet-btn"
                    onClick={handleExportClick}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full border border-hairline-strong px-4 py-2.5 font-mono-tech text-[10px] font-medium tracking-[0.12em] text-[var(--text-primary)] uppercase transition-colors hover:border-[var(--accent-brass)] hover:text-[var(--accent-brass)]"
                  >
                    {justExported ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                        <span>{copy.exportedSpecConfirm}</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                        <span>{copy.exportSpecBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-3.5 flex items-center justify-center gap-2 text-center text-[11px] text-[var(--text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent-brass)]" />
                <span>
                  {copy.shippingNotePrefix} {formatPrice(FREE_COURIER_THRESHOLD, currency)}
                  {copy.shippingNoteSuffix}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
