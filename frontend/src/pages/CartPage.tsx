import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Tag, Trash2, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatINR } from '../lib/api';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';

export const CartPage: React.FC = () => {
  const { cart, loading, mutatingKey, cartError, refreshCart, updateItem, removeItem, applyCoupon, removeCoupon } = useCart();
  const [couponInput, setCouponInput] = useState('');

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    try {
      await applyCoupon(couponInput.trim());
      setCouponInput('');
    } catch {
      // handled
    }
  };

  return (
    <div className="container-page py-8 sm:py-12">
      <SeoHead title="Your Ritual Bag | Ayuntra Nutrition" description="Review your cart items, apply coupon codes, and proceed to secure checkout." canonicalPath="/cart" robots="noindex, nofollow" />
      <Breadcrumbs items={[{ label: 'Shopping Bag' }]} />
      <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] mb-6">Your Ritual Bag</h1>
      {cartError && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-800">
          <span>{cartError}</span>
          <button type="button" onClick={refreshCart} className="rounded-full bg-white border border-red-200 px-3 py-1 text-xs font-bold cursor-pointer">
            Retry Sync
          </button>
        </div>
      )}

      {cart.items.length === 0 ? (
        <div className="rounded-3xl border border-[#E2D8C4] bg-white p-12 text-center space-y-4">
          <ShoppingBag className="h-12 w-12 mx-auto text-[#4D5E57]/50" />
          <p className="font-display text-xl text-[#0F241D]">Your bag is empty</p>
          <Link to="/shop" className="inline-flex items-center gap-2 rounded-full bg-[#0F241D] px-7 py-3 text-sm font-bold text-white">
            Browse Formulations <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            {cart.items.map((item) => (
              <div key={item.item_key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#E2D8C4] bg-white p-4">
                <div className="flex items-center gap-4">
                  <img
                    src={item.image_url || '/images/prod-ashwagandha.svg'}
                    alt={item.name}
                    className="h-20 w-20 rounded-xl object-cover bg-[#F4EFE6] shrink-0"
                  />
                  <div>
                    <Link to={`/product/${item.slug}`} className="font-display text-lg font-semibold text-[#0F241D] hover:text-[#9F5B2A]">
                      {item.name}
                    </Link>
                    {item.variant_label && <p className="text-xs text-[#4D5E57] mt-0.5">{item.variant_label}</p>}
                    {item.addons && item.addons.length > 0 && (
                      <p className="text-xs text-[#9F5B2A] mt-0.5">
                        Add-ons: {item.addons.map((a) => `${a.title} (+${formatINR(a.price)})`).join(', ')}
                      </p>
                    )}
                    <p className="text-sm font-semibold text-[#0F241D] mt-1">{formatINR(item.price)} each</p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="inline-flex items-center rounded-full border border-[#D4CBB8]">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => updateItem(item.item_key, item.quantity - 1)}
                      aria-label="Decrease quantity"
                      className="min-h-[42px] w-11 inline-flex items-center justify-center rounded-l-full hover:bg-[#EFE7D8] cursor-pointer disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="px-3 text-sm font-bold">{mutatingKey === item.item_key ? '...' : item.quantity}</span>
                    <button
                      type="button"
                      disabled={loading || item.quantity >= 20}
                      onClick={() => updateItem(item.item_key, item.quantity + 1)}
                      aria-label="Increase quantity"
                      className="min-h-[42px] w-11 inline-flex items-center justify-center rounded-r-full hover:bg-[#EFE7D8] cursor-pointer disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <span className="font-bold text-base text-[#0F241D] min-w-[72px] text-right">
                    {formatINR(item.line_total)}
                  </span>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => removeItem(item.item_key)}
                    aria-label={`Remove ${item.name}`}
                    className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center text-[#4D5E57] hover:text-red-700 cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-4 sticky top-24">
              <h2 className="font-display text-xl font-bold text-[#0F241D]">Order Summary</h2>

              {cart.coupon_code ? (
                <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800 border border-emerald-200">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Tag className="h-4 w-4" /> {cart.coupon_code} (-{formatINR(cart.discount_total)})
                  </span>
                  <button type="button" onClick={removeCoupon} className="underline font-bold cursor-pointer">
                    Remove
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApply} className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Coupon (AYUNTRA10)"
                    className="min-h-[42px] flex-1 rounded-full border border-[#D4CBB8] px-4 text-sm focus:border-[#0F241D] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[42px] rounded-full bg-[#EFE7D8] px-5 text-xs font-bold text-[#0F241D] hover:bg-[#E2D8C4] cursor-pointer disabled:opacity-40"
                  >
                    Apply
                  </button>
                </form>
              )}

              <div className="space-y-2 text-sm text-[#4D5E57] pt-2 border-t border-[#EFE7D8]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#111D18]">{formatINR(cart.subtotal)}</span>
                </div>
                {cart.discount_total > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon Savings</span>
                    <span>-{formatINR(cart.discount_total)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>GST</span>
                  <span>{formatINR(cart.tax_total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Express Shipping</span>
                  <span>{cart.shipping_total === 0 ? 'FREE' : formatINR(cart.shipping_total)}</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-[#EFE7D8] text-lg font-bold text-[#0F241D]">
                  <span>Estimated Total</span>
                  <span>{formatINR(cart.grand_total)}</span>
                </div>
              </div>

              <Link
                to="/checkout"
                className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] text-sm font-bold text-white hover:bg-[#18352B]"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="h-4 w-4 text-[#E5BA68]" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
