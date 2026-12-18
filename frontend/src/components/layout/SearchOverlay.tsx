import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X, ArrowRight } from 'lucide-react';
import { apiRequest, formatINR } from '../../lib/api';
import type { Product } from '../../types/commerce';

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

export const SearchOverlay: React.FC<SearchOverlayProps> = ({ open, onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await apiRequest<Product[]>(`/products?search=${encodeURIComponent(query)}&per_page=6`);
        setResults(data);
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query, open]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onClose();
    navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-label="Search store">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0F241D]/65 backdrop-blur-xs"
          />
          <motion.div
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -24, opacity: 0 }}
            className="relative z-10 bg-[#FBF9F5] border-b border-[#E2D8C4] shadow-2xl"
          >
            <div className="container-page py-5 sm:py-7">
              <form onSubmit={submitSearch} className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="h-5 w-5 text-[#4D5E57] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    autoFocus
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search Ashwagandha, Shilajit, Plant Protein, Electrolytes..."
                    className="w-full rounded-full border border-[#D4CBB8] bg-white pl-12 pr-4 py-3 text-sm sm:text-base text-[#111D18] focus:border-[#0F241D] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close search"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full border border-[#E2D8C4] hover:bg-[#EFE7D8] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </form>

              <div className="mt-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#4D5E57] mb-3">
                  <span>{loading ? 'Searching formulations...' : 'Matching Formulations'}</span>
                  <Link
                    to={`/search?q=${encodeURIComponent(query)}`}
                    onClick={onClose}
                    className="inline-flex items-center gap-1 text-[#9F5B2A] hover:underline"
                  >
                    See all results <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[55dvh] overflow-y-auto">
                  {results.map((prod) => (
                    <Link
                      key={prod.id}
                      to={`/product/${prod.slug}`}
                      onClick={onClose}
                      className="flex items-center gap-3 rounded-xl border border-[#E2D8C4] bg-white p-2.5 hover:border-[#0F241D] transition-colors"
                    >
                      <img
                        src={prod.images[0] || '/images/prod-ashwagandha.svg'}
                        alt={prod.name}
                        className="h-14 w-14 rounded-lg object-cover bg-[#F4EFE6] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#0F241D] truncate">{prod.name}</div>
                        <div className="text-xs font-bold text-[#9F5B2A] mt-0.5">{formatINR(prod.price)}</div>
                      </div>
                    </Link>
                  ))}
                  {!loading && results.length === 0 && (
                    <p className="text-sm text-[#4D5E57] col-span-full py-4">
                      No matching formulations found for "{query}".
                    </p>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
