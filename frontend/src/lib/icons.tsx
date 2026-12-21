import React from 'react';
import {
  Award,
  BookOpen,
  Flame,
  FlaskConical,
  Gift,
  Heart,
  Leaf,
  Package,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Truck,
  Zap,
} from 'lucide-react';

export const ICON_MAP = {
  Sparkles,
  Leaf,
  FlaskConical,
  ShieldCheck,
  Award,
  Flame,
  Heart,
  Zap,
  Package,
  ShoppingBag,
  Star,
  Tag,
  Truck,
  Gift,
  BookOpen,
  Phone,
} as const;

export type IconName = keyof typeof ICON_MAP;

export const ICON_OPTIONS: IconName[] = Object.keys(ICON_MAP) as IconName[];

export const DynamicIcon: React.FC<{
  name?: string;
  className?: string;
}> = ({ name, className = 'h-4 w-4' }) => {
  if (!name) return null;
  const Comp = ICON_MAP[name as IconName] || Sparkles;
  return <Comp className={className} />;
};
