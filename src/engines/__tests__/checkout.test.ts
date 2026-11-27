import { describe, expect, it } from 'vitest';
import {
  buildMbbankVietQrPayload,
  computeVietQrAmountVnd,
  detectCardBrand,
  formatCardNumberInput,
  formatExpiryInput,
  formatVndGrouped,
  generateDeterministicQrMatrix,
  MBBANK_VIETQR_CONFIG,
  mintOrderCertificate,
  paymentSchema,
  shippingSchema
} from '../checkout';
import { computeCartSummary, type CartItem } from '../cart';
import { USD_TO_VND_RATE } from '../commerce';

describe('Express Checkout Validation & Certificate Engine', () => {
  const validShipping = {
    fullName: 'Truong Van Tinh',
    email: 'tinhkun102@gmail.com',
    phone: '+84 931 467 024',
    address: '42 Nguyen Hue Boulevard, District 1',
    city: 'Ho Chi Minh City',
    country: 'Vietnam',
    postalCode: '700000'
  };

  const validPayment = {
    cardHolder: 'TRUONG VAN TINH',
    cardNumber: '4532 8891 2044 8842',
    expiry: '09/29',
    cvv: '842'
  };

  it('validates shipping and payment schemas with Zod and rejects malformed fields', () => {
    expect(shippingSchema.safeParse(validShipping).success).toBe(true);
    expect(
      shippingSchema.safeParse({ ...validShipping, email: 'invalid-email' }).success
    ).toBe(false);

    expect(paymentSchema.safeParse(validPayment).success).toBe(true);
    expect(
      paymentSchema.safeParse({ ...validPayment, cardNumber: '4532 1111' }).success
    ).toBe(false);
    expect(
      paymentSchema.safeParse({ ...validPayment, expiry: '15/29' }).success
    ).toBe(false);
    expect(
      paymentSchema.safeParse({ ...validPayment, cvv: '12' }).success
    ).toBe(false);
  });

  it('formats credit card numbers, expiry dates, and detects luxury card brands', () => {
    expect(formatCardNumberInput('4532889120448842')).toBe('4532 8891 2044 8842');
    expect(formatExpiryInput('0929')).toBe('09/29');
    expect(detectCardBrand('4532 8891')).toBe('VISA INFINITE');
    expect(detectCardBrand('5412 0011')).toBe('MASTERCARD WORLD');
    expect(detectCardBrand('3782 1100')).toBe('AMEX CENTURION');
    expect(detectCardBrand('9999 0000')).toBe('AETHER BLACK');
  });

  it('mints deterministic Authenticity Certificate with AETH-2026-XXXX serial, 64-char hash, and 21x21 QR matrix', () => {
    const items: CartItem[] = [
      {
        lineId: 'aether-one::obsidian::pedestal::ATELIER',
        productId: 'aether-one',
        code: 'AETH-01',
        name: 'AETHER ONE',
        finishId: 'obsidian',
        standId: 'pedestal',
        engraving: 'ATELIER',
        unitPrice: 2810,
        quantity: 1
      }
    ];
    const summary = computeCartSummary({ items, appliedVoucherCode: 'AETHER15' });
    const iso = '2026-11-26T10:30:00.000Z';

    const certA = mintOrderCertificate({
      shipping: validShipping,
      payment: validPayment,
      items,
      summary,
      issuedIso: iso
    });

    const certB = mintOrderCertificate({
      shipping: validShipping,
      payment: validPayment,
      items,
      summary,
      issuedIso: iso
    });

    expect(certA.serialNumber).toMatch(/^AETH-2026-\d{4}$/);
    expect(certA.receiptHash).toMatch(/^[A-F0-9]{64}$/);
    expect(certA.serialNumber).toBe(certB.serialNumber);
    expect(certA.receiptHash).toBe(certB.receiptHash);
    expect(certA.cardLast4).toBe('8842');

    const qr = generateDeterministicQrMatrix(certA.serialNumber);
    expect(qr.length).toBe(21);
    expect(qr[0].length).toBe(21);
    // Top-left finder corners must be filled
    expect(qr[0][0]).toBe(true);
    expect(qr[3][3]).toBe(true);
  });

  it('exposes exact MBBank (970422) account 0325456574 holder TRUONG VAN TINH VietQR config', () => {
    expect(MBBANK_VIETQR_CONFIG.bankBin).toBe('970422');
    expect(MBBANK_VIETQR_CONFIG.bankName).toBe('MBBank');
    expect(MBBANK_VIETQR_CONFIG.accountNumber).toBe('0325456574');
    expect(MBBANK_VIETQR_CONFIG.accountHolder).toBe('TRUONG VAN TINH');
    expect(MBBANK_VIETQR_CONFIG.template).toBe('compact2');
    expect(MBBANK_VIETQR_CONFIG.flagshipDepositVnd).toBe(10900000);
  });

  it('builds valid MBBank VietQR compact2 image URL with encoded amount, memo, and account holder', () => {
    const payload = buildMbbankVietQrPayload({
      amountVnd: 10900000,
      referenceCode: 'AETH-2026-4412 DEPOSIT',
      settlementMode: 'deposit'
    });

    expect(payload.qrImageUrl).toBe(
      'https://img.vietqr.io/image/970422-0325456574-compact2.png?amount=10900000&addInfo=AETH-2026-4412%20DEPOSIT&accountName=TRUONG%20VAN%20TINH'
    );
    expect(payload.formattedVnd).toBe('10.900.000 VND');
    expect(payload.settlementMode).toBe('deposit');
  });

  it('sanitizes XSS/unsafe characters from VietQR transfer memo and enforces minimum transfer floor', () => {
    const payload = buildMbbankVietQrPayload({
      amountVnd: 100,
      referenceCode: '<script>alert(1)</script> AETH-01'
    });
    expect(payload.transferMemo).not.toContain('<');
    expect(payload.transferMemo).not.toContain('>');
    expect(payload.amountVnd).toBe(10000);
    expect(payload.qrImageUrl.startsWith('https://img.vietqr.io/image/970422-0325456574-compact2.png?')).toBe(true);
  });

  it('computes VietQR VND amount accurately for both deposit (10.9M VND cap) and full settlement modes', () => {
    expect(computeVietQrAmountVnd(2490, 'deposit')).toBe(10900000);
    expect(computeVietQrAmountVnd(2490, 'full')).toBe(2490 * USD_TO_VND_RATE);
    // Small order below 10.9M VND caps deposit to order total
    expect(computeVietQrAmountVnd(320, 'deposit')).toBe(320 * USD_TO_VND_RATE);
    // Empty/zero cart falls back cleanly to 10.9M flagship reservation deposit
    expect(computeVietQrAmountVnd(0, 'deposit')).toBe(10900000);
    expect(computeVietQrAmountVnd(0, 'full')).toBe(10900000);
  });

  it('formats grouped VND amounts cleanly across edge cases', () => {
    expect(formatVndGrouped(10900000)).toBe('10.900.000 VND');
    expect(formatVndGrouped(0)).toBe('0 VND');
    expect(formatVndGrouped(-5000)).toBe('0 VND');
    expect(formatVndGrouped(Number.NaN)).toBe('0 VND');
  });

  it('mints Authenticity Certificate via MBBank VietQR rail without requiring credit card fields', () => {
    const items: CartItem[] = [
      {
        lineId: 'aether-one::obsidian::isolator::VIP3',
        productId: 'aether-one',
        code: 'AETH-01',
        name: 'AETHER ONE',
        finishId: 'obsidian',
        standId: 'isolator',
        engraving: 'VIP3',
        unitPrice: 2490,
        quantity: 1
      }
    ];
    const summary = computeCartSummary({ items, appliedVoucherCode: null });
    const cert = mintOrderCertificate({
      shipping: validShipping,
      paymentMethod: 'vietqr',
      vietQrSettlementMode: 'deposit',
      vietQrAmountVnd: 10900000,
      vietQrReference: 'AETH-2026-9901 DEPOSIT',
      items,
      summary,
      issuedIso: '2026-11-27T07:00:00.000Z'
    });

    expect(cert.paymentMethod).toBe('vietqr');
    expect(cert.cardLast4).toBe('6574');
    expect(cert.vietQrSettlementMode).toBe('deposit');
    expect(cert.vietQrAmountVnd).toBe(10900000);
    expect(cert.vietQrReference).toBe('AETH-2026-9901 DEPOSIT');
    expect(cert.serialNumber).toMatch(/^AETH-2026-\d{4}$/);
  });

  it('falls back to default transfer memo when referenceCode is whitespace-only', () => {
    const payload = buildMbbankVietQrPayload({
      amountVnd: 10900000,
      referenceCode: '   !!!   '
    });
    expect(payload.transferMemo).toBe('AETHER 3D VIP PRO');
  });
});
