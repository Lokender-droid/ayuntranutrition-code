import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  tone?: 'forest' | 'gold' | 'sand' | 'success' | 'danger';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, tone = 'sand', className = '' }) => {
  const tones: Record<string, string> = {
    forest: 'bg-[#0F241D] text-[#FBF9F5]',
    gold: 'bg-[#C9933B]/18 text-[#8A5A13] border border-[#C9933B]/35',
    sand: 'bg-[#EFE7D8] text-[#111D18]',
    success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    danger: 'bg-red-50 text-red-700 border border-red-200',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wider uppercase ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
};
