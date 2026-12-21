import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, ShoppingBag } from 'lucide-react';
import { SeoHead } from '../components/ui/SeoHead';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="container-page py-16 sm:py-24 max-w-2xl text-center space-y-6">
      <SeoHead
        title="Page Not Found | Ayuntra Nutrition"
        description="The page or formulation you requested could not be found."
      />
      <div className="h-16 w-16 mx-auto rounded-2xl bg-[#EFE7D8] text-[#0F241D] inline-flex items-center justify-center">
        <Compass className="h-8 w-8 text-[#9F5B2A]" />
      </div>
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">404 — Route Not Found</span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F241D]">
          This Formulation Path Doesn&apos;t Exist
        </h1>
        <p className="text-sm sm:text-base text-[#4D5E57]">
          The link may have moved or expired. Explore our clinical Ayurvedic formulations or return to the homepage.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          to="/shop"
          className="min-h-[46px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] px-6 text-sm font-bold text-white"
        >
          <ShoppingBag className="h-4 w-4 text-[#E5BA68]" /> Explore Formulations
        </Link>
        <Link
          to="/"
          className="min-h-[46px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-[#0F241D]/25 px-6 text-sm font-semibold text-[#0F241D]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>
      </div>
    </div>
  );
};
