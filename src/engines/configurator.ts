import { FINISH_OPTIONS, STAND_OPTIONS, type FinishId, type StandId } from '../data/catalog';

export const MAX_ENGRAVING_LENGTH = 16;

export interface BespokeConfig {
  finishId: FinishId;
  standId: StandId;
  engraving: string;
}

export interface BespokePriceBreakdown {
  baseSpeakerPrice: number;
  finishAdjustment: number;
  standAdjustment: number;
  engravingFee: number;
  totalPrice: number;
}

/**
 * Sanitizes custom laser engraving text to uppercase alphanumeric, spaces, hyphens, and dots,
 * capped at 16 characters.
 */
export function sanitizeEngraving(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 .\-/]/g, '')
    .slice(0, MAX_ENGRAVING_LENGTH);
}

/**
 * Computes exact price breakdown for a bespoke AETHER ONE studio configuration.
 */
export function calculateBespokePrice(config: BespokeConfig): BespokePriceBreakdown {
  const finish = FINISH_OPTIONS[config.finishId];
  const stand = STAND_OPTIONS[config.standId];

  const baseSpeakerPrice = 2490;
  const finishAdjustment = finish.basePriceOne - baseSpeakerPrice;
  const standAdjustment = stand.priceDelta;
  const engravingFee = 0;

  return {
    baseSpeakerPrice,
    finishAdjustment,
    standAdjustment,
    engravingFee,
    totalPrice: finish.basePriceOne + standAdjustment + engravingFee
  };
}

/**
 * Generates a deterministic SKU signature for bespoke configurations so identical
 * configurations merge cleanly in the shopping bag while unique engravings remain distinct.
 */
export function buildBespokeLineId(config: BespokeConfig): string {
  const cleanEngraving = sanitizeEngraving(config.engraving).trim() || 'PLAIN';
  return `aether-one::${config.finishId}::${config.standId}::${cleanEngraving}`;
}

export function formatCurrencyUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  }).format(Math.max(0, Math.round(amount)));
}
