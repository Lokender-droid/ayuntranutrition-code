import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import type { BootstrapPayload, Category } from '../types/commerce';
import { useAuth } from '../context/AuthContext';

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

  const query = useQuery({
    queryKey: ['wishlist', user?.id],
    queryFn: async () => (await apiRequest<number[]>('/wishlist')).data,
    enabled: Boolean(user),
    initialData: [] as number[],
  });

  const toggle = async (productId: number) => {
    if (!user) return false;
    await apiRequest('/wishlist', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId }),
    });
    await qc.invalidateQueries({ queryKey: ['wishlist', user.id] });
    return true;
  };

  return { wishlistIds: query.data || [], toggle };
}
