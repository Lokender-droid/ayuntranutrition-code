import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import type { BootstrapPayload, Category } from '../types/commerce';
import { useAuth } from '../context/AuthContext';

const GUEST_WISHLIST_KEY = 'ayuntra_guest_wishlist';

function readGuestWishlist(): number[] {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(new Set(parsed.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)))
      : [];
  } catch {
    return [];
  }
}

function writeGuestWishlist(ids: number[]) {
  try {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(ids));
    window.dispatchEvent(new CustomEvent('ayuntra-wishlist-sync'));
  } catch {
    // ignore storage errors
  }
}

export function useBootstrap() {
  return useQuery({
    queryKey: ['bootstrap'],
    queryFn: async () => (await apiRequest<BootstrapPayload>('/bootstrap')).data,
    staleTime: 60_000,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiRequest<Category[]>('/categories')).data,
    staleTime: 60_000,
  });
}

export function useWishlist() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [guestIds, setGuestIds] = useState<number[]>(() => readGuestWishlist());

  useEffect(() => {
    const onSync = () => setGuestIds(readGuestWishlist());
    window.addEventListener('ayuntra-wishlist-sync', onSync);
    window.addEventListener('storage', onSync);
    return () => {
      window.removeEventListener('ayuntra-wishlist-sync', onSync);
      window.removeEventListener('storage', onSync);
    };
  }, []);

  const query = useQuery({
    queryKey: ['wishlist', user?.id],
    queryFn: async () => {
      const ids = (await apiRequest<number[]>('/wishlist')).data;
      return Array.isArray(ids) ? Array.from(new Set(ids.map((n) => Number(n)).filter((n) => n > 0))) : [];
    },
    enabled: Boolean(user),
    staleTime: 0,
  });

  const wishlistIds = user ? query.data || [] : guestIds;

  const toggle = async (productId: number) => {
    const pid = Number(productId);
    if (!Number.isFinite(pid) || pid <= 0) return false;

    if (!user) {
      const current = readGuestWishlist();
      const exists = current.includes(pid);
      const next = exists ? current.filter((id) => id !== pid) : [pid, ...current];
      writeGuestWishlist(next);
      setGuestIds(next);
      return !exists;
    }

    const res = await apiRequest<{ product_id: number; wishlisted: boolean }>('/wishlist', {
      method: 'POST',
      body: JSON.stringify({ product_id: pid }),
    });
    const isNowSaved = Boolean(res.data?.wishlisted);
    qc.setQueryData<number[]>(['wishlist', user.id], (old = []) => {
      const filtered = old.filter((id) => id !== pid);
      return isNowSaved ? [pid, ...filtered] : filtered;
    });
    await qc.invalidateQueries({ queryKey: ['wishlist', user.id] });
    return isNowSaved;
  };

  return { wishlistIds, toggle };
}
