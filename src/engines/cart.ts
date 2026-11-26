import type { FinishId, StandId } from '../data/catalog';
import { computeVoucherDiscount, isVoucherStillEligible } from './voucher';

export const FREE_COURIER_THRESHOLD = 1500;
export const INSURED_COURIER_FEE = 45;
export const CART_STORAGE_KEY = 'aether_acoustics_bag_v1';

export interface CartItem {
  lineId: string;
  productId: string;
  code: string;
  name: string;
  finishId: FinishId;
  standId?: StandId;
  engraving?: string;
  unitPrice: number;
  quantity: number;
}

export interface CartState {
  items: CartItem[];
  appliedVoucherCode: string | null;
}

export type CartAction =
  | { type: 'ADD_ITEM'; item: Omit<CartItem, 'quantity'>; quantity?: number }
  | { type: 'INCREMENT'; lineId: string }
  | { type: 'DECREMENT'; lineId: string }
  | { type: 'SET_QUANTITY'; lineId: string; quantity: number }
  | { type: 'REMOVE_ITEM'; lineId: string }
  | { type: 'APPLY_VOUCHER'; code: string }
  | { type: 'REMOVE_VOUCHER' }
  | { type: 'CLEAR_CART' }
  | { type: 'HYDRATE'; state: CartState };

export interface CartSummary {
  itemCount: number;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  freeCourierUnlocked: boolean;
  remainingForFreeCourier: number;
  freeCourierProgressPct: number;
  activeVoucherCode: string | null;
}

export const INITIAL_CART_STATE: CartState = {
  items: [],
  appliedVoucherCode: null
};

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const addQty = Math.max(1, Math.min(20, action.quantity ?? 1));
      const existing = state.items.find((i) => i.lineId === action.item.lineId);
      const nextItems = existing
        ? state.items.map((i) =>
            i.lineId === action.item.lineId
              ? { ...i, quantity: Math.min(20, i.quantity + addQty) }
              : i
          )
        : [...state.items, { ...action.item, quantity: addQty }];
      return reconcileVoucher({ ...state, items: nextItems });
    }

    case 'INCREMENT': {
      const nextItems = state.items.map((i) =>
        i.lineId === action.lineId ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
      );
      return reconcileVoucher({ ...state, items: nextItems });
    }

    case 'DECREMENT': {
      const nextItems = state.items
        .map((i) => (i.lineId === action.lineId ? { ...i, quantity: i.quantity - 1 } : i))
        .filter((i) => i.quantity > 0);
      return reconcileVoucher({ ...state, items: nextItems });
    }

    case 'SET_QUANTITY': {
      const clamped = Math.min(20, Math.floor(action.quantity));
      const nextItems =
        clamped <= 0
          ? state.items.filter((i) => i.lineId !== action.lineId)
          : state.items.map((i) => (i.lineId === action.lineId ? { ...i, quantity: clamped } : i));
      return reconcileVoucher({ ...state, items: nextItems });
    }

    case 'REMOVE_ITEM': {
      const nextItems = state.items.filter((i) => i.lineId !== action.lineId);
      return reconcileVoucher({ ...state, items: nextItems });
    }

    case 'APPLY_VOUCHER': {
      return {
        ...state,
        appliedVoucherCode: action.code
      };
    }

    case 'REMOVE_VOUCHER': {
      return {
        ...state,
        appliedVoucherCode: null
      };
    }

    case 'CLEAR_CART': {
      return INITIAL_CART_STATE;
    }

    case 'HYDRATE': {
      return reconcileVoucher(action.state);
    }

    default:
      return state;
  }
}

function reconcileVoucher(state: CartState): CartState {
  if (!state.appliedVoucherCode) return state;
  const subtotal = computeSubtotal(state.items);
  if (!isVoucherStillEligible(state.appliedVoucherCode, subtotal)) {
    return { ...state, appliedVoucherCode: null };
  }
  return state;
}

export function computeSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

export function computeCartSummary(state: CartState): CartSummary {
  const itemCount = state.items.reduce((acc, item) => acc + item.quantity, 0);
  const subtotal = computeSubtotal(state.items);
  const activeVoucherCode = isVoucherStillEligible(state.appliedVoucherCode, subtotal)
    ? state.appliedVoucherCode
    : null;
  const discount = computeVoucherDiscount(activeVoucherCode, subtotal);
  const afterDiscount = Math.max(0, subtotal - discount);
  const freeCourierUnlocked = subtotal >= FREE_COURIER_THRESHOLD;
  const shippingFee = subtotal === 0 || freeCourierUnlocked ? 0 : INSURED_COURIER_FEE;
  const remainingForFreeCourier = Math.max(0, FREE_COURIER_THRESHOLD - subtotal);
  const freeCourierProgressPct = Math.min(100, Math.round((subtotal / FREE_COURIER_THRESHOLD) * 100));

  return {
    itemCount,
    subtotal,
    discount,
    shippingFee,
    total: afterDiscount + shippingFee,
    freeCourierUnlocked,
    remainingForFreeCourier,
    freeCourierProgressPct,
    activeVoucherCode
  };
}

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadCartFromStorage(storage?: StorageAdapter): CartState {
  try {
    const adapter = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!adapter) return INITIAL_CART_STATE;
    const raw = adapter.getItem(CART_STORAGE_KEY);
    if (!raw) return INITIAL_CART_STATE;
    const parsed = JSON.parse(raw) as Partial<CartState>;
    if (!Array.isArray(parsed.items)) return INITIAL_CART_STATE;
    const validItems = parsed.items.filter(
      (i): i is CartItem =>
        typeof i?.lineId === 'string' &&
        typeof i?.productId === 'string' &&
        typeof i?.name === 'string' &&
        typeof i?.unitPrice === 'number' &&
        typeof i?.quantity === 'number' &&
        i.quantity > 0
    );
    return reconcileVoucher({
      items: validItems,
      appliedVoucherCode:
        typeof parsed.appliedVoucherCode === 'string' ? parsed.appliedVoucherCode : null
    });
  } catch {
    return INITIAL_CART_STATE;
  }
}

export function saveCartToStorage(state: CartState, storage?: StorageAdapter): void {
  try {
    const adapter = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!adapter) return;
    adapter.setItem(CART_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private-mode restrictions gracefully
  }
}
