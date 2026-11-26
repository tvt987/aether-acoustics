import { describe, expect, it } from 'vitest';
import { CATALOG_PRODUCTS } from '../../data/catalog';
import {
  buildCollectorSpecSheet,
  buildComparisonMatrix,
  convertUsdToVnd,
  formatPrice,
  formatPriceDelta,
  getEffectiveProductPrice,
  MAX_COMPARE_SKUS,
  toggleCompareSku,
  USD_TO_VND_RATE
} from '../commerce';
import {
  computeRoomCalibrationMetrics,
  createEqBandsForProfile,
  SWEET_SPOT_POSITION
} from '../acoustics';

describe('Luxury Commerce, Currency Conversion, Comparison & Spec Sheet Engine', () => {
  it('converts USD to VNĐ accurately and formats both currencies cleanly', () => {
    expect(convertUsdToVnd(1000)).toBe(1000 * USD_TO_VND_RATE);
    expect(convertUsdToVnd(-200)).toBe(0);

    expect(formatPrice(2490, 'USD')).toBe('$2,490');
    expect(formatPrice(2490, 'VND')).toBe('63.370.500 VNĐ');
    expect(formatPrice(0, 'VND')).toBe('0 VNĐ');

    expect(formatPriceDelta(320, 'USD')).toBe('+$320');
    expect(formatPriceDelta(320, 'VND')).toBe('+8.144.000 VNĐ');
  });

  it('computes effective finish pricing for flagship AETHER ONE and secondary instruments', () => {
    const aetherOne = CATALOG_PRODUCTS.find((p) => p.id === 'aether-one')!;
    const aetherArc = CATALOG_PRODUCTS.find((p) => p.id === 'aether-arc')!;

    expect(getEffectiveProductPrice(aetherOne, 'obsidian')).toBe(2490);
    expect(getEffectiveProductPrice(aetherOne, 'champagne')).toBe(2790);
    expect(getEffectiveProductPrice(aetherArc, 'aluminum')).toBe(1290);
    expect(getEffectiveProductPrice(aetherArc, 'champagne')).toBe(1410); // 1290 + round(300 * 0.4)
  });

  it('enforces the 3-SKU maximum limit when toggling instruments in Hardware Compare', () => {
    let res = toggleCompareSku([], 'aether-one');
    expect(res.status).toBe('added');
    expect(res.ids).toEqual(['aether-one']);

    res = toggleCompareSku(res.ids, 'aether-arc');
    res = toggleCompareSku(res.ids, 'aether-dac-01');
    expect(res.ids).toHaveLength(MAX_COMPARE_SKUS);

    // Adding a 4th SKU must be blocked gracefully
    const blocked = toggleCompareSku(res.ids, 'aether-sub-x');
    expect(blocked.status).toBe('limit_reached');
    expect(blocked.ids).toEqual(['aether-one', 'aether-arc', 'aether-dac-01']);

    // Removing an existing SKU frees a slot
    const removed = toggleCompareSku(blocked.ids, 'aether-arc');
    expect(removed.status).toBe('removed');
    expect(removed.ids).toEqual(['aether-one', 'aether-dac-01']);

    // Unknown SKU ID is ignored safely
    const unknown = toggleCompareSku(removed.ids, 'non-existent-sku');
    expect(unknown.status).toBe('limit_reached');
    expect(unknown.ids).toEqual(['aether-one', 'aether-dac-01']);
  });

  it('builds a deduplicated normalized comparison matrix aligned across up to 3 SKUs', () => {
    const matrix = buildComparisonMatrix([
      'aether-one',
      'aether-arc',
      'aether-one',
      'aether-dac-01',
      'aether-sub-x'
    ]);

    expect(matrix.products).toHaveLength(3);
    expect(matrix.products.map((p) => p.id)).toEqual([
      'aether-one',
      'aether-arc',
      'aether-dac-01'
    ]);
    expect(matrix.rows.length).toBeGreaterThanOrEqual(8);
    for (const row of matrix.rows) {
      expect(row.values).toHaveLength(3);
    }
  });

  it('builds a valid v2.0 Collector Spec Sheet JSON payload with dual-currency valuation and calibration', () => {
    const metrics = computeRoomCalibrationMetrics(SWEET_SPOT_POSITION, 'cedar');
    const sheet = buildCollectorSpecSheet({
      finishId: 'champagne',
      standId: 'pedestal',
      engraving: 'tvt studio 02!!',
      lightingMood: 'amber',
      currency: 'VND',
      acousticCalibration: {
        dspProfile: 'warm',
        stemId: 'sub-bass',
        roomMaterialId: 'cedar',
        listenerPosition: SWEET_SPOT_POSITION,
        metrics,
        parametricEq: createEqBandsForProfile('warm')
      },
      exportedAtIso: '2026-11-26T12:00:00.000Z'
    });

    expect(sheet.schemaVersion).toBe('2.0.0');
    expect(sheet.series).toContain('SERIES 02');
    expect(sheet.bespokeBuild.laserSpecPlateEngraving).toBe('TVT STUDIO 02');
    expect(sheet.bespokeBuild.studioLightingMood).toBe('amber');
    expect(sheet.valuation.usd.totalPrice).toBe(3110);
    expect(sheet.valuation.vnd.totalPrice).toBe(convertUsdToVnd(3110));
    expect(sheet.valuation.vnd.formatted).toBe('79.149.500 VNĐ');
    expect(sheet.acousticLabProfile?.activeStem).toBe('sub-bass');
    expect(sheet.acousticLabProfile?.parametricEqDb['60Hz']).toBe(4.5);
  });
});
