import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  X
} from 'lucide-react';
import { FINISH_OPTIONS, STAND_OPTIONS } from '../data/catalog';
import type { CopyBundle, Locale } from '../i18n/copy';
import type { CartItem, CartSummary } from '../engines/cart';
import { formatPrice, type CurrencyCode } from '../engines/commerce';
import { evaluateVoucherApplication, VOUCHER_CHIPS } from '../engines/voucher';
import { ProductArtwork } from './ProductArtwork';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  summary: CartSummary;
  copy: CopyBundle['cart'];
  locale: Locale;
  currency: CurrencyCode;
  onClose: () => void;
  onIncrement: (lineId: string) => void;
  onDecrement: (lineId: string) => void;
  onRemove: (lineId: string) => void;
  onApplyVoucher: (code: string) => void;
  onRemoveVoucher: () => void;
  onProceedCheckout: () => void;
  onExplore: () => void;
  onDetentClick: (pitch?: number) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  summary,
  copy,
  locale,
  currency,
  onClose,
  onIncrement,
  onDecrement,
  onRemove,
  onApplyVoucher,
  onRemoveVoucher,
  onProceedCheckout,
  onExplore,
  onDetentClick
}) => {
  const [voucherInput, setVoucherInput] = useState('');
  const [voucherFeedback, setVoucherFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submitVoucher = (raw: string) => {
    onDetentClick(1.1);
    const result = evaluateVoucherApplication({
      rawCode: raw,
      subtotal: summary.subtotal,
      currentlyAppliedCode: summary.activeVoucherCode
    });

    if (result.ok && result.code) {
      onApplyVoucher(result.code);
      setVoucherInput('');
      setVoucherFeedback({
        type: 'success',
        text: locale === 'en' ? result.messageEn : result.messageVi
      });
    } else {
      setVoucherFeedback({
        type: 'error',
        text: locale === 'en' ? result.messageEn : result.messageVi
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex justify-end bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="surface-primary flex h-full w-full max-w-md flex-col border-l border-hairline shadow-2xl"
      >
        {/* Top Drawer Bar */}
        <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[var(--accent-vermilion)]" />
            <h2 className="font-display text-lg font-bold">{copy.title}</h2>
            <span className="font-mono-tech rounded-full border border-hairline px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
              {summary.itemCount}
            </span>
          </div>
          <button
            type="button"
            id="close-bag-btn"
            onClick={onClose}
            aria-label="Close bag"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Complimentary Insured Courier Threshold Progress */}
        {items.length > 0 && (
          <div className="surface-secondary border-b border-hairline px-6 py-3.5">
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                <span className="font-medium">
                  {summary.freeCourierUnlocked
                    ? copy.courierUnlocked
                    : `${copy.courierRemainingPrefix} ${formatPrice(
                        summary.remainingForFreeCourier,
                        currency
                      )} ${copy.courierRemainingSuffix}`}
                </span>
              </div>
              <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                {summary.freeCourierProgressPct}%
              </span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent-brass)] transition-all duration-500"
                style={{ width: `${summary.freeCourierProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Item List */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-hairline">
                <ShoppingBag className="h-5 w-5 text-[var(--text-muted)]" />
              </div>
              <h3 className="font-display text-lg font-semibold">{copy.emptyTitle}</h3>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-[var(--text-secondary)]">
                {copy.emptySub}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExplore();
                }}
                className="mt-6 rounded-full border border-hairline-strong px-5 py-2.5 text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[var(--surface-inverse)] hover:text-[var(--text-inverse)]"
              >
                {copy.exploreBtn}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => {
                const finish = FINISH_OPTIONS[item.finishId];
                const stand = item.standId ? STAND_OPTIONS[item.standId] : null;

                return (
                  <div
                    key={item.lineId}
                    className="surface-card flex gap-4 rounded-2xl border border-hairline p-4"
                  >
                    <div className="surface-stage h-20 w-20 shrink-0 rounded-xl border border-hairline p-1.5">
                      <ProductArtwork productId={item.productId} finishId={item.finishId} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[var(--text-muted)]">
                            {item.code}
                          </div>
                          <h4 className="font-display text-sm font-bold">{item.name}</h4>
                        </div>
                        <span className="font-mono-tech text-sm font-semibold">
                          {formatPrice(item.unitPrice * item.quantity, currency)}
                        </span>
                      </div>

                      <div className="mt-1 space-y-0.5 text-[11px] text-[var(--text-secondary)]">
                        <div>{locale === 'en' ? finish.nameEn : finish.nameVi}</div>
                        {stand && <div>{locale === 'en' ? stand.nameEn : stand.nameVi}</div>}
                        {item.engraving && (
                          <div className="font-mono-tech inline-flex items-center gap-1.5 rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[9px] tracking-[0.16em] text-[var(--accent-brass)]">
                            <span>{copy.engravingTag}:</span>
                            <span>{item.engraving}</span>
                          </div>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-full border border-hairline">
                          <button
                            type="button"
                            onClick={() => {
                              onDetentClick(0.9);
                              onDecrement(item.lineId);
                            }}
                            aria-label="Decrease quantity"
                            className="flex h-7 w-7 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="font-mono-tech w-7 text-center text-xs font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onDetentClick(1.1);
                              onIncrement(item.lineId);
                            }}
                            aria-label="Increase quantity"
                            className="flex h-7 w-7 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onDetentClick(0.85);
                            onRemove(item.lineId);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] transition-colors hover:text-[var(--accent-vermilion)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{copy.remove}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Voucher Engine & Ledger Footer */}
        {items.length > 0 && (
          <div className="surface-secondary border-t border-hairline px-6 py-5">
            {/* Voucher Input */}
            <div className="mb-4">
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="voucher-code-input"
                  className="font-mono-tech flex items-center gap-1.5 text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase"
                >
                  <Tag className="h-3 w-3 text-[var(--accent-brass)]" />
                  <span>{copy.voucherLabel}</span>
                </label>

                {summary.activeVoucherCode && (
                  <button
                    type="button"
                    onClick={() => {
                      onDetentClick(0.9);
                      onRemoveVoucher();
                      setVoucherFeedback(null);
                    }}
                    className="font-mono-tech text-[10px] text-[var(--accent-vermilion)] uppercase hover:underline"
                  >
                    {summary.activeVoucherCode} · {copy.voucherRemove}
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitVoucher(voucherInput);
                }}
                className="flex gap-2"
              >
                <input
                  id="voucher-code-input"
                  type="text"
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                  placeholder={copy.voucherPlaceholder}
                  className="font-mono-tech flex-1 rounded-full border border-hairline bg-[var(--bg-primary)] px-4 py-2 text-xs tracking-[0.14em] uppercase outline-none focus:border-[var(--accent-vermilion)]"
                />
                <button
                  type="submit"
                  id="apply-voucher-btn"
                  className="rounded-full border border-hairline-strong px-4 py-2 font-mono-tech text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors hover:bg-[var(--surface-inverse)] hover:text-[var(--text-inverse)]"
                >
                  {copy.voucherApply}
                </button>
              </form>

              {/* Subtle Studio Code Test Chips */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-[var(--text-muted)]">{copy.voucherHints}</span>
                {VOUCHER_CHIPS.map((chip) => (
                  <button
                    key={chip.code}
                    type="button"
                    data-voucher-chip={chip.code}
                    onClick={() => submitVoucher(chip.code)}
                    className={`font-mono-tech rounded-full border px-2 py-0.5 text-[10px] transition-colors ${
                      summary.activeVoucherCode === chip.code
                        ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)]/15 text-[var(--accent-vermilion)]'
                        : 'border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {chip.code}
                  </button>
                ))}
              </div>

              {voucherFeedback && (
                <div
                  id="voucher-feedback-msg"
                  className={`mt-2 text-[11px] font-medium ${
                    voucherFeedback.type === 'success'
                      ? 'text-[var(--accent-emerald)]'
                      : 'text-[var(--accent-vermilion)]'
                  }`}
                >
                  {voucherFeedback.text}
                </div>
              )}
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-2 border-t border-hairline pt-4 text-xs">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>{copy.subtotal}</span>
                <span className="font-mono-tech">{formatPrice(summary.subtotal, currency)}</span>
              </div>

              {summary.discount > 0 && (
                <div
                  id="cart-discount-row"
                  className="flex justify-between text-[var(--accent-emerald)]"
                >
                  <span>
                    {copy.discount} ({summary.activeVoucherCode})
                  </span>
                  <span className="font-mono-tech">-{formatPrice(summary.discount, currency)}</span>
                </div>
              )}

              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>{copy.shipping}</span>
                <span className="font-mono-tech">
                  {summary.shippingFee === 0
                    ? copy.shippingFree
                    : formatPrice(summary.shippingFee, currency)}
                </span>
              </div>

              <div className="flex items-baseline justify-between border-t border-hairline pt-3 text-sm font-semibold">
                <span>{copy.total}</span>
                <span
                  id="cart-total-amount"
                  className={`font-mono-tech ${currency === 'VND' ? 'text-base' : 'text-xl'}`}
                >
                  {formatPrice(summary.total, currency)}
                </span>
              </div>
            </div>

            <button
              type="button"
              id="proceed-checkout-btn"
              onClick={() => {
                onDetentClick(1.22);
                onProceedCheckout();
              }}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--surface-inverse)] px-6 py-4 text-xs font-semibold tracking-[0.16em] text-[var(--text-inverse)] uppercase transition-all hover:opacity-95"
            >
              <span>{copy.checkoutBtn}</span>
              <ArrowRight className="h-4 w-4 text-[var(--accent-vermilion)]" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
