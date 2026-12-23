import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatINR } from '../../lib/api';

export const CartDrawer: React.FC = () => {
  const { cart, isDrawerOpen, setDrawerOpen, loading, mutatingKey, cartError, updateItem, removeItem, applyCoupon, removeCoupon } = useCart();
  const [couponInput, setCouponInput] = useState('');

  const threshold = cart.free_shipping_threshold || 999;
  const remaining = Math.max(0, threshold - cart.subtotal);
  const progress = Math.min(100, (cart.subtotal / threshold) * 100);

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    try {
      await applyCoupon(couponInput.trim());
      setCouponInput('');
    } catch {
      // toast handled in context
    }
  };

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <div className="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-label="Shopping bag">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#0F241D]/60 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed inset-y-0 right-0 z-10 w-full max-w-md bg-[#FBF9F5] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2D8C4] bg-white">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-[#0F241D]" />
                <h2 className="font-display text-lg font-bold text-[#0F241D]">
                  Your Ritual Bag ({cart.items.reduce((s, i) => s + i.quantity, 0)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close bag"
                className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-full hover:bg-[#EFE7D8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Free Shipping Progress */}
            <div className="px-5 py-3 bg-[#EFE7D8]/70 border-b border-[#E2D8C4]">
              <p className="text-xs font-semibold text-[#0F241D]">
                {remaining === 0
                  ? 'You unlocked Free Pan-India Express Shipping!'
                  : `Add ${formatINR(remaining)} more for Free Express Shipping`}
              </p>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-white overflow-hidden">
                <div
                  className="h-full bg-[#3B6E5C] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3" aria-busy={loading}>
              {cartError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {cartError}
                </div>
              )}
              {cart.items.length === 0 ? (
                <div className="py-16 text-center space-y-4">
                  <ShoppingBag className="h-10 w-10 mx-auto text-[#4D5E57]/50" />
                  <p className="font-display text-lg text-[#0F241D]">Your bag is currently empty</p>
                  <Link
                    to="/shop"
                    onClick={() => setDrawerOpen(false)}
                    className="inline-flex items-center justify-center rounded-full bg-[#0F241D] px-6 py-2.5 text-sm font-semibold text-[#FBF9F5]"
                  >
                    Explore Formulations
                  </Link>
                </div>
              ) : (
                cart.items.map((item) => (
                  <div
                    key={item.item_key}
                    className="flex gap-3 rounded-xl border border-[#E2D8C4] bg-white p-3"
                  >
                    <img
                      src={item.image_url || '/images/prod-ashwagandha.svg'}
                      alt={item.name}
                      className="h-18 w-18 rounded-lg object-cover bg-[#F4EFE6] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/product/${item.slug}`}
                        onClick={() => setDrawerOpen(false)}
                        className="text-sm font-semibold text-[#0F241D] hover:text-[#9F5B2A] line-clamp-1"
                      >
                        {item.name}
                      </Link>
                      {item.variant_label && (
                        <p className="text-xs text-[#4D5E57] mt-0.5">{item.variant_label}</p>
                      )}
                      {item.addons && item.addons.length > 0 && (
                        <p className="text-[11px] text-[#9F5B2A] mt-0.5">
                          + {item.addons.map((a) => a.title).join(', ')}
                        </p>
                      )}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-full border border-[#D4CBB8]">
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => updateItem(item.item_key, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="h-9 w-9 inline-flex items-center justify-center hover:bg-[#EFE7D8] rounded-l-full cursor-pointer disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-bold">{mutatingKey === item.item_key ? '...' : item.quantity}</span>
                          <button
                            type="button"
                            disabled={loading || item.quantity >= 20}
                            onClick={() => updateItem(item.item_key, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="h-9 w-9 inline-flex items-center justify-center hover:bg-[#EFE7D8] rounded-r-full cursor-pointer disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#0F241D]">
                            {formatINR(item.line_total)}
                          </span>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => removeItem(item.item_key)}
                            aria-label={`Remove ${item.name}`}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[#4D5E57] hover:text-red-700 cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Summary */}
            {cart.items.length > 0 && (
              <div className="border-t border-[#E2D8C4] bg-white p-5 space-y-3">
                {cart.coupon_code ? (
                  <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800 border border-emerald-200">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Tag className="h-3.5 w-3.5" /> {cart.coupon_code} applied (-{formatINR(cart.discount_total)})
                    </span>
                    <button type="button" onClick={removeCoupon} className="underline font-semibold cursor-pointer">
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleCoupon} className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Coupon code (e.g. AYUNTRA10)"
                      className="flex-1 rounded-full border border-[#D4CBB8] px-3.5 py-2 text-xs focus:border-[#0F241D] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="rounded-full bg-[#EFE7D8] px-4 py-2 text-xs font-bold text-[#0F241D] hover:bg-[#E2D8C4] cursor-pointer disabled:opacity-40"
                    >
                      Apply
                    </button>
                  </form>
                )}

                <div className="space-y-1 text-xs sm:text-sm text-[#4D5E57]">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-semibold text-[#111D18]">{formatINR(cart.subtotal)}</span>
                  </div>
                  {cart.discount_total > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Coupon Discount</span>
                      <span>-{formatINR(cart.discount_total)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Estimated GST & Shipping</span>
                    <span>{formatINR(cart.tax_total + cart.shipping_total)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#EFE7D8] text-base font-bold text-[#0F241D]">
                    <span>Total</span>
                    <span>{formatINR(cart.grand_total)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Link
                    to="/cart"
                    onClick={() => setDrawerOpen(false)}
                    className="min-h-[44px] inline-flex items-center justify-center rounded-full border border-[#0F241D]/25 text-xs sm:text-sm font-semibold text-[#0F241D] hover:bg-[#EFE7D8]"
                  >
                    View Bag
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={() => setDrawerOpen(false)}
                    className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#0F241D] text-xs sm:text-sm font-semibold text-[#FBF9F5] hover:bg-[#18352B]"
                  >
                    Checkout
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
