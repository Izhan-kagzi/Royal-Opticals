import React, { useEffect, useState } from 'react';
import { MapPin, Phone, Clock, Calendar, Gift } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { StoreLocation } from '../types';
import { apiRequest, formatINR } from '../services/api';

const FAQS = [
  { q: 'How does the Royal Optical 14-day return guarantee work?', a: 'Every frame and prescription lens order can be returned or exchanged within 14 days of delivery in unworn condition with original valet case.' },
  { q: 'Can I attach my prescription after placing an order?', a: 'Yes. Select "Submit prescription later" during checkout and upload it anytime under Account → Prescriptions.' },
  { q: 'How accurate is the AI Face Shape Analysis?', a: 'Our visual analysis estimates proportions from your portrait as a styling guide to narrow shapes worth exploring; it is not a clinical optometric measurement.' },
  { q: 'How long does custom lens fitting take?', a: 'Single Vision blue-cut pairs ship within 48 hours. Digital Freeform Progressive and Photochromic orders require 3–4 business days.' },
];

export const ServicesPage: React.FC = () => {
  const { servicesTab, user, showToast } = useStore();
  const [tab, setTab] = useState(servicesTab || 'stores');
  const [stores, setStores] = useState<StoreLocation[]>([]);
  const [storeQuery, setStoreQuery] = useState('');

  const [apptForm, setApptForm] = useState({
    storeId: 'st-mum',
    customerName: user?.name || '',
    customerEmail: user?.email || '',
    customerPhone: user?.phone || '',
    date: '2027-01-10',
    timeSlot: '11:30 AM',
    service: 'Comprehensive Eye Test',
    notes: '',
  });

  const [supportForm, setSupportForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    subject: '',
    message: '',
    category: 'General',
  });

  const [giftForm, setGiftForm] = useState({
    amount: 2500,
    recipientName: '',
    recipientEmail: '',
    senderName: user?.name || '',
    message: '',
  });
  const [createdGiftCode, setCreatedGiftCode] = useState<string | null>(null);

  useEffect(() => {
    setTab(servicesTab || 'stores');
  }, [servicesTab]);

  useEffect(() => {
    apiRequest<{ stores: StoreLocation[] }>(`/api/stores?q=${encodeURIComponent(storeQuery)}`)
      .then((res) => setStores(res.stores || []))
      .catch(() => {});
  }, [storeQuery]);

  const submitAppt = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/appointments', { method: 'POST', body: JSON.stringify(apptForm) });
      showToast('Eye test appointment scheduled.');
      setApptForm({ ...apptForm, notes: '' });
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const submitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/support', { method: 'POST', body: JSON.stringify(supportForm) });
      showToast('Support request submitted. Our concierge will respond shortly.');
      setSupportForm({ ...supportForm, subject: '', message: '' });
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const submitGift = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ giftCard: { code: string } }>('/api/giftcards', {
        method: 'POST',
        body: JSON.stringify({ ...giftForm, amount: Number(giftForm.amount) }),
      });
      setCreatedGiftCode(res.giftCard.code);
      showToast('Digital gift card issued.');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-[1300px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <p className="text-xs text-[#8C6D46] dark:text-[#C8A97E] mb-1">Royal Optical Concierge</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-neutral-950 dark:text-white">
          Ateliers, Appointments & Care
        </h1>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-3 border-b border-neutral-200 dark:border-neutral-800 scrollbar-none">
        {[
          { key: 'stores', label: 'Store Locator' },
          { key: 'appointment', label: 'Book Eye Test' },
          { key: 'giftcards', label: 'Gift Cards' },
          { key: 'support', label: 'Contact Support' },
          { key: 'faq', label: 'FAQs' },
          { key: 'policies', label: 'Policies' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
              tab === t.key
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'stores' && (
        <div className="space-y-6">
          <input
            value={storeQuery}
            onChange={(e) => setStoreQuery(e.target.value)}
            placeholder="Filter ateliers by city, state, or PIN code..."
            className="w-full max-w-md px-4 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stores.map((s) => (
              <div key={s.id} className="p-6 rounded-xl bg-white dark:bg-[#121214] border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs">
                <p className="font-display text-2xl font-semibold text-neutral-900 dark:text-white leading-tight">{s.name}</p>
                <p className="text-neutral-600 dark:text-neutral-400 flex items-start gap-2"><MapPin className="w-4 h-4 shrink-0 text-[#8C6D46]" /> {s.address}, {s.city} — {s.pincode}</p>
                <p className="text-neutral-500 flex items-center gap-2 font-mono-num"><Phone className="w-3.5 h-3.5" /> {s.phone}</p>
                <p className="text-neutral-500 flex items-center gap-2"><Clock className="w-3.5 h-3.5" /> {s.hours}</p>
                <div className="pt-3 flex items-center justify-between border-t border-neutral-100 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => {
                      setApptForm({ ...apptForm, storeId: s.id });
                      setTab('appointment');
                    }}
                    className="text-xs font-medium text-[#8C6D46] dark:text-[#C8A97E] hover:underline"
                  >
                    Book Eye Test
                  </button>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address + ' ' + s.city)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neutral-500 hover:underline"
                  >
                    Open in Maps
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'appointment' && (
        <form onSubmit={submitAppt} className="max-w-2xl p-8 rounded-xl bg-[#F4F2EE] dark:bg-[#121214] space-y-4 text-sm">
          <div className="flex items-center gap-2"><Calendar className="w-5 h-5 text-[#8C6D46]" /><h2 className="font-display text-3xl font-semibold">Reserve an Eye Test</h2></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select value={apptForm.storeId} onChange={(e) => setApptForm({ ...apptForm, storeId: e.target.value })} className="px-3 py-2.5 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900">
              {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={apptForm.service} onChange={(e) => setApptForm({ ...apptForm, service: e.target.value })} className="px-3 py-2.5 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900">
              <option>Comprehensive Eye Test</option>
              <option>Contact Lens Fitting</option>
              <option>Frame Styling Consultation</option>
            </select>
            <input required placeholder="Full Name" value={apptForm.customerName} onChange={(e) => setApptForm({ ...apptForm, customerName: e.target.value })} className="px-3 py-2.5 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            <input required type="email" placeholder="Email" value={apptForm.customerEmail} onChange={(e) => setApptForm({ ...apptForm, customerEmail: e.target.value })} className="px-3 py-2.5 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            <input required placeholder="Phone" value={apptForm.customerPhone} onChange={(e) => setApptForm({ ...apptForm, customerPhone: e.target.value })} className="px-3 py-2.5 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" required value={apptForm.date} onChange={(e) => setApptForm({ ...apptForm, date: e.target.value })} className="px-2 py-2.5 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
              <select value={apptForm.timeSlot} onChange={(e) => setApptForm({ ...apptForm, timeSlot: e.target.value })} className="px-2 py-2.5 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900">
                <option>11:00 AM</option><option>11:30 AM</option><option>02:00 PM</option><option>04:30 PM</option><option>06:30 PM</option>
              </select>
            </div>
          </div>
          <textarea rows={2} placeholder="Any visual concerns or preferences..." value={apptForm.notes} onChange={(e) => setApptForm({ ...apptForm, notes: e.target.value })} className="w-full px-3 py-2.5 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
          <button type="submit" className="px-6 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg">Confirm Appointment</button>
        </form>
      )}

      {tab === 'giftcards' && (
        <div className="max-w-xl p-8 rounded-xl bg-[#F4F2EE] dark:bg-[#121214] space-y-4">
          <Gift className="w-6 h-6 text-[#8C6D46]" />
          <h2 className="font-display text-3xl font-semibold">Digital Gift Cards</h2>
          {createdGiftCode && (
            <div className="p-4 rounded-lg bg-white dark:bg-neutral-900 border border-[#C8A97E] text-xs">
              Gift card issued: <span className="font-mono-num font-semibold text-sm">{createdGiftCode}</span> ({formatINR(giftForm.amount)})
            </div>
          )}
          <form onSubmit={submitGift} className="space-y-3 text-xs">
            <select value={giftForm.amount} onChange={(e) => setGiftForm({ ...giftForm, amount: Number(e.target.value) })} className="w-full px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 font-mono-num">
              {[1500, 2500, 5000, 10000].map((amt) => <option key={amt} value={amt}>{formatINR(amt)}</option>)}
            </select>
            <input required placeholder="Recipient Name" value={giftForm.recipientName} onChange={(e) => setGiftForm({ ...giftForm, recipientName: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            <input required type="email" placeholder="Recipient Email" value={giftForm.recipientEmail} onChange={(e) => setGiftForm({ ...giftForm, recipientEmail: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            <input required placeholder="Your Name" value={giftForm.senderName} onChange={(e) => setGiftForm({ ...giftForm, senderName: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            <textarea rows={2} placeholder="Personal note..." value={giftForm.message} onChange={(e) => setGiftForm({ ...giftForm, message: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            <button type="submit" className="px-6 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-medium rounded-lg">Issue Gift Card</button>
          </form>
        </div>
      )}

      {tab === 'support' && (
        <form onSubmit={submitSupport} className="max-w-xl p-8 rounded-xl bg-[#F4F2EE] dark:bg-[#121214] space-y-3 text-xs">
          <h2 className="font-display text-3xl font-semibold mb-2">Contact Support</h2>
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Name" value={supportForm.name} onChange={(e) => setSupportForm({ ...supportForm, name: e.target.value })} className="px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            <input required type="email" placeholder="Email" value={supportForm.email} onChange={(e) => setSupportForm({ ...supportForm, email: e.target.value })} className="px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
          </div>
          <select value={supportForm.category} onChange={(e) => setSupportForm({ ...supportForm, category: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900">
            <option>General</option><option>Order</option><option>Prescription</option><option>Warranty</option><option>Virtual Try-On</option>
          </select>
          <input required placeholder="Subject" value={supportForm.subject} onChange={(e) => setSupportForm({ ...supportForm, subject: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
          <textarea required rows={4} placeholder="How can our opticians assist you?" value={supportForm.message} onChange={(e) => setSupportForm({ ...supportForm, message: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
          <button type="submit" className="px-6 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-medium rounded-lg">Send Message</button>
        </form>
      )}

      {tab === 'faq' && (
        <div className="max-w-3xl divide-y divide-neutral-200 dark:divide-neutral-800">
          {FAQS.map((f) => (
            <div key={f.q} className="py-5">
              <p className="font-semibold text-neutral-900 dark:text-white text-sm">{f.q}</p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'policies' && (
        <div className="max-w-3xl space-y-6 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
          <div><h2 className="font-semibold text-neutral-900 dark:text-white mb-1">Shipping Policy</h2><p>Orders above ₹2,000 receive complimentary insured courier delivery across India. Metro hubs deliver in 2–3 business days.</p></div>
          <div><h2 className="font-semibold text-neutral-900 dark:text-white mb-1">Return & Warranty Policy</h2><p>Unworn frames may be returned or exchanged within 14 days. All optical frames carry 12–36 month manufacturer hinge and coating warranties.</p></div>
          <div><h2 className="font-semibold text-neutral-900 dark:text-white mb-1">Privacy Policy</h2><p>Prescription uploads are private, isolated per authenticated account, and never shared externally. Portrait photos submitted for AI face analysis are processed ephemerally and discarded immediately.</p></div>
          <div><h2 className="font-semibold text-neutral-900 dark:text-white mb-1">Terms of Service</h2><p>Pricing is listed in INR inclusive of standard optical warranty. Custom prescription lenses undergo precision quality verification before dispatch.</p></div>
        </div>
      )}
    </div>
  );
};
