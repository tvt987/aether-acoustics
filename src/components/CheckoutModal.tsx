import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Lock,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wifi,
  X
} from 'lucide-react';
import type { CopyBundle, Locale } from '../i18n/copy';
import type { CartItem, CartSummary } from '../engines/cart';
import { formatPrice, type CurrencyCode } from '../engines/commerce';
import {
  buildMbbankVietQrPayload,
  computeVietQrAmountVnd,
  detectCardBrand,
  formatCardNumberInput,
  formatExpiryInput,
  generateDeterministicQrMatrix,
  generateDeterministicSerial,
  mintOrderCertificate,
  paymentSchema,
  shippingSchema,
  type OrderCertificate,
  type PaymentDetails,
  type PaymentMethod,
  type ShippingDetails,
  type VietQrSettlementMode
} from '../engines/checkout';
import { FINISH_OPTIONS } from '../data/catalog';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  summary: CartSummary;
  copy: CopyBundle['checkout'];
  locale: Locale;
  currency: CurrencyCode;
  onClose: () => void;
  onOrderConfirmed: () => void;
  onExportCertificateJson: (cert: OrderCertificate) => void;
  onDetentClick: (pitch?: number) => void;
}

const EMPTY_SHIPPING: ShippingDetails = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  country: '',
  postalCode: ''
};

const EMPTY_PAYMENT: PaymentDetails = {
  cardHolder: '',
  cardNumber: '',
  expiry: '',
  cvv: ''
};

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  items,
  summary,
  copy,
  locale,
  currency,
  onClose,
  onOrderConfirmed,
  onExportCertificateJson,
  onDetentClick
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('vietqr');
  const [settlementMode, setSettlementMode] = useState<VietQrSettlementMode>('deposit');
  const [qrImgFailed, setQrImgFailed] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [shipping, setShipping] = useState<ShippingDetails>(EMPTY_SHIPPING);
  const [payment, setPayment] = useState<PaymentDetails>(EMPTY_PAYMENT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cardFlipped, setCardFlipped] = useState(false);
  const [cardTilt, setCardTilt] = useState({ rx: 0, ry: 0, sheenX: 50, sheenY: 30 });
  const [certificate, setCertificate] = useState<OrderCertificate | null>(null);

  const vietQrReference = useMemo(() => {
    const seed = `${shipping.email || 'ATELIER'}|${summary.total}|${items.length}`;
    return generateDeterministicSerial(seed);
  }, [shipping.email, summary.total, items.length]);

  const vietQrPayload = useMemo(() => {
    const amountVnd = computeVietQrAmountVnd(summary.total, settlementMode);
    return buildMbbankVietQrPayload({
      amountVnd,
      referenceCode: `${vietQrReference} ${settlementMode === 'deposit' ? 'DEPOSIT' : 'FULL'}`,
      settlementMode
    });
  }, [summary.total, settlementMode, vietQrReference]);

  const fallbackQrMatrix = useMemo(
    () => generateDeterministicQrMatrix(`MBBANK:970422:0325456574:${vietQrPayload.amountVnd}:${vietQrPayload.transferMemo}`),
    [vietQrPayload.amountVnd, vietQrPayload.transferMemo]
  );

  useEffect(() => {
    if (open) {
      setStep(1);
      setPaymentMethod('vietqr');
      setSettlementMode('deposit');
      setQrImgFailed(false);
      setCopiedField(null);
      setErrors({});
      setCardFlipped(false);
      setCertificate(null);
    }
  }, [open]);

  useEffect(() => {
    setQrImgFailed(false);
  }, [vietQrPayload.qrImageUrl]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isVi = locale === 'vi';

  const handleCopyText = (fieldKey: string, value: string) => {
    onDetentClick(1.1);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(value).catch(() => undefined);
    }
    setCopiedField(fieldKey);
    window.setTimeout(() => setCopiedField(null), 1600);
  };

  const fillDemoShipping = () => {
    onDetentClick(1.12);
    setShipping({
      fullName: 'Truong Van Tinh',
      email: 'tinhkun102@gmail.com',
      phone: '+84 931 467 024',
      address: '42 Nguyen Hue Boulevard, District 1',
      city: 'Ho Chi Minh City',
      country: 'Vietnam',
      postalCode: '700000'
    });
    setErrors({});
  };

  const fillDemoCard = () => {
    onDetentClick(1.12);
    setPayment({
      cardHolder: 'TRUONG VAN TINH',
      cardNumber: '4532 8891 2044 8842',
      expiry: '09/29',
      cvv: '842'
    });
    setErrors({});
  };

  const handleShippingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = shippingSchema.safeParse(shipping);
    if (!parsed.success) {
      const nextErr: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        nextErr[key] = issue.message;
      }
      setErrors(nextErr);
      return;
    }
    onDetentClick(1.18);
    setErrors({});
    setStep(2);
  };

  const handleVietQrConfirm = () => {
    onDetentClick(1.3);
    setErrors({});
    const minted = mintOrderCertificate({
      shipping,
      paymentMethod: 'vietqr',
      vietQrSettlementMode: settlementMode,
      vietQrAmountVnd: vietQrPayload.amountVnd,
      vietQrReference: vietQrPayload.transferMemo,
      items: [...items],
      summary: { ...summary }
    });
    setCertificate(minted);
    setStep(3);
    onOrderConfirmed();
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentMethod === 'vietqr') {
      handleVietQrConfirm();
      return;
    }
    const parsed = paymentSchema.safeParse(payment);
    if (!parsed.success) {
      const nextErr: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        nextErr[key] = issue.message;
      }
      setErrors(nextErr);
      return;
    }

    onDetentClick(1.3);
    setErrors({});
    const minted = mintOrderCertificate({
      shipping,
      payment: parsed.data,
      paymentMethod: 'card',
      items: [...items],
      summary: { ...summary }
    });
    setCertificate(minted);
    setStep(3);
    onOrderConfirmed();
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setCardTilt({
      rx: (0.5 - py) * 18,
      ry: (px - 0.5) * 22,
      sheenX: Math.round(px * 100),
      sheenY: Math.round(py * 100)
    });
  };

  const resetCardTilt = () => {
    setCardTilt({ rx: 0, ry: 0, sheenX: 50, sheenY: 30 });
  };

  const brand = detectCardBrand(payment.cardNumber);
  const displayCardNumber =
    payment.cardNumber.trim() || '4532 •••• •••• ••••';
  const displayCardHolder = payment.cardHolder.trim().toUpperCase() || 'ATELIER COLLECTOR';
  const displayExpiry = payment.expiry.trim() || 'MM/YY';
  const displayCvv = payment.cvv.trim() || '•••';

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="surface-primary relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-hairline shadow-2xl"
      >
        {/* Top Modal Header + 3-Step Bar */}
        <div className="sticky top-0 z-20 border-b border-hairline bg-[var(--bg-glass)] px-6 py-5 backdrop-blur-xl sm:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 text-[var(--accent-brass)]" />
              <h2 className="font-display text-lg font-bold sm:text-xl">{copy.title}</h2>
            </div>
            <button
              type="button"
              id="close-checkout-btn"
              onClick={onClose}
              aria-label="Close checkout"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { idx: 1, label: copy.step1 },
              { idx: 2, label: copy.step2 },
              { idx: 3, label: copy.step3 }
            ].map((s) => (
              <div
                key={s.idx}
                className={`rounded-full border px-3 py-1.5 text-center font-mono-tech text-[10px] tracking-[0.12em] uppercase transition-colors ${
                  step === s.idx
                    ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] font-semibold text-white'
                    : step > s.idx
                      ? 'border-[var(--accent-brass)] text-[var(--accent-brass)]'
                      : 'border-hairline text-[var(--text-muted)]'
                }`}
              >
                {s.label}
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {/* ================================================================= */}
          {/* STEP 1: CONCIERGE SHIPPING (ZOD VALIDATED)                        */}
          {/* ================================================================= */}
          {step === 1 && (
            <form onSubmit={handleShippingSubmit} className="space-y-5" noValidate>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="font-mono-tech text-xs text-[var(--text-secondary)]">
                  {copy.step1} · {formatPrice(summary.total, currency)}
                </div>
                <button
                  type="button"
                  id="fill-demo-shipping-btn"
                  onClick={fillDemoShipping}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-brass)] px-3.5 py-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[var(--accent-brass)] uppercase transition-colors hover:bg-[var(--accent-brass)] hover:text-[#0b0b0d]"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{copy.fillDemo}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.fullName}
                  </label>
                  <input
                    name="fullName"
                    value={shipping.fullName}
                    onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                    className="w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.fullName && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">{errors.fullName}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.email}
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={shipping.email}
                    onChange={(e) => setShipping({ ...shipping, email: e.target.value })}
                    className="w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.email && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">{errors.email}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.phone}
                  </label>
                  <input
                    name="phone"
                    value={shipping.phone}
                    onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                    className="w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.phone && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">{errors.phone}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.country}
                  </label>
                  <input
                    name="country"
                    value={shipping.country}
                    onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                    className="w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.country && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">{errors.country}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.address}
                  </label>
                  <input
                    name="address"
                    value={shipping.address}
                    onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                    className="w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.address && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">{errors.address}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.city}
                  </label>
                  <input
                    name="city"
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                    className="w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.city && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">{errors.city}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.postalCode}
                  </label>
                  <input
                    name="postalCode"
                    value={shipping.postalCode}
                    onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                    className="font-mono-tech w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.postalCode && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">
                      {errors.postalCode}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <button
                  type="submit"
                  id="checkout-step1-next"
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--surface-inverse)] px-7 py-3.5 text-xs font-semibold tracking-[0.16em] text-[var(--text-inverse)] uppercase transition-all hover:opacity-95"
                >
                  <span>{copy.continuePayment}</span>
                  <ArrowRight className="h-4 w-4 text-[var(--accent-vermilion)]" />
                </button>
              </div>
            </form>
          )}

          {/* ================================================================= */}
          {/* STEP 2: MBBANK VIETQR INSTANT TRANSFER & 3D TITANIUM CARD RAIL    */}
          {/* ================================================================= */}
          {step === 2 && (
            <form onSubmit={handlePaymentSubmit} className="space-y-6" noValidate>
              {/* Payment Rail Switcher */}
              <div
                className="grid grid-cols-2 gap-2 rounded-2xl border border-hairline bg-[var(--bg-card)] p-1.5"
                role="tablist"
                aria-label="Payment method"
              >
                <button
                  type="button"
                  role="tab"
                  id="payment-tab-vietqr"
                  aria-selected={paymentMethod === 'vietqr'}
                  onClick={() => {
                    onDetentClick(1.1);
                    setPaymentMethod('vietqr');
                    setErrors({});
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-mono-tech text-[11px] font-semibold tracking-[0.12em] uppercase transition-all ${
                    paymentMethod === 'vietqr'
                      ? 'bg-[var(--surface-inverse)] text-[var(--text-inverse)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                  <span>{isVi ? 'MBBank VietQR 24/7' : 'MBBank VietQR'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  id="payment-tab-card"
                  aria-selected={paymentMethod === 'card'}
                  onClick={() => {
                    onDetentClick(1.05);
                    setPaymentMethod('card');
                    setErrors({});
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-mono-tech text-[11px] font-semibold tracking-[0.12em] uppercase transition-all ${
                    paymentMethod === 'card'
                      ? 'bg-[var(--surface-inverse)] text-[var(--text-inverse)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                  <span>{isVi ? 'Thẻ Kim Loại 3D' : '3D Metallic Card'}</span>
                </button>
              </div>

              {paymentMethod === 'vietqr' ? (
                <div id="mbbank-vietqr-panel" className="space-y-5">
                  {/* Deposit (10.9M VND) vs Full Settlement Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-3">
                    <div className="flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                      <Building2 className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                      <span>{isVi ? 'Hình Thức Thanh Toán' : 'Settlement Mode'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        id="vietqr-mode-deposit"
                        onClick={() => {
                          onDetentClick(1.08);
                          setSettlementMode('deposit');
                        }}
                        className={`rounded-full border px-3 py-1 font-mono-tech text-[10px] font-semibold tracking-[0.1em] uppercase transition-all ${
                          settlementMode === 'deposit'
                            ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)]/15 text-[var(--accent-vermilion)]'
                            : 'border-hairline text-[var(--text-secondary)] hover:border-hairline-strong'
                        }`}
                      >
                        {isVi ? 'Đặt Cọc Chế Tác (10.900.000 VND)' : 'Bespoke Deposit (10.9M VND)'}
                      </button>
                      <button
                        type="button"
                        id="vietqr-mode-full"
                        onClick={() => {
                          onDetentClick(1.08);
                          setSettlementMode('full');
                        }}
                        className={`rounded-full border px-3 py-1 font-mono-tech text-[10px] font-semibold tracking-[0.1em] uppercase transition-all ${
                          settlementMode === 'full'
                            ? 'border-[var(--accent-brass)] bg-[var(--accent-brass)]/15 text-[var(--accent-brass)]'
                            : 'border-hairline text-[var(--text-secondary)] hover:border-hairline-strong'
                        }`}
                      >
                        {isVi ? 'Thanh Toán 100%' : 'Full Settlement'}
                      </button>
                    </div>
                  </div>

                  {/* Live MBBank VietQR Card + Structured Banking Ledger */}
                  <div className="grid grid-cols-1 items-center gap-5 rounded-2xl border border-[var(--accent-brass)]/45 bg-[var(--bg-card)] p-5 sm:grid-cols-12">
                    <div className="flex flex-col items-center sm:col-span-5">
                      <div className="w-full max-w-[230px] overflow-hidden rounded-2xl border border-hairline bg-white p-2.5 shadow-lg">
                        {!qrImgFailed ? (
                          <img
                            id="mbbank-vietqr-img"
                            src={vietQrPayload.qrImageUrl}
                            alt={`MBBank VietQR ${vietQrPayload.bankBin} ${vietQrPayload.accountNumber} ${vietQrPayload.accountHolder}`}
                            loading="eager"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() => setQrImgFailed(true)}
                            className="h-auto w-full rounded-xl object-contain"
                          />
                        ) : (
                          <div className="flex flex-col items-center p-2">
                            <svg
                              viewBox={`0 0 ${fallbackQrMatrix.length} ${fallbackQrMatrix.length}`}
                              className="h-44 w-44"
                              role="img"
                              aria-label="MBBank VietQR Fallback Matrix"
                            >
                              <rect
                                width={fallbackQrMatrix.length}
                                height={fallbackQrMatrix.length}
                                fill="#ffffff"
                              />
                              {fallbackQrMatrix.map((row, r) =>
                                row.map((filled, c) =>
                                  filled ? (
                                    <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0b0b0d" />
                                  ) : null
                                )
                              )}
                            </svg>
                            <span className="font-mono-tech mt-2 text-[9px] font-semibold text-[#0b0b0d]">
                              MBBank · 0325456574
                            </span>
                          </div>
                        )}
                      </div>
                      <span className="font-mono-tech mt-2 text-[9px] tracking-[0.16em] text-[var(--text-muted)] uppercase">
                        NAPAS 24/7 · VIETQR COMPACT2
                      </span>
                    </div>

                    <div className="space-y-3 sm:col-span-7">
                      <div className="flex items-center justify-between border-b border-hairline pb-2.5">
                        <div>
                          <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[var(--accent-brass)] uppercase">
                            {isVi ? 'NGÂN HÀNG THỤ HƯỞNG CHÍNH THỨC' : 'OFFICIAL ATELIER SETTLEMENT BANK'}
                          </div>
                          <div className="font-display mt-0.5 text-lg font-bold">
                            {vietQrPayload.bankName}{' '}
                            <span className="font-mono-tech text-xs font-normal text-[var(--text-muted)]">
                              (BIN {vietQrPayload.bankBin})
                            </span>
                          </div>
                        </div>
                        <span className="font-mono-tech rounded-full border border-[var(--accent-emerald)]/40 bg-[var(--accent-emerald)]/12 px-2.5 py-0.5 text-[9px] font-semibold text-[var(--accent-emerald)]">
                          LIVE QR
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between rounded-xl border border-hairline bg-[var(--bg-primary)] px-3.5 py-2.5">
                          <div>
                            <div className="font-mono-tech text-[9px] text-[var(--text-muted)] uppercase">
                              {isVi ? 'SỐ TÀI KHOẢN' : 'ACCOUNT NUMBER'}
                            </div>
                            <div
                              id="vietqr-account-number"
                              className="font-mono-tech text-sm font-bold tracking-[0.14em]"
                            >
                              {vietQrPayload.accountNumber}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyText('acc', vietQrPayload.accountNumber)}
                            className="inline-flex items-center gap-1 rounded-full border border-hairline px-2.5 py-1 font-mono-tech text-[9px] uppercase hover:border-hairline-strong"
                          >
                            {copiedField === 'acc' ? (
                              <Check className="h-3 w-3 text-[var(--accent-emerald)]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>{copiedField === 'acc' ? 'COPIED' : 'COPY'}</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between rounded-xl border border-hairline bg-[var(--bg-primary)] px-3.5 py-2.5">
                          <div>
                            <div className="font-mono-tech text-[9px] text-[var(--text-muted)] uppercase">
                              {isVi ? 'CHỦ TÀI KHOẢN' : 'ACCOUNT HOLDER'}
                            </div>
                            <div
                              id="vietqr-account-holder"
                              className="font-mono-tech text-sm font-bold tracking-[0.08em]"
                            >
                              {vietQrPayload.accountHolder}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between rounded-xl border border-hairline bg-[var(--bg-primary)] px-3.5 py-2.5">
                          <div>
                            <div className="font-mono-tech text-[9px] text-[var(--text-muted)] uppercase">
                              {isVi ? 'SỐ TIỀN CHUYỂN KHOẢN' : 'TRANSFER AMOUNT'}
                            </div>
                            <div
                              id="vietqr-amount-vnd"
                              className="font-mono-tech text-base font-bold text-[var(--accent-vermilion)]"
                            >
                              {vietQrPayload.formattedVnd}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between rounded-xl border border-hairline bg-[var(--bg-primary)] px-3.5 py-2.5">
                          <div className="min-w-0 pr-2">
                            <div className="font-mono-tech text-[9px] text-[var(--text-muted)] uppercase">
                              {isVi ? 'NỘI DUNG CHUYỂN KHOẢN' : 'TRANSFER MEMO'}
                            </div>
                            <div className="font-mono-tech truncate text-xs font-semibold text-[var(--accent-brass)]">
                              {vietQrPayload.transferMemo}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyText('memo', vietQrPayload.transferMemo)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-hairline px-2.5 py-1 font-mono-tech text-[9px] uppercase hover:border-hairline-strong"
                          >
                            {copiedField === 'memo' ? (
                              <Check className="h-3 w-3 text-[var(--accent-emerald)]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>{copiedField === 'memo' ? 'COPIED' : 'COPY'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
                      {copy.cardFlipHint}
                    </span>
                    <button
                      type="button"
                      id="fill-demo-card-btn"
                      onClick={fillDemoCard}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-brass)] px-3.5 py-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[var(--accent-brass)] uppercase transition-colors hover:bg-[var(--accent-brass)] hover:text-[#0b0b0d]"
                    >
                      <CreditCard className="h-3 w-3" />
                      <span>{copy.fillDemoCard}</span>
                    </button>
                  </div>

                  {/* 3D Tiltable & Flippable Metallic Titanium Black Card */}
                  <div
                    className="card-3d-scene mx-auto max-w-[400px] py-2"
                onPointerMove={handleCardPointerMove}
                onPointerLeave={resetCardTilt}
              >
                <div
                  className="card-3d-inner relative aspect-[1.586/1] w-full rounded-2xl shadow-2xl"
                  style={{
                    transform: `rotateX(${cardTilt.rx}deg) rotateY(${
                      cardFlipped ? 180 + cardTilt.ry : cardTilt.ry
                    }deg)`
                  }}
                >
                  {/* FRONT FACE */}
                  <div
                    className="card-3d-face absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-6 text-[#f4f2ed]"
                    style={{
                      background: `radial-gradient(circle at ${cardTilt.sheenX}% ${cardTilt.sheenY}%, rgba(200,169,126,0.28) 0%, rgba(24,26,32,0.96) 52%, #0e0f13 100%)`
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-display text-xs font-bold tracking-[0.26em]">
                          AETHER
                        </div>
                        <div className="font-mono-tech text-[9px] tracking-[0.2em] text-[#c8a97e]">
                          {brand}
                        </div>
                      </div>
                      <Wifi className="h-5 w-5 rotate-90 text-white/60" />
                    </div>

                    {/* Machined Gold EMV Chip */}
                    <div className="flex items-center justify-between">
                      <div className="h-9 w-12 rounded-md border border-[#e6cfa8]/50 bg-gradient-to-br from-[#e7d1aa] via-[#c8a97e] to-[#7d6340] p-1">
                        <div className="grid h-full w-full grid-cols-3 gap-0.5 opacity-45">
                          <span className="border border-black/40" />
                          <span className="border border-black/40" />
                          <span className="border border-black/40" />
                        </div>
                      </div>
                      <span className="font-mono-tech text-[10px] tracking-[0.22em] text-white/45">
                        TITANIUM EDITION
                      </span>
                    </div>

                    <div>
                      <div className="font-mono-tech text-lg tracking-[0.22em] sm:text-xl">
                        {displayCardNumber}
                      </div>
                      <div className="mt-3 flex items-end justify-between">
                        <div>
                          <div className="font-mono-tech text-[8px] tracking-[0.2em] text-white/45 uppercase">
                            CARDHOLDER
                          </div>
                          <div className="font-mono-tech mt-0.5 text-xs tracking-[0.14em] uppercase">
                            {displayCardHolder}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono-tech text-[8px] tracking-[0.2em] text-white/45 uppercase">
                            VALID THRU
                          </div>
                          <div className="font-mono-tech mt-0.5 text-xs tracking-[0.16em]">
                            {displayExpiry}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* BACK FACE (Revealed when CVV focused) */}
                  <div
                    className="card-3d-face card-3d-back absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-white/15 py-6 text-[#f4f2ed]"
                    style={{
                      background:
                        'linear-gradient(145deg, #1b1d24 0%, #0d0e12 58%, #181a21 100%)'
                    }}
                  >
                    <div className="h-11 w-full bg-[#060608]" />
                    <div className="px-6">
                      <div className="font-mono-tech mb-1 text-right text-[9px] tracking-[0.2em] text-white/50">
                        SECURITY CODE / CVV
                      </div>
                      <div className="flex items-center justify-end rounded bg-[#ece8df] px-4 py-2 font-mono-tech text-sm font-bold tracking-[0.26em] text-[#111216]">
                        {displayCvv}
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-6 font-mono-tech text-[9px] tracking-[0.18em] text-white/45">
                      <span>256-BIT ZERO-KNOWLEDGE ENCRYPTED</span>
                      <span className="text-[#e04e2b]">AETHER ATELIER</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment Inputs */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.cardHolder}
                  </label>
                  <input
                    name="cardHolder"
                    value={payment.cardHolder}
                    onFocus={() => setCardFlipped(false)}
                    onChange={(e) =>
                      setPayment({ ...payment, cardHolder: e.target.value.toUpperCase() })
                    }
                    className="font-mono-tech w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm tracking-[0.1em] uppercase outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.cardHolder && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">
                      {errors.cardHolder}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.cardNumber}
                  </label>
                  <input
                    name="cardNumber"
                    inputMode="numeric"
                    value={payment.cardNumber}
                    onFocus={() => setCardFlipped(false)}
                    onChange={(e) =>
                      setPayment({
                        ...payment,
                        cardNumber: formatCardNumberInput(e.target.value)
                      })
                    }
                    placeholder="4532 8891 2044 8842"
                    className="font-mono-tech w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm tracking-[0.18em] outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.cardNumber && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">
                      {errors.cardNumber}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.expiry}
                  </label>
                  <input
                    name="expiry"
                    inputMode="numeric"
                    value={payment.expiry}
                    onFocus={() => setCardFlipped(false)}
                    onChange={(e) =>
                      setPayment({ ...payment, expiry: formatExpiryInput(e.target.value) })
                    }
                    placeholder="09/29"
                    className="font-mono-tech w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm tracking-[0.18em] outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.expiry && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">
                      {errors.expiry}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {copy.fields.cvv}
                  </label>
                  <input
                    name="cvv"
                    inputMode="numeric"
                    maxLength={4}
                    value={payment.cvv}
                    onFocus={() => setCardFlipped(true)}
                    onBlur={() => setCardFlipped(false)}
                    onChange={(e) =>
                      setPayment({ ...payment, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })
                    }
                    placeholder="842"
                    className="font-mono-tech w-full rounded-xl border border-hairline bg-[var(--bg-card)] px-4 py-2.5 text-sm tracking-[0.22em] outline-none focus:border-[var(--accent-vermilion)]"
                  />
                  {errors.cvv && (
                    <p className="mt-1 text-[11px] text-[var(--accent-vermilion)]">{errors.cvv}</p>
                  )}
                </div>
              </div>
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onDetentClick(0.92);
                    setStep(1);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-hairline px-5 py-3 text-xs font-semibold tracking-[0.12em] uppercase hover:border-hairline-strong"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{copy.backShipping}</span>
                </button>

                <button
                  type="submit"
                  id="checkout-step2-submit"
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-vermilion)] px-7 py-3.5 text-xs font-semibold tracking-[0.16em] text-white uppercase shadow-lg transition-all hover:opacity-95"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {paymentMethod === 'vietqr'
                      ? `${isVi ? 'Xác Nhận VietQR & Xuất Chứng Thư' : 'Confirm VietQR & Mint Certificate'} — ${vietQrPayload.formattedVnd}`
                      : `${copy.completeOrder} — ${formatPrice(summary.total, currency)}`}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* ================================================================= */}
          {/* STEP 3: OFFICIAL DIGITAL AUTHENTICITY CERTIFICATE                 */}
          {/* ================================================================= */}
          {step === 3 && certificate && (
            <div className="space-y-6">
              <div
                id="aether-certificate-print"
                className="surface-card relative overflow-hidden rounded-2xl border border-[var(--accent-brass)]/50 p-6 sm:p-8"
              >
                {/* Architectural Corner Marks */}
                <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-6">
                  <div>
                    <div className="flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.22em] text-[var(--accent-emerald)] uppercase">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{copy.cert.eyebrow}</span>
                    </div>
                    <h3 className="font-display mt-2 text-2xl font-bold sm:text-3xl">
                      {copy.cert.title}
                    </h3>
                    <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
                      {copy.cert.subtitle}
                    </p>
                  </div>

                  {/* Deterministic Crisp Procedural SVG QR Code */}
                  <div className="rounded-xl border border-hairline bg-white p-2.5 shadow-sm">
                    <svg
                      viewBox={`0 0 ${certificate.qrMatrix.length} ${certificate.qrMatrix.length}`}
                      className="h-24 w-24"
                      role="img"
                      aria-label={`Authenticity QR ${certificate.serialNumber}`}
                    >
                      <rect
                        width={certificate.qrMatrix.length}
                        height={certificate.qrMatrix.length}
                        fill="#ffffff"
                      />
                      {certificate.qrMatrix.map((row, r) =>
                        row.map((filled, c) =>
                          filled ? (
                            <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0b0b0d" />
                          ) : null
                        )
                      )}
                    </svg>
                  </div>
                </div>

                {/* Serial & Hash Provenance Grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-hairline bg-[var(--bg-primary)] p-4">
                    <div className="font-mono-tech text-[9px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                      {copy.cert.serialLabel}
                    </div>
                    <div
                      id="certificate-serial-number"
                      className="font-mono-tech mt-1 text-lg font-bold tracking-[0.14em] text-[var(--accent-brass)]"
                    >
                      {certificate.serialNumber}
                    </div>
                  </div>

                  <div className="rounded-xl border border-hairline bg-[var(--bg-primary)] p-4">
                    <div className="font-mono-tech text-[9px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                      {copy.cert.ownerLabel}
                    </div>
                    <div className="mt-1 text-sm font-semibold">
                      {certificate.shipping.fullName}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                      {certificate.shipping.city}, {certificate.shipping.country} ·{' '}
                      {certificate.paymentMethod === 'vietqr'
                        ? `MBBank VietQR · •••• ${certificate.cardLast4}`
                        : `•••• ${certificate.cardLast4}`}
                    </div>
                  </div>

                  <div className="rounded-xl border border-hairline bg-[var(--bg-primary)] p-4 sm:col-span-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tech text-[9px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                        {copy.cert.hashLabel}
                      </span>
                      <span className="font-mono-tech text-[9px] text-[var(--text-muted)]">
                        {new Date(certificate.issuedIso).toUTCString()}
                      </span>
                    </div>
                    <div className="font-mono-tech mt-1 break-all text-[11px] tracking-[0.08em] text-[var(--text-secondary)]">
                      SHA256:{certificate.receiptHash}
                    </div>
                  </div>
                </div>

                {/* Itemized Ledger */}
                <div className="mt-6">
                  <div className="mb-2.5 font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                    {copy.cert.ledgerTitle}
                  </div>
                  <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-hairline">
                    {certificate.items.map((item) => (
                      <div
                        key={item.lineId}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <div>
                          <span className="font-semibold">{item.name}</span>
                          <span className="ml-2 text-[var(--text-muted)]">
                            ×{item.quantity} ·{' '}
                            {locale === 'en'
                              ? FINISH_OPTIONS[item.finishId].nameEn
                              : FINISH_OPTIONS[item.finishId].nameVi}
                            {item.engraving ? ` · [${item.engraving}]` : ''}
                          </span>
                        </div>
                        <span className="font-mono-tech font-semibold">
                          {formatPrice(item.unitPrice * item.quantity, currency)}
                        </span>
                      </div>
                    ))}

                    {certificate.summary.discount > 0 && (
                      <div className="flex items-center justify-between px-4 py-2.5 text-xs text-[var(--accent-emerald)]">
                        <span>Privilege Code ({certificate.summary.activeVoucherCode})</span>
                        <span className="font-mono-tech">
                          -{formatPrice(certificate.summary.discount, currency)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between bg-[var(--bg-secondary)] px-4 py-3 text-sm font-bold">
                      <span>TOTAL AUTHORIZED</span>
                      <span className="font-mono-tech text-base">
                        {formatPrice(certificate.summary.total, currency)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onDetentClick(1.08);
                      window.print();
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-hairline-strong px-5 py-3 text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[var(--bg-elevated)]"
                  >
                    <Printer className="h-4 w-4 text-[var(--accent-brass)]" />
                    <span>{copy.cert.printBtn}</span>
                  </button>

                  <button
                    type="button"
                    id="certificate-export-json-btn"
                    onClick={() => {
                      onDetentClick(1.12);
                      onExportCertificateJson(certificate);
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-brass)]/60 px-5 py-3 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--accent-brass)] uppercase hover:bg-[var(--accent-brass)] hover:text-[#0b0b0d]"
                  >
                    <Download className="h-4 w-4" />
                    <span>{copy.cert.exportJsonBtn}</span>
                  </button>
                </div>

                <button
                  type="button"
                  id="certificate-done-btn"
                  onClick={() => {
                    onDetentClick(1.0);
                    onClose();
                  }}
                  className="rounded-full bg-[var(--surface-inverse)] px-7 py-3 text-xs font-semibold tracking-[0.14em] text-[var(--text-inverse)] uppercase"
                >
                  {copy.cert.doneBtn}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
