import React, { useState } from 'react';
import {
  Cookie,
  Droplets,
  Flame,
  Milk,
  Package,
  Sparkles,
  Wheat,
} from 'lucide-react';

interface ProductThumbnailProps {
  name: string;
  category: string;
  imageUrl?: string;
  className?: string;
}

const CATEGORY_STYLES: Record<
  string,
  { bg: string; iconColor: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  'Groceries & Staples': {
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    iconColor: 'text-amber-700 dark:text-amber-400',
    Icon: Wheat,
  },
  'Cooking & Oils': {
    bg: 'bg-yellow-50 dark:bg-yellow-950/40',
    iconColor: 'text-yellow-700 dark:text-yellow-400',
    Icon: Droplets,
  },
  'Dairy & Beverages': {
    bg: 'bg-sky-50 dark:bg-sky-950/40',
    iconColor: 'text-sky-700 dark:text-sky-400',
    Icon: Milk,
  },
  'Spices & Masala': {
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    iconColor: 'text-rose-700 dark:text-rose-400',
    Icon: Flame,
  },
  'Snacks & Bakery': {
    bg: 'bg-orange-50 dark:bg-orange-950/40',
    iconColor: 'text-orange-700 dark:text-orange-400',
    Icon: Cookie,
  },
  'Personal Care & Home': {
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    iconColor: 'text-emerald-700 dark:text-emerald-400',
    Icon: Sparkles,
  },
};

export const ProductThumbnail: React.FC<ProductThumbnailProps> = ({
  name,
  category,
  imageUrl,
  className = 'w-full h-full',
}) => {
  const [imgError, setImgError] = useState(false);

  if (imageUrl && !imgError) {
    return (
      <img
        src={imageUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`object-cover ${className}`}
      />
    );
  }

  const style = CATEGORY_STYLES[category] ?? {
    bg: 'bg-slate-100 dark:bg-slate-800',
    iconColor: 'text-slate-600 dark:text-slate-300',
    Icon: Package,
  };
  const IconComp = style.Icon;

  return (
    <div
      className={`flex flex-col items-center justify-center p-2 ${style.bg} ${className}`}
      aria-label={name}
    >
      <IconComp className={`w-7 h-7 ${style.iconColor}`} />
    </div>
  );
};
