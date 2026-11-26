export type VoucherType = 'percent' | 'flat';

export interface VoucherDefinition {
  code: string;
  type: VoucherType;
  value: number;
  minSubtotal: number;
  labelEn: string;
  labelVi: string;
}

export type VoucherErrorReason =
  | 'EMPTY_CODE'
  | 'INVALID_CODE'
  | 'ALREADY_APPLIED'
  | 'MIN_SUBTOTAL_NOT_MET'
  | 'EMPTY_CART';

export interface VoucherEvaluationResult {
  ok: boolean;
  code: string | null;
  discountAmount: number;
  reason?: VoucherErrorReason;
  messageEn: string;
  messageVi: string;
  definition?: VoucherDefinition;
}

export const VOUCHER_REGISTRY: Record<string, VoucherDefinition> = {
  AETHER15: {
    code: 'AETHER15',
    type: 'percent',
    value: 15,
    minSubtotal: 0,
    labelEn: '15% Atelier Privilege',
    labelVi: 'Ưu đãi Atelier 15%'
  },
  STUDIO2026: {
    code: 'STUDIO2026',
    type: 'flat',
    value: 250,
    minSubtotal: 0,
    labelEn: '$250 Studio Credit',
    labelVi: 'Tín dụng Studio -$250'
  },
  VIP500: {
    code: 'VIP500',
    type: 'flat',
    value: 500,
    minSubtotal: 2000,
    labelEn: '$500 Collector Grant ($2,000+)',
    labelVi: 'Đặc quyền Sưu tầm -$500 (Đơn từ $2,000)'
  }
};

export const VOUCHER_CHIPS = Object.values(VOUCHER_REGISTRY);

export function normalizeVoucherCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Pure, idempotent voucher evaluator.
 * Rejects duplicate application of an already-applied code, invalid codes,
 * empty carts, and subtotals beneath minimum threshold.
 */
export function evaluateVoucherApplication(params: {
  rawCode: string;
  subtotal: number;
  currentlyAppliedCode: string | null;
}): VoucherEvaluationResult {
  const normalized = normalizeVoucherCode(params.rawCode);

  if (!normalized) {
    return {
      ok: false,
      code: params.currentlyAppliedCode,
      discountAmount: computeVoucherDiscount(params.currentlyAppliedCode, params.subtotal),
      reason: 'EMPTY_CODE',
      messageEn: 'Enter a privilege code to apply.',
      messageVi: 'Vui lòng nhập mã đặc quyền.'
    };
  }

  if (params.subtotal <= 0) {
    return {
      ok: false,
      code: null,
      discountAmount: 0,
      reason: 'EMPTY_CART',
      messageEn: 'Add an instrument to your bag before applying a code.',
      messageVi: 'Hãy thêm thiết bị vào túi hàng trước khi áp dụng mã.'
    };
  }

  const def = VOUCHER_REGISTRY[normalized];
  if (!def) {
    return {
      ok: false,
      code: params.currentlyAppliedCode,
      discountAmount: computeVoucherDiscount(params.currentlyAppliedCode, params.subtotal),
      reason: 'INVALID_CODE',
      messageEn: `Code "${normalized}" is not recognized by the Atelier ledger.`,
      messageVi: `Mã "${normalized}" không hợp lệ hoặc đã hết hiệu lực.`
    };
  }

  // Idempotent duplicate guard
  if (params.currentlyAppliedCode && normalizeVoucherCode(params.currentlyAppliedCode) === def.code) {
    return {
      ok: false,
      code: def.code,
      discountAmount: computeVoucherDiscount(def.code, params.subtotal),
      reason: 'ALREADY_APPLIED',
      messageEn: `Code ${def.code} is already active on this order.`,
      messageVi: `Mã ${def.code} đã được áp dụng cho đơn hàng này.`,
      definition: def
    };
  }

  if (params.subtotal < def.minSubtotal) {
    const missing = Math.ceil(def.minSubtotal - params.subtotal);
    return {
      ok: false,
      code: params.currentlyAppliedCode,
      discountAmount: computeVoucherDiscount(params.currentlyAppliedCode, params.subtotal),
      reason: 'MIN_SUBTOTAL_NOT_MET',
      messageEn: `${def.code} requires orders of $${def.minSubtotal.toLocaleString()} or more (add $${missing.toLocaleString()}).`,
      messageVi: `Mã ${def.code} yêu cầu đơn từ $${def.minSubtotal.toLocaleString()} (cần thêm $${missing.toLocaleString()}).`,
      definition: def
    };
  }

  const discountAmount = calculateDiscountForDef(def, params.subtotal);

  return {
    ok: true,
    code: def.code,
    discountAmount,
    messageEn: `${def.code} applied — ${def.labelEn}.`,
    messageVi: `Đã áp dụng ${def.code} — ${def.labelVi}.`,
    definition: def
  };
}

export function calculateDiscountForDef(def: VoucherDefinition, subtotal: number): number {
  if (subtotal <= 0 || subtotal < def.minSubtotal) {
    return 0;
  }
  if (def.type === 'percent') {
    return Math.min(subtotal, Math.round((subtotal * def.value) / 100));
  }
  return Math.min(subtotal, def.value);
}

/**
 * Re-computes discount dynamically when cart quantities change.
 * Automatically drops invalid eligibility if subtotal falls below threshold.
 */
export function computeVoucherDiscount(code: string | null, subtotal: number): number {
  if (!code || subtotal <= 0) return 0;
  const def = VOUCHER_REGISTRY[normalizeVoucherCode(code)];
  if (!def) return 0;
  return calculateDiscountForDef(def, subtotal);
}

export function isVoucherStillEligible(code: string | null, subtotal: number): boolean {
  if (!code || subtotal <= 0) return false;
  const def = VOUCHER_REGISTRY[normalizeVoucherCode(code)];
  if (!def) return false;
  return subtotal >= def.minSubtotal;
}
