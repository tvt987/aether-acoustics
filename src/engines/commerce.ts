import {
  CATALOG_PRODUCTS,
  FINISH_OPTIONS,
  STAND_OPTIONS,
  type CatalogProduct,
  type FinishId,
  type StandId
} from '../data/catalog';
import {
  buildBespokeLineId,
  calculateBespokePrice,
  formatCurrencyUsd,
  sanitizeEngraving
} from './configurator';
import type {
  AudioStemId,
  EqBandConfig,
  ListenerPosition,
  RoomCalibrationMetrics,
  RoomMaterialId
} from './acoustics';
import type { DspProfileId } from './audioEngine';
import type { OrderCertificate } from './checkout';

export type CurrencyCode = 'USD' | 'VND';

/** Reference interbank atelier FX rate (1 USD = 25,450 VND) */
export const USD_TO_VND_RATE = 25450;
export const MAX_COMPARE_SKUS = 3;

export function convertUsdToVnd(usdAmount: number): number {
  const safe = Math.max(0, Number.isFinite(usdAmount) ? usdAmount : 0);
  return Math.round(safe * USD_TO_VND_RATE);
}

/**
 * Deterministic currency formatter supporting live USD / VNĐ switching
 * with identical formatting across Node tests and browsers.
 */
export function formatPrice(usdAmount: number, currency: CurrencyCode): string {
  const safe = Math.max(0, Number.isFinite(usdAmount) ? usdAmount : 0);
  if (currency === 'USD') {
    return formatCurrencyUsd(safe);
  }
  const vnd = convertUsdToVnd(safe);
  const grouped = String(vnd).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${grouped} VNĐ`;
}

export function formatPriceDelta(usdDelta: number, currency: CurrencyCode): string {
  const safe = Math.max(0, Number.isFinite(usdDelta) ? usdDelta : 0);
  if (currency === 'USD') {
    return `+$${Math.round(safe).toLocaleString('en-US')}`;
  }
  const vnd = convertUsdToVnd(safe);
  const grouped = String(vnd).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `+${grouped} VNĐ`;
}

export function getEffectiveProductPrice(product: CatalogProduct, finishId: FinishId): number {
  if (product.id === 'aether-one') {
    return FINISH_OPTIONS[finishId].basePriceOne;
  }
  const finish = FINISH_OPTIONS[finishId];
  return product.basePrice + (finish.priceDelta > 0 ? Math.round(finish.priceDelta * 0.4) : 0);
}

export interface CompareToggleResult {
  ids: string[];
  status: 'added' | 'removed' | 'limit_reached';
}

export function toggleCompareSku(currentIds: string[], productId: string): CompareToggleResult {
  const validProduct = CATALOG_PRODUCTS.some((p) => p.id === productId);
  if (!validProduct) {
    return { ids: currentIds, status: 'limit_reached' };
  }
  if (currentIds.includes(productId)) {
    return {
      ids: currentIds.filter((id) => id !== productId),
      status: 'removed'
    };
  }
  if (currentIds.length >= MAX_COMPARE_SKUS) {
    return {
      ids: currentIds,
      status: 'limit_reached'
    };
  }
  return {
    ids: [...currentIds, productId],
    status: 'added'
  };
}

export interface ComparisonSpecRow {
  key: string;
  labelEn: string;
  labelVi: string;
  values: string[];
}

export interface HardwareComparisonMatrix {
  products: CatalogProduct[];
  rows: ComparisonSpecRow[];
}

export function buildComparisonMatrix(productIds: string[]): HardwareComparisonMatrix {
  const uniqueIds = Array.from(new Set(productIds)).slice(0, MAX_COMPARE_SKUS);
  const products = uniqueIds
    .map((id) => CATALOG_PRODUCTS.find((p) => p.id === id))
    .filter((p): p is CatalogProduct => Boolean(p));

  const rows: ComparisonSpecRow[] = [
    {
      key: 'code',
      labelEn: 'Atelier SKU Code',
      labelVi: 'Mã Định Danh SKU',
      values: products.map((p) => p.code)
    },
    {
      key: 'category',
      labelEn: 'Instrument Class',
      labelVi: 'Phân Hạng Thiết Bị',
      values: products.map((p) => p.category.toUpperCase())
    },
    {
      key: 'frequencyRange',
      labelEn: 'Frequency Bandwidth',
      labelVi: 'Dải Tần Đáp Tuyến',
      values: products.map((p) => p.frequencyRange)
    },
    {
      key: 'thd',
      labelEn: 'Harmonic Distortion',
      labelVi: 'Độ Méo Hài (THD)',
      values: products.map((p) => p.thd)
    },
    {
      key: 'maxSpl',
      labelEn: 'Acoustic Output / Ceiling',
      labelVi: 'Công Suất / Ngưỡng SPL',
      values: products.map((p) => p.maxSpl)
    },
    {
      key: 'weightKg',
      labelEn: 'Machined Mass',
      labelVi: 'Khối Lượng Phôi',
      values: products.map((p) => p.weightKg)
    },
    {
      key: 'finishes',
      labelEn: 'Available Metallurgy',
      labelVi: 'Tùy Chọn Hoàn Thiện',
      values: products.map((p) => `${p.availableFinishes.length} Finishes`)
    },
    {
      key: 'architecture',
      labelEn: 'Primary Architecture',
      labelVi: 'Kiến Trúc Cốt Lõi',
      values: products.map((p) => p.specs[0]?.value ?? '—')
    },
    {
      key: 'secondarySpec',
      labelEn: 'Transducer / Engine',
      labelVi: 'Củ Loa / Bộ Xử Lý',
      values: products.map((p) => p.specs[1]?.value ?? '—')
    }
  ];

  return { products, rows };
}

export interface CollectorSpecSheetInput {
  finishId: FinishId;
  standId: StandId;
  engraving: string;
  lightingMood: string;
  currency: CurrencyCode;
  acousticCalibration?: {
    dspProfile: DspProfileId;
    stemId: AudioStemId;
    roomMaterialId: RoomMaterialId;
    listenerPosition: ListenerPosition;
    metrics: RoomCalibrationMetrics;
    parametricEq: EqBandConfig[];
  };
  certificate?: OrderCertificate | null;
  exportedAtIso?: string;
}

export interface CollectorSpecSheet {
  schemaVersion: string;
  brand: string;
  series: string;
  exportedAtIso: string;
  bespokeBuild: {
    skuLineId: string;
    model: string;
    code: string;
    finish: {
      id: FinishId;
      name: string;
      swatchHex: string;
      accentHex: string;
    };
    isolationStand: {
      id: StandId;
      name: string;
    };
    laserSpecPlateEngraving: string;
    studioLightingMood: string;
  };
  valuation: {
    activeDisplayCurrency: CurrencyCode;
    exchangeRateUsdToVnd: number;
    usd: {
      baseSpeakerPrice: number;
      finishAdjustment: number;
      standAdjustment: number;
      totalPrice: number;
      formatted: string;
    };
    vnd: {
      totalPrice: number;
      formatted: string;
    };
  };
  acousticLabProfile?: {
    dspProfile: DspProfileId;
    activeStem: AudioStemId;
    roomMaterial: RoomMaterialId;
    listenerPositionNorm: ListenerPosition;
    roomMetrics: RoomCalibrationMetrics;
    parametricEqDb: Record<string, number>;
  };
  authenticityCertificate?: {
    serialNumber: string;
    receiptHash: string;
    issuedIso: string;
    commissionedFor: string;
    itemCount: number;
    totalUsd: number;
    totalVnd: number;
  };
}

export function buildCollectorSpecSheet(input: CollectorSpecSheetInput): CollectorSpecSheet {
  const cleanEngraving = sanitizeEngraving(input.engraving).trim();
  const breakdown = calculateBespokePrice({
    finishId: input.finishId,
    standId: input.standId,
    engraving: cleanEngraving
  });
  const finish = FINISH_OPTIONS[input.finishId];
  const stand = STAND_OPTIONS[input.standId];
  const totalVnd = convertUsdToVnd(breakdown.totalPrice);

  const sheet: CollectorSpecSheet = {
    schemaVersion: '2.0.0',
    brand: 'AETHER ACOUSTICS',
    series: 'SERIES 02 / REFERENCE SPATIAL HARDWARE',
    exportedAtIso: input.exportedAtIso ?? new Date().toISOString(),
    bespokeBuild: {
      skuLineId: buildBespokeLineId({
        finishId: input.finishId,
        standId: input.standId,
        engraving: cleanEngraving
      }),
      model: 'AETHER ONE',
      code: 'AETH-01',
      finish: {
        id: finish.id,
        name: finish.nameEn,
        swatchHex: finish.swatchHex,
        accentHex: finish.accentHex
      },
      isolationStand: {
        id: stand.id,
        name: stand.nameEn
      },
      laserSpecPlateEngraving: cleanEngraving || 'STUDIO EDITION',
      studioLightingMood: input.lightingMood
    },
    valuation: {
      activeDisplayCurrency: input.currency,
      exchangeRateUsdToVnd: USD_TO_VND_RATE,
      usd: {
        baseSpeakerPrice: breakdown.baseSpeakerPrice,
        finishAdjustment: breakdown.finishAdjustment,
        standAdjustment: breakdown.standAdjustment,
        totalPrice: breakdown.totalPrice,
        formatted: formatPrice(breakdown.totalPrice, 'USD')
      },
      vnd: {
        totalPrice: totalVnd,
        formatted: formatPrice(breakdown.totalPrice, 'VND')
      }
    }
  };

  if (input.acousticCalibration) {
    const eqMap: Record<string, number> = {};
    for (const band of input.acousticCalibration.parametricEq) {
      eqMap[band.freqLabel] = band.gainDb;
    }
    sheet.acousticLabProfile = {
      dspProfile: input.acousticCalibration.dspProfile,
      activeStem: input.acousticCalibration.stemId,
      roomMaterial: input.acousticCalibration.roomMaterialId,
      listenerPositionNorm: input.acousticCalibration.listenerPosition,
      roomMetrics: input.acousticCalibration.metrics,
      parametricEqDb: eqMap
    };
  }

  if (input.certificate) {
    sheet.authenticityCertificate = {
      serialNumber: input.certificate.serialNumber,
      receiptHash: input.certificate.receiptHash,
      issuedIso: input.certificate.issuedIso,
      commissionedFor: input.certificate.shipping.fullName,
      itemCount: input.certificate.summary.itemCount,
      totalUsd: input.certificate.summary.total,
      totalVnd: convertUsdToVnd(input.certificate.summary.total)
    };
  }

  return sheet;
}

export function downloadJsonFile(filename: string, payload: unknown): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
