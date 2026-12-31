import React, { useState } from 'react';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { useStore } from '../../context/StoreContext';
import { apiRequest } from '../../services/api';

export const Footer: React.FC = () => {
  const { navigate, showToast } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      showToast(res.message);
      setEmail('');
    } catch (err: any) {
      showToast(err.message || 'Could not subscribe.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-neutral-950 text-neutral-300 border-t border-neutral-800 mt-24 no-print">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-12 border-b border-neutral-800">
          <div className="lg:col-span-4 space-y-5">
            <div className="text-white">
              <BrandLogo className="text-white [&>span]:text-white" />
            </div>
            <p className="text-sm text-neutral-400 max-w-sm leading-relaxed">
              Precision optical eyewear shaped in Italian cellulose acetate and Japanese beta-titanium. Crafted to bring effortless clarity to every room and horizon.
            </p>
            <a
              href="https://wa.me/912248901120?text=Hello%20Royal%20Optical%2C%20I%20would%20like%20assistance%20selecting%20eyewear."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#C8A97E] hover:text-white transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              Concierge via WhatsApp
            </a>
          </div>

          <div className="lg:col-span-2">
            <p className="text-xs font-semibold text-white tracking-wide mb-4">Collections</p>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li><button type="button" onClick={() => navigate('catalog', { filters: { category: 'eyeglasses' } })} className="hover:text-white transition-colors">Eyeglasses</button></li>
              <li><button type="button" onClick={() => navigate('catalog', { filters: { category: 'sunglasses' } })} className="hover:text-white transition-colors">Sunglasses</button></li>
              <li><button type="button" onClick={() => navigate('catalog', { filters: { category: 'computer-glasses' } })} className="hover:text-white transition-colors">Computer Glasses</button></li>
              <li><button type="button" onClick={() => navigate('catalog', { filters: { category: 'contact-lenses' } })} className="hover:text-white transition-colors">Contact Lenses</button></li>
              <li><button type="button" onClick={() => navigate('catalog', { filters: { category: 'kids-eyewear' } })} className="hover:text-white transition-colors">Kids Eyewear</button></li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <p className="text-xs font-semibold text-white tracking-wide mb-4">Experience</p>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li><button type="button" onClick={() => navigate('try-on')} className="hover:text-white transition-colors">Virtual Try-On</button></li>
              <li><button type="button" onClick={() => navigate('face-analysis')} className="hover:text-white transition-colors">Face Shape Analysis</button></li>
              <li><button type="button" onClick={() => navigate('services', { servicesTab: 'stores' })} className="hover:text-white transition-colors">Store Locator</button></li>
              <li><button type="button" onClick={() => navigate('services', { servicesTab: 'appointment' })} className="hover:text-white transition-colors">Book Eye Test</button></li>
              <li><button type="button" onClick={() => navigate('services', { servicesTab: 'giftcards' })} className="hover:text-white transition-colors">Gift Cards</button></li>
            </ul>
          </div>

          <div className="lg:col-span-4">
            <p className="text-xs font-semibold text-white tracking-wide mb-3">Private Dispatches</p>
            <p className="text-sm text-neutral-400 mb-4">
              Seasonal frame releases, optical care notes, and atelier invitations.
            </p>
            <form onSubmit={handleSubscribe} className="flex items-center border-b border-neutral-700 pb-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="flex-1 bg-transparent text-sm text-white placeholder:text-neutral-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                aria-label="Subscribe to newsletter"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#C8A97E] hover:text-white transition-colors pl-3"
              >
                {submitting ? 'Joining...' : 'Join'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-neutral-500">
              <button type="button" onClick={() => navigate('services', { servicesTab: 'faq' })} className="hover:text-neutral-300">FAQs</button>
              <button type="button" onClick={() => navigate('services', { servicesTab: 'policies' })} className="hover:text-neutral-300">Shipping & Returns</button>
              <button type="button" onClick={() => navigate('services', { servicesTab: 'policies' })} className="hover:text-neutral-300">Privacy & Terms</button>
              <button type="button" onClick={() => navigate('services', { servicesTab: 'support' })} className="hover:text-neutral-300">Contact Support</button>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© {new Date().getFullYear()} Royal Optical. All rights reserved.</p>
          <p>Mumbai · New Delhi · Bengaluru · Hyderabad · Pune · Jaipur</p>
        </div>
      </div>
    </footer>
  );
};
