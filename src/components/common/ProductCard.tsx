import React, { useState } from 'react';
import { Heart, Eye, Camera, ArrowLeftRight, Star, ShoppingBag } from 'lucide-react';
import { Product } from '../../types';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../services/api';
import { FrameOverlaySvg } from './FrameOverlaySvg';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const {
    navigate,
    wishlist,
    toggleWishlist,
    compareIds,
    toggleCompare,
    setQuickViewProduct,
    addToCart,
  } = useStore();

  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  const isWished = wishlist.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const activeColor = product.colors[selectedColorIdx] || product.colors[0];

  return (
    <article className="group flex flex-col h-full transition-transform duration-200 ease-out hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden studio-backdrop rounded-lg mb-4">
        <button
          type="button"
          onClick={() => navigate('product', { productId: product.id })}
          className="block w-full h-full text-left"
          aria-label={`View ${product.name}`}
        >
          {!imgFailed ? (
            <img
              src={product.primaryImage}
              alt={`${product.brand} ${product.name}`}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-neutral-500">
              <FrameOverlaySvg
                shape={product.frameShape}
                frameColor={activeColor?.hex || '#1C1C1E'}
                isSunglass={product.category === 'sunglasses'}
                className="w-4/5 max-w-[220px]"
              />
            </div>
          )}
        </button>

        {/* Quiet single corner label (no pill cluster) */}
        {(product.isNewArrival || product.discountPercent >= 30) && (
          <span className="pointer-events-none absolute top-3.5 left-3.5 text-[11px] font-medium tracking-wide text-neutral-700 dark:text-neutral-200 bg-white/85 dark:bg-neutral-900/85 backdrop-blur-sm px-2 py-0.5 rounded-sm">
            {product.isNewArrival ? 'New' : `${product.discountPercent}% Off`}
          </span>
        )}

        {/* Top right utility actions */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={isWished ? 'Remove from wishlist' : 'Add to wishlist'}
            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-sm transition-colors ${
              isWished
                ? 'bg-neutral-900 text-[#C8A97E] dark:bg-neutral-100 dark:text-neutral-900'
                : 'bg-white/85 text-neutral-700 hover:bg-white dark:bg-neutral-900/80 dark:text-neutral-200 dark:hover:bg-neutral-900'
            }`}
          >
            <Heart className="w-4 h-4" fill={isWished ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(product.id)}
            aria-label={isCompared ? 'Remove from comparison' : 'Compare frame'}
            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-sm transition-colors ${
              isCompared
                ? 'bg-[#8C6D46] text-white'
                : 'bg-white/85 text-neutral-700 hover:bg-white dark:bg-neutral-900/80 dark:text-neutral-200 dark:hover:bg-neutral-900'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Bottom hover quick action bar */}
        <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 opacity-100 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 transition-all duration-200">
          {product.tryOnSupported && (
            <button
              type="button"
              onClick={() => navigate('try-on', { tryOnId: product.id })}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-neutral-900/95 dark:bg-neutral-100/95 text-white dark:text-neutral-900 text-xs font-medium rounded-md hover:bg-neutral-800 dark:hover:bg-white transition-colors whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              Try On
            </button>
          )}
          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-white/95 dark:bg-neutral-900/95 text-neutral-900 dark:text-neutral-100 text-xs font-medium rounded-md hover:bg-white dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            aria-label="Quick view"
          >
            <Eye className="w-3.5 h-3.5" />
            Quick View
          </button>
        </div>
      </div>

      {/* Card metadata — clean, unboxed, uniform field order */}
      <div className="flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1">
          <span className="tracking-wide truncate">{product.brand}</span>
          <span className="inline-flex items-center gap-1 font-mono-num shrink-0">
            <Star className="w-3 h-3 text-[#8C6D46] dark:text-[#C8A97E]" fill="currentColor" />
            {product.rating.toFixed(1)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate('product', { productId: product.id })}
          className="text-left text-[15px] font-semibold text-neutral-900 dark:text-neutral-100 hover:text-[#8C6D46] dark:hover:text-[#C8A97E] transition-colors line-clamp-1 mb-1"
        >
          {product.name}
        </button>

        <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-3 truncate">
          {product.frameShape !== 'N/A' ? `${product.frameShape} · ${product.frameMaterial}` : product.subCategory}
        </div>

        <div className="mt-auto pt-2 flex items-center justify-between gap-3 border-t border-neutral-200/70 dark:border-neutral-800/80">
          <div className="flex items-baseline gap-2 font-mono-num">
            <span className="text-[15px] font-medium text-neutral-900 dark:text-neutral-50">
              {formatINR(product.price)}
            </span>
            {product.originalPrice > product.price && (
              <span className="text-xs text-neutral-400 dark:text-neutral-500 line-through">
                {formatINR(product.originalPrice)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {product.colors.slice(0, 3).map((color, idx) => (
                <button
                  key={color.name}
                  type="button"
                  title={color.name}
                  aria-label={`Select color ${color.name}`}
                  onClick={() => setSelectedColorIdx(idx)}
                  className={`w-3.5 h-3.5 rounded-full transition-transform ${
                    idx === selectedColorIdx
                      ? 'ring-1 ring-offset-2 ring-neutral-900 dark:ring-neutral-100 dark:ring-offset-neutral-950 scale-105'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: color.hex }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                addToCart(product, {
                  colorName: activeColor?.name,
                  colorHex: activeColor?.hex,
                })
              }
              aria-label={`Add ${product.name} to bag`}
              className="p-1.5 text-neutral-700 dark:text-neutral-200 hover:text-[#8C6D46] dark:hover:text-[#C8A97E] transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
