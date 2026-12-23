import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest, formatApiError } from '../lib/api';
import type { CartState } from '../types/commerce';
import { useToast } from './ToastContext';

interface CartContextValue {
  cart: CartState;
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  loading: boolean;
  mutatingKey: string | null;
  cartError: string | null;
  refreshCart: () => Promise<void>;
  addItem: (productId: number, variantId?: number | null, quantity?: number, addonIds?: string[]) => Promise<void>;
  updateItem: (itemKey: string, quantity: number) => Promise<void>;
  removeItem: (itemKey: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  removeCoupon: () => Promise<void>;
  itemCount: number;
}

const EMPTY_CART: CartState = {
  cart_token: '',
  items: [],
  coupon_code: null,
  subtotal: 0,
  discount_total: 0,
  tax_total: 0,
  shipping_total: 0,
  cod_fee: 0,
  grand_total: 0,
};

const CartContext = createContext<CartContextValue | null>(null);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mutatingKey, setMutatingKey] = useState<string | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const { pushToast } = useToast();

  const refreshCart = useCallback(async () => {
    try {
      const { data } = await apiRequest<CartState>('/cart');
      setCart(data);
      setCartError(null);
    } catch (err: unknown) {
      setCartError(formatApiError(err, 'Unable to load shopping bag'));
    }
  }, []);

  useEffect(() => {
    refreshCart();
    const onAuthChanged = () => {
      refreshCart();
    };
    window.addEventListener('ayuntra-auth-changed', onAuthChanged);
    return () => window.removeEventListener('ayuntra-auth-changed', onAuthChanged);
  }, [refreshCart]);

  const enqueueMutation = useCallback(
    <T,>(key: string, fn: () => Promise<T>): Promise<T> => {
      const run = queueRef.current.then(async () => {
        setLoading(true);
        setMutatingKey(key);
        setCartError(null);
        try {
          return await fn();
        } finally {
          setLoading(false);
          setMutatingKey(null);
        }
      });
      queueRef.current = run.catch(() => undefined);
      return run;
    },
    [],
  );

  const addItem = useCallback(
    async (productId: number, variantId: number | null = null, quantity = 1, addonIds: string[] = []) => {
      try {
        await enqueueMutation(`add:${productId}:${variantId || 0}`, async () => {
          const { data } = await apiRequest<CartState>('/cart/items', {
            method: 'POST',
            body: JSON.stringify({
              product_id: productId,
              variant_id: variantId,
              quantity,
              addon_ids: addonIds,
            }),
          });
          setCart(data);
          setDrawerOpen(true);
          pushToast('Added to your ritual bag');
        });
      } catch (e: unknown) {
        const msg = formatApiError(e, 'Unable to add item');
        setCartError(msg);
        pushToast(msg, 'error');
        await refreshCart();
      }
    },
    [enqueueMutation, pushToast, refreshCart],
  );

  const updateItem = useCallback(
    async (itemKey: string, quantity: number) => {
      try {
        await enqueueMutation(itemKey, async () => {
          const { data } = await apiRequest<CartState>(`/cart/items/${encodeURIComponent(itemKey)}`, {
            method: 'PATCH',
            body: JSON.stringify({ quantity }),
          });
          setCart(data);
        });
      } catch (e: unknown) {
        const msg = formatApiError(e, 'Unable to update quantity');
        setCartError(msg);
        pushToast(msg, 'error');
        await refreshCart();
      }
    },
    [enqueueMutation, pushToast, refreshCart],
  );

  const removeItem = useCallback(
    async (itemKey: string) => {
      try {
        await enqueueMutation(itemKey, async () => {
          const { data } = await apiRequest<CartState>(`/cart/items/${encodeURIComponent(itemKey)}`, {
            method: 'DELETE',
          });
          setCart(data);
          pushToast('Removed item from bag');
        });
      } catch (e: unknown) {
        const msg = formatApiError(e, 'Unable to remove item');
        setCartError(msg);
        pushToast(msg, 'error');
        await refreshCart();
      }
    },
    [enqueueMutation, pushToast, refreshCart],
  );

  const applyCoupon = useCallback(
    async (code: string) => {
      try {
        await enqueueMutation('coupon', async () => {
          const { data } = await apiRequest<CartState>('/cart/coupon', {
            method: 'POST',
            body: JSON.stringify({ code }),
          });
          setCart(data);
          pushToast(`Coupon ${code.toUpperCase()} applied`);
        });
      } catch (e: unknown) {
        const msg = formatApiError(e, 'Invalid coupon code');
        setCartError(msg);
        pushToast(msg, 'error');
        await refreshCart();
        throw e;
      }
    },
    [enqueueMutation, pushToast, refreshCart],
  );

  const removeCoupon = useCallback(async () => {
    try {
      await enqueueMutation('coupon', async () => {
        const { data } = await apiRequest<CartState>('/cart/coupon', { method: 'DELETE' });
        setCart(data);
      });
    } catch (e: unknown) {
      const msg = formatApiError(e, 'Could not remove coupon');
      pushToast(msg, 'error');
      await refreshCart();
    }
  }, [enqueueMutation, pushToast, refreshCart]);

  const itemCount = useMemo(
    () => cart.items.reduce((sum, item) => sum + item.quantity, 0),
    [cart.items],
  );

  const value = useMemo(
    () => ({
      cart,
      isDrawerOpen,
      setDrawerOpen,
      loading,
      mutatingKey,
      cartError,
      refreshCart,
      addItem,
      updateItem,
      removeItem,
      applyCoupon,
      removeCoupon,
      itemCount,
    }),
    [cart, isDrawerOpen, loading, mutatingKey, cartError, refreshCart, addItem, updateItem, removeItem, applyCoupon, removeCoupon, itemCount],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
