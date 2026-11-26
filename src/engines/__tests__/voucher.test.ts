import { describe, expect, it } from 'vitest';
import {
  computeVoucherDiscount,
  evaluateVoucherApplication,
  isVoucherStillEligible
} from '../voucher';

describe('Idempotent Voucher & Privilege Code Engine', () => {
  it('applies percentage discount AETHER15 cleanly regardless of casing or spaces', () => {
    const res = evaluateVoucherApplication({
      rawCode: '  aether15 ',
      subtotal: 2490,
      currentlyAppliedCode: null
    });
    expect(res.ok).toBe(true);
    expect(res.code).toBe('AETHER15');
    expect(res.discountAmount).toBe(374); // Math.round(2490 * 0.15)
  });

  it('applies flat discount STUDIO2026 and caps at subtotal if subtotal is smaller', () => {
    const normal = evaluateVoucherApplication({
      rawCode: 'STUDIO2026',
      subtotal: 890,
      currentlyAppliedCode: null
    });
    expect(normal.ok).toBe(true);
    expect(normal.discountAmount).toBe(250);

    const capped = evaluateVoucherApplication({
      rawCode: 'STUDIO2026',
      subtotal: 180,
      currentlyAppliedCode: null
    });
    expect(capped.ok).toBe(true);
    expect(capped.discountAmount).toBe(180);
  });

  it('enforces minimum subtotal threshold ($2,000) for VIP500', () => {
    const rejected = evaluateVoucherApplication({
      rawCode: 'VIP500',
      subtotal: 1290,
      currentlyAppliedCode: null
    });
    expect(rejected.ok).toBe(false);
    expect(rejected.reason).toBe('MIN_SUBTOTAL_NOT_MET');
    expect(rejected.discountAmount).toBe(0);

    const accepted = evaluateVoucherApplication({
      rawCode: 'VIP500',
      subtotal: 2490,
      currentlyAppliedCode: null
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.discountAmount).toBe(500);
  });

  it('guards idempotently against re-applying the exact same active voucher code', () => {
    const dup = evaluateVoucherApplication({
      rawCode: 'AETHER15',
      subtotal: 2490,
      currentlyAppliedCode: 'AETHER15'
    });
    expect(dup.ok).toBe(false);
    expect(dup.reason).toBe('ALREADY_APPLIED');
    expect(dup.code).toBe('AETHER15');
    expect(dup.discountAmount).toBe(374);
  });

  it('allows replacing an active code with a different valid code', () => {
    const switched = evaluateVoucherApplication({
      rawCode: 'VIP500',
      subtotal: 2490,
      currentlyAppliedCode: 'STUDIO2026'
    });
    expect(switched.ok).toBe(true);
    expect(switched.code).toBe('VIP500');
    expect(switched.discountAmount).toBe(500);
  });

  it('rejects empty, unknown codes, and empty-cart applications cleanly', () => {
    const invalid = evaluateVoucherApplication({
      rawCode: 'FAKE999',
      subtotal: 2490,
      currentlyAppliedCode: null
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.reason).toBe('INVALID_CODE');

    const emptyCart = evaluateVoucherApplication({
      rawCode: 'AETHER15',
      subtotal: 0,
      currentlyAppliedCode: null
    });
    expect(emptyCart.ok).toBe(false);
    expect(emptyCart.reason).toBe('EMPTY_CART');

    expect(isVoucherStillEligible('VIP500', 1999)).toBe(false);
    expect(computeVoucherDiscount('VIP500', 1999)).toBe(0);
  });
});
