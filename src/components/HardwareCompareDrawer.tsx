import React, { useEffect, useState } from 'react';
import { Check, Columns3, Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  CATALOG_PRODUCTS,
  FREQ_AXIS_LABELS,
  type CatalogProduct
} from '../data/catalog';
import type { CopyBundle, Locale } from '../i18n/copy';
import type { CartItem } from '../engines/cart';
import {
  buildComparisonMatrix,
  formatPrice,
  getEffectiveProductPrice,
  MAX_COMPARE_SKUS,
  type CurrencyCode
} from '../engines/commerce';
import { ProductArtwork } from './ProductArtwork';

interface HardwareCompareDrawerProps {
  open: boolean;
  compareIds: string[];
  copy: CopyBundle['compare'];
  locale: Locale;
  currency: CurrencyCode;
  onClose: () => void;
  onAddSku: (productId: string) => void;
  onRemoveSku: (productId: string) => void;
  onClearAll: () => void;
  onLoadPresetTrio: () => void;
  onAddToBag: (item: Omit<CartItem, 'quantity'>) => void;
  onDetentClick: (pitch?: number) => void;
}

const TRACE_COLORS = ['#e04e2b', '#c8a97e', '#38bdf8'];

export const HardwareCompareDrawer: React.FC<HardwareCompareDrawerProps> = ({
  open,
  compareIds,
  copy,
  locale,
  currency,
  onClose,
  onAddSku,
  onRemoveSku,
  onClearAll,
  onLoadPresetTrio,
  onAddToBag,
  onDetentClick
}) => {
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const matrix = buildComparisonMatrix(compareIds);
  const availableToAdd = CATALOG_PRODUCTS.filter((p) => !compareIds.includes(p.id));

  const handleAddCard = (product: CatalogProduct) => {
    onDetentClick(1.2);
    const fin = product.defaultFinish;
    const unitPrice = getEffectiveProductPrice(product, fin);
    onAddToBag({
      lineId: `${product.id}::${fin}`,
      productId: product.id,
      code: product.code,
      name: product.name,
      finishId: fin,
      unitPrice
    });
    setAddedIds((prev) => ({ ...prev, [product.id]: true }));
    window.setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [product.id]: false }));
    }, 1500);
  };

  // Multi-product overlaid SVG frequency response geometry
  const chartW = 680;
  const chartH = 180;
  const padL = 38;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const dbToY = (db: number) => {
    const clamped = Math.max(-12, Math.min(6, db));
    return padT + ((6 - clamped) / 18) * innerH;
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex justify-end bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="surface-primary flex h-full w-full max-w-5xl flex-col overflow-hidden border-l border-hairline shadow-2xl"
      >
        {/* Sticky Drawer Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-[var(--bg-glass)] px-5 py-4 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3">
            <Columns3 className="h-4 w-4 text-[var(--accent-vermilion)]" />
            <div>
              <div className="font-mono-tech text-[9px] tracking-[0.22em] text-[var(--accent-brass)] uppercase">
                {copy.eyebrow}
              </div>
              <h2 className="font-display text-lg font-bold sm:text-xl">
                {copy.title}{' '}
                <span className="font-mono-tech text-xs font-normal text-[var(--text-muted)]">
                  ({matrix.products.length}/{MAX_COMPARE_SKUS})
                </span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {matrix.products.length > 0 && (
              <button
                type="button"
                id="compare-clear-all-btn"
                onClick={() => {
                  onDetentClick(0.9);
                  onClearAll();
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline px-3.5 py-1.5 font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-secondary)] uppercase transition-colors hover:border-[var(--accent-vermilion)] hover:text-[var(--accent-vermilion)]"
              >
                <Trash2 className="h-3 w-3" />
                <span>{copy.clearAll}</span>
              </button>
            )}

            <button
              type="button"
              id="close-compare-btn"
              onClick={onClose}
              aria-label={copy.close}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          <p className="mb-6 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            {copy.subtitle}
          </p>

          {/* Add Missing SKUs Bar (when fewer than 3 selected) */}
          {matrix.products.length < MAX_COMPARE_SKUS && (
            <div className="mb-6 rounded-2xl border border-hairline bg-[var(--bg-secondary)]/70 p-4">
              <div className="mb-2.5 font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                {copy.addSlotTitle} ({matrix.products.length}/{MAX_COMPARE_SKUS})
              </div>
              <div className="flex flex-wrap gap-2">
                {availableToAdd.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    data-compare-quick-add={prod.id}
                    onClick={() => {
                      onDetentClick(1.08);
                      onAddSku(prod.id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-[var(--bg-card)] px-3 py-1.5 font-mono-tech text-[10px] font-medium tracking-[0.1em] uppercase transition-colors hover:border-[var(--accent-vermilion)] hover:text-[var(--accent-vermilion)]"
                  >
                    <Plus className="h-3 w-3 text-[var(--accent-vermilion)]" />
                    <span>{prod.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matrix.products.length === 0 ? (
            <div className="surface-card flex flex-col items-center justify-center rounded-2xl border border-hairline px-6 py-16 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-hairline">
                <Columns3 className="h-5 w-5 text-[var(--text-muted)]" />
              </div>
              <h3 className="font-display text-lg font-semibold">{copy.emptyTitle}</h3>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
                {copy.emptySub}
              </p>
              <button
                type="button"
                id="compare-load-trio-btn"
                onClick={() => {
                  onDetentClick(1.15);
                  onLoadPresetTrio();
                }}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--surface-inverse)] px-6 py-3 text-xs font-semibold tracking-[0.14em] text-[var(--text-inverse)] uppercase transition-opacity hover:opacity-95"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                <span>{copy.loadFlagshipTrio}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Side-by-Side Instrument Cards */}
              <div
                className={`grid grid-cols-1 gap-4 ${
                  matrix.products.length === 1
                    ? 'sm:grid-cols-1 max-w-md'
                    : matrix.products.length === 2
                      ? 'sm:grid-cols-2'
                      : 'md:grid-cols-3'
                }`}
              >
                {matrix.products.map((product, idx) => {
                  const price = getEffectiveProductPrice(product, product.defaultFinish);
                  const traceColor = TRACE_COLORS[idx % TRACE_COLORS.length];
                  const isAdded = Boolean(addedIds[product.id]);

                  return (
                    <div
                      key={product.id}
                      data-compare-column={product.id}
                      className="surface-card flex flex-col justify-between rounded-2xl border border-hairline p-4"
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)]">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: traceColor }}
                            />
                            {product.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onDetentClick(0.92);
                              onRemoveSku(product.id);
                            }}
                            className="font-mono-tech text-[10px] text-[var(--text-muted)] uppercase hover:text-[var(--accent-vermilion)]"
                          >
                            {copy.removeBtn}
                          </button>
                        </div>

                        <div className="surface-stage h-36 rounded-xl border border-hairline p-2">
                          <ProductArtwork
                            productId={product.id}
                            finishId={product.defaultFinish}
                          />
                        </div>

                        <div className="mt-3 flex items-baseline justify-between gap-2">
                          <h3 className="font-display text-base font-bold">{product.name}</h3>
                          <span className="font-mono-tech text-sm font-semibold text-[var(--accent-brass)]">
                            {formatPrice(price, currency)}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                          {locale === 'en' ? product.taglineEn : product.taglineVi}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddCard(product)}
                        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--surface-inverse)] px-4 py-2.5 text-[11px] font-semibold tracking-[0.12em] text-[var(--text-inverse)] uppercase transition-opacity hover:opacity-95"
                      >
                        {isAdded ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                            <span>{copy.added}</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                            <span>{copy.addToBag}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Multi-Product Overlaid Anechoic Frequency Response Chart */}
              <div className="surface-card rounded-2xl border border-hairline p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                    {copy.freqCompareTitle}
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    {matrix.products.map((p, idx) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-medium"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: TRACE_COLORS[idx % TRACE_COLORS.length] }}
                        />
                        {p.name}
                      </span>
                    ))}
                  </div>
                </div>

                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full"
                  role="img"
                  aria-label={copy.freqCompareTitle}
                >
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
                          x={padL - 8}
                          y={y + 3}
                          textAnchor="end"
                          fill="currentColor"
                          fillOpacity="0.5"
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {db > 0 ? `+${db}` : db}
                        </text>
                      </g>
                    );
                  })}

                  {matrix.products.map((product, pIdx) => {
                    const color = TRACE_COLORS[pIdx % TRACE_COLORS.length];
                    const d = product.frequencyCurveDb
                      .map((db, i) => {
                        const x = padL + (i / (product.frequencyCurveDb.length - 1)) * innerW;
                        const y = dbToY(db);
                        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                      })
                      .join(' ');
                    return (
                      <g key={product.id}>
                        <path
                          d={d}
                          fill="none"
                          stroke={color}
                          strokeWidth="2.4"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                        />
                        {product.frequencyCurveDb.map((db, i) => {
                          const x = padL + (i / (product.frequencyCurveDb.length - 1)) * innerW;
                          const y = dbToY(db);
                          return <circle key={i} cx={x} cy={y} r="2.6" fill={color} />;
                        })}
                      </g>
                    );
                  })}

                  {FREQ_AXIS_LABELS.map((lbl, idx) => {
                    if (idx % 2 !== 0 && idx !== FREQ_AXIS_LABELS.length - 1) return null;
                    const x = padL + (idx / (FREQ_AXIS_LABELS.length - 1)) * innerW;
                    return (
                      <text
                        key={lbl}
                        x={x}
                        y={chartH - 7}
                        textAnchor="middle"
                        fill="currentColor"
                        fillOpacity="0.52"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {lbl}
                      </text>
                    );
                  })}
                </svg>
              </div>

              {/* Side-by-Side Normalized Engineering Spec Matrix */}
              <div className="surface-card overflow-hidden rounded-2xl border border-hairline">
                <div className="border-b border-hairline bg-[var(--bg-secondary)] px-5 py-3 font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                  {copy.specsMatrixTitle}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-hairline bg-[var(--bg-primary)]/40">
                        <th className="px-4 py-3 font-mono-tech text-[10px] tracking-[0.16em] text-[var(--text-muted)] uppercase">
                          PARAMETER
                        </th>
                        {matrix.products.map((p, idx) => (
                          <th key={p.id} className="px-4 py-3 font-display text-xs font-bold">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: TRACE_COLORS[idx % TRACE_COLORS.length] }}
                              />
                              {p.name}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {matrix.rows.map((row) => (
                        <tr key={row.key} className="hover:bg-[var(--bg-elevated)]/40">
                          <td className="px-4 py-3 text-[var(--text-muted)]">
                            {locale === 'en' ? row.labelEn : row.labelVi}
                          </td>
                          {row.values.map((val, idx) => (
                            <td
                              key={`${row.key}-${idx}`}
                              className="px-4 py-3 font-mono-tech text-[11px] font-medium text-[var(--text-primary)]"
                            >
                              {val}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
