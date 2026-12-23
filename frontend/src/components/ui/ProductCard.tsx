import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Heart, ShoppingBag, Star } from 'lucide-react';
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

export const ProductCard: React.FC<ProductCardProps> = React.memo(({
  product,
  isWishlisted = false,
  onToggleWishlist,
}) => {
  const { addItem, loading } = useCart();
  const discountPct =
    product.sale_price && product.regular_price > product.sale_price
      ? Math.round(((product.regular_price - product.sale_price) / product.regular_price) * 100)
      : 0;

  const firstInStockVariant = product.variants?.find((v) => v.in_stock && v.stock_qty > 0);
  const defaultVariantId = (firstInStockVariant || product.variants?.[0])?.id ?? null;
  const canQuickAdd = product.in_stock && (product.variants?.length ? Boolean(firstInStockVariant) : true);
  const shortBullets = parseShortDescriptionList(product.short_description).slice(0, 3);
  const primaryImage = product.images[0] || '/images/prod-ashwagandha.svg';
  const secondaryImage = product.images[1];

  return (
    <SpotlightCard className="group relative flex flex-col justify-between rounded-3xl border border-[#E6DEC8] bg-white p-4 sm:p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#C9933B]/60 hover:shadow-[0_22px_55px_rgba(15,36,29,0.09)]">
      <div>
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[#F6F2E8]">
          <Link to={`/product/${product.slug}`} className="block h-full w-full">
            <OptimizedImage
              src={primaryImage}
              alt={product.name}
              className={`h-full w-full object-cover transition-all duration-700 ${
                secondaryImage ? 'group-hover:opacity-0 group-hover:scale-105' : 'group-hover:scale-105'
              }`}
            />
            {secondaryImage && (
              <OptimizedImage
                src={secondaryImage}
                alt={`${product.name} preview`}
                className="absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-700 group-hover:opacity-100 group-hover:scale-105"
              />
            )}
          </Link>

          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {discountPct > 0 && (
              <span className="rounded-full bg-[#0F241D]/95 backdrop-blur-xs px-2.5 py-1 text-[11px] font-bold tracking-wide text-[#E5BA68] shadow-xs">
                Save {discountPct}%
              </span>
            )}
            {product.featured && (
              <span className="rounded-full bg-[#C9933B] px-2.5 py-1 text-[11px] font-bold text-[#0F241D] shadow-xs">
                Bestseller
              </span>
            )}
            {!product.in_stock && (
              <span className="rounded-full bg-red-700 px-2.5 py-1 text-[11px] font-semibold text-white">
                Sold Out
              </span>
            )}
          </div>

          {onToggleWishlist && (
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
              className="absolute top-3 right-3 min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full bg-white/90 backdrop-blur-sm text-[#0F241D] shadow-xs hover:bg-white cursor-pointer transition-transform hover:scale-105"
            >
              <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#9F5B2A] text-[#9F5B2A]' : ''}`} />
            </button>
          )}
        </div>

        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#4D5E57]">
            <span className="truncate font-bold uppercase tracking-[0.14em] text-[10px] text-[#9F5B2A]">
              {product.categories[0]?.name || 'Clinical Formula'}
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 rounded-full bg-[#FAF6ED] border border-[#EFE7D8] px-2 py-0.5 text-[11px] font-bold text-[#0F241D]">
              <Star className="h-3 w-3 fill-[#C9933B] text-[#C9933B]" />
              {product.rating.toFixed(1)}
            </span>
          </div>

          <Link to={`/product/${product.slug}`} className="block group/title">
            <h3 className="font-display text-base sm:text-[18px] font-bold leading-snug text-[#0F241D] group-hover/title:text-[#9F5B2A] transition-colors line-clamp-2">
              {product.name}
            </h3>
          </Link>

          {shortBullets.length > 0 && (
            <ul className="space-y-1.5 pt-1 text-xs text-[#4D5E57]">
              {shortBullets.map((line, i) => (
                <li key={i} className="flex items-start gap-2 leading-snug">
                  <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0F241D]/8 text-[#0F241D]">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                  <span className="line-clamp-1">{line}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-[#EFE7D8] flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-lg sm:text-xl font-bold text-[#0F241D] tracking-tight">
            {formatINR(product.price)}
          </span>
          {product.sale_price && product.regular_price > product.sale_price && (
            <span className="text-xs text-[#6B7A74] line-through">
              {formatINR(product.regular_price)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            to={`/product/${product.slug}`}
            aria-label={`View ${product.name}`}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full border border-[#D4CBB8] text-[#0F241D] hover:bg-[#FAF6ED] transition-colors"
          >
            <ArrowUpRight className="h-4 w-4" />
          </Link>
          <button
            type="button"
            disabled={!canQuickAdd || loading}
            onClick={() => addItem(product.id, defaultVariantId, 1)}
            aria-label={`Add ${product.name} to bag`}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-4 py-2 text-xs font-bold text-[#FBF9F5] hover:bg-[#193A2F] disabled:opacity-40 cursor-pointer transition-colors"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{canQuickAdd ? 'Add' : 'Out'}</span>
          </button>
        </div>
      </div>
    </SpotlightCard>
  );
});
