import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, Phone, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { useBootstrap } from '../../hooks/useBootstrap';

export const Footer: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { pushToast } = useToast();
  const { data: bootstrap } = useBootstrap();

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      await apiRequest('/newsletter', { method: 'POST', body: JSON.stringify({ email }) });
      pushToast('Subscribed to Ayuntra Clinical Dispatch');
      setEmail('');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Subscription failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#0F241D] text-[#FBF9F5] border-t border-[#1F3D32]">
      <div className="container-page py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Brand & Newsletter */}
          <div className="lg:col-span-4 space-y-4">
            {(() => {
              const s = bootstrap?.settings;
              const fLogo = (s?.logo_url || '').trim();
              const fBrand = s ? (s.brand_name || '').trim() : 'Ayuntra Nutrition';
              if (fLogo) {
                return <img src={fLogo} alt={fBrand || 'Website Logo'} className="h-10 w-auto max-w-[200px] object-contain" />;
              }
              return fBrand ? (
                <span className="font-display text-xl font-bold tracking-tight block">{fBrand}</span>
              ) : null;
            })()}
            <p className="text-sm text-[#BFD4CB] leading-relaxed max-w-sm">
              Clinical Ayurveda formulated with NABL-verified extracts, transparent labels, and zero fillers. Crafted in GMP-certified Indian facilities.
            </p>
            <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2 pt-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email for 10% off"
                aria-label="Newsletter email"
                className="min-h-[44px] flex-1 rounded-full bg-[#18352B] border border-[#3B6E5C]/50 px-4 text-sm text-white placeholder:text-[#95B2A6] focus:border-[#E5BA68] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#C9933B] px-5 text-sm font-bold text-[#0F241D] hover:bg-[#E5BA68] cursor-pointer shrink-0"
              >
                <span>Join</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* Shop */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#E5BA68]">Formulations</h3>
            <ul className="space-y-2 text-sm text-[#BFD4CB]">
              <li><Link to="/shop" className="hover:text-white">All Products</Link></li>
              <li><Link to="/category/adaptogens-stress" className="hover:text-white">Adaptogens</Link></li>
              <li><Link to="/category/strength-vitality" className="hover:text-white">Shilajit & Strength</Link></li>
              <li><Link to="/category/plant-proteins" className="hover:text-white">Plant Proteins</Link></li>
              <li><Link to="/category/hydration-electrolytes" className="hover:text-white">Hydration</Link></li>
              <li><Link to="/category/daily-stacks" className="hover:text-white">Daily Stacks</Link></li>
            </ul>
          </div>

          {/* Customer Care */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#E5BA68]">Support & Care</h3>
            <ul className="space-y-2 text-sm text-[#BFD4CB]">
              <li><Link to="/track-order" className="hover:text-white">Track Your Order</Link></li>
              <li><Link to="/faqs" className="hover:text-white">Clinical & Shipping FAQs</Link></li>
              <li><Link to="/about" className="hover:text-white">Our Lab Standards</Link></li>
              <li><Link to="/blog" className="hover:text-white">Clinical Journal</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact Support</Link></li>
              <li><Link to="/account" className="hover:text-white">Customer Dashboard</Link></li>
            </ul>
          </div>

          {/* Policies & Contact */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#E5BA68]">Policies & Reach</h3>
            <ul className="space-y-2 text-sm text-[#BFD4CB]">
              <li><Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms & Conditions</Link></li>
              <li><Link to="/shipping-policy" className="hover:text-white">Shipping Policy</Link></li>
              <li><Link to="/refund-policy" className="hover:text-white">Refund Policy</Link></li>
              <li><Link to="/cancellation-policy" className="hover:text-white">Cancellation Policy</Link></li>
            </ul>
            <div className="pt-3 space-y-1.5 text-xs text-[#95B2A6]">
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#E5BA68]" />
                {bootstrap?.settings?.support_email || 'care@ayuntranutrition.com'}
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#E5BA68]" />
                {bootstrap?.settings?.support_phone || '+91 80 4568 9210'}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#1F3D32] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#95B2A6]">
          <p>© {new Date().getFullYear()} Ayuntra Nutrition Pvt. Ltd. All rights reserved.</p>
          <p className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#E5BA68]" />
            Razorpay PCI-DSS Secured • Cash on Delivery Available Pan-India
          </p>
        </div>
      </div>
    </footer>
  );
};
