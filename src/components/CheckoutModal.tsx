import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Download,
  Lock,
  Printer,
  ShieldCheck,
  Sparkles,
  Wifi,
  X
} from 'lucide-react';
import type { CopyBundle, Locale } from '../i18n/copy';
import type { CartItem, CartSummary } from '../engines/cart';
import { formatPrice, type CurrencyCode } from '../engines/commerce';
import {
  detectCardBrand,
  formatCardNumberInput,
  formatExpiryInput,
  mintOrderCertificate,
  paymentSchema,
  shippingSchema,
  type OrderCertificate,
  type PaymentDetails,
  type ShippingDetails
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
  const [shipping, setShipping] = useState<ShippingDetails>(EMPTY_SHIPPING);
  const [payment, setPayment] = useState<PaymentDetails>(EMPTY_PAYMENT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cardFlipped, setCardFlipped] = useState(false);
  const [cardTilt, setCardTilt] = useState({ rx: 0, ry: 0, sheenX: 50, sheenY: 30 });
  const [certificate, setCertificate] = useState<OrderCertificate | null>(null);

  useEffect(() => {
    if (open) {
      setStep(1);
      setErrors({});
      setCardFlipped(false);
      setCertificate(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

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

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
          {/* STEP 2: LIVE 3D INTERACTIVE METALLIC CREDIT CARD PAYMENT          */}
          {/* ================================================================= */}
          {step === 2 && (
            <form onSubmit={handlePaymentSubmit} className="space-y-6" noValidate>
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
                    {copy.completeOrder} — {formatPrice(summary.total, currency)}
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
                      {certificate.shipping.city}, {certificate.shipping.country} · ••••{' '}
                      {certificate.cardLast4}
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
