import React from 'react';

interface MarqueeProps {
  items: string[];
  className?: string;
}

export const Marquee: React.FC<MarqueeProps> = ({ items, className = '' }) => {
  const doubled = [...items, ...items];
  return (
    <div className={`overflow-hidden w-full select-none ${className}`}>
      <div className="marquee-track flex items-center gap-8">
        {doubled.map((item, idx) => (
          <span key={idx} className="inline-flex items-center gap-4 whitespace-nowrap text-xs sm:text-sm font-medium tracking-wide">
            <span>{item}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#C9933B]" aria-hidden="true" />
          </span>
        ))}
      </div>
    </div>
  );
};
