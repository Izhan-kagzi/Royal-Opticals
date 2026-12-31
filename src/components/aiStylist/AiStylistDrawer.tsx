import React, { useEffect, useRef, useState } from 'react';
import { X, Send, Camera, ShoppingBag, Heart } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Product, StylistMessage } from '../../types';
import { apiRequest, formatINR } from '../../services/api';

const QUICK_PROMPTS = [
  'I have a round face and want stylish black frames under ₹2,500',
  'Lightweight titanium frames for daily office wear',
  'Polarized sunglasses for driving and bright sun',
  'Best blue-light glasses for 10+ hours on a laptop',
];

export const AiStylistDrawer: React.FC = () => {
  const {
    stylistOpen,
    setStylistOpen,
    addToCart,
    wishlist,
    toggleWishlist,
    navigate,
  } = useStore();

  const [messages, setMessages] = useState<StylistMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Welcome to Royal Optical. Tell me about your face shape, budget, preferred style, or daily routine, and I will recommend frames directly from our live collection.',
      followUpQuestions: QUICK_PROMPTS.slice(0, 3),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!stylistOpen) return null;

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;
    setError(null);
    const userMsg: StylistMessage = { id: `u-${Date.now()}`, role: 'user', text: clean };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await apiRequest<{
        reply: string;
        recommendations: { productId: string; reason: string; product: Product }[];
        followUpQuestions: string[];
      }>('/api/ai/stylist', {
        method: 'POST',
        body: JSON.stringify({
          messages: nextHistory
            .filter((m) => m.id !== 'welcome')
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          recommendations: res.recommendations,
          followUpQuestions: res.followUpQuestions,
        },
      ]);
    } catch (err: any) {
      setError(err.message || 'Unable to reach the AI Eyewear Stylist right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[115] flex justify-end no-print">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={() => setStylistOpen(false)}
      />
      <aside className="relative w-full max-w-md bg-white dark:bg-[#111113] h-full shadow-2xl border-l border-neutral-200 dark:border-neutral-800 flex flex-col animate-fade-up">
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-white leading-none">
              AI Eyewear Stylist
            </h2>
            <p className="text-[11px] text-neutral-500 mt-1">
              Grounded in live Royal Optical inventory
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStylistOpen(false)}
            aria-label="Close AI Stylist"
            className="p-1.5 text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] px-4 py-2.5 rounded-xl text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                    : 'bg-[#F4F2EE] dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200'
                }`}
              >
                {msg.text}
              </div>

              {msg.recommendations && msg.recommendations.length > 0 && (
                <div className="w-full mt-3 space-y-2.5">
                  {msg.recommendations.map(({ product, reason }) => {
                    const wished = wishlist.includes(product.id);
                    return (
                      <div
                        key={product.id}
                        className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#18181B]"
                      >
                        <div className="flex gap-3">
                          <img
                            src={product.primaryImage}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-20 h-15 object-cover rounded studio-backdrop shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => {
                                setStylistOpen(false);
                                navigate('product', { productId: product.id });
                              }}
                              className="text-xs font-semibold text-neutral-900 dark:text-white hover:underline text-left truncate block w-full"
                            >
                              {product.name}
                            </button>
                            <p className="text-[11px] font-mono-num text-[#8C6D46] dark:text-[#C8A97E]">
                              {formatINR(product.price)} · {product.frameShape}
                            </p>
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-snug">
                              {reason}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => addToCart(product)}
                            className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-[11px] font-medium rounded-md"
                          >
                            <ShoppingBag className="w-3 h-3" />
                            Add to Bag
                          </button>
                          {product.tryOnSupported && (
                            <button
                              type="button"
                              onClick={() => {
                                setStylistOpen(false);
                                navigate('try-on', { tryOnId: product.id });
                              }}
                              className="px-2.5 py-1.5 border border-neutral-300 dark:border-neutral-700 text-[11px] rounded-md inline-flex items-center gap-1"
                            >
                              <Camera className="w-3 h-3" />
                              Try On
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleWishlist(product.id)}
                            aria-label="Save to wishlist"
                            className="p-1.5 border border-neutral-300 dark:border-neutral-700 rounded-md"
                          >
                            <Heart className="w-3 h-3" fill={wished ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {msg.followUpQuestions && msg.followUpQuestions.length > 0 && msg.id === messages[messages.length - 1]?.id && (
                <div className="mt-3 flex flex-col gap-1.5 w-full">
                  {msg.followUpQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="text-left text-xs px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-[#8C6D46] dark:hover:border-[#C8A97E] transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="text-xs text-neutral-500 animate-pulse">
              Curating frames from the Royal Optical collection...
            </div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs border border-rose-200 dark:border-rose-900">
              {error}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe face shape, style, or budget..."
            className="flex-1 px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[#8C6D46]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="p-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded-lg disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
};
