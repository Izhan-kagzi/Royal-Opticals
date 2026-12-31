import React, { useEffect, useState } from 'react';
import { Check, ShieldCheck, Printer, ArrowLeft, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Order, Prescription } from '../types';
import { apiRequest, formatINR } from '../services/api';

const STEPS = [
  'Customer Info',
  'Delivery Address',
  'Lens Summary',
  'Prescription',
  'Review & Coupon',
  'Payment',
];

const PAYMENT_METHODS = [
  { id: 'razorpay', label: 'Razorpay Checkout', desc: 'Cards, UPI, EMI & Wallets' },
  { id: 'upi', label: 'UPI', desc: 'GPay, PhonePe, Paytm, BHIM' },
  { id: 'card', label: 'Credit / Debit Card', desc: 'Visa, Mastercard, RuPay' },
  { id: 'netbanking', label: 'Net Banking', desc: 'All major Indian banks' },
  { id: 'wallet', label: 'Wallets', desc: 'Paytm, Amazon Pay, Mobikwik' },
  { id: 'cod', label: 'Cash on Delivery', desc: 'Pay securely at your doorstep' },
] as const;

export const CheckoutPage: React.FC = () => {
  const { cart, products, user, clearCart, refreshUser, navigate, showToast } = useStore();
  const [step, setStep] = useState(0);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');

  const defaultAddr = user?.addresses.find((a) => a.isDefault) || user?.addresses[0];
  const [line1, setLine1] = useState(defaultAddr?.line1 || '');
  const [line2, setLine2] = useState(defaultAddr?.line2 || '');
  const [city, setCity] = useState(defaultAddr?.city || '');
  const [stateName, setStateName] = useState(defaultAddr?.state || '');
  const [pincode, setPincode] = useState(defaultAddr?.pincode || '');

  const [selectedRxId, setSelectedRxId] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [useLoyaltyPoints, setUseLoyaltyPoints] = useState(0);
  const [paymentMethod, setPaymentMethod] =
    useState<(typeof PAYMENT_METHODS)[number]['id']>('razorpay');

  const [summary, setSummary] = useState({
    subtotal: 0,
    discountAmount: 0,
    loyaltyDiscount: 0,
    shippingFee: 0,
    taxAmount: 0,
    totalAmount: 0,
    loyaltyPointsEarned: 0,
    maxLoyaltyRedeemable: 0,
    couponMessage: '',
    appliedCouponCode: undefined as string | undefined,
  });

  const [placing, setPlacing] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ prescriptions: Prescription[] }>('/api/prescriptions')
      .then((res) => setPrescriptions(res.prescriptions || []))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (cart.length === 0) return;
    apiRequest('/api/checkout/calculate', {
      method: 'POST',
      body: JSON.stringify({
        items: cart,
        couponCode: appliedCoupon,
        useLoyaltyPoints,
      }),
    })
      .then((res) => setSummary(res))
      .catch(() => {});
  }, [cart, appliedCoupon, useLoyaltyPoints]);

  if (confirmedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="p-8 bg-white dark:bg-[#121214] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mb-2">
                <Check className="w-4 h-4" />
                Order Confirmed
              </p>
              <h1 className="font-display text-4xl font-semibold text-neutral-950 dark:text-white">
                {confirmedOrder.orderNumber}
              </h1>
              <p className="text-xs text-neutral-500 mt-1">
                Status: {confirmedOrder.orderStatus} · Estimated delivery {confirmedOrder.estimatedDelivery}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 border border-neutral-300 dark:border-neutral-700 text-xs font-medium rounded-lg"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Invoice
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div>
              <p className="font-semibold text-neutral-900 dark:text-white mb-1">Ship To</p>
              <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {confirmedOrder.customerName}
                <br />
                {confirmedOrder.shippingAddress.line1}
                {confirmedOrder.shippingAddress.line2 ? `, ${confirmedOrder.shippingAddress.line2}` : ''}
                <br />
                {confirmedOrder.shippingAddress.city}, {confirmedOrder.shippingAddress.state} — {confirmedOrder.shippingAddress.pincode}
                <br />
                {confirmedOrder.customerPhone}
              </p>
            </div>
            <div>
              <p className="font-semibold text-neutral-900 dark:text-white mb-1">Payment Summary</p>
              <p className="text-neutral-600 dark:text-neutral-400">
                Method: {confirmedOrder.paymentMethod.toUpperCase()}
                <br />
                Status: {confirmedOrder.paymentStatus.toUpperCase()}
                {confirmedOrder.paymentRef && (
                  <>
                    <br />
                    Ref: <span className="font-mono-num">{confirmedOrder.paymentRef}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-neutral-200 dark:border-neutral-800 pt-5">
            {confirmedOrder.items.map((item, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-neutral-900 dark:text-white">
                    {item.productName} × {item.quantity}
                  </p>
                  <p className="text-neutral-500">
                    {item.colorName} · {item.lensPackageName}
                  </p>
                </div>
                <span className="font-mono-num">
                  {formatINR((item.unitPrice + item.lensPrice) * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-xs border-t border-neutral-200 dark:border-neutral-800 pt-4 font-mono-num">
            <div className="flex justify-between">
              <span className="text-neutral-500 font-sans">Subtotal</span>
              <span>{formatINR(confirmedOrder.subtotal)}</span>
            </div>
            {confirmedOrder.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span className="font-sans">Coupon ({confirmedOrder.couponCode})</span>
                <span>-{formatINR(confirmedOrder.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-neutral-500 font-sans">Shipping</span>
              <span>{confirmedOrder.shippingFee === 0 ? 'Free' : formatINR(confirmedOrder.shippingFee)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500 font-sans">GST (12%)</span>
              <span>{formatINR(confirmedOrder.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <span className="font-sans">Total Paid / Due</span>
              <span>{formatINR(confirmedOrder.totalAmount)}</span>
            </div>
          </div>

          <div className="no-print flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('account', { accountTab: 'orders' })}
              className="px-5 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => navigate('catalog')}
              className="px-5 py-2.5 border border-neutral-300 dark:border-neutral-700 text-xs font-medium rounded-lg"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-4xl text-neutral-900 dark:text-white">Your bag is empty</h1>
        <p className="text-sm text-neutral-500 mt-2">Add eyewear before proceeding to checkout.</p>
        <button
          type="button"
          onClick={() => navigate('catalog')}
          className="mt-6 px-6 py-3 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
        >
          Browse Collection
        </button>
      </div>
    );
  }

  const canAdvance = () => {
    if (step === 0) return customerName.trim().length >= 2 && /\S+@\S+\.\S+/.test(customerEmail) && customerPhone.trim().length >= 7;
    if (step === 1) return line1.trim().length >= 4 && city.trim().length >= 2 && stateName.trim().length >= 2 && /^\d{6}$/.test(pincode.trim());
    return true;
  };

  const handlePlaceOrder = async () => {
    setPlacing(true);
    try {
      const payloadItems = cart.map((item) => ({
        ...item,
        prescriptionId: item.prescriptionId || selectedRxId || undefined,
      }));
      const res = await apiRequest<{
        order: Order;
        paymentIntent: { orderId: string; signature: string } | null;
      }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          shippingAddress: {
            label: 'Delivery',
            fullName: customerName.trim(),
            phone: customerPhone.trim(),
            line1: line1.trim(),
            line2: line2.trim() || undefined,
            city: city.trim(),
            state: stateName.trim(),
            pincode: pincode.trim(),
          },
          items: payloadItems,
          couponCode: appliedCoupon || undefined,
          useLoyaltyPoints,
          paymentMethod,
        }),
      });

      let finalOrder = res.order;
      if (res.paymentIntent) {
        const verified = await apiRequest<{ order: Order }>('/api/payments/verify', {
          method: 'POST',
          body: JSON.stringify({
            orderId: res.paymentIntent.orderId,
            signature: res.paymentIntent.signature,
            paymentRef: `RO-${paymentMethod.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`,
          }),
        });
        finalOrder = verified.order;
      }

      clearCart();
      if (user) await refreshUser();
      setConfirmedOrder(finalOrder);
      showToast(`Order ${finalOrder.orderNumber} confirmed.`);
    } catch (err: any) {
      showToast(err.message || 'Could not complete order.', 'error');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="max-w-[1250px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-display text-4xl font-semibold text-neutral-950 dark:text-white mb-6">
        Checkout
      </h1>

      {/* Stepper */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 border-b border-neutral-200 dark:border-neutral-800 scrollbar-none">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => idx <= step && setStep(idx)}
            className={`inline-flex items-center gap-2 text-xs whitespace-nowrap shrink-0 px-3 py-1.5 rounded-md transition-colors ${
              idx === step
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 font-medium'
                : idx < step
                ? 'text-[#8C6D46] dark:text-[#C8A97E] font-medium'
                : 'text-neutral-400'
            }`}
          >
            <span className="font-mono-num">0{idx + 1}.</span>
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">01. Customer Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">Full Name *</label>
                  <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">Phone Number *</label>
                  <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="+91 98765 43210" className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-neutral-500 mb-1">Email Address *</label>
                <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">02. Delivery Address</h2>
              <div>
                <label className="block text-xs text-neutral-500 mb-1">Address Line 1 *</label>
                <input value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Flat, Building, Street" className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs text-neutral-500 mb-1">Landmark / Area</label>
                <input value={line2} onChange={(e) => setLine2(e.target.value)} className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">City *</label>
                  <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">State *</label>
                  <input value={stateName} onChange={(e) => setStateName(e.target.value)} className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">PIN Code (6 digits) *</label>
                  <input maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))} className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent font-mono-num" />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">03. Lens Customization Review</h2>
              {cart.map((item) => {
                const product = products.find((p) => p.id === item.productId);
                return (
                  <div key={item.id} className="p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold">{product?.name} × {item.quantity}</p>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Finish: {item.colorName} · Lens: {item.lensPackageName || 'Frame Only'}
                      </p>
                    </div>
                    <span className="font-mono-num text-sm">
                      {formatINR(((product?.price || 0) + (item.lensPrice || 0)) * item.quantity)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">04. Select Prescription</h2>
              {!user ? (
                <p className="text-sm text-neutral-500">
                  Continue as guest to submit your prescription after confirmation, or sign in to attach saved prescriptions.
                </p>
              ) : prescriptions.length === 0 ? (
                <div className="p-5 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 text-sm text-neutral-500">
                  No saved prescriptions yet. You can add one in your Account dashboard or share it with our optometrists after placing the order.
                </div>
              ) : (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRxId('')}
                    className={`w-full text-left p-3.5 rounded-lg border text-xs ${
                      selectedRxId === '' ? 'border-neutral-900 dark:border-[#C8A97E]' : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    Provide / confirm prescription later via WhatsApp or email
                  </button>
                  {prescriptions.map((rx) => (
                    <button
                      key={rx.id}
                      type="button"
                      onClick={() => setSelectedRxId(rx.id)}
                      className={`w-full text-left p-3.5 rounded-lg border text-xs ${
                        selectedRxId === rx.id ? 'border-neutral-900 dark:border-[#C8A97E] bg-neutral-50 dark:bg-neutral-900' : 'border-neutral-200 dark:border-neutral-800'
                      }`}
                    >
                      <p className="font-semibold text-neutral-900 dark:text-white">{rx.label} · {rx.type}</p>
                      <p className="text-neutral-500 font-mono-num mt-1">
                        OD: SPH {rx.od.sph || '0.00'} CYL {rx.od.cyl || '0.00'} | OS: SPH {rx.os.sph || '0.00'} CYL {rx.os.cyl || '0.00'} | PD: {rx.pdTotal || '—'}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">05. Review & Apply Privileges</h2>
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code (e.g. ROYAL10, FIRST500)"
                  className="flex-1 px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent font-mono-num"
                />
                <button
                  type="button"
                  onClick={() => setAppliedCoupon(couponInput.trim())}
                  className="px-5 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
                >
                  Apply
                </button>
              </div>
              {summary.couponMessage && (
                <p className={`text-xs ${summary.appliedCouponCode ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                  {summary.couponMessage}
                </p>
              )}

              {user && summary.maxLoyaltyRedeemable > 0 && (
                <div className="p-4 rounded-lg bg-[#F4F2EE] dark:bg-neutral-900 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span>Redeem Royal Points (available: {user.loyaltyPoints})</span>
                    <span className="font-mono-num">-{formatINR(useLoyaltyPoints)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={summary.maxLoyaltyRedeemable}
                    value={useLoyaltyPoints}
                    onChange={(e) => setUseLoyaltyPoints(Number(e.target.value))}
                    className="w-full accent-[#8C6D46]"
                  />
                </div>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">06. Select Payment Method</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`p-4 text-left rounded-lg border transition-colors ${
                      paymentMethod === pm.id
                        ? 'border-neutral-900 dark:border-[#C8A97E] bg-neutral-50 dark:bg-neutral-900'
                        : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-400'
                    }`}
                  >
                    <p className="text-sm font-semibold text-neutral-900 dark:text-white">{pm.label}</p>
                    <p className="text-xs text-neutral-500 mt-0.5">{pm.desc}</p>
                  </button>
                ))}
              </div>
              <p className="text-xs text-neutral-500 flex items-center gap-1.5 pt-2">
                <ShieldCheck className="w-4 h-4 text-[#8C6D46] dark:text-[#C8A97E]" />
                Order totals and payment signatures are securely verified server-side.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between pt-6 border-t border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border border-neutral-300 dark:border-neutral-700 rounded-lg disabled:opacity-30"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>

            {step < STEPS.length - 1 ? (
              <button
                type="button"
                disabled={!canAdvance()}
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg disabled:opacity-40"
              >
                Continue
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={placing}
                onClick={handlePlaceOrder}
                className="px-7 py-3 bg-[#8C6D46] hover:bg-[#7A5E3B] text-white text-sm font-medium rounded-lg disabled:opacity-50"
              >
                {placing
                  ? 'Verifying & Confirming...'
                  : paymentMethod === 'cod'
                  ? `Place Order · ${formatINR(summary.totalAmount)}`
                  : `Pay ${formatINR(summary.totalAmount)} Securely`}
              </button>
            )}
          </div>
        </div>

        {/* Sticky Order Summary */}
        <aside className="lg:col-span-5 p-6 rounded-xl bg-[#F4F2EE] dark:bg-[#121214] space-y-4 lg:sticky lg:top-28">
          <h3 className="font-display text-2xl font-semibold text-neutral-900 dark:text-white">Summary</h3>
          <div className="space-y-3 border-b border-neutral-300/70 dark:border-neutral-800 pb-4 text-xs">
            {cart.map((item) => {
              const p = products.find((x) => x.id === item.productId);
              if (!p) return null;
              return (
                <div key={item.id} className="flex justify-between gap-3">
                  <span className="text-neutral-700 dark:text-neutral-300">
                    {p.name} × {item.quantity} ({item.lensPackageName || 'Frame'})
                  </span>
                  <span className="font-mono-num shrink-0">
                    {formatINR((p.price + (item.lensPrice || 0)) * item.quantity)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="space-y-2 text-xs font-mono-num">
            <div className="flex justify-between"><span className="font-sans text-neutral-500">Subtotal</span><span>{formatINR(summary.subtotal)}</span></div>
            {summary.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span className="font-sans">Coupon Discount</span>
                <span>-{formatINR(summary.discountAmount)}</span>
              </div>
            )}
            {summary.loyaltyDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span className="font-sans">Loyalty Points</span>
                <span>-{formatINR(summary.loyaltyDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between"><span className="font-sans text-neutral-500">Shipping</span><span>{summary.shippingFee === 0 ? 'Free' : formatINR(summary.shippingFee)}</span></div>
            <div className="flex justify-between"><span className="font-sans text-neutral-500">GST (12%)</span><span>{formatINR(summary.taxAmount)}</span></div>
            <div className="flex justify-between text-base font-semibold pt-3 border-t border-neutral-300/70 dark:border-neutral-800">
              <span className="font-sans">Total</span>
              <span>{formatINR(summary.totalAmount)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
