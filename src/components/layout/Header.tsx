import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
  ArrowLeftRight,
  ChevronDown,
  MessageCircle,
  Camera,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BrandLogo } from '../common/BrandLogo';
import { apiRequest, formatINR } from '../../services/api';

interface SuggestionProduct {
  id: string;
  name: string;
  brand: string;
  price: number;
  category: string;
  primaryImage: string;
}

const MEGA_CATEGORIES = [
  {
    key: 'eyeglasses',
    label: 'Eyeglasses',
    groups: [
      { title: 'Shop By Gender', items: [
        { label: "Men's Eyeglasses", filter: { category: 'eyeglasses', gender: 'Men' } },
        { label: "Women's Eyeglasses", filter: { category: 'eyeglasses', gender: 'Women' } },
        { label: "Kids' Eyewear", filter: { category: 'kids-eyewear' } },
      ]},
      { title: 'By Shape', items: [
        { label: 'Rectangle', filter: { category: 'eyeglasses', shape: 'Rectangle' } },
        { label: 'Round', filter: { category: 'eyeglasses', shape: 'Round' } },
        { label: 'Cat Eye', filter: { category: 'eyeglasses', shape: 'Cat Eye' } },
        { label: 'Rimless & Half-Rim', filter: { category: 'eyeglasses', shape: 'Rimless' } },
      ]},
    ],
    bannerImage: '/src/assets/images/hero_royal_eyeglasses_1798710653439.jpg',
    bannerTitle: 'Italian Acetate & Titanium',
    bannerFilter: { category: 'eyeglasses' },
  },
  {
    key: 'sunglasses',
    label: 'Sunglasses',
    groups: [
      { title: 'Styles', items: [
        { label: 'Aviator', filter: { category: 'sunglasses', shape: 'Aviator' } },
        { label: 'Wayfarer', filter: { category: 'sunglasses', shape: 'Wayfarer' } },
        { label: 'Cat Eye Sun', filter: { category: 'sunglasses', shape: 'Cat Eye' } },
        { label: 'Sports Sunglasses', filter: { category: 'sunglasses', q: 'Sport' } },
      ]},
      { title: 'Collections', items: [
        { label: 'Polarized UV400', filter: { category: 'sunglasses' } },
        { label: "Women's Shades", filter: { category: 'sunglasses', gender: 'Women' } },
        { label: "Men's Shades", filter: { category: 'sunglasses', gender: 'Men' } },
      ]},
    ],
    bannerImage: '/src/assets/images/hero_royal_sunglasses_1798710654724.jpg',
    bannerTitle: 'Polarized UV400 Series',
    bannerFilter: { category: 'sunglasses' },
  },
];

export const Header: React.FC = () => {
  const {
    route,
    navigate,
    cartCount,
    setCartOpen,
    wishlist,
    compareIds,
    user,
    setStylistOpen,
  } = useStore();

  const [bannerVisible, setBannerVisible] = useState(true);
  const [megaOpen, setMegaOpen] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionProduct[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ro_recent_searches') || '[]');
    } catch {
      return [];
    }
  });
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!searchOpen) return;
    const timer = setTimeout(() => {
      apiRequest<{ products: SuggestionProduct[] }>(
        `/api/products/suggestions?q=${encodeURIComponent(searchQuery)}`
      )
        .then((res) => setSuggestions(res.products || []))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const submitSearch = (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    const next = [clean, ...recentSearches.filter((r) => r !== clean)].slice(0, 5);
    setRecentSearches(next);
    try {
      localStorage.setItem('ro_recent_searches', JSON.stringify(next));
    } catch {
      // ignore
    }
    setSearchOpen(false);
    setMobileMenuOpen(false);
    navigate('catalog', { filters: { q: clean } });
  };

  const activeMega = MEGA_CATEGORIES.find((m) => m.key === megaOpen);

  return (
    <div className="sticky top-0 z-50 no-print">
      {/* Slim Announcement Bar (<= 32px) */}
      {bannerVisible && (
        <div className="bg-neutral-950 dark:bg-neutral-900 text-neutral-200 text-[12px] px-4 py-1.5 flex items-center justify-center relative border-b border-neutral-800">
          <p className="text-center truncate pr-6">
            Complimentary insured delivery above ₹2,000 · Use code{' '}
            <span className="font-mono-num text-[#C8A97E]">ROYAL10</span> for 10% off your first pair
          </p>
          <button
            type="button"
            onClick={() => setBannerVisible(false)}
            aria-label="Close announcement"
            className="absolute right-3 text-neutral-400 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Primary Navigation Header */}
      <header
        className="bg-white/95 dark:bg-[#0B0B0C]/95 backdrop-blur-md border-b border-neutral-200/80 dark:border-neutral-800/80 relative"
        onMouseLeave={() => setMegaOpen(null)}
      >
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Left: Brand + Mobile Menu Button */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 -ml-2 text-neutral-700 dark:text-neutral-200"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="text-neutral-900 dark:text-neutral-50 focus-visible:outline-none"
              aria-label="Royal Optical Home"
            >
              <BrandLogo />
            </button>
          </div>

          {/* Center: Clean single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-6 text-[13.5px] font-medium text-neutral-600 dark:text-neutral-300">
            <button
              type="button"
              onMouseEnter={() => setMegaOpen(null)}
              onClick={() => navigate('home')}
              className={`py-2 whitespace-nowrap shrink-0 transition-colors hover:text-neutral-950 ${
                route === 'home' ? 'text-neutral-950 font-semibold' : ''
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onMouseEnter={() => setMegaOpen('eyeglasses')}
              onClick={() => {
                setMegaOpen(null);
                navigate('catalog', { filters: { category: 'eyeglasses' } });
              }}
              className={`inline-flex items-center gap-1 py-2 whitespace-nowrap shrink-0 transition-colors hover:text-neutral-950 dark:hover:text-white ${
                route === 'catalog' ? 'text-neutral-950 dark:text-white' : ''
              }`}
            >
              Eyeglasses
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>
            <button
              type="button"
              onMouseEnter={() => setMegaOpen('sunglasses')}
              onClick={() => {
                setMegaOpen(null);
                navigate('catalog', { filters: { category: 'sunglasses' } });
              }}
              className="inline-flex items-center gap-1 py-2 whitespace-nowrap shrink-0 transition-colors hover:text-neutral-950 dark:hover:text-white"
            >
              Sunglasses
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>
            <button
              type="button"
              onMouseEnter={() => setMegaOpen(null)}
              onClick={() => navigate('catalog', { filters: { category: 'computer-glasses' } })}
              className="py-2 whitespace-nowrap shrink-0 transition-colors hover:text-neutral-950 dark:hover:text-white"
            >
              Computer Glasses
            </button>
            <button
              type="button"
              onMouseEnter={() => setMegaOpen(null)}
              onClick={() => navigate('catalog', { filters: { category: 'contact-lenses' } })}
              className="py-2 whitespace-nowrap shrink-0 transition-colors hover:text-neutral-950 dark:hover:text-white"
            >
              Contact Lenses
            </button>
            <button
              type="button"
              onMouseEnter={() => setMegaOpen(null)}
              onClick={() => navigate('try-on')}
              className={`py-2 whitespace-nowrap shrink-0 transition-colors hover:text-[#8C6D46] dark:hover:text-[#C8A97E] ${
                route === 'try-on' ? 'text-[#8C6D46] dark:text-[#C8A97E]' : ''
              }`}
            >
              Virtual Try-On
            </button>
          </nav>

          {/* Right: Utility Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label="Search eyewear"
              className="p-2 text-neutral-700 dark:text-neutral-200 hover:text-[#8C6D46] dark:hover:text-[#C8A97E] transition-colors"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setStylistOpen(true)}
              aria-label="Open AI Eyewear Stylist"
              title="AI Eyewear Stylist"
              className="hidden sm:inline-flex p-2 text-neutral-700 dark:text-neutral-200 hover:text-[#8C6D46] dark:hover:text-[#C8A97E] transition-colors"
            >
              <MessageCircle className="w-[18px] h-[18px]" />
            </button>
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('compare')}
                aria-label="Compare frames"
                className="relative p-2 text-neutral-700 dark:text-neutral-200 hover:text-[#8C6D46] transition-colors"
              >
                <ArrowLeftRight className="w-[18px] h-[18px]" />
                <span className="absolute top-1 right-0.5 text-[10px] font-mono-num font-semibold text-[#8C6D46] dark:text-[#C8A97E]">
                  {compareIds.length}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('wishlist')}
              aria-label="Wishlist"
              className="relative p-2 text-neutral-700 dark:text-neutral-200 hover:text-[#8C6D46] dark:hover:text-[#C8A97E] transition-colors hidden sm:inline-flex"
            >
              <Heart className="w-[18px] h-[18px]" />
              {wishlist.length > 0 && (
                <span className="absolute top-1 right-0.5 text-[10px] font-mono-num font-semibold text-neutral-900 dark:text-neutral-100">
                  {wishlist.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(
                  user?.role === 'admin'
                    ? 'admin'
                    : user?.role === 'manager'
                    ? 'manager'
                    : 'account'
                )
              }
              aria-label="Account"
              className="inline-flex items-center gap-1.5 p-2 text-neutral-700 dark:text-neutral-200 hover:text-[#8C6D46] dark:hover:text-[#C8A97E] transition-colors"
            >
              <User className="w-[18px] h-[18px]" />
              {user && (
                <span className="hidden xl:inline text-xs font-medium max-w-[80px] truncate">
                  {user.name.split(' ')[0]}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Shopping bag"
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 ml-1 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded-md text-xs font-medium hover:bg-neutral-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="font-mono-num">{cartCount}</span>
            </button>
          </div>
        </div>

        {/* Mega Menu Dropdown */}
        {activeMega && (
          <div className="hidden lg:block absolute inset-x-0 top-full bg-white dark:bg-[#111113] border-b border-neutral-200 dark:border-neutral-800 shadow-lg">
            <div className="max-w-[1200px] mx-auto px-8 py-8 grid grid-cols-12 gap-8 items-start">
              {activeMega.groups.map((group) => (
                <div key={group.title} className="col-span-3">
                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-3 tracking-wide">
                    {group.title}
                  </p>
                  <ul className="space-y-2.5">
                    {group.items.map((item) => (
                      <li key={item.label}>
                        <button
                          type="button"
                          onClick={() => {
                            setMegaOpen(null);
                            navigate('catalog', { filters: item.filter });
                          }}
                          className="text-sm text-neutral-800 dark:text-neutral-200 hover:text-[#8C6D46] dark:hover:text-[#C8A97E] transition-colors"
                        >
                          {item.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div className="col-span-6">
                <button
                  type="button"
                  onClick={() => {
                    setMegaOpen(null);
                    navigate('catalog', { filters: activeMega.bannerFilter });
                  }}
                  className="group relative block w-full aspect-[16/7] rounded-lg overflow-hidden text-left"
                >
                  <img
                    src={activeMega.bannerImage}
                    alt={activeMega.bannerTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex flex-col justify-end p-5">
                    <p className="font-display text-2xl text-white">{activeMega.bannerTitle}</p>
                    <p className="text-xs text-neutral-200 mt-0.5">Explore the collection</p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Smart Search Dropdown */}
        {searchOpen && (
          <div
            ref={searchRef}
            className="absolute inset-x-0 top-full bg-white dark:bg-[#111113] border-b border-neutral-200 dark:border-neutral-800 shadow-xl"
          >
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitSearch(searchQuery);
                }}
                className="flex items-center gap-3 border-b border-neutral-300 dark:border-neutral-700 pb-2.5"
              >
                <Search className="w-4 h-4 text-neutral-400 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search frames, titanium, cat-eye, blue light, or brand..."
                  className="flex-1 bg-transparent text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-md"
                >
                  Search
                </button>
              </form>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div>
                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
                    Popular Searches
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {['Titanium Round', 'Cat Eye', 'Blue Light', 'Aviator', 'Kids'].map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => submitSearch(term)}
                        className="text-xs text-neutral-700 dark:text-neutral-300 hover:text-[#8C6D46] dark:hover:text-[#C8A97E] underline underline-offset-4 decoration-neutral-300 dark:decoration-neutral-700"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                  {recentSearches.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
                        Recent
                      </p>
                      <ul className="space-y-1">
                        {recentSearches.map((r) => (
                          <li key={r}>
                            <button
                              type="button"
                              onClick={() => submitSearch(r)}
                              className="text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                            >
                              {r}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
                    Matching Frames
                  </p>
                  {suggestions.length === 0 ? (
                    <p className="text-xs text-neutral-500">No direct matches yet. Try searching by shape or material.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {suggestions.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('product', { productId: item.id });
                          }}
                          className="flex items-center gap-3 p-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800/60 transition-colors text-left"
                        >
                          <img
                            src={item.primaryImage}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-14 h-11 object-cover rounded studio-backdrop shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-neutral-500 truncate">
                              {item.brand} · <span className="font-mono-num">{formatINR(item.price)}</span>
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white dark:bg-[#0D0D0F] border-b border-neutral-200 dark:border-neutral-800 px-5 py-5 space-y-1">
            {[
              { label: 'Home', action: () => navigate('home') },
              { label: 'Eyeglasses', action: () => navigate('catalog', { filters: { category: 'eyeglasses' } }) },
              { label: 'Sunglasses', action: () => navigate('catalog', { filters: { category: 'sunglasses' } }) },
              { label: 'Computer Glasses', action: () => navigate('catalog', { filters: { category: 'computer-glasses' } }) },
              { label: 'Contact Lenses', action: () => navigate('catalog', { filters: { category: 'contact-lenses' } }) },
              { label: 'Kids Eyewear', action: () => navigate('catalog', { filters: { category: 'kids-eyewear' } }) },
              { label: 'Accessories', action: () => navigate('catalog', { filters: { category: 'accessories' } }) },
              { label: 'Virtual Try-On', action: () => navigate('try-on') },
              { label: 'Face Shape Analysis', action: () => navigate('face-analysis') },
              { label: 'Stores & Eye Test', action: () => navigate('services', { servicesTab: 'stores' }) },
              { label: 'Wishlist', action: () => navigate('wishlist') },
              { label: 'Account & Orders', action: () => navigate('account') },
              ...(user?.role === 'admin'
                ? [{ label: 'Admin Dashboard', action: () => navigate('admin') }]
                : []),
              ...(user?.role === 'manager'
                ? [{ label: 'Manager Dashboard', action: () => navigate('manager') }]
                : []),
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  item.action();
                }}
                className="block w-full text-left py-2.5 text-sm font-medium text-neutral-800 dark:text-neutral-200 border-b border-neutral-100 dark:border-neutral-900 last:border-0"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setStylistOpen(true);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-md"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                AI Stylist
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('try-on');
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 text-xs font-medium rounded-md"
              >
                <Camera className="w-3.5 h-3.5" />
                Try On
              </button>
            </div>
          </div>
        )}
      </header>
    </div>
  );
};
