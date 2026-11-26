import { describe, expect, it } from 'vitest';
import {
  cartReducer,
  computeCartSummary,
  FREE_COURIER_THRESHOLD,
  INITIAL_CART_STATE,
  INSURED_COURIER_FEE,
  loadCartFromStorage,
  saveCartToStorage,
  type StorageAdapter
} from '../cart';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    }
  };
}

describe('Cart Reducer, Totals & Persistence Engine', () => {
  const dacItem = {
    lineId: 'aether-dac-01::obsidian',
    productId: 'aether-dac-01',
    code: 'AETH-03',
    name: 'AETHER DAC-01',
    finishId: 'obsidian' as const,
    unitPrice: 890
  };

  const monolithItem = {
    lineId: 'aether-one::champagne::pedestal::STUDIO',
    productId: 'aether-one',
    code: 'AETH-01',
    name: 'AETHER ONE',
    finishId: 'champagne' as const,
    standId: 'pedestal' as const,
    engraving: 'STUDIO',
    unitPrice: 3110
  };

  it('adds items, merges identical lineIds, steps quantities, and removes items at zero', () => {
    let state = cartReducer(INITIAL_CART_STATE, { type: 'ADD_ITEM', item: dacItem });
    expect(state.items).toHaveLength(1);
    expect(state.items[0].quantity).toBe(1);

    state = cartReducer(state, { type: 'ADD_ITEM', item: dacItem });
    expect(state.items).toHaveLength(1);
    expect(state.items[0].quantity).toBe(2);

    state = cartReducer(state, { type: 'DECREMENT', lineId: dacItem.lineId });
    expect(state.items[0].quantity).toBe(1);

    state = cartReducer(state, { type: 'DECREMENT', lineId: dacItem.lineId });
    expect(state.items).toHaveLength(0);
  });

  it('calculates insured courier threshold and complimentary shipping unlock accurately', () => {
    const lowState = cartReducer(INITIAL_CART_STATE, { type: 'ADD_ITEM', item: dacItem });
    const lowSummary = computeCartSummary(lowState);
    expect(lowSummary.subtotal).toBe(890);
    expect(lowSummary.freeCourierUnlocked).toBe(false);
    expect(lowSummary.shippingFee).toBe(INSURED_COURIER_FEE);
    expect(lowSummary.remainingForFreeCourier).toBe(FREE_COURIER_THRESHOLD - 890);
    expect(lowSummary.total).toBe(890 + INSURED_COURIER_FEE);

    const highState = cartReducer(lowState, { type: 'ADD_ITEM', item: monolithItem });
    const highSummary = computeCartSummary(highState);
    expect(highSummary.freeCourierUnlocked).toBe(true);
    expect(highSummary.shippingFee).toBe(0);
    expect(highSummary.total).toBe(4000);
  });

  it('automatically reconciles and revokes VIP500 if cart drops below $2,000', () => {
    let state = cartReducer(INITIAL_CART_STATE, { type: 'ADD_ITEM', item: monolithItem });
    state = cartReducer(state, { type: 'ADD_ITEM', item: dacItem });
    state = cartReducer(state, { type: 'APPLY_VOUCHER', code: 'VIP500' });
    expect(computeCartSummary(state).discount).toBe(500);

    // Removing the monolith leaves $890, which no longer qualifies for VIP500
    state = cartReducer(state, { type: 'REMOVE_ITEM', lineId: monolithItem.lineId });
    expect(state.appliedVoucherCode).toBeNull();
    expect(computeCartSummary(state).discount).toBe(0);
  });

  it('persists and rehydrates cart state safely via storage adapter', () => {
    const storage = createMemoryStorage();
    let state = cartReducer(INITIAL_CART_STATE, { type: 'ADD_ITEM', item: monolithItem });
    state = cartReducer(state, { type: 'APPLY_VOUCHER', code: 'AETHER15' });
    saveCartToStorage(state, storage);

    const loaded = loadCartFromStorage(storage);
    expect(loaded.items).toHaveLength(1);
    expect(loaded.items[0].engraving).toBe('STUDIO');
    expect(loaded.appliedVoucherCode).toBe('AETHER15');
  });
});
