import { describe, expect, it } from 'vitest';
import {
  detectCardBrand,
  formatCardNumberInput,
  formatExpiryInput,
  generateDeterministicQrMatrix,
  mintOrderCertificate,
  paymentSchema,
  shippingSchema
} from '../checkout';
import { computeCartSummary, type CartItem } from '../cart';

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
});
