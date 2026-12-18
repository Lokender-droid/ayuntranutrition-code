import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface Crumb {
  label: string;
  to?: string;
}

export const Breadcrumbs: React.FC<{ items: Crumb[] }> = ({ items }) => (
  <nav aria-label="Breadcrumb" className="mb-4 sm:mb-6">
    <ol className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#4D5E57]">
      <li>
        <Link to="/" className="hover:text-[#0F241D] font-medium">
          Home
        </Link>
      </li>
      {items.map((item, idx) => (
        <li key={idx} className="inline-flex items-center gap-1.5">
          <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          {item.to ? (
            <Link to={item.to} className="hover:text-[#0F241D] font-medium">
              {item.label}
            </Link>
          ) : (
            <span className="text-[#0F241D] font-semibold truncate max-w-[200px] sm:max-w-none">{item.label}</span>
          )}
        </li>
      ))}
    </ol>
  </nav>
);
