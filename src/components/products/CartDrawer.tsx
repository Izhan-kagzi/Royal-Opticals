import React from 'react';
import { X, Minus, Plus, Trash2, ShoppingBag, ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../services/api';

export const CartDrawer: React.FC = () => {
  const {
    cartOpen,
    setCartOpen,
    cart,
    products,
    cartSubtotal,
    updateCartQty,
    removeFromCart,
    navigate,
  } = useStore();

  if (!cartOpen) return null;

  const freeShippingThreshold = 2000;
  const remaining = Math.max(0, freeShippingThreshold - cartSubtotal);

  return (
    <div className="fixed inset-0 z-[110] flex justify-end no-print">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={() => setCartOpen(false)}
      />
      <aside className="relative w-full max-w-md bg-white dark:bg-[#111113] h-full shadow-2xl border-l border-neutral-200 dark:border-neutral-800 flex flex-col animate-fade-up">
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#8C6D46] dark:text-[#C8A97E]" />
            <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-neutral-50">
              Your Bag
            </h2>
            <span className="text-xs font-mono-num text-neutral-500">({cart.reduce((s, i) => s + i.quantity, 0)})</span>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            className="p-1.5 text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping indicator */}
        {cart.length > 0 && (
          <div className="px-6 py-2.5 bg-[#F4F2EE] dark:bg-neutral-900/70 text-xs text-neutral-700 dark:text-neutral-300 border-b border-neutral-200/70 dark:border-neutral-800">
            {remaining === 0
              ? 'Complimentary insured delivery unlocked on your order.'
              : `Add ${formatINR(remaining)} more for complimentary insured delivery.`}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-10 h-10 text-neutral-300 dark:text-neutral-700 mb-3" />
              <p className="font-display text-2xl text-neutral-900 dark:text-neutral-100">Your bag is empty</p>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-xs">
                Explore handcrafted frames or try them on live before selecting your lenses.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('catalog');
                }}
                className="mt-6 px-5 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const product = products.find((p) => p.id === item.productId);
              if (!product) return null;
              const unitTotal = product.price + (item.lensPrice || 0);
              return (
                <div
                  key={item.id}
                  className="flex gap-4 pb-5 border-b border-neutral-200/70 dark:border-neutral-800/80 last:border-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('product', { productId: product.id });
                    }}
                    className="w-20 h-16 rounded-md overflow-hidden studio-backdrop shrink-0"
                  >
                    <img
                      src={product.primaryImage}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 leading-tight">
                          {product.name}
                        </p>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 flex items-center gap-1.5">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          {item.colorName} · {item.lensPackageName || 'Frame Only'}
                        </p>
                        {item.prescriptionSummary && (
                          <p className="text-[11px] text-[#8C6D46] dark:text-[#C8A97E] mt-0.5">
                            Rx: {item.prescriptionSummary}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        aria-label="Remove item"
                        className="text-neutral-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-neutral-300 dark:border-neutral-700 rounded-md">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, -1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-neutral-600 dark:text-neutral-300 hover:text-neutral-950"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 text-xs font-mono-num font-medium">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-neutral-600 dark:text-neutral-300 hover:text-neutral-950"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-sm font-mono-num font-medium text-neutral-900 dark:text-neutral-100">
                        {formatINR(unitTotal * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 border-t border-neutral-200 dark:border-neutral-800 space-y-3 bg-neutral-50/70 dark:bg-neutral-950/60">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-600 dark:text-neutral-400">Subtotal</span>
              <span className="font-mono-num font-semibold text-neutral-900 dark:text-white">
                {formatINR(cartSubtotal)}
              </span>
            </div>
            <p className="text-xs text-neutral-500">
              Coupons, loyalty points, and taxes are calculated securely at checkout.
            </p>
            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate('checkout');
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium rounded-lg hover:bg-neutral-800 dark:hover:bg-white transition-colors"
            >
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate('cart');
              }}
              className="w-full py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            >
              View Full Bag
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
