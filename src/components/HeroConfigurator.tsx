import React, { memo, startTransition, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Check, Download, Plus, QrCode, ShieldCheck, Sparkles } from 'lucide-react';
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
import { formatPrice, formatPriceDelta, type CurrencyCode } from '../engines/commerce';
import type { HeroStageModeId, StudioLightingMood } from '../types/studio';
import { AetherSanctuaryStage } from './AetherSanctuaryStage';

interface EngravingPlateFieldProps {
  engraving: string;
  finishId: FinishId;
  label: string;
  placeholder: string;
  platePreviewLabel: string;
  onDraftChange: (clean: string) => void;
  onDeferredCommit: (clean: string) => void;
}

const EngravingPlateField = memo(function EngravingPlateField({
  engraving,
  finishId,
  label,
  placeholder,
  platePreviewLabel,
  onDraftChange,
  onDeferredCommit
}: EngravingPlateFieldProps) {
  const [draft, setDraft] = useState(engraving);
  const deferredDraft = useDeferredValue(draft);

  useEffect(() => {
    setDraft(engraving);
  }, [engraving]);

  useEffect(() => {
    if (deferredDraft !== engraving) {
      startTransition(() => {
        onDeferredCommit(deferredDraft);
      });
    }
  }, [deferredDraft, engraving, onDeferredCommit]);

  const finishSvg = FINISH_OPTIONS[finishId].svg;
  const plateDisplay = draft.trim() || placeholder;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label
          htmlFor="bespoke-engraving-input"
          className="font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--text-muted)] uppercase"
        >
          {label}
        </label>
        <span className="font-mono-tech inline-flex items-center gap-1 text-[10px] text-[var(--accent-brass)]">
          <Sparkles className="h-2.5 w-2.5" />
          {draft.length}/{MAX_ENGRAVING_LENGTH}
        </span>
      </div>

      <input
        id="bespoke-engraving-input"
        type="text"
        value={draft}
        maxLength={MAX_ENGRAVING_LENGTH}
        onChange={(e) => {
          const clean = sanitizeEngraving(e.target.value);
          setDraft(clean);
          onDraftChange(clean);
        }}
        placeholder={placeholder}
        className="font-mono-tech w-full rounded-xl border border-hairline bg-[var(--bg-primary)] px-3 py-1.5 text-xs tracking-[0.18em] text-[var(--text-primary)] uppercase outline-none focus:border-[var(--accent-vermilion)]"
      />

      <div
        className="relative mt-2 rounded-xl border border-hairline-strong px-3 py-2"
        style={{
          background: `linear-gradient(120deg, ${finishSvg.bodyDark} 0%, ${finishSvg.bodyMid} 42%, ${finishSvg.bodyLight} 62%, ${finishSvg.bodyDark} 100%)`
        }}
      >
        <div className="flex items-center justify-between font-mono-tech text-[9px] tracking-[0.14em] uppercase opacity-75">
          <span style={{ color: finishId !== 'obsidian' ? '#121316' : '#f4f2ed' }}>
            {platePreviewLabel}
          </span>
          <span style={{ color: finishId !== 'obsidian' ? '#121316' : '#f4f2ed' }}>
            AETH-01 · Ti
          </span>
        </div>
        <div
          className="font-mono-tech mt-0.5 text-center text-xs font-bold tracking-[0.22em] break-words uppercase"
          style={{ color: finishId !== 'obsidian' ? '#121316' : '#f4f2ed' }}
        >
          {plateDisplay}
        </div>
      </div>
    </div>
  );
});

interface HeroConfiguratorProps {
  copy: CopyBundle['hero'];
  locale: Locale;
  currency: CurrencyCode;
  finishId: FinishId;
  onFinishChange: (f: FinishId) => void;
  standId: StandId;
  onStandChange: (s: StandId) => void;
  engraving: string;
  onEngravingChange: (text: string) => void;
  stageMode: HeroStageModeId;
  onStageModeChange: (mode: HeroStageModeId) => void;
  lightingMood: StudioLightingMood;
  onLightingMoodChange: (mood: StudioLightingMood) => void;
  onAddBespoke: (item: Omit<CartItem, 'quantity'>) => void;
  onReserveVietQr: (item: Omit<CartItem, 'quantity'>) => void;
  onExportSpecSheet: () => void;
  onDetentClick: (pitch?: number) => void;
}

export const HeroConfigurator: React.FC<HeroConfiguratorProps> = memo(function HeroConfigurator({
  copy,
  locale,
  currency,
  finishId,
  onFinishChange,
  standId,
  onStandChange,
  engraving,
  onEngravingChange,
  stageMode,
  onStageModeChange,
  lightingMood,
  onLightingMoodChange,
  onAddBespoke,
  onReserveVietQr,
  onExportSpecSheet,
  onDetentClick
}) {
  const [justAdded, setJustAdded] = useState(false);
  const [justExported, setJustExported] = useState(false);
  const [hasDraftEngraving, setHasDraftEngraving] = useState(() => engraving.trim().length > 0);
  const latestDraftRef = React.useRef<string>(engraving);

  useEffect(() => {
    latestDraftRef.current = engraving;
    setHasDraftEngraving(engraving.trim().length > 0);
  }, [engraving]);

  const handleDraftChange = React.useCallback((clean: string) => {
    latestDraftRef.current = clean;
    const nonEmpty = clean.trim().length > 0;
    setHasDraftEngraving((prev) => (prev === nonEmpty ? prev : nonEmpty));
  }, []);

  const priceBreakdown = useMemo(
    () => calculateBespokePrice({ finishId, standId, engraving: hasDraftEngraving ? 'X' : '' }),
    [finishId, standId, hasDraftEngraving]
  );

  const handleAddToBag = (): void => {
    onDetentClick(1.25);
    const cleanEngraving = sanitizeEngraving(latestDraftRef.current).trim();
    if (cleanEngraving !== engraving) {
      onEngravingChange(cleanEngraving);
    }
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

  const handleReserveVietQr = (): void => {
    onDetentClick(1.28);
    const cleanEngraving = sanitizeEngraving(latestDraftRef.current).trim();
    if (cleanEngraving !== engraving) {
      onEngravingChange(cleanEngraving);
    }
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

  const handleExportClick = (): void => {
    onDetentClick(1.14);
    onExportSpecSheet();
    setJustExported(true);
    window.setTimeout(() => setJustExported(false), 1800);
  };

  return (
    <section id="studio" className="relative border-b border-hairline py-2.5 sm:py-3">
      <div className="mx-auto max-w-[1440px] px-3 sm:px-4">
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,2.08fr)_minmax(320px,0.92fr)] lg:items-stretch">
          {/* Left: Persistent Single-Canvas Tokyo/Nordic 3D Acoustic Sanctuary (>=66.8% width, 624px height) */}
          <div className="h-[460px] min-w-0 sm:h-[590px] lg:h-[624px]">
            <AetherSanctuaryStage
              locale={locale}
              finishId={finishId}
              engravingText={engraving}
              stageMode={stageMode}
              onStageModeChange={onStageModeChange}
              lightingMood={lightingMood}
              onLightingMoodChange={onLightingMoodChange}
            />
          </div>

          {/* Right: Compact Bespoke Grade-5 Titanium Configurator Desk */}
          <aside className="surface-card flex min-w-0 flex-col justify-between rounded-2xl border border-hairline p-3.5 sm:p-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2 border-b border-hairline pb-2.5">
                <div className="min-w-0">
                  <div className="font-mono-tech text-[10px] font-semibold tracking-[0.16em] text-[var(--accent-vermilion)] uppercase">
                    {locale === 'vi' ? 'LOA THAM CHIẾU TITAN CẤP 5' : 'GRADE-5 Ti REFERENCE MONITOR'}
                  </div>
                  <h1 className="font-display mt-0.5 text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-xl">
                    AETHER ONE
                  </h1>
                </div>
                <span className="font-mono-tech shrink-0 rounded-md border border-hairline px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                  640W GaN · ±1.2dB
                </span>
              </div>

              <div>
                <div className="mb-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  {copy.finishLabel}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {FINISH_LIST.map((finish) => {
                    const active = finish.id === finishId;
                    return (
                      <button
                        key={finish.id}
                        type="button"
                        data-finish-swatch={finish.id}
                        onClick={() => {
                          onDetentClick(1.06);
                          startTransition(() => onFinishChange(finish.id));
                        }}
                        className={`flex items-center gap-2 rounded-xl border p-2 text-left transition-colors ${
                          active
                            ? 'border-[var(--accent-vermilion)] bg-[var(--bg-elevated)]'
                            : 'border-hairline hover:border-hairline-strong'
                        }`}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-white/25"
                          style={{ backgroundColor: finish.swatchHex }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] leading-tight font-semibold text-[var(--text-primary)]">
                            {locale === 'en' ? finish.nameEn : finish.nameVi}
                          </div>
                          <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                            {formatPrice(finish.basePriceOne, currency)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  {copy.standLabel}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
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
                        className={`rounded-xl border p-2 text-left transition-colors ${
                          active
                            ? 'border-[var(--accent-vermilion)] bg-[var(--bg-elevated)]'
                            : 'border-hairline hover:border-hairline-strong'
                        }`}
                      >
                        <div className="text-[11px] leading-tight font-semibold text-[var(--text-primary)]">
                          {locale === 'en' ? st.nameEn : st.nameVi}
                        </div>
                        <div className="font-mono-tech mt-0.5 text-[10px] font-medium text-[var(--accent-brass)]">
                          {formatPriceDelta(st.priceDelta, currency)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <EngravingPlateField
                engraving={engraving}
                finishId={finishId}
                label={copy.engravingLabel}
                placeholder={copy.engravingPlaceholder}
                platePreviewLabel={copy.platePreview}
                onDraftChange={handleDraftChange}
                onDeferredCommit={onEngravingChange}
              />
            </div>

            <div className="mt-3 border-t border-hairline pt-2.5">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  {copy.totalLabel}
                </span>
                <div
                  id="configurator-total-price"
                  className={`font-mono-tech font-bold tracking-tight ${
                    currency === 'VND' ? 'text-lg sm:text-xl' : 'text-2xl'
                  }`}
                >
                  {formatPrice(priceBreakdown.totalPrice, currency)}
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  id="add-bespoke-bag-btn"
                  onClick={handleAddToBag}
                  className="group flex w-full items-center justify-center gap-2 rounded-full bg-[var(--surface-inverse)] px-4 py-2.5 text-xs font-semibold tracking-[0.14em] text-[var(--text-inverse)] uppercase transition-opacity hover:opacity-95"
                >
                  {justAdded ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                      <span>{copy.addedConfirm}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                      <span>{copy.addToBag}</span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    id="reserve-vietqr-btn"
                    onClick={handleReserveVietQr}
                    className="flex items-center justify-center gap-1 rounded-full border border-[var(--accent-vermilion)]/60 bg-[var(--accent-vermilion)]/10 px-2.5 py-2 font-mono-tech text-[10px] font-semibold tracking-[0.06em] text-[var(--accent-vermilion)] uppercase transition-colors hover:bg-[var(--accent-vermilion)] hover:text-white"
                  >
                    <QrCode className="h-3.5 w-3.5 shrink-0" />
                    <span>{locale === 'vi' ? 'Đặt Cọc QR' : 'VietQR Reserve'}</span>
                  </button>

                  <button
                    type="button"
                    id="export-spec-sheet-btn"
                    onClick={handleExportClick}
                    className="flex items-center justify-center gap-1 rounded-full border border-hairline-strong px-2.5 py-2 font-mono-tech text-[10px] font-medium tracking-[0.06em] text-[var(--text-primary)] uppercase transition-colors hover:border-[var(--accent-brass)] hover:text-[var(--accent-brass)]"
                  >
                    {justExported ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]" />
                        <span>{locale === 'vi' ? 'Đã Xuất JSON' : 'Exported'}</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-3.5 w-3.5 shrink-0 text-[var(--accent-brass)]" />
                        <span>{locale === 'vi' ? 'Hồ Sơ JSON' : 'Spec JSON'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-center gap-1.5 text-center text-[10px] text-[var(--text-muted)]">
                <ShieldCheck className="h-3 w-3 shrink-0 text-[var(--accent-brass)]" />
                <span>
                  {copy.shippingNotePrefix} {formatPrice(FREE_COURIER_THRESHOLD, currency)}
                  {copy.shippingNoteSuffix}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
});
