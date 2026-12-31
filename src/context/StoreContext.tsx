import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  AppRoute,
  CartItem,
  CatalogFilterState,
  CatalogMeta,
  NotificationItem,
  Product,
  ToastMessage,
  User,
} from '../types';
import { apiRequest, setAuthToken } from '../services/api';

interface StoreContextValue {
  route: AppRoute;
  activeProductId: string | null;
  tryOnProductId: string | null;
  servicesTab: string;
  accountTab: string;
  filters: CatalogFilterState;
  navigate: (route: AppRoute, opts?: { productId?: string; tryOnId?: string; filters?: CatalogFilterState; servicesTab?: string; accountTab?: string }) => void;

  products: Product[];
  catalogMeta: CatalogMeta | null;
  loadingCatalog: boolean;
  refreshProducts: () => Promise<void>;

  user: User | null;
  notifications: NotificationItem[];
  authLogin: (token: string, user: User) => Promise<void>;
  authLogout: () => Promise<void>;
  refreshUser: () => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (product: Product, opts?: { colorName?: string; colorHex?: string; lensPackageId?: string; lensPackageName?: string; lensPrice?: number; prescriptionId?: string; prescriptionSummary?: string; openDrawer?: boolean }) => void;
  updateCartQty: (cartItemId: string, delta: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;

  wishlist: string[];
  toggleWishlist: (productId: string) => void;

  compareIds: string[];
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;

  recentlyViewed: string[];
  recordRecentlyViewed: (productId: string) => void;

  quickViewProduct: Product | null;
  setQuickViewProduct: (p: Product | null) => void;

  stylistOpen: boolean;
  setStylistOpen: (open: boolean) => void;

  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const GUEST_CART_KEY = 'ro_guest_cart_v1';
const GUEST_WISH_KEY = 'ro_guest_wish_v1';
const RECENT_KEY = 'ro_recent_v1';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>('home');
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [tryOnProductId, setTryOnProductId] = useState<string | null>(null);
  const [servicesTab, setServicesTab] = useState<string>('stores');
  const [accountTab, setAccountTab] = useState<string>('orders');
  const [filters, setFilters] = useState<CatalogFilterState>({});

  const [products, setProducts] = useState<Product[]>([]);
  const [catalogMeta, setCatalogMeta] = useState<CatalogMeta | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [user, setUser] = useState<User | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => readJsonStorage<CartItem[]>(GUEST_CART_KEY, []));
  const [wishlist, setWishlist] = useState<string[]>(() => readJsonStorage<string[]>(GUEST_WISH_KEY, []));
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() => readJsonStorage<string[]>(RECENT_KEY, []));

  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [stylistOpen, setStylistOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try {
      localStorage.removeItem('ro_theme_v1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshProducts = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [prodRes, metaRes] = await Promise.all([
        apiRequest<{ products: Product[] }>('/api/products?limit=48'),
        apiRequest<CatalogMeta>('/api/catalog/meta'),
      ]);
      setProducts(prodRes.products || []);
      setCatalogMeta(metaRes);
    } catch (err: any) {
      showToast(err.message || 'Could not load eyewear catalog.', 'error');
    } finally {
      setLoadingCatalog(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshProducts();
  }, [refreshProducts]);

  // Persist guest cart/wishlist locally when signed out
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
      } catch {
        // ignore
      }
    } else {
      apiRequest('/api/cart/sync', {
        method: 'POST',
        body: JSON.stringify({ items: cart, wishlist }),
      }).catch(() => {});
    }
  }, [cart, user, wishlist]);

  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(GUEST_WISH_KEY, JSON.stringify(wishlist));
      } catch {
        // ignore
      }
    }
  }, [wishlist, user]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentlyViewed));
    } catch {
      // ignore
    }
  }, [recentlyViewed]);

  const navigate = useCallback(
    (
      nextRoute: AppRoute,
      opts?: {
        productId?: string;
        tryOnId?: string;
        filters?: CatalogFilterState;
        servicesTab?: string;
        accountTab?: string;
      }
    ) => {
      setRoute(nextRoute);
      if (opts?.productId !== undefined) setActiveProductId(opts.productId);
      if (opts?.tryOnId !== undefined) setTryOnProductId(opts.tryOnId);
      if (opts?.filters !== undefined) setFilters(opts.filters);
      if (opts?.servicesTab !== undefined) setServicesTab(opts.servicesTab);
      if (opts?.accountTab !== undefined) setAccountTab(opts.accountTab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const authLogin = useCallback(
    async (token: string, loggedUser: User) => {
      setAuthToken(token);
      setUser(loggedUser);
      try {
        const synced = await apiRequest<{ items: CartItem[]; wishlist: string[] }>('/api/cart/sync', {
          method: 'POST',
          body: JSON.stringify({ items: cart, wishlist }),
        });
        if (synced.items?.length > 0) setCart(synced.items);
        if (synced.wishlist) setWishlist(synced.wishlist);
        const me = await apiRequest<{ user: User; notifications: NotificationItem[] }>('/api/auth/me');
        setUser(me.user);
        setNotifications(me.notifications || []);
      } catch {
        // ignore sync fallback
      }
      showToast(`Welcome back, ${loggedUser.name.split(' ')[0]}.`);
    },
    [cart, wishlist, showToast]
  );

  const authLogout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear local session even if server session already expired
    }
    setAuthToken(null);
    setUser(null);
    setNotifications([]);
    showToast('Signed out of Royal Optical.', 'info');
    if (route === 'admin' || route === 'manager') navigate('home');
  }, [navigate, route, showToast]);

  const refreshUser = useCallback(async () => {
    try {
      const me = await apiRequest<{ user: User; notifications: NotificationItem[] }>('/api/auth/me');
      setUser(me.user);
      setNotifications(me.notifications || []);
    } catch {
      // ignore
    }
  }, []);

  const addToCart = useCallback(
    (
      product: Product,
      opts?: {
        colorName?: string;
        colorHex?: string;
        lensPackageId?: string;
        lensPackageName?: string;
        lensPrice?: number;
        prescriptionId?: string;
        prescriptionSummary?: string;
        openDrawer?: boolean;
      }
    ) => {
      const colorName = opts?.colorName || product.colors[0]?.name || 'Standard';
      const colorHex = opts?.colorHex || product.colors[0]?.hex || '#1C1C1E';
      const lensPackageId = opts?.lensPackageId || 'lp-frame-only';
      const lensPackageName = opts?.lensPackageName || 'Frame Only';
      const lensPrice = opts?.lensPrice ?? 0;

      setCart((prev) => {
        const keyMatch = prev.find(
          (i) =>
            i.productId === product.id &&
            i.colorName === colorName &&
            i.lensPackageId === lensPackageId &&
            i.prescriptionId === opts?.prescriptionId
        );
        if (keyMatch) {
          return prev.map((i) =>
            i.id === keyMatch.id ? { ...i, quantity: Math.min(product.stock || 20, i.quantity + 1) } : i
          );
        }
        return [
          ...prev,
          {
            id: `${product.id}-${Date.now().toString(36)}`,
            productId: product.id,
            quantity: 1,
            colorName,
            colorHex,
            lensPackageId,
            lensPackageName,
            lensPrice,
            prescriptionId: opts?.prescriptionId,
            prescriptionSummary: opts?.prescriptionSummary,
          },
        ];
      });
      showToast(`Added ${product.name} to your bag.`);
      if (opts?.openDrawer !== false) {
        setCartOpen(true);
      }
    },
    [showToast]
  );

  const updateCartQty = useCallback((cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === cartItemId ? { ...item, quantity: Math.max(0, Math.min(20, item.quantity + delta)) } : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== cartItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      const exists = wishlist.includes(productId);
      setWishlist((prev) => (exists ? prev.filter((id) => id !== productId) : [...prev, productId]));
      if (user) {
        apiRequest('/api/wishlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ productId }),
        }).catch(() => {});
      }
      showToast(exists ? 'Removed from wishlist.' : 'Saved to wishlist.', 'info');
    },
    [wishlist, user, showToast]
  );

  const toggleCompare = useCallback(
    (productId: string) => {
      setCompareIds((prev) => {
        if (prev.includes(productId)) {
          showToast('Removed from comparison.', 'info');
          return prev.filter((id) => id !== productId);
        }
        if (prev.length >= 4) {
          showToast('You can compare up to 4 frames at once.', 'error');
          return prev;
        }
        showToast('Added to comparison tray.');
        return [...prev, productId];
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => setCompareIds([]), []);

  const recordRecentlyViewed = useCallback((productId: string) => {
    setRecentlyViewed((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 10));
  }, []);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartSubtotal = cart.reduce((s, item) => {
    const product = products.find((p) => p.id === item.productId);
    const framePrice = product ? product.price : 0;
    return s + (framePrice + (item.lensPrice || 0)) * item.quantity;
  }, 0);

  return (
    <StoreContext.Provider
      value={{
        route,
        activeProductId,
        tryOnProductId,
        servicesTab,
        accountTab,
        filters,
        navigate,
        products,
        catalogMeta,
        loadingCatalog,
        refreshProducts,
        user,
        notifications,
        authLogin,
        authLogout,
        refreshUser,
        cart,
        cartCount,
        cartSubtotal,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        cartOpen,
        setCartOpen,
        wishlist,
        toggleWishlist,
        compareIds,
        toggleCompare,
        clearCompare,
        recentlyViewed,
        recordRecentlyViewed,
        quickViewProduct,
        setQuickViewProduct,
        stylistOpen,
        setStylistOpen,
        toasts,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
