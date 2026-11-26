import React, { useMemo, useState } from 'react';
import {
  Box,
  Check,
  Compass,
  Layers,
  Move3d,
  Plus,
  ShieldCheck,
  Sliders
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
  formatCurrencyUsd,
  MAX_ENGRAVING_LENGTH,
  sanitizeEngraving
} from '../engines/configurator';
import type { CartItem } from '../engines/cart';
import { AetherStage3D, type CameraPresetId } from './AetherStage3D';

interface HeroConfiguratorProps {
  copy: CopyBundle['hero'];
  locale: Locale;
  theme: 'obsidian' | 'alabaster';
  finishId: FinishId;
  onFinishChange: (f: FinishId) => void;
  standId: StandId;
  onStandChange: (s: StandId) => void;
  onAddBespoke: (item: Omit<CartItem, 'quantity'>) => void;
  onDetentClick: (pitch?: number) => void;
}

export const HeroConfigurator: React.FC<HeroConfiguratorProps> = ({
  copy,
  locale,
  theme,
  finishId,
  onFinishChange,
  standId,
  onStandChange,
  onAddBespoke,
  onDetentClick
}) => {
  const [engraving, setEngraving] = useState('');
  const [exploded, setExploded] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [justAdded, setJustAdded] = useState(false);

  const selectedFinish = FINISH_OPTIONS[finishId];
  const priceBreakdown = useMemo(
    () => calculateBespokePrice({ finishId, standId, engraving }),
    [finishId, standId, engraving]
  );

  const handlePreset = (preset: CameraPresetId) => {
    onDetentClick(1.1);
    setCameraPreset(preset);
    if (preset === 'exploded') {
      setExploded(true);
    } else if (exploded && preset === 'hero') {
      setExploded(false);
    }
  };

  const handleToggleExploded = () => {
    onDetentClick(exploded ? 0.92 : 1.16);
    const next = !exploded;
    setExploded(next);
    setCameraPreset(next ? 'exploded' : 'hero');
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

  const plateDisplay = engraving.trim() || copy.engravingPlaceholder;
  const finishSvg = selectedFinish.svg;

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
            <div className="mt-3 flex flex-wrap items-center gap-4 font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
              <span>24 HZ — 38 KHZ</span>
              <span className="h-3 w-px bg-[var(--border-strong)]" />
              <span>640W TRI-AMPED GaN</span>
              <span className="h-3 w-px bg-[var(--border-strong)]" />
              <span>CNC BILLET</span>
            </div>
          </div>
        </div>

        {/* Flagship 3D PBR Stage + Bespoke Studio Configurator Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* LEFT: Real-Time Three.js 3D Product Stage */}
          <div className="surface-stage relative flex min-h-[460px] flex-col justify-between overflow-hidden rounded-2xl border border-hairline shadow-[var(--shadow-ambient)] sm:min-h-[560px] lg:col-span-7">
            {/* Top-left telemetry & top-right engineering toggles */}
            <div className="pointer-events-none relative z-10 flex flex-wrap items-start justify-between gap-3 p-4 sm:p-6">
              <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-hairline bg-[var(--bg-glass)] px-3.5 py-1.5 backdrop-blur-md">
                <Move3d className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[var(--text-secondary)] uppercase">
                  {copy.interactiveHint}
                </span>
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  id="toggle-exploded-btn"
                  onClick={handleToggleExploded}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono-tech text-[10px] font-medium tracking-[0.14em] uppercase backdrop-blur-md transition-all ${
                    exploded
                      ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] text-white'
                      : 'border-hairline bg-[var(--bg-glass)] text-[var(--text-primary)] hover:border-hairline-strong'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>{exploded ? copy.explodeOn : copy.explodeOff}</span>
                </button>

                <button
                  type="button"
                  id="toggle-wireframe-btn"
                  onClick={() => {
                    onDetentClick(1.05);
                    setWireframe((w) => !w);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono-tech text-[10px] font-medium tracking-[0.14em] uppercase backdrop-blur-md transition-all ${
                    wireframe
                      ? 'border-[var(--accent-brass)] bg-[var(--accent-brass)] text-[#0b0b0d]'
                      : 'border-hairline bg-[var(--bg-glass)] text-[var(--text-primary)] hover:border-hairline-strong'
                  }`}
                >
                  <Box className="h-3.5 w-3.5" />
                  <span>{wireframe ? copy.wireframeOn : copy.wireframeOff}</span>
                </button>
              </div>
            </div>

            {/* Interactive Three.js WebGL2 Canvas */}
            <div className="absolute inset-0">
              <AetherStage3D
                finishId={finishId}
                standId={standId}
                explodeFactor={exploded ? 1 : 0}
                wireframeMode={wireframe}
                cameraPreset={cameraPreset}
                theme={theme}
                interactive
                cursorHint="drag3d"
              />
            </div>

            {/* Bottom Camera Preset Strip + Finish Readout */}
            <div className="pointer-events-none relative z-10 flex flex-wrap items-end justify-between gap-4 p-4 sm:p-6">
              <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-full border border-hairline bg-[var(--bg-glass)] p-1 backdrop-blur-md">
                {(
                  [
                    { id: 'hero', label: copy.presets.hero },
                    { id: 'crown', label: copy.presets.crown },
                    { id: 'core', label: copy.presets.core },
                    { id: 'exploded', label: copy.presets.exploded }
                  ] as { id: CameraPresetId; label: string }[]
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePreset(preset.id)}
                    className={`rounded-full px-3 py-1.5 font-mono-tech text-[10px] tracking-[0.12em] uppercase transition-all ${
                      cameraPreset === preset.id
                        ? 'bg-[var(--surface-inverse)] font-semibold text-[var(--text-inverse)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="hidden items-center gap-3 rounded-xl border border-hairline bg-[var(--bg-glass)] px-3.5 py-2 backdrop-blur-md sm:flex">
                <Compass className="h-4 w-4 text-[var(--accent-brass)]" />
                <div className="text-right">
                  <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                    AETH-01 / {selectedFinish.id.toUpperCase()}
                  </div>
                  <div className="text-xs font-medium">
                    {locale === 'en' ? selectedFinish.nameEn : selectedFinish.nameVi}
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
                    AETHER ONE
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
                          <div className="font-mono-tech mt-0.5 text-[10px] text-[var(--text-muted)]">
                            {formatCurrencyUsd(finish.basePriceOne)}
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
                          <span className="font-mono-tech text-[11px] font-medium text-[var(--accent-brass)]">
                            {st.priceDelta === 0 ? '+$0' : `+$${st.priceDelta}`}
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

              {/* 03 / Custom Laser Spec-Plate Engraving */}
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <label
                    htmlFor="bespoke-engraving-input"
                    className="font-mono-tech text-[11px] font-medium tracking-[0.16em] text-[var(--text-muted)] uppercase"
                  >
                    {copy.engravingLabel}
                  </label>
                  <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                    {engraving.length}/{MAX_ENGRAVING_LENGTH}
                  </span>
                </div>

                <input
                  id="bespoke-engraving-input"
                  type="text"
                  value={engraving}
                  maxLength={MAX_ENGRAVING_LENGTH}
                  onChange={(e) => setEngraving(sanitizeEngraving(e.target.value))}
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
                  {/* 4 Precision Micro-Rivets */}
                  <span className="absolute top-2.5 left-2.5 h-1.5 w-1.5 rounded-full bg-black/50 ring-1 ring-white/25" />
                  <span className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-black/50 ring-1 ring-white/25" />
                  <span className="absolute bottom-2.5 left-2.5 h-1.5 w-1.5 rounded-full bg-black/50 ring-1 ring-white/25" />
                  <span className="absolute right-2.5 bottom-2.5 h-1.5 w-1.5 rounded-full bg-black/50 ring-1 ring-white/25" />

                  <div className="flex items-center justify-between text-[9px] font-mono-tech tracking-[0.2em] uppercase opacity-75">
                    <span
                      style={{
                        color: finishId === 'ceramic' || finishId === 'aluminum' ? '#121316' : '#f4f2ed'
                      }}
                    >
                      {copy.platePreview}
                    </span>
                    <span
                      style={{
                        color: finishId === 'ceramic' || finishId === 'aluminum' ? '#121316' : '#f4f2ed'
                      }}
                    >
                      AETH-01 / 2026
                    </span>
                  </div>
                  <div
                    className="font-mono-tech mt-1.5 truncate text-center text-sm font-semibold tracking-[0.32em] uppercase"
                    style={{
                      color: finishId === 'ceramic' || finishId === 'aluminum' ? '#121316' : '#f4f2ed',
                      textShadow:
                        finishId === 'ceramic' || finishId === 'aluminum'
                          ? '0 1px 0 rgba(255,255,255,0.7)'
                          : '0 -1px 0 rgba(0,0,0,0.75)'
                    }}
                  >
                    {plateDisplay}
                  </div>
                </div>
              </div>
            </div>

            {/* Pricing & Bespoke Add to Bag CTA */}
            <div className="mt-5 border-t border-hairline pt-4">
              <div className="mb-3 flex items-baseline justify-between">
                <div>
                  <div className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                    {copy.totalLabel}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {locale === 'en' ? selectedFinish.nameEn : selectedFinish.nameVi} ·{' '}
                    {locale === 'en' ? STAND_OPTIONS[standId].nameEn : STAND_OPTIONS[standId].nameVi}
                  </div>
                </div>
                <div
                  id="configurator-total-price"
                  className="font-mono-tech text-3xl font-semibold tracking-tight"
                >
                  {formatCurrencyUsd(priceBreakdown.totalPrice)}
                </div>
              </div>

              <button
                type="button"
                id="add-bespoke-bag-btn"
                onClick={handleAddToBag}
                data-cursor="addtobag"
                className="group relative flex w-full items-center justify-center gap-2.5 overflow-hidden rounded-full bg-[var(--surface-inverse)] px-6 py-4 text-xs font-semibold tracking-[0.18em] text-[var(--text-inverse)] uppercase transition-all hover:opacity-95 active:scale-[0.99]"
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

              <div className="mt-3.5 flex items-center justify-center gap-2 text-[11px] text-[var(--text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                <span>{copy.shippingNote}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
