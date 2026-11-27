import { z } from 'zod';
import type { CartItem, CartSummary } from './cart';
import { convertUsdToVnd } from './commerce';

export const MBBANK_VIETQR_CONFIG = {
  bankBin: '970422',
  bankName: 'MBBank',
  accountNumber: '0325456574',
  accountHolder: 'TRUONG VAN TINH',
  template: 'compact2',
  flagshipDepositVnd: 10900000
} as const;

export type PaymentMethod = 'vietqr' | 'card';
export type VietQrSettlementMode = 'deposit' | 'full';

export interface MbbankVietQrPayload {
  bankBin: typeof MBBANK_VIETQR_CONFIG.bankBin;
  bankName: typeof MBBANK_VIETQR_CONFIG.bankName;
  accountNumber: typeof MBBANK_VIETQR_CONFIG.accountNumber;
  accountHolder: typeof MBBANK_VIETQR_CONFIG.accountHolder;
  settlementMode: VietQrSettlementMode;
  amountVnd: number;
  formattedVnd: string;
  transferMemo: string;
  qrImageUrl: string;
}

export function formatVndGrouped(vndAmount: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(vndAmount) ? vndAmount : 0));
  return `${String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} VND`;
}

export function computeVietQrAmountVnd(
  totalUsd: number,
  mode: VietQrSettlementMode
): number {
  const fullVnd = convertUsdToVnd(totalUsd);
  if (mode === 'deposit') {
    if (fullVnd <= 0) return MBBANK_VIETQR_CONFIG.flagshipDepositVnd;
    return Math.min(MBBANK_VIETQR_CONFIG.flagshipDepositVnd, fullVnd);
  }
  return fullVnd > 0 ? fullVnd : MBBANK_VIETQR_CONFIG.flagshipDepositVnd;
}

export function buildMbbankVietQrPayload(params: {
  amountVnd: number;
  referenceCode: string;
  settlementMode?: VietQrSettlementMode;
}): MbbankVietQrPayload {
  const settlementMode = params.settlementMode ?? 'deposit';
  const safeAmount = Math.max(
    10000,
    Math.round(Number.isFinite(params.amountVnd) ? params.amountVnd : MBBANK_VIETQR_CONFIG.flagshipDepositVnd)
  );
  const cleanRef = params.referenceCode
    .toUpperCase()
    .replace(/[^A-Z0-9 -]/g, '')
    .trim()
    .slice(0, 32);
  const transferMemo = cleanRef || 'AETHER 3D VIP PRO';

  const qrImageUrl =
    `https://img.vietqr.io/image/${MBBANK_VIETQR_CONFIG.bankBin}-${MBBANK_VIETQR_CONFIG.accountNumber}-${MBBANK_VIETQR_CONFIG.template}.png` +
    `?amount=${safeAmount}` +
    `&addInfo=${encodeURIComponent(transferMemo)}` +
    `&accountName=${encodeURIComponent(MBBANK_VIETQR_CONFIG.accountHolder)}`;

  return {
    bankBin: MBBANK_VIETQR_CONFIG.bankBin,
    bankName: MBBANK_VIETQR_CONFIG.bankName,
    accountNumber: MBBANK_VIETQR_CONFIG.accountNumber,
    accountHolder: MBBANK_VIETQR_CONFIG.accountHolder,
    settlementMode,
    amountVnd: safeAmount,
    formattedVnd: formatVndGrouped(safeAmount),
    transferMemo,
    qrImageUrl
  };
}

export const shippingSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter the recipient full name.'),
  email: z.string().trim().email('Please provide a valid concierge email address.'),
  phone: z
    .string()
    .trim()
    .min(8, 'Phone number must contain at least 8 digits.')
    .regex(/^[+\d\s\-()]+$/, 'Phone number contains invalid characters.'),
  address: z.string().trim().min(5, 'Please provide a complete street address.'),
  city: z.string().trim().min(2, 'Please enter a destination city.'),
  country: z.string().trim().min(2, 'Please specify destination country.'),
  postalCode: z.string().trim().min(3, 'Please provide a valid postal code.')
});

export const paymentSchema = z.object({
  cardHolder: z.string().trim().min(3, 'Please enter the cardholder name.'),
  cardNumber: z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((digits) => digits.length === 16, 'Card number must be exactly 16 digits.'),
  expiry: z
    .string()
    .trim()
    .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use MM/YY expiry format.'),
  cvv: z
    .string()
    .trim()
    .regex(/^\d{3,4}$/, 'CVV must be 3 or 4 digits.')
});

export type ShippingDetails = z.infer<typeof shippingSchema>;
export type PaymentDetails = z.infer<typeof paymentSchema>;

export interface OrderCertificate {
  serialNumber: string;
  receiptHash: string;
  issuedIso: string;
  shipping: ShippingDetails;
  cardLast4: string;
  paymentMethod: PaymentMethod;
  vietQrSettlementMode?: VietQrSettlementMode;
  vietQrAmountVnd?: number;
  vietQrReference?: string;
  items: CartItem[];
  summary: CartSummary;
  qrMatrix: boolean[][];
}

export function formatCardNumberInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

export function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function detectCardBrand(cardNumber: string): 'AETHER BLACK' | 'VISA INFINITE' | 'MASTERCARD WORLD' | 'AMEX CENTURION' {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.startsWith('4')) return 'VISA INFINITE';
  if (digits.startsWith('5')) return 'MASTERCARD WORLD';
  if (digits.startsWith('3')) return 'AMEX CENTURION';
  return 'AETHER BLACK';
}

/**
 * Deterministic 64-bit FNV-1a style multi-round hash producing a clean 64-char hex digest.
 * Synchronous, pure, zero external dependencies, deterministic in Node & Browser.
 */
export function deterministicHexDigest(seed: string): string {
  const chunks: string[] = [];
  for (let round = 0; round < 8; round++) {
    let h = (0x811c9dc5 ^ (round * 0x9e3779b1)) >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i) + round * 17;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    h = (h ^ (h >>> 16)) >>> 0;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    chunks.push(h.toString(16).padStart(8, '0'));
  }
  return chunks.join('').toUpperCase();
}

/**
 * Generates deterministic serial number in `AETH-2026-XXXX` format.
 */
export function generateDeterministicSerial(seed: string): string {
  const digest = deterministicHexDigest(`SERIAL::${seed}`);
  const numeric = (parseInt(digest.slice(0, 8), 16) % 9000) + 1000;
  return `AETH-2026-${numeric}`;
}

/**
 * Generates a clean 21x21 QR-style matrix with standard 7x7 finder patterns
 * and deterministic data modules derived from payload.
 */
export function generateDeterministicQrMatrix(payload: string, size = 21): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (top: number, left: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[top + r][left + c] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  const isReserved = (r: number, c: number) => {
    if (r < 8 && c < 8) return true;
    if (r < 8 && c >= size - 8) return true;
    if (r >= size - 8 && c < 8) return true;
    if (r === 6 || c === 6) return true;
    return false;
  };

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  const hash = deterministicHexDigest(`QR::${payload}`) + deterministicHexDigest(`QR2::${payload}`);
  let bitCursor = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isReserved(r, c)) continue;
      const hexChar = hash[Math.floor(bitCursor / 4) % hash.length];
      const nibble = parseInt(hexChar, 16);
      const bit = (nibble >> (bitCursor % 4)) & 1;
      matrix[r][c] = bit === 1;
      bitCursor++;
    }
  }

  return matrix;
}

export function mintOrderCertificate(params: {
  shipping: ShippingDetails;
  payment?: PaymentDetails;
  paymentMethod?: PaymentMethod;
  vietQrSettlementMode?: VietQrSettlementMode;
  vietQrAmountVnd?: number;
  vietQrReference?: string;
  items: CartItem[];
  summary: CartSummary;
  issuedIso?: string;
}): OrderCertificate {
  const issuedIso = params.issuedIso ?? new Date().toISOString();
  const paymentMethod: PaymentMethod = params.paymentMethod ?? 'card';
  const ledgerKey = params.items
    .map((i) => `${i.lineId}x${i.quantity}@${i.unitPrice}`)
    .join('|');
  const seed = `${params.shipping.email}|${ledgerKey}|${params.summary.total}|${issuedIso.slice(0, 16)}`;

  const serialNumber = generateDeterministicSerial(seed);
  const receiptHash = deterministicHexDigest(`RECEIPT::${serialNumber}::${seed}`);
  const digits = params.payment?.cardNumber.replace(/\D/g, '') ?? '';
  const cardLast4 =
    paymentMethod === 'vietqr'
      ? MBBANK_VIETQR_CONFIG.accountNumber.slice(-4)
      : digits.slice(-4) || '8842';
  const qrMatrix = generateDeterministicQrMatrix(`${serialNumber}:${receiptHash.slice(0, 16)}`);

  return {
    serialNumber,
    receiptHash,
    issuedIso,
    shipping: params.shipping,
    cardLast4,
    paymentMethod,
    vietQrSettlementMode: paymentMethod === 'vietqr' ? (params.vietQrSettlementMode ?? 'deposit') : undefined,
    vietQrAmountVnd: paymentMethod === 'vietqr' ? params.vietQrAmountVnd : undefined,
    vietQrReference: paymentMethod === 'vietqr' ? (params.vietQrReference ?? serialNumber) : undefined,
    items: params.items,
    summary: params.summary,
    qrMatrix
  };
}
