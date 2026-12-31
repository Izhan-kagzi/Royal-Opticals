import React from 'react';
import { Minus, Plus, Trash2, ArrowRight, Camera, Share2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../services/api';
import { ProductCard } from '../components/common/ProductCard';

export const CartPage: React.FC = () => {
  const { cart, products, cartSubtotal, updateCartQty, removeFromCart, navigate } = useStore();

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="font-display text-4xl font-semibold text-neutral-950 dark:text-white mb-8">
        Shopping Bag
      </h1>

      {cart.length === 0 ? (
        <div className="py-20 text-center border border-dashed border-neutral-300 dark:border-neutral-800 rounded-xl">
          <p className="font-display text-3xl text-neutral-900 dark:text-white">Your bag is currently empty</p>
          <button
            type="button"
            onClick={() => navigate('catalog')}
            className="mt-6 px-6 py-3 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
          >
            Explore Eyewear
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 space-y-5">
            {cart.map((item) => {
              const product = products.find((p) => p.id === item.productId);
              if (!product) return null;
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row gap-5 pb-6 border-b border-neutral-200 dark:border-neutral-800"
                >
                  <button
                    type="button"
                    onClick={() => navigate('product', { productId: product.id })}
                    className="w-full sm:w-32 h-24 rounded-lg overflow-hidden studio-backdrop shrink-0"
                  >
                    <img
                      src={product.primaryImage}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="flex-1 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-neutral-500">{product.brand}</p>
                        <p className="text-base font-semibold text-neutral-900 dark:text-white">{product.name}</p>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {item.colorName} · {item.lensPackageName || 'Frame Only'}
                        </p>
                        {item.prescriptionSummary && (
                          <p className="text-xs text-[#8C6D46] dark:text-[#C8A97E] mt-0.5">
                            Prescription: {item.prescriptionSummary}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="text-neutral-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <div className="inline-flex items-center border border-neutral-300 dark:border-neutral-700 rounded-md">
                        <button type="button" onClick={() => updateCartQty(item.id, -1)} className="p-2">
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-mono-num">{item.quantity}</span>
                        <button type="button" onClick={() => updateCartQty(item.id, 1)} className="p-2">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-mono-num font-semibold text-neutral-900 dark:text-white">
                        {formatINR((product.price + (item.lensPrice || 0)) * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4 p-6 rounded-xl bg-[#F4F2EE] dark:bg-[#121214] space-y-4">
            <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-white">
              Order Summary
            </h2>
            <div className="space-y-2 text-sm border-b border-neutral-300/70 dark:border-neutral-800 pb-4">
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Subtotal</span>
                <span className="font-mono-num">{formatINR(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Shipping</span>
                <span className="font-mono-num">{cartSubtotal >= 2000 ? 'Free' : '₹149'}</span>
              </div>
              <div className="flex justify-between text-xs text-neutral-500">
                <span>Est. GST (12%)</span>
                <span className="font-mono-num">{formatINR(Math.round(cartSubtotal * 0.12))}</span>
              </div>
            </div>
            <div className="flex justify-between text-base font-semibold">
              <span>Estimated Total</span>
              <span className="font-mono-num">
                {formatINR(cartSubtotal + (cartSubtotal >= 2000 ? 0 : 149) + Math.round(cartSubtotal * 0.12))}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('checkout')}
              className="w-full inline-flex items-center justify-center gap-2 py-3 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium rounded-lg"
            >
              Continue to Checkout
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const WishlistPage: React.FC = () => {
  const { wishlist, products, navigate, showToast } = useStore();
  const wishedProducts = wishlist
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean) as typeof products;

  const shareWishlist = async () => {
    const text = `My Royal Optical shortlist: ${wishedProducts.map((p) => p.name).join(', ')}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Wishlist summary copied to clipboard.');
    } catch {
      showToast('Ready to share your wishlist.', 'info');
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800 mb-8">
        <div>
          <p className="text-xs text-neutral-500">{wishedProducts.length} saved frames</p>
          <h1 className="font-display text-4xl font-semibold text-neutral-950 dark:text-white">Wishlist</h1>
        </div>
        {wishedProducts.length > 0 && (
          <button
            type="button"
            onClick={shareWishlist}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-neutral-300 dark:border-neutral-700 rounded-lg"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share List
          </button>
        )}
      </div>

      {wishedProducts.length === 0 ? (
        <div className="py-20 text-center border border-dashed border-neutral-300 dark:border-neutral-800 rounded-xl">
          <p className="font-display text-3xl text-neutral-900 dark:text-white">No saved frames yet</p>
          <button
            type="button"
            onClick={() => navigate('catalog')}
            className="mt-6 px-6 py-3 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
          >
            Discover Frames
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {wishedProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
};

export const ComparePage: React.FC = () => {
  const { compareIds, products, toggleCompare, clearCompare, addToCart, navigate } = useStore();
  const items = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean) as typeof products;

  const rows: { label: string; getVal: (p: (typeof products)[0]) => string }[] = [
    { label: 'Brand', getVal: (p) => p.brand },
    { label: 'Price', getVal: (p) => formatINR(p.price) },
    { label: 'Discount', getVal: (p) => `${p.discountPercent}%` },
    { label: 'Shape', getVal: (p) => p.frameShape },
    { label: 'Material', getVal: (p) => p.frameMaterial },
    { label: 'Rim Type', getVal: (p) => p.rimType },
    { label: 'Frame Width', getVal: (p) => (p.frameWidthMm ? `${p.frameWidthMm} mm` : '—') },
    { label: 'Lens Width', getVal: (p) => (p.lensWidthMm ? `${p.lensWidthMm} mm` : '—') },
    { label: 'Weight', getVal: (p) => `${p.weightGrams} g` },
    { label: 'Rating', getVal: (p) => `${p.rating.toFixed(1)} (${p.reviewCount})` },
    { label: 'Face Shapes', getVal: (p) => p.suitableFaceShapes.join(', ') },
    { label: 'Lens Options', getVal: (p) => p.lensCompatibility.join(', ') },
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800 mb-8">
        <div>
          <p className="text-xs text-neutral-500">Compare up to 4 frames side by side</p>
          <h1 className="font-display text-4xl font-semibold text-neutral-950 dark:text-white">Frame Comparison</h1>
        </div>
        {items.length > 0 && (
          <button type="button" onClick={clearCompare} className="text-xs text-neutral-500 hover:underline">
            Clear all
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="py-20 text-center border border-dashed border-neutral-300 dark:border-neutral-800 rounded-xl">
          <p className="font-display text-3xl text-neutral-900 dark:text-white">Select frames to compare</p>
          <p className="text-sm text-neutral-500 mt-1">Click the compare icon on any product card.</p>
          <button
            type="button"
            onClick={() => navigate('catalog')}
            className="mt-6 px-6 py-3 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
          >
            Browse Catalog
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800">
                <th className="w-40 text-left py-4 pr-4 text-xs font-medium text-neutral-500 align-bottom">Specification</th>
                {items.map((p) => (
                  <th key={p.id} className="p-4 text-left align-top w-64">
                    <div className="relative aspect-[4/3] rounded-lg overflow-hidden studio-backdrop mb-3">
                      <img src={p.primaryImage} alt={p.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => toggleCompare(p.id)}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 text-neutral-800 flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="font-semibold text-neutral-900 dark:text-white">{p.name}</p>
                    <div className="flex gap-2 mt-2.5">
                      <button
                        type="button"
                        onClick={() => addToCart(p)}
                        className="flex-1 py-1.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-[11px] font-medium rounded"
                      >
                        Add to Bag
                      </button>
                      {p.tryOnSupported && (
                        <button
                          type="button"
                          onClick={() => navigate('try-on', { tryOnId: p.id })}
                          className="p-1.5 border border-neutral-300 dark:border-neutral-700 rounded"
                          aria-label="Try on"
                        >
                          <Camera className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const values = items.map((p) => row.getVal(p));
                const differs = new Set(values).size > 1;
                return (
                  <tr
                    key={row.label}
                    className={`border-b border-neutral-200/70 dark:border-neutral-800/70 ${
                      differs ? 'bg-[#FAF7F2] dark:bg-neutral-900/40' : ''
                    }`}
                  >
                    <td className="py-3.5 pr-4 text-xs text-neutral-500 font-medium">{row.label}</td>
                    {values.map((val, i) => (
                      <td key={i} className="px-4 py-3.5 text-xs font-mono-num text-neutral-900 dark:text-neutral-100">
                        {val}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
