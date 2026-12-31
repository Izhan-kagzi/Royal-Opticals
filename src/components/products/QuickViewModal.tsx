import React, { useState } from 'react';
import { X, Camera, Heart, Star, ShoppingBag, ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../services/api';

export const QuickViewModal: React.FC = () => {
  const {
    quickViewProduct,
    setQuickViewProduct,
    addToCart,
    wishlist,
    toggleWishlist,
    navigate,
  } = useStore();
  const [colorIdx, setColorIdx] = useState(0);

  if (!quickViewProduct) return null;
  const activeColor = quickViewProduct.colors[colorIdx] || quickViewProduct.colors[0];
  const isWished = wishlist.includes(quickViewProduct.id);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm no-print">
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#121214] rounded-xl overflow-hidden shadow-2xl border border-neutral-200 dark:border-neutral-800 grid grid-cols-1 md:grid-cols-2 animate-fade-up">
        <button
          type="button"
          onClick={() => setQuickViewProduct(null)}
          aria-label="Close quick view"
          className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full bg-white/90 dark:bg-neutral-900/90 flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="studio-backdrop aspect-[4/3] md:aspect-auto md:h-full relative">
          <img
            src={quickViewProduct.primaryImage}
            alt={quickViewProduct.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="p-6 sm:p-8 flex flex-col">
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1">
            <span>{quickViewProduct.brand}</span>
            <span>·</span>
            <span>{quickViewProduct.frameShape !== 'N/A' ? quickViewProduct.frameShape : quickViewProduct.subCategory}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 font-mono-num">
              <Star className="w-3 h-3 text-[#8C6D46] dark:text-[#C8A97E]" fill="currentColor" />
              {quickViewProduct.rating.toFixed(1)}
            </span>
          </div>

          <h2 className="font-display text-3xl font-semibold text-neutral-900 dark:text-neutral-50 leading-tight">
            {quickViewProduct.name}
          </h2>

          <div className="mt-3 flex items-baseline gap-2.5 font-mono-num">
            <span className="text-xl font-medium text-neutral-900 dark:text-white">
              {formatINR(quickViewProduct.price)}
            </span>
            {quickViewProduct.originalPrice > quickViewProduct.price && (
              <span className="text-sm text-neutral-400 line-through">
                {formatINR(quickViewProduct.originalPrice)}
              </span>
            )}
          </div>

          <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            {quickViewProduct.description}
          </p>

          <div className="mt-5">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
              Finish: <span className="text-neutral-900 dark:text-neutral-100">{activeColor?.name}</span>
            </p>
            <div className="flex items-center gap-2.5">
              {quickViewProduct.colors.map((c, idx) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setColorIdx(idx)}
                  title={c.name}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    idx === colorIdx
                      ? 'ring-2 ring-offset-2 ring-neutral-900 dark:ring-neutral-100 dark:ring-offset-neutral-950 scale-105'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <div className="mt-6 text-xs text-neutral-500 dark:text-neutral-400 grid grid-cols-3 gap-2 py-3 border-y border-neutral-200 dark:border-neutral-800 font-mono-num">
            <div>
              <span className="block text-[11px] font-sans text-neutral-400">Width</span>
              {quickViewProduct.frameWidthMm ? `${quickViewProduct.frameWidthMm} mm` : '—'}
            </div>
            <div>
              <span className="block text-[11px] font-sans text-neutral-400">Weight</span>
              {quickViewProduct.weightGrams} g
            </div>
            <div>
              <span className="block text-[11px] font-sans text-neutral-400">Size</span>
              {quickViewProduct.size}
            </div>
          </div>

          <div className="mt-6 space-y-2.5">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  addToCart(quickViewProduct, {
                    colorName: activeColor?.name,
                    colorHex: activeColor?.hex,
                  });
                  setQuickViewProduct(null);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium rounded-lg hover:bg-neutral-800 dark:hover:bg-white transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Bag
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(quickViewProduct.id)}
                aria-label="Toggle wishlist"
                className="p-2.5 border border-neutral-300 dark:border-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 hover:border-neutral-900 dark:hover:border-neutral-300"
              >
                <Heart className="w-4 h-4" fill={isWished ? 'currentColor' : 'none'} />
              </button>
            </div>

            <div className="flex gap-2">
              {quickViewProduct.tryOnSupported && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickViewProduct(null);
                    navigate('try-on', { tryOnId: quickViewProduct.id });
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-900 dark:text-neutral-100 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Virtual Try-On
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setQuickViewProduct(null);
                  navigate('product', { productId: quickViewProduct.id });
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-[#8C6D46] dark:text-[#C8A97E] hover:underline"
              >
                Full Details & Lenses
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
