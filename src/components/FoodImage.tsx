import React, { useState } from 'react';
import {
  Apple,
  Coffee,
  Cookie,
  Drumstick,
  Milk,
  Salad,
  Utensils,
  Wheat,
} from 'lucide-react';
import type { FoodCategory } from '../types/fittrack';

interface FoodImageProps {
  src?: string;
  alt: string;
  category?: FoodCategory;
  className?: string;
}

const categoryStyle: Record<string, { bg: string; icon: React.ComponentType<{ className?: string }> }> = {
  Breakfast: { bg: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400', icon: Wheat },
  Protein: { bg: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400', icon: Drumstick },
  'Rice & Carbs': { bg: 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400', icon: Wheat },
  Fruits: { bg: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400', icon: Apple },
  Vegetables: { bg: 'bg-green-50 dark:bg-green-950/40 text-green-600 dark:text-green-400', icon: Salad },
  Dairy: { bg: 'bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400', icon: Milk },
  Drinks: { bg: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400', icon: Coffee },
  'Snacks & Extras': { bg: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300', icon: Cookie },
};

export const FoodImage: React.FC<FoodImageProps> = ({
  src,
  alt,
  category = 'Custom',
  className = 'w-12 h-12 rounded-xl',
}) => {
  const [failed, setFailed] = useState(false);
  const style = categoryStyle[category] ?? {
    bg: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400',
    icon: Utensils,
  };
  const Icon = style.icon;

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} object-cover shrink-0 bg-slate-100 dark:bg-slate-800`}
        loading="lazy"
      />
    );
  }

  return (
    <div
      className={`${className} ${style.bg} shrink-0 flex items-center justify-center`}
      aria-label={alt}
    >
      <Icon className="w-5 h-5" />
    </div>
  );
};
