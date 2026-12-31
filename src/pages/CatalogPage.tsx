import React, { useEffect, useState } from 'react';
import { SlidersHorizontal, X, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product } from '../types';
import { apiRequest } from '../services/api';
import { ProductCard } from '../components/common/ProductCard';
import { ProductGridSkeleton } from '../components/common/Skeletons';

const CATEGORY_OPTIONS = [
  { key: 'all', label: 'All Eyewear' },
  { key: 'eyeglasses', label: 'Eyeglasses' },
  { key: 'sunglasses', label: 'Sunglasses' },
  { key: 'computer-glasses', label: 'Computer Glasses' },
  { key: 'contact-lenses', label: 'Contact Lenses' },
  { key: 'kids-eyewear', label: 'Kids Eyewear' },
  { key: 'accessories', label: 'Accessories' },
];

export const CatalogPage: React.FC = () => {
  const { filters, catalogMeta, navigate } = useStore();

  const [q, setQ] = useState(filters.q || '');
  const [category, setCategory] = useState(filters.category || 'all');
  const [gender, setGender] = useState(filters.gender || 'All');
  const [brand, setBrand] = useState(filters.brand || 'All');
  const [shape, setShape] = useState(filters.shape || 'All');
  const [material, setMaterial] = useState(filters.material || 'All');
  const [size, setSize] = useState(filters.size || 'All');
  const [faceShape, setFaceShape] = useState(filters.faceShape || 'All');
  const [maxPrice, setMaxPrice] = useState(12000);
  const [minRating, setMinRating] = useState(0);
  const [minDiscount, setMinDiscount] = useState(0);
  const [sort, setSort] = useState(filters.sort || 'popular');
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQ(filters.q || '');
    setCategory(filters.category || 'all');
    setGender(filters.gender || 'All');
    setBrand(filters.brand || 'All');
    setShape(filters.shape || 'All');
    setMaterial(filters.material || 'All');
    setSize(filters.size || 'All');
    setFaceShape(filters.faceShape || 'All');
    setPage(1);
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category && category !== 'all') params.set('category', category);
    if (gender !== 'All') params.set('gender', gender);
    if (brand !== 'All') params.set('brand', brand);
    if (shape !== 'All') params.set('shape', shape);
    if (material !== 'All') params.set('material', material);
    if (size !== 'All') params.set('size', size);
    if (faceShape !== 'All') params.set('faceShape', faceShape);
    if (maxPrice < 12000) params.set('maxPrice', String(maxPrice));
    if (minRating > 0) params.set('minRating', String(minRating));
    if (minDiscount > 0) params.set('minDiscount', String(minDiscount));
    params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', '9');

    apiRequest<{ products: Product[]; total: number; totalPages: number }>(
      `/api/products?${params.toString()}`,
      { signal: controller.signal }
    )
      .then((res) => {
        setItems(res.products);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [q, category, gender, brand, shape, material, size, faceShape, maxPrice, minRating, minDiscount, sort, page]);

  const clearAll = () => {
    setQ('');
    setCategory('all');
    setGender('All');
    setBrand('All');
    setShape('All');
    setMaterial('All');
    setSize('All');
    setFaceShape('All');
    setMaxPrice(12000);
    setMinRating(0);
    setMinDiscount(0);
    setSort('popular');
    setPage(1);
    navigate('catalog', { filters: {} });
  };

  const renderFiltersPanel = () => (
    <div className="space-y-6 text-sm">
      <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
        <span className="font-semibold text-neutral-900 dark:text-neutral-100">Filters</span>
        <button
          type="button"
          onClick={clearAll}
          className="text-xs text-[#8C6D46] dark:text-[#C8A97E] hover:underline"
        >
          Reset all
        </button>
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">Category</label>
        <div className="space-y-1.5">
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => { setCategory(opt.key); setPage(1); }}
              className={`block w-full text-left py-1 text-xs transition-colors ${
                category === opt.key
                  ? 'font-semibold text-neutral-950 dark:text-white'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">Gender</label>
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Men', 'Women', 'Unisex', 'Kids'].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => { setGender(g); setPage(1); }}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                gender === g
                  ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                  : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="flex justify-between text-xs mb-2">
          <span className="font-medium text-neutral-500 dark:text-neutral-400">Max Price</span>
          <span className="font-mono-num text-neutral-900 dark:text-neutral-100">
            ₹{maxPrice.toLocaleString('en-IN')}
          </span>
        </div>
        <input
          type="range"
          min={1000}
          max={12000}
          step={500}
          value={maxPrice}
          onChange={(e) => { setMaxPrice(Number(e.target.value)); setPage(1); }}
          className="w-full accent-[#8C6D46]"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">Brand</label>
        <select
          value={brand}
          onChange={(e) => { setBrand(e.target.value); setPage(1); }}
          className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
        >
          <option value="All">All Brands</option>
          {(catalogMeta?.brands || []).map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">Frame Shape</label>
        <select
          value={shape}
          onChange={(e) => { setShape(e.target.value); setPage(1); }}
          className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
        >
          <option value="All">All Shapes</option>
          {(catalogMeta?.shapes || []).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">Material</label>
        <select
          value={material}
          onChange={(e) => { setMaterial(e.target.value); setPage(1); }}
          className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
        >
          <option value="All">All Materials</option>
          {(catalogMeta?.materials || []).map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">Size</label>
        <select
          value={size}
          onChange={(e) => { setSize(e.target.value); setPage(1); }}
          className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
        >
          <option value="All">All Sizes</option>
          {['Small', 'Medium', 'Large', 'Wide', 'Universal'].map((sz) => (
            <option key={sz} value={sz}>{sz}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">Face Shape</label>
        <select
          value={faceShape}
          onChange={(e) => { setFaceShape(e.target.value); setPage(1); }}
          className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
        >
          <option value="All">Any Face Shape</option>
          {['Round', 'Oval', 'Square', 'Heart', 'Diamond', 'Oblong'].map((fs) => (
            <option key={fs} value={fs}>{fs}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">Min Rating</label>
          <select
            value={minRating}
            onChange={(e) => { setMinRating(Number(e.target.value)); setPage(1); }}
            className="w-full px-2.5 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
          >
            <option value={0}>Any</option>
            <option value={4}>4.0+</option>
            <option value={4.5}>4.5+</option>
            <option value={4.8}>4.8+</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">Discount</label>
          <select
            value={minDiscount}
            onChange={(e) => { setMinDiscount(Number(e.target.value)); setPage(1); }}
            className="w-full px-2.5 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
          >
            <option value={0}>Any</option>
            <option value={20}>20%+</option>
            <option value={30}>30%+</option>
            <option value={35}>35%+</option>
          </select>
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800 mb-8">
        <div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">
            Royal Optical Collection · <span className="font-mono-num">{total}</span> pieces
          </p>
          <h1 className="font-display text-4xl font-semibold text-neutral-950 dark:text-white capitalize">
            {CATEGORY_OPTIONS.find((c) => c.key === category)?.label || 'All Eyewear'}
            {faceShape !== 'All' ? ` for ${faceShape} Faces` : ''}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search catalog..."
              className="pl-8 pr-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 w-44 sm:w-52 focus:outline-none focus:border-[#8C6D46]"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => { setSort(e.target.value); setPage(1); }}
            aria-label="Sort products"
            className="px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
          >
            <option value="popular">Sort: Popular</option>
            <option value="best-selling">Best Selling</option>
            <option value="newest">Newest Arrivals</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-300 dark:border-neutral-700 rounded-md"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <aside className="hidden lg:block lg:col-span-3">{renderFiltersPanel()}</aside>

        <div className="lg:col-span-9">
          {loading ? (
            <ProductGridSkeleton count={6} />
          ) : items.length === 0 ? (
            <div className="py-20 text-center border border-dashed border-neutral-300 dark:border-neutral-800 rounded-xl">
              <p className="font-display text-3xl text-neutral-900 dark:text-white">No matching eyewear found</p>
              <p className="text-sm text-neutral-500 mt-2">
                Adjust one or more filters to explore additional frames in our collection.
              </p>
              <button
                type="button"
                onClick={clearAll}
                className="mt-5 px-5 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-12 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-md disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="px-3 text-xs font-mono-num text-neutral-600 dark:text-neutral-400">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page === totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-4 py-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-md disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-[100] flex lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileFiltersOpen(false)} />
          <div className="relative w-80 max-w-[85%] bg-white dark:bg-[#111113] h-full overflow-y-auto p-6 shadow-xl">
            <div className="flex justify-end mb-2">
              <button type="button" onClick={() => setMobileFiltersOpen(false)} aria-label="Close filters">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderFiltersPanel()}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-6 w-full py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
            >
              Show {total} Results
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
