import React from 'react';

export const ProductGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="animate-pulse">
        <div className="aspect-[4/3] bg-neutral-200/70 dark:bg-neutral-800/70 rounded-lg mb-4" />
        <div className="h-3 w-24 bg-neutral-200/70 dark:bg-neutral-800/70 rounded mb-2" />
        <div className="h-5 w-48 bg-neutral-200/70 dark:bg-neutral-800/70 rounded mb-2" />
        <div className="h-4 w-28 bg-neutral-200/70 dark:bg-neutral-800/70 rounded" />
      </div>
    ))}
  </div>
);

export const BrandLoader: React.FC = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
    <div className="w-10 h-10 rounded-full border-2 border-neutral-200 dark:border-neutral-800 border-t-[#8C6D46] dark:border-t-[#C8A97E] animate-spin" />
    <span className="font-display text-xl tracking-wide text-neutral-600 dark:text-neutral-300">
      Royal Optical
    </span>
  </div>
);
