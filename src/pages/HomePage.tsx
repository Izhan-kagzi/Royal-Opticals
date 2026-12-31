import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Camera, ScanFace, MessageCircle, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/common/ProductCard';
import { ProductGridSkeleton } from '../components/common/Skeletons';

const FACE_SHAPES = [
  { name: 'Round', guidance: 'Rectangle & square frames add definition' },
  { name: 'Oval', guidance: 'Balanced proportions suit nearly every shape' },
  { name: 'Square', guidance: 'Round & oval silhouettes soften strong angles' },
  { name: 'Heart', guidance: 'Aviator & cat-eye frames balance the brow' },
  { name: 'Diamond', guidance: 'Cat-eye & rimless styles highlight cheekbones' },
];

const CATEGORIES = [
  { title: "Men's Eyeglasses", sub: 'Acetate & Titanium', filter: { category: 'eyeglasses', gender: 'Men' }, img: '/src/assets/images/product_acetate_black_1798710653625.jpg' },
  { title: "Women's Eyeglasses", sub: 'Sculpted & Light', filter: { category: 'eyeglasses', gender: 'Women' }, img: '/src/assets/images/product_titanium_round_1798710654693.jpg' },
  { title: 'Polarized Sunglasses', sub: 'Category-3 UV400', filter: { category: 'sunglasses' }, img: '/src/assets/images/product_cateye_tortoise_1798710654042.jpg' },
  { title: 'Computer Glasses', sub: 'Blue-Cut Anti-Glare', filter: { category: 'computer-glasses' }, img: '/src/assets/images/product_computer_clear_1798710654126.jpg' },
];

const TESTIMONIALS = [
  {
    name: 'Ananya Deshmukh',
    city: 'Mumbai',
    model: 'Kensington Matte Obsidian',
    quote: 'Balanced weight with refined gold barrel hinges. My 1.67 thin prescription lenses arrived perfectly aligned on the first fitting.',
  },
  {
    name: 'Rohan Kulkarni',
    city: 'Bengaluru',
    model: 'Kyoto Champagne Round',
    quote: 'At eleven grams you genuinely forget you are wearing frames during ten-hour studio days. Virtual Try-On matched the exact proportion.',
  },
  {
    name: 'Meera Nair',
    city: 'New Delhi',
    model: 'Verona Amber Cat-Eye',
    quote: 'The Face Shape analyzer suggested warm tortoiseshell cat-eyes and they instantly elevated my daily eyewear rotation.',
  },
];

export const HomePage: React.FC = () => {
  const { products, catalogMeta, loadingCatalog, navigate, setStylistOpen } = useStore();
  const [slideIdx, setSlideIdx] = useState(0);
  const [activeCollection, setActiveCollection] = useState<'Best Sellers' | 'New Arrivals' | 'Premium Collection' | 'Budget Collection'>('Best Sellers');

  const banners = catalogMeta?.banners?.length
    ? catalogMeta.banners
    : [
        {
          id: 'default-1',
          title: 'Precision crafted for every perspective.',
          subtitle: 'Hand-finished Italian acetate and Japanese beta-titanium eyewear, tailored to your prescription and face geometry.',
          ctaLabel: 'Shop Eyeglasses',
          targetFilter: 'eyeglasses',
          image: '/src/assets/images/hero_royal_eyeglasses_1798710653439.jpg',
          theme: 'light' as const,
          active: true,
        },
        {
          id: 'default-2',
          title: 'Architectural shade, zero glare.',
          subtitle: 'Aerospace titanium aviators and sculpted tortoiseshell cat-eyes with category-3 polarized UV400 optics.',
          ctaLabel: 'Explore Sunglasses',
          targetFilter: 'sunglasses',
          image: '/src/assets/images/hero_royal_sunglasses_1798710654724.jpg',
          theme: 'dark' as const,
          active: true,
        },
      ];

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % banners.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [banners.length]);

  const activeBanner = banners[slideIdx % banners.length];

  const featuredProducts = products
    .filter((p) => {
      if (activeCollection === 'Best Sellers') return p.isBestSeller;
      if (activeCollection === 'New Arrivals') return p.isNewArrival;
      if (activeCollection === 'Premium Collection') return p.price >= 3500;
      return p.price <= 2500;
    })
    .slice(0, 6);

  return (
    <div className="space-y-24 pb-8">
      {/* 1. Editorial Hero Campaign Slider */}
      <section className="relative w-full h-[540px] sm:h-[600px] lg:h-[650px] overflow-hidden bg-neutral-100 dark:bg-neutral-950">
        <img
          src={activeBanner.image}
          alt={activeBanner.title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700"
        />
        <div
          className={`absolute inset-0 ${
            activeBanner.theme === 'dark'
              ? 'bg-gradient-to-r from-black/80 via-black/45 to-transparent'
              : 'bg-gradient-to-r from-[#FAF9F7]/92 via-[#FAF9F7]/65 to-transparent dark:from-black/80 dark:via-black/50 dark:to-transparent'
          }`}
        />

        <div className="relative max-w-[1400px] mx-auto px-6 sm:px-8 h-full flex flex-col justify-center">
          <div className="max-w-xl space-y-6">
            <p
              className={`text-xs font-medium tracking-[0.14em] uppercase ${
                activeBanner.theme === 'dark'
                  ? 'text-[#C8A97E]'
                  : 'text-[#8C6D46] dark:text-[#C8A97E]'
              }`}
            >
              Royal Optical Atelier
            </p>
            <h1
              className={`font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.06] tracking-tight ${
                activeBanner.theme === 'dark'
                  ? 'text-white'
                  : 'text-neutral-950 dark:text-white'
              }`}
            >
              {activeBanner.title}
            </h1>
            <p
              className={`text-[15px] sm:text-base leading-relaxed max-w-md ${
                activeBanner.theme === 'dark'
                  ? 'text-neutral-200'
                  : 'text-neutral-700 dark:text-neutral-200'
              }`}
            >
              {activeBanner.subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('catalog', { filters: { category: activeBanner.targetFilter } })}
                className={`inline-flex items-center gap-2 px-6 py-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  activeBanner.theme === 'dark'
                    ? 'bg-white text-neutral-950 hover:bg-neutral-100'
                    : 'bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950'
                }`}
              >
                {activeBanner.ctaLabel}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('try-on')}
                className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  activeBanner.theme === 'dark'
                    ? 'border-white/40 text-white hover:bg-white/10'
                    : 'border-neutral-900/25 text-neutral-900 hover:bg-neutral-900/5 dark:border-white/30 dark:text-white'
                }`}
              >
                <Camera className="w-4 h-4" />
                Try On Live
              </button>
            </div>
          </div>
        </div>

        {/* Slider Controls */}
        <div className="absolute bottom-6 right-6 sm:right-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSlideIdx((prev) => (prev - 1 + banners.length) % banners.length)}
            aria-label="Previous slide"
            className="w-9 h-9 rounded-full bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm flex items-center justify-center text-neutral-900 dark:text-white hover:bg-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono-num text-neutral-800 dark:text-neutral-200 bg-white/75 dark:bg-neutral-900/75 px-2.5 py-1 rounded-full">
            0{slideIdx + 1} / 0{banners.length}
          </span>
          <button
            type="button"
            onClick={() => setSlideIdx((prev) => (prev + 1) % banners.length)}
            aria-label="Next slide"
            className="w-9 h-9 rounded-full bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm flex items-center justify-center text-neutral-900 dark:text-white hover:bg-white transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 2. Shop by Category */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium text-[#8C6D46] dark:text-[#C8A97E] tracking-wide mb-1.5">
              Curated Departments
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-neutral-900 dark:text-neutral-50">
              Shop by Category
            </h2>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-neutral-600 dark:text-neutral-400">
            <button type="button" onClick={() => navigate('catalog', { filters: { category: 'kids-eyewear' } })} className="hover:text-neutral-950 dark:hover:text-white underline underline-offset-4 decoration-neutral-300 dark:decoration-neutral-700">Kids Eyewear</button>
            <button type="button" onClick={() => navigate('catalog', { filters: { category: 'contact-lenses' } })} className="hover:text-neutral-950 dark:hover:text-white underline underline-offset-4 decoration-neutral-300 dark:decoration-neutral-700">Contact Lenses</button>
            <button type="button" onClick={() => navigate('catalog', { filters: { category: 'accessories' } })} className="hover:text-neutral-950 dark:hover:text-white underline underline-offset-4 decoration-neutral-300 dark:decoration-neutral-700">Accessories</button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.title}
              type="button"
              onClick={() => navigate('catalog', { filters: cat.filter })}
              className="group text-left"
            >
              <div className="aspect-[4/3] rounded-lg overflow-hidden studio-backdrop mb-3.5">
                <img
                  src={cat.img}
                  alt={cat.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <p className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-[#8C6D46] dark:group-hover:text-[#C8A97E] transition-colors">
                {cat.title}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{cat.sub}</p>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Featured Collection (with interactive segmented filter tabs) */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 pb-5 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <p className="text-xs font-medium text-[#8C6D46] dark:text-[#C8A97E] tracking-wide mb-1.5">
              Signature Frames
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-neutral-900 dark:text-neutral-50">
              Featured Collection
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-lg overflow-x-auto scrollbar-none">
            {(['Best Sellers', 'New Arrivals', 'Premium Collection', 'Budget Collection'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveCollection(tab)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeCollection === tab
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loadingCatalog ? (
          <ProductGridSkeleton count={6} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <div className="mt-12 text-center">
          <button
            type="button"
            onClick={() => navigate('catalog')}
            className="inline-flex items-center gap-2 px-7 py-3 border border-neutral-900 dark:border-neutral-200 text-neutral-900 dark:text-neutral-100 text-sm font-medium rounded-lg hover:bg-neutral-900 hover:text-white dark:hover:bg-neutral-100 dark:hover:text-neutral-900 transition-colors"
          >
            View All Frames
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 4. AI Optical Studio Suite & Face Shape Selector */}
      <section className="bg-[#F4F2EE] dark:bg-[#121214] py-20 border-y border-neutral-200/70 dark:border-neutral-800/80">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-medium text-[#8C6D46] dark:text-[#C8A97E] tracking-wide">
                Digital Optical Studio
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-semibold text-neutral-950 dark:text-white leading-[1.08]">
                Tailored to your face before you order.
              </h2>
              <p className="text-[15px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Preview silhouettes through your camera, estimate your facial proportions for balanced frame geometry, or consult our AI stylist connected directly to live inventory.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5">
              <button
                type="button"
                onClick={() => navigate('try-on')}
                className="group p-6 bg-white dark:bg-[#18181B] rounded-xl text-left border border-neutral-200/70 dark:border-neutral-800 hover:border-[#8C6D46] dark:hover:border-[#C8A97E] transition-colors flex flex-col justify-between min-h-[200px]"
              >
                <Camera className="w-6 h-6 text-[#8C6D46] dark:text-[#C8A97E]" />
                <div className="mt-8">
                  <p className="text-base font-semibold text-neutral-900 dark:text-white">Virtual Try-On</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                    Live camera or photo overlay with side-by-side frame comparison.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('face-analysis')}
                className="group p-6 bg-white dark:bg-[#18181B] rounded-xl text-left border border-neutral-200/70 dark:border-neutral-800 hover:border-[#8C6D46] dark:hover:border-[#C8A97E] transition-colors flex flex-col justify-between min-h-[200px]"
              >
                <ScanFace className="w-6 h-6 text-[#8C6D46] dark:text-[#C8A97E]" />
                <div className="mt-8">
                  <p className="text-base font-semibold text-neutral-900 dark:text-white">Face Shape Guide</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                    AI visual proportion estimate paired with curated catalog matches.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStylistOpen(true)}
                className="group p-6 bg-white dark:bg-[#18181B] rounded-xl text-left border border-neutral-200/70 dark:border-neutral-800 hover:border-[#8C6D46] dark:hover:border-[#C8A97E] transition-colors flex flex-col justify-between min-h-[200px]"
              >
                <MessageCircle className="w-6 h-6 text-[#8C6D46] dark:text-[#C8A97E]" />
                <div className="mt-8">
                  <p className="text-base font-semibold text-neutral-900 dark:text-white">AI Eyewear Stylist</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                    Conversational styling advice based on budget, shape, and usage.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Shop by Face Shape Row */}
          <div className="pt-10 border-t border-neutral-300/70 dark:border-neutral-800">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-5">
              Or browse directly by face shape
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {FACE_SHAPES.map((fs) => (
                <button
                  key={fs.name}
                  type="button"
                  onClick={() => navigate('catalog', { filters: { faceShape: fs.name } })}
                  className="p-4 rounded-lg bg-white/80 dark:bg-[#18181B] border border-neutral-200/70 dark:border-neutral-800 text-left hover:border-[#8C6D46] dark:hover:border-[#C8A97E] transition-colors"
                >
                  <p className="font-display text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
                    {fs.name}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 leading-snug">
                    {fs.guidance}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Customer Reviews & Store Privileges */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium text-[#8C6D46] dark:text-[#C8A97E] tracking-wide mb-1.5">
              Verified Wearers
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-neutral-900 dark:text-neutral-50">
              Notes from our clients
            </h2>
          </div>
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            Free 14-day returns · 24-month frame warranty · Complimentary eye exams in 6 cities
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {TESTIMONIALS.map((t) => (
            <figure
              key={t.name}
              className="flex flex-col justify-between pb-6 border-b border-neutral-200 dark:border-neutral-800"
            >
              <div>
                <div className="flex items-center gap-0.5 text-[#8C6D46] dark:text-[#C8A97E] mb-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5" fill="currentColor" />
                  ))}
                </div>
                <blockquote className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  “{t.quote}”
                </blockquote>
              </div>
              <figcaption className="mt-6 text-xs text-neutral-500 dark:text-neutral-400">
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">{t.name}</span>
                <span className="mx-1.5">·</span>
                <span>{t.city}</span>
                <span className="mx-1.5">·</span>
                <span>{t.model}</span>
              </figcaption>
            </figure>
          ))}
        </div>

        {/* Clean Promotional Privilege Strip */}
        <div className="mt-16 pt-12 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div>
            <p className="font-semibold text-neutral-900 dark:text-neutral-100 mb-1">Pair Advantage — 20% Off</p>
            <p className="text-neutral-600 dark:text-neutral-400 text-xs leading-relaxed">
              Use code <span className="font-mono-num text-[#8C6D46] dark:text-[#C8A97E]">ROYALDUO</span> on orders of ₹5,000 or more for two tailored pairs.
            </p>
          </div>
          <div>
            <p className="font-semibold text-neutral-900 dark:text-neutral-100 mb-1">Student Blue-Light Offer</p>
            <p className="text-neutral-600 dark:text-neutral-400 text-xs leading-relaxed">
              Enjoy 15% off digital protection frames with code <span className="font-mono-num text-[#8C6D46] dark:text-[#C8A97E]">STUDENT15</span>.
            </p>
          </div>
          <div>
            <p className="font-semibold text-neutral-900 dark:text-neutral-100 mb-1">In-Store Eye Testing</p>
            <p className="text-neutral-600 dark:text-neutral-400 text-xs leading-relaxed">
              Reserve a private optometrist appointment in Mumbai, Delhi, Bengaluru, Hyderabad, Pune, or Jaipur.{' '}
              <button
                type="button"
                onClick={() => navigate('services', { servicesTab: 'appointment' })}
                className="underline underline-offset-4 text-neutral-900 dark:text-white"
              >
                Book now
              </button>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
