import { describe, expect, it } from 'vitest';
import {
  buildBespokeLineId,
  calculateBespokePrice,
  formatCurrencyUsd,
  MAX_ENGRAVING_LENGTH,
  sanitizeEngraving
} from '../configurator';

describe('Bespoke Studio Configurator Engine', () => {
  it('computes exact pricing across all 4 luxury finishes and both stand editions', () => {
    expect(
      calculateBespokePrice({ finishId: 'obsidian', standId: 'isolator', engraving: '' }).totalPrice
    ).toBe(2490);

    expect(
      calculateBespokePrice({ finishId: 'aluminum', standId: 'isolator', engraving: '' }).totalPrice
    ).toBe(2490);

    const champagnePedestal = calculateBespokePrice({
      finishId: 'champagne',
      standId: 'pedestal',
      engraving: 'ATELIER 01'
    });
    expect(champagnePedestal.baseSpeakerPrice).toBe(2490);
    expect(champagnePedestal.finishAdjustment).toBe(300);
    expect(champagnePedestal.standAdjustment).toBe(320);
    expect(champagnePedestal.totalPrice).toBe(3110);

    const ceramicPedestal = calculateBespokePrice({
      finishId: 'ceramic',
      standId: 'pedestal',
      engraving: ''
    });
    expect(ceramicPedestal.totalPrice).toBe(3010);
  });

  it('sanitizes laser engraving text, strips accents/invalid chars, and caps at 16 characters', () => {
    expect(sanitizeEngraving('  Aether — Studio #1!!  ')).toBe('  AETHER  STUDIO');
    expect(sanitizeEngraving('Trương Văn Tình Studio')).toBe('TRUONG VAN TINH ');
    expect(sanitizeEngraving('ABCDEFGHIJKLMNOPQRSTUVWXYZ').length).toBe(MAX_ENGRAVING_LENGTH);
  });

  it('produces deterministic bespoke SKU line IDs that distinguish unique engravings', () => {
    const plain = buildBespokeLineId({ finishId: 'obsidian', standId: 'isolator', engraving: '' });
    const engraved = buildBespokeLineId({
      finishId: 'obsidian',
      standId: 'isolator',
      engraving: 'TVT LAB'
    });
    expect(plain).toBe('aether-one::obsidian::isolator::PLAIN');
    expect(engraved).toBe('aether-one::obsidian::isolator::TVT LAB');
    expect(plain).not.toBe(engraved);
  });

  it('formats USD currency cleanly with no decimal noise', () => {
    expect(formatCurrencyUsd(2790)).toBe('$2,790');
    expect(formatCurrencyUsd(-50)).toBe('$0');
  });
});
