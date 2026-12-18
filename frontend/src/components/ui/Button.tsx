import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9933B]';
  const variants: Record<string, string> = {
    primary: 'bg-[#0F241D] text-[#FBF9F5] hover:bg-[#18352B] shadow-sm',
    secondary: 'bg-[#C9933B] text-[#0F241D] hover:bg-[#E5BA68] shadow-sm',
    outline: 'border border-[#0F241D]/25 text-[#0F241D] hover:border-[#0F241D] hover:bg-[#0F241D]/5',
    ghost: 'text-[#111D18] hover:bg-[#0F241D]/8',
    danger: 'bg-red-700 text-white hover:bg-red-800',
  };
  const sizes: Record<string, string> = {
    sm: 'min-h-[38px] px-4 py-1.5 text-xs',
    md: 'min-h-[44px] px-6 py-2.5 text-sm',
    lg: 'min-h-[50px] px-7 py-3 text-base',
  };
  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...rest}>
      {children}
    </button>
  );
};
