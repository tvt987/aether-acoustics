import React, { useEffect, useState } from 'react';
import { Check, Plus, ShieldCheck, X } from 'lucide-react';
import {
  FINISH_OPTIONS,
  FREQ_AXIS_LABELS,
  type CatalogProduct,
  type FinishId
} from '../data/catalog';
import type { CopyBundle, Locale } from '../i18n/copy';
import { formatPrice, type CurrencyCode } from '../engines/commerce';
import type { CartItem } from '../engines/cart';
import { ProductArtwork } from './ProductArtwork';

interface ProductQuickViewProps {
  product: CatalogProduct | null;
  initialFinish: FinishId;
  copy: CopyBundle['quickView'];
  locale: Locale;
  currency: CurrencyCode;
  onClose: () => void;
  onAddToBag: (item: Omit<CartItem, 'quantity'>) => void;
  onDetentClick: (pitch?: number) => void;
}

export const ProductQuickView: React.FC<ProductQuickViewProps> = ({
  product,
  initialFinish,
  copy,
  locale,
  currency,
  onClose,
  onAddToBag,
  onDetentClick
}) => {
  const [finishId, setFinishId] = useState<FinishId>(initialFinish);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setFinishId(initialFinish);
    setAdded(false);
  }, [product, initialFinish]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  if (!product) return null;

  const finishObj = FINISH_OPTIONS[finishId];
  const price =
    product.id === 'aether-one'
      ? finishObj.basePriceOne
      : product.basePrice + (finishObj.priceDelta > 0 ? Math.round(finishObj.priceDelta * 0.4) : 0);

  // Build SVG polyline path for measured 20Hz..20kHz frequency response (-12dB..+6dB)
  const chartW = 460;
  const chartH = 148;
  const padL = 34;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const dbToY = (db: number) => {
    const clamped = Math.max(-12, Math.min(6, db));
    const norm = (6 - clamped) / 18;
    return padT + norm * innerH;
  };

  const pts = product.frequencyCurveDb.map((db, idx) => {
    const x = padL + (idx / (product.frequencyCurveDb.length - 1)) * innerW;
    const y = dbToY(db);
    return { x, y, db };
  });

  const linePath = pts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${(padL + innerW).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${padL.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  const handleAdd = () => {
    onDetentClick(1.22);
    onAddToBag({
      lineId: `${product.id}::${finishId}`,
      productId: product.id,
      code: product.code,
      name: product.name,
      finishId,
      unitPrice: price
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1400);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} Quick View`}
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="surface-primary relative flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-hairline shadow-2xl"
      >
        {/* Header Bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-hairline bg-[var(--bg-glass)] px-6 py-4 backdrop-blur-xl">
          <div>
            <span className="font-mono-tech text-[10px] tracking-[0.22em] text-[var(--accent-vermilion)] uppercase">
              {product.code} / TECHNICAL DOSSIER
            </span>
            <h3 className="font-display text-xl font-bold">{product.name}</h3>
          </div>
          <button
            type="button"
            id="quick-view-close-btn"
            onClick={onClose}
            aria-label={copy.close}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-7 p-6">
          {/* Interactive Product Stage */}
          <div className="surface-stage rounded-2xl border border-hairline p-4">
            <div className="h-56 w-full">
              <ProductArtwork productId={product.id} finishId={finishId} />
            </div>
          </div>

          {/* Summary & Price */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.12em] text-[var(--accent-brass)] uppercase">
                {locale === 'en' ? product.taglineEn : product.taglineVi}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {locale === 'en' ? product.descriptionEn : product.descriptionVi}
              </p>
            </div>
            <div className={`font-mono-tech shrink-0 font-semibold ${currency === 'VND' ? 'text-lg' : 'text-2xl'}`}>
              {formatPrice(price, currency)}
            </div>
          </div>

          {/* Finish Selector */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                {copy.finishSelect}
              </span>
              <span className="text-xs font-medium">
                {locale === 'en' ? finishObj.nameEn : finishObj.nameVi}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {product.availableFinishes.map((fid) => {
                const f = FINISH_OPTIONS[fid];
                const active = fid === finishId;
                return (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => {
                      onDetentClick(1.0);
                      setFinishId(fid);
                    }}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-all ${
                      active
                        ? 'border-[var(--accent-vermilion)] bg-[var(--bg-elevated)] font-semibold'
                        : 'border-hairline text-[var(--text-secondary)] hover:border-hairline-strong'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: f.swatchHex }}
                    />
                    <span>{locale === 'en' ? f.nameEn : f.nameVi}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Measured 20Hz - 20kHz Anechoic Frequency Response Chart */}
          <div className="surface-card rounded-2xl border border-hairline p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[var(--text-muted)] uppercase">
                {copy.freqTitle}
              </span>
              <span className="font-mono-tech text-[10px] text-[var(--accent-brass)]">
                {product.maxSpl}
              </span>
            </div>

            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full" role="img" aria-label={copy.freqTitle}>
              <defs>
                <linearGradient id="qvCurveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e04e2b" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#e04e2b" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Horizontal dB grid */}
              {[6, 0, -6, -12].map((db) => {
                const y = dbToY(db);
                return (
                  <g key={db}>
                    <line
                      x1={padL}
                      x2={chartW - padR}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={db === 0 ? 0.28 : 0.1}
                      strokeDasharray={db === 0 ? '4 4' : undefined}
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      fill="currentColor"
                      fillOpacity="0.5"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {db > 0 ? `+${db}` : db}
                    </text>
                  </g>
                );
              })}

              {/* Frequency area & curve */}
              <path d={areaPath} fill="url(#qvCurveFill)" />
              <path
                d={linePath}
                fill="none"
                stroke="#e04e2b"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {pts.map((p, idx) => (
                <g key={idx}>
                  <circle cx={p.x} cy={p.y} r="2.6" fill="#c8a97e" />
                  {idx % 2 === 0 || idx === pts.length - 1 ? (
                    <text
                      x={p.x}
                      y={chartH - 6}
                      textAnchor="middle"
                      fill="currentColor"
                      fillOpacity="0.52"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {FREQ_AXIS_LABELS[idx]}
                    </text>
                  ) : null}
                </g>
              ))}
            </svg>
          </div>

          {/* Acoustic Specs Table */}
          <div>
            <div className="mb-3 font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
              {copy.specsTitle}
            </div>
            <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-hairline">
              {product.specs.map((spec) => (
                <div key={spec.labelEn} className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                  <span className="text-[var(--text-muted)]">
                    {locale === 'en' ? spec.labelEn : spec.labelVi}
                  </span>
                  <span className="font-mono-tech text-right font-medium text-[var(--text-primary)]">
                    {spec.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sticky Drawer CTA Footer */}
        <div className="sticky bottom-0 border-t border-hairline bg-[var(--bg-glass)] p-6 backdrop-blur-xl">
          <button
            type="button"
            id="quick-view-add-btn"
            onClick={handleAdd}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--surface-inverse)] px-6 py-4 text-xs font-semibold tracking-[0.16em] text-[var(--text-inverse)] uppercase transition-all hover:opacity-95"
          >
            {added ? (
              <>
                <Check className="h-4 w-4 text-[var(--accent-vermilion)]" />
                <span>ADDED TO BAG</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 text-[var(--accent-vermilion)]" />
                <span>
                  {copy.addToBag} — {formatPrice(price, currency)}
                </span>
              </>
            )}
          </button>
          <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-[var(--text-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
            <span>{copy.warranty}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
