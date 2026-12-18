import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

export interface AccordionItem {
  id: string | number;
  title: string;
  subtitle?: string;
  body: string;
}

export const Accordion: React.FC<{ items: AccordionItem[] }> = ({ items }) => {
  const [openId, setOpenId] = useState<string | number | null>(items[0]?.id ?? null);

  return (
    <div className="divide-y divide-[#E2D8C4] rounded-2xl border border-[#E2D8C4] bg-white">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id} className="px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : item.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 py-4 sm:py-5 text-left cursor-pointer min-h-[52px]"
            >
              <div>
                {item.subtitle && (
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#9F5B2A] mb-0.5">
                    {item.subtitle}
                  </span>
                )}
                <span className="text-sm sm:text-base font-semibold text-[#111D18]">{item.title}</span>
              </div>
              <ChevronDown
                className={`h-5 w-5 shrink-0 text-[#4D5E57] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
              />
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden"
                >
                  <p className="pb-5 text-sm leading-relaxed text-[#4D5E57]">{item.body}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
};
