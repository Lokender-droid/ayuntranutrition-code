import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Heart, ShoppingBag, Star } from 'lucide-react';
import type { Product } from '../../types/commerce';
import { formatINR, parseShortDescriptionList } from '../../lib/api';
import { useCart } from '../../context/CartContext';
import { SpotlightCard } from '../reactbits/SpotlightCard';
import { OptimizedImage } from './OptimizedImage';

interface ProductCardProps {
  product: Product;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: number) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted = false,
  onToggleWishlist,
}) => {
  const { addItem } = useCart();
  const discountPct =
    product.sale_price && product.regular_price > product.sale_price
      ? Math.round(((product.regular_price - product.sale_price) / product.regular_price) * 100)
      : 0;

  const defaultVariantId = product.variants?.[0]?.id ?? null;
  const shortBullets = parseShortDescriptionList(product.short_description).slice(0, 3);

  return (
    <SpotlightCard className="group flex flex-col justify-between rounded-2xl border border-[#E2D8C4] bg-white p-3.5 sm:p-4 transition-shadow duration-300 hover:shadow-lg">
      <div>
        <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#F4EFE6]">
          <Link to={`/product/${product.slug}`} className="block h-full w-full">
            <OptimizedImage
              src={product.images[0] || '/images/prod-ashwagandha.svg'}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </Link>

          <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
            {discountPct > 0 && (
              <span className="rounded-full bg-[#0F241D] px-2.5 py-0.5 text-[11px] font-semibold text-[#E5BA68]">
                -{discountPct}%
              </span>
            )}
            {!product.in_stock && (
              <span className="rounded-full bg-red-700 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                Sold Out
              </span>
            )}
          </div>

          {onToggleWishlist && (
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
              className="absolute top-2.5 right-2.5 min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full bg-white/90 text-[#0F241D] shadow-xs hover:bg-white cursor-pointer"
            >
              <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#9F5B2A] text-[#9F5B2A]' : ''}`} />
            </button>
          )}
        </div>

        <div className="mt-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#4D5E57]">
            <span className="truncate font-medium uppercase tracking-wider text-[11px] text-[#9F5B2A]">
              {product.categories[0]?.name || 'Clinical Formula'}
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 font-semibold text-[#111D18]">
              <Star className="h-3.5 w-3.5 fill-[#C9933B] text-[#C9933B]" />
              {product.rating.toFixed(1)}
            </span>
          </div>

          <Link to={`/product/${product.slug}`} className="block">
            <h3 className="font-display text-base sm:text-lg font-semibold leading-snug text-[#0F241D] group-hover:text-[#9F5B2A] transition-colors line-clamp-2">
              {product.name}
            </h3>
          </Link>

          {shortBullets.length > 0 ? (
            <ul className="space-y-1 text-xs text-[#4D5E57]">
              {shortBullets.map((line, i) => (
                <li key={i} className="flex items-start gap-1.5 leading-snug">
                  <Check className="h-3.5 w-3.5 text-[#0F241D] shrink-0 mt-0.5" />
                  <span className="line-clamp-1">{line}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-[#EFE7D8] flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-base sm:text-lg font-bold text-[#0F241D]">
            {formatINR(product.price)}
          </span>
          {product.sale_price && product.regular_price > product.sale_price && (
            <span className="text-xs text-[#4D5E57] line-through">
              {formatINR(product.regular_price)}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={!product.in_stock}
          onClick={() => addItem(product.id, defaultVariantId, 1)}
          aria-label={`Add ${product.name} to bag`}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-3.5 py-2 text-xs font-semibold text-[#FBF9F5] hover:bg-[#18352B] disabled:opacity-40 cursor-pointer shrink-0"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          <span>Add</span>
        </button>
      </div>
    </SpotlightCard>
  );
};
