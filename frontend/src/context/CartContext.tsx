import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { CartState } from '../types/commerce';
import { useToast } from './ToastContext';

interface CartContextValue {
  cart: CartState;
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  loading: boolean;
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
  const { pushToast } = useToast();

  const refreshCart = useCallback(async () => {
    try {
      const { data } = await apiRequest<CartState>('/cart');
      setCart(data);
    } catch {
      // keep fallback
    }
  }, []);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addItem = async (
    productId: number,
    variantId: number | null = null,
    quantity = 1,
    addonIds: string[] = [],
  ) => {
    setLoading(true);
    try {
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
    } catch (e: unknown) {
      pushToast(e instanceof Error ? e.message : 'Unable to add item', 'error');
    } finally {
      setLoading(false);
    }
  };

  const updateItem = async (itemKey: string, quantity: number) => {
    setLoading(true);
    try {
      const { data } = await apiRequest<CartState>(`/cart/items/${encodeURIComponent(itemKey)}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      });
      setCart(data);
    } catch (e: unknown) {
      pushToast(e instanceof Error ? e.message : 'Unable to update quantity', 'error');
    } finally {
      setLoading(false);
    }
  };

  const removeItem = async (itemKey: string) => {
    setLoading(true);
    try {
      const { data } = await apiRequest<CartState>(`/cart/items/${encodeURIComponent(itemKey)}`, {
        method: 'DELETE',
      });
      setCart(data);
      pushToast('Removed item from bag');
    } catch (e: unknown) {
      pushToast(e instanceof Error ? e.message : 'Unable to remove item', 'error');
    } finally {
      setLoading(false);
    }
  };

  const applyCoupon = async (code: string) => {
    setLoading(true);
    try {
      const { data } = await apiRequest<CartState>('/cart/coupon', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setCart(data);
      pushToast(`Coupon ${code.toUpperCase()} applied`);
    } catch (e: unknown) {
      pushToast(e instanceof Error ? e.message : 'Invalid coupon code', 'error');
      throw e;
    } finally {
      setLoading(false);
    }
  };

  const removeCoupon = async () => {
    setLoading(true);
    try {
      const { data } = await apiRequest<CartState>('/cart/coupon', { method: 'DELETE' });
      setCart(data);
    } finally {
      setLoading(false);
    }
  };

  const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        isDrawerOpen,
        setDrawerOpen,
        loading,
        refreshCart,
        addItem,
        updateItem,
        removeItem,
        applyCoupon,
        removeCoupon,
        itemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
