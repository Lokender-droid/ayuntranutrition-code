import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const AnnouncementBar: React.FC<{ text?: string }> = ({ text }) => {
  const message =
    text ||
    'Free Express Shipping above ₹999 • NABL Lab-Tested Purity • Use code AYUNTRA10 for 10% Off';

  return (
    <div className="bg-[#0F241D] text-[#FBF9F5] border-b border-[#3B6E5C]/30 text-xs">
      <div className="container-page flex items-center justify-center gap-2 py-2 min-h-[36px] text-center">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#E5BA68] hidden sm:inline" />
        <p className="truncate font-medium tracking-wide">{message}</p>
      </div>
    </div>
  );
};
