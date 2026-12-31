import React, { useEffect, useState } from 'react';
import {
  Camera,
  Heart,
  ArrowLeftRight,
  Star,
  Truck,
  ShieldCheck,
  RotateCcw,
  ChevronLeft,
  ThumbsUp,
  Rotate3d,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { LensPackage, Prescription, Product, Review } from '../types';
import { apiRequest, formatINR } from '../services/api';
import { FrameOverlaySvg } from '../components/common/FrameOverlaySvg';
import { ProductCard } from '../components/common/ProductCard';
import { BrandLoader } from '../components/common/Skeletons';

export const ProductDetailPage: React.FC = () => {
  const {
    activeProductId,
    products,
    navigate,
    addToCart,
    wishlist,
    toggleWishlist,
    compareIds,
    toggleCompare,
    recordRecentlyViewed,
    recentlyViewed,
    user,
    showToast,
  } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [lensPackages, setLensPackages] = useState<LensPackage[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'photo' | 'side' | 'hinge' | 'spin'>('photo');
  const [spinAngle, setSpinAngle] = useState(0);
  const [colorIdx, setColorIdx] = useState(0);
  const [selectedLensId, setSelectedLensId] = useState<string>('lp-frame-only');
  const [selectedRxId, setSelectedRxId] = useState<string>('');
  const [zoomed, setZoomed] = useState(false);

  const [pincode, setPincode] = useState('');
  const [pinResult, setPinResult] = useState<{ serviceable: boolean; message: string } | null>(null);

  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    const id = activeProductId || products[0]?.id;
    if (!id) return;
    setLoading(true);
    setViewMode('photo');
    setColorIdx(0);
    apiRequest<{
      product: Product;
      reviews: Review[];
      related: Product[];
      lensPackages: LensPackage[];
    }>(`/api/products/${encodeURIComponent(id)}`)
      .then((res) => {
        setProduct(res.product);
        setReviews(res.reviews || []);
        setRelated(res.related || []);
        setLensPackages(res.lensPackages || []);
        recordRecentlyViewed(res.product.id);
      })
      .catch(() => showToast('Could not load product details.', 'error'))
      .finally(() => setLoading(false));
  }, [activeProductId, recordRecentlyViewed, showToast]);

  useEffect(() => {
    if (!user) {
      setPrescriptions([]);
      return;
    }
    apiRequest<{ prescriptions: Prescription[] }>('/api/prescriptions')
      .then((res) => setPrescriptions(res.prescriptions || []))
      .catch(() => {});
  }, [user]);

  if (loading || !product) return <BrandLoader />;

  const activeColor = product.colors[colorIdx] || product.colors[0];
  const activeLens = lensPackages.find((l) => l.id === selectedLensId) || lensPackages[0];
  const isWished = wishlist.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const totalUnitPrice = product.price + (activeLens?.price || 0);
  const recentItems = recentlyViewed
    .filter((id) => id !== product.id)
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean) as Product[];

  const handleCheckPin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ serviceable: boolean; message: string }>('/api/pincode/check', {
        method: 'POST',
        body: JSON.stringify({ pincode: pincode.trim() }),
      });
      setPinResult(res);
    } catch (err: any) {
      setPinResult({ serviceable: false, message: err.message });
    }
  };

  const handleAdd = (buyNow = false) => {
    const rx = prescriptions.find((r) => r.id === selectedRxId);
    addToCart(product, {
      colorName: activeColor?.name,
      colorHex: activeColor?.hex,
      lensPackageId: activeLens?.id,
      lensPackageName: activeLens?.name,
      lensPrice: activeLens?.price || 0,
      prescriptionId: rx?.id,
      prescriptionSummary: rx ? `${rx.label} (${rx.type})` : undefined,
      openDrawer: !buyNow,
    });
    if (buyNow) navigate('checkout');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in to submit a review.', 'info');
      navigate('account');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await apiRequest<{ review: Review; rating: number; reviewCount: number }>(
        `/api/products/${product.id}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify(reviewForm),
        }
      );
      setReviews((prev) => [res.review, ...prev]);
      setProduct({ ...product, rating: res.rating, reviewCount: res.reviewCount });
      setReviewForm({ rating: 5, title: '', comment: '' });
      showToast('Thank you for sharing your review.');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleHelpful = async (reviewId: string) => {
    if (!user) {
      showToast('Sign in to vote helpful reviews.', 'info');
      return;
    }
    try {
      const res = await apiRequest<{ helpfulCount: number }>(`/api/reviews/${reviewId}/helpful`, {
        method: 'POST',
      });
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, helpfulCount: res.helpfulCount } : r))
      );
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <button
        type="button"
        onClick={() => navigate('catalog')}
        className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white mb-6"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        Back to collection
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Sticky Gallery Left */}
        <div className="lg:col-span-7 lg:sticky lg:top-28 space-y-4">
          <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden studio-backdrop border border-neutral-200/70 dark:border-neutral-800 flex items-center justify-center">
            {viewMode === 'photo' && (
              <img
                src={product.primaryImage}
                alt={product.name}
                referrerPolicy="no-referrer"
                onClick={() => setZoomed(!zoomed)}
                className={`w-full h-full object-cover cursor-zoom-in transition-transform duration-300 ${
                  zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
                }`}
              />
            )}
            {viewMode === 'side' && (
              <div className="w-full h-full flex flex-col items-center justify-center p-10 text-neutral-600 dark:text-neutral-300">
                <FrameOverlaySvg
                  shape={product.frameShape}
                  frameColor={activeColor?.hex || '#1C1C1E'}
                  isSunglass={product.category === 'sunglasses'}
                  angle="side"
                  className="w-4/5 max-w-md"
                />
                <p className="text-xs font-mono-num mt-4 text-neutral-500">
                  Temple Length: {product.templeLengthMm} mm · Side Elevation
                </p>
              </div>
            )}
            {viewMode === 'hinge' && (
              <div className="w-full h-full flex flex-col items-center justify-center p-10 text-neutral-600 dark:text-neutral-300">
                <FrameOverlaySvg
                  shape={product.frameShape}
                  frameColor={activeColor?.hex || '#1C1C1E'}
                  isSunglass={product.category === 'sunglasses'}
                  angle="detail"
                  className="w-4/5 max-w-md"
                />
              </div>
            )}
            {viewMode === 'spin' && (
              <div className="w-full h-full flex flex-col items-center justify-center p-10">
                <div
                  className="w-4/5 max-w-md transition-transform duration-150"
                  style={{ transform: `perspective(800px) rotateY(${spinAngle}deg)` }}
                >
                  <FrameOverlaySvg
                    shape={product.frameShape}
                    frameColor={activeColor?.hex || '#1C1C1E'}
                    isSunglass={product.category === 'sunglasses'}
                    angle="front"
                    className="w-full"
                  />
                </div>
                <div className="w-full max-w-xs mt-8 flex items-center gap-3">
                  <Rotate3d className="w-4 h-4 text-[#8C6D46] dark:text-[#C8A97E] shrink-0" />
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={spinAngle}
                    onChange={(e) => setSpinAngle(Number(e.target.value))}
                    className="w-full accent-[#8C6D46]"
                    aria-label="Rotate 360 degree frame preview"
                  />
                  <span className="text-xs font-mono-num w-10 text-right text-neutral-500">{spinAngle}°</span>
                </div>
              </div>
            )}

            {product.tryOnSupported && (
              <button
                type="button"
                onClick={() => navigate('try-on', { tryOnId: product.id })}
                className="absolute bottom-4 right-4 inline-flex items-center gap-2 px-4 py-2 bg-neutral-900/90 dark:bg-neutral-100/95 text-white dark:text-neutral-900 text-xs font-medium rounded-lg hover:bg-neutral-900 transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                Open Virtual Try-On
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 gap-3">
            {[
              { id: 'photo', label: 'Studio View' },
              { id: 'side', label: 'Side Profile' },
              { id: 'hinge', label: 'Hinge Detail' },
              { id: 'spin', label: '360° Preview' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id as any)}
                className={`py-2.5 px-2 text-xs font-medium rounded-lg border transition-colors ${
                  viewMode === tab.id
                    ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                    : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Contiguous Purchase Module Right */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2">
              <span>{product.brand}</span>
              <span>·</span>
              <span>SKU {product.sku}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 font-mono-num">
                <Star className="w-3.5 h-3.5 text-[#8C6D46] dark:text-[#C8A97E]" fill="currentColor" />
                {product.rating.toFixed(1)} ({product.reviewCount})
              </span>
            </div>

            <h1 className="font-display text-4xl font-semibold text-neutral-950 dark:text-white leading-tight">
              {product.name}
            </h1>

            <div className="mt-3 flex items-baseline gap-3 font-mono-num">
              <span className="text-2xl font-semibold text-neutral-950 dark:text-white">
                {formatINR(totalUnitPrice)}
              </span>
              {product.originalPrice > product.price && (
                <span className="text-sm text-neutral-400 line-through">
                  {formatINR(product.originalPrice + (activeLens?.price || 0))}
                </span>
              )}
              {product.discountPercent > 0 && (
                <span className="text-xs font-sans font-medium text-[#8C6D46] dark:text-[#C8A97E]">
                  {product.discountPercent}% off frame
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              {product.stock > 0 ? `${product.stock} in stock · Ready to craft` : 'Currently out of stock'}
            </p>
          </div>

          <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
            {product.description}
          </p>

          {/* Finish Picker */}
          <div>
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2.5">
              Color: <span className="text-neutral-900 dark:text-neutral-100">{activeColor?.name}</span>
            </p>
            <div className="flex items-center gap-3">
              {product.colors.map((c, idx) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setColorIdx(idx)}
                  aria-label={c.name}
                  className={`w-7 h-7 rounded-full transition-transform ${
                    idx === colorIdx
                      ? 'ring-2 ring-offset-2 ring-neutral-900 dark:ring-neutral-100 dark:ring-offset-neutral-950'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          {/* Lens Customization */}
          {product.category !== 'contact-lenses' && product.category !== 'accessories' && lensPackages.length > 0 && (
            <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  Choose Lens Package
                </p>
                {activeLens && (
                  <span className="text-xs font-mono-num text-[#8C6D46] dark:text-[#C8A97E]">
                    {activeLens.price === 0 ? 'Included' : `+${formatINR(activeLens.price)}`}
                  </span>
                )}
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {lensPackages.map((lp) => (
                  <button
                    key={lp.id}
                    type="button"
                    onClick={() => setSelectedLensId(lp.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      selectedLensId === lp.id
                        ? 'border-neutral-900 dark:border-[#C8A97E] bg-neutral-50 dark:bg-neutral-900'
                        : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">{lp.name}</span>
                      <span className="text-xs font-mono-num text-neutral-700 dark:text-neutral-300">
                        {lp.price === 0 ? '₹0' : `+${formatINR(lp.price)}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                      {lp.description}
                    </p>
                  </button>
                ))}
              </div>

              {selectedLensId !== 'lp-frame-only' && selectedLensId !== 'lp-zero-bluelight' && (
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs text-neutral-600 dark:text-neutral-400">
                      Attach Saved Prescription (optional)
                    </label>
                    <button
                      type="button"
                      onClick={() => navigate('account', { accountTab: 'prescriptions' })}
                      className="text-[11px] text-[#8C6D46] dark:text-[#C8A97E] hover:underline"
                    >
                      Manage prescriptions
                    </button>
                  </div>
                  <select
                    value={selectedRxId}
                    onChange={(e) => setSelectedRxId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                  >
                    <option value="">Submit prescription later or during checkout</option>
                    {prescriptions.map((rx) => (
                      <option key={rx.id} value={rx.id}>
                        {rx.label} — {rx.type} ({rx.patientName})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Primary Actions */}
          <div className="space-y-2.5 pt-2">
            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={product.stock === 0}
                onClick={() => handleAdd(false)}
                className="flex-1 py-3 px-4 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium rounded-lg hover:bg-neutral-800 dark:hover:bg-white transition-colors disabled:opacity-40"
              >
                Add to Bag — {formatINR(totalUnitPrice)}
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className={`p-3 rounded-lg border transition-colors ${
                  isWished
                    ? 'border-neutral-900 bg-neutral-900 text-[#C8A97E] dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900'
                    : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                }`}
              >
                <Heart className="w-4 h-4" fill={isWished ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                onClick={() => toggleCompare(product.id)}
                aria-label="Compare frame"
                className={`p-3 rounded-lg border transition-colors ${
                  isCompared
                    ? 'border-[#8C6D46] bg-[#8C6D46] text-white'
                    : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                }`}
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              disabled={product.stock === 0}
              onClick={() => handleAdd(true)}
              className="w-full py-2.5 border border-neutral-900 dark:border-neutral-200 text-neutral-900 dark:text-neutral-100 text-xs font-medium rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-900 disabled:opacity-40"
            >
              Buy Now
            </button>
          </div>

          {/* Delivery PIN Check */}
          <form onSubmit={handleCheckPin} className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              Check Delivery Availability
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit PIN code"
                className="flex-1 px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 font-mono-num"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium border border-neutral-300 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                Check
              </button>
            </div>
            {pinResult && (
              <p className={`text-xs mt-2 ${pinResult.serviceable ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
                {pinResult.message}
              </p>
            )}
          </form>

          {/* Assurances */}
          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-600 dark:text-neutral-400">
            <div className="flex flex-col gap-1">
              <Truck className="w-4 h-4 text-[#8C6D46] dark:text-[#C8A97E]" />
              <span>Free delivery over ₹2,000</span>
            </div>
            <div className="flex flex-col gap-1">
              <RotateCcw className="w-4 h-4 text-[#8C6D46] dark:text-[#C8A97E]" />
              <span>14-day hassle-free returns</span>
            </div>
            <div className="flex flex-col gap-1">
              <ShieldCheck className="w-4 h-4 text-[#8C6D46] dark:text-[#C8A97E]" />
              <span>{product.warrantyMonths}-month warranty</span>
            </div>
          </div>

          {/* Optical Specifications */}
          <div className="pt-5 border-t border-neutral-200 dark:border-neutral-800">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 mb-3">
              Optical Specifications
            </h2>
            <dl className="grid grid-cols-2 gap-y-2.5 gap-x-6 text-xs">
              {[
                ['Frame Shape', product.frameShape],
                ['Material', product.frameMaterial],
                ['Rim Type', product.rimType],
                ['Gender', product.gender],
                ['Frame Width', product.frameWidthMm ? `${product.frameWidthMm} mm` : '—'],
                ['Lens Width', product.lensWidthMm ? `${product.lensWidthMm} mm` : '—'],
                ['Bridge Width', product.bridgeWidthMm ? `${product.bridgeWidthMm} mm` : '—'],
                ['Temple Length', product.templeLengthMm ? `${product.templeLengthMm} mm` : '—'],
                ['Weight', `${product.weightGrams} g`],
                ['Ideal Face Shapes', product.suitableFaceShapes.join(', ')],
              ].map(([label, val]) => (
                <div key={label} className="flex flex-col border-b border-neutral-100 dark:border-neutral-800/70 pb-2">
                  <dt className="text-neutral-400 text-[11px]">{label}</dt>
                  <dd className="text-neutral-900 dark:text-neutral-100 font-medium font-mono-num mt-0.5">{val}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="mt-20 pt-14 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-3xl font-semibold text-neutral-900 dark:text-white">
            Customer Reviews
          </h2>
          <p className="text-sm text-neutral-500">
            Average rating <span className="font-mono-num font-semibold text-neutral-900 dark:text-white">{product.rating.toFixed(1)}</span> from {product.reviewCount} clients.
          </p>

          <form onSubmit={handleReviewSubmit} className="pt-4 space-y-3 border-t border-neutral-200 dark:border-neutral-800">
            <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">Write a Review</p>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                  className={star <= reviewForm.rating ? 'text-[#8C6D46] dark:text-[#C8A97E]' : 'text-neutral-300'}
                >
                  <Star className="w-4 h-4" fill="currentColor" />
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={reviewForm.title}
              onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
              placeholder="Review headline"
              className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
            />
            <textarea
              required
              rows={3}
              value={reviewForm.comment}
              onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
              placeholder="Share comfort, optical clarity, and fit..."
              className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="px-5 py-2 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-md"
            >
              {submittingReview ? 'Submitting...' : 'Post Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {reviews.length === 0 ? (
            <p className="text-sm text-neutral-500 py-8">Be the first wearer to review {product.name}.</p>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="pb-6 border-b border-neutral-200 dark:border-neutral-800 last:border-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{rev.userName}</span>
                    {rev.verifiedPurchase && (
                      <span className="text-[11px] text-[#8C6D46] dark:text-[#C8A97E]">Verified Purchase</span>
                    )}
                  </div>
                  <span className="text-xs text-neutral-400 font-mono-num">
                    {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 text-[#8C6D46] dark:text-[#C8A97E] mb-2">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3 h-3" fill="currentColor" />
                  ))}
                </div>
                <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">{rev.title}</p>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">{rev.comment}</p>
                <button
                  type="button"
                  onClick={() => handleHelpful(rev.id)}
                  className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                >
                  <ThumbsUp className="w-3 h-3" />
                  Helpful ({rev.helpfulCount})
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related & Recently Viewed */}
      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="font-display text-3xl font-semibold text-neutral-900 dark:text-white mb-8">
            Complementary Frames
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {recentItems.length > 0 && (
        <section className="mt-16 pt-12 border-t border-neutral-200 dark:border-neutral-800">
          <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-white mb-6">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentItems.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
