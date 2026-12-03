import React, { useState } from 'react';
import { Bot, Send, X, Plus, Store, Loader2, RotateCcw } from 'lucide-react';
import type { CartItem, Product, VendorShop } from '../types/marketplace';
import { formatINR } from '../lib/geo';
import { safeParseJsonResponse } from '../lib/http';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  recommendedProductIds?: string[];
}

interface AiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  vendors: VendorShop[];
  cartItems?: CartItem[];
  neighborhood: string;
  onAddToCart: (product: Product) => void;
  onSelectVendor: (vendorId: string) => void;
}

const INITIAL_GREETING: ChatMessage = {
  role: 'assistant',
  content:
    'Hello! Ask me about fresh produce, daily groceries, bakery items, open neighbourhood shops, or how delivery and checkout work. I check live Mohalla Mart inventory before recommending anything.',
};

const STARTER_PROMPTS = [
  'What fresh vegetables or organic groceries are available nearby?',
  'Suggest pantry spices and staples under ₹400',
  'Which local shops are open right now and how does delivery work?',
];

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  isOpen,
  onClose,
  products,
  vendors,
  cartItems = [],
  neighborhood,
  onAddToCart,
  onSelectVendor,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_GREETING]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const cartQtyMap: Record<string, number> = {};
  for (const c of cartItems) {
    cartQtyMap[c.productId] = c.quantity;
  }

  const resetChat = () => {
    setMessages([INITIAL_GREETING]);
    setError(null);
    setInput('');
  };

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: 'user', content: clean },
    ];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          products,
          vendors,
          cartItems: cartItems.map((c) => ({
            name: c.name,
            quantity: c.quantity,
            vendorName: c.vendorName,
          })),
          neighborhood,
        }),
      });
      const parsed = await safeParseJsonResponse<{
        reply?: string;
        recommendedProductIds?: string[];
        error?: string;
      }>(res);
      if (!parsed.ok || !parsed.isJson || !parsed.data) {
        setError(
          parsed.errorMessage ||
            parsed.data?.error ||
            'AI Assistant could not respond.'
        );
        return;
      }
      setMessages([
        ...nextMessages,
        {
          role: 'assistant',
          content:
            parsed.data.reply || 'Here is what I found in nearby shops.',
          recommendedProductIds: parsed.data.recommendedProductIds || [],
        },
      ]);
    } catch {
      setError('Network error while contacting Mohalla Mart Assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex justify-end">
      <div className="w-full sm:max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-2xl">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0C831F] text-white flex items-center justify-center shrink-0">
              <Bot className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-slate-900 truncate">
                Neighbourhood Shopping Assistant
              </h2>
              <p className="text-xs text-slate-500 truncate tabular-nums">
                Grounded in {products.length} live items · {vendors.length} shops
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 1 && (
              <button
                type="button"
                onClick={resetChat}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                title="Start new chat"
                aria-label="Start new chat"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
              aria-label="Close assistant"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F7F9F8]">
          {messages.map((msg, idx) => {
            const matchedProducts = (msg.recommendedProductIds || [])
              .map((id) => products.find((p) => p.id === id))
              .filter((p): p is Product => Boolean(p));

            return (
              <div
                key={idx}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-2xs ${
                    msg.role === 'user'
                      ? 'bg-[#0C831F] text-white'
                      : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.content}
                </div>
                {matchedProducts.length > 0 && (
                  <div className="mt-2.5 w-full sm:w-[92%] space-y-2">
                    {matchedProducts.map((product) => {
                      const inBagQty = cartQtyMap[product.id] || 0;
                      const outOfStock =
                        product.stock <= 0 || !product.isAvailable;
                      return (
                        <div
                          key={product.id}
                          className="p-2.5 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-2 shadow-2xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {product.imageUrl && (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-lg object-cover border border-slate-100 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {product.name}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate tabular-nums">
                                {product.vendorName} ·{' '}
                                <span className="font-mono text-[#0C831F] font-bold">
                                  {formatINR(product.price)}
                                </span>
                                /{product.unit} ·{' '}
                                {outOfStock
                                  ? 'Out of stock'
                                  : `${product.stock} left`}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onSelectVendor(product.vendorId)}
                              className="w-10 h-10 flex items-center justify-center text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg cursor-pointer"
                              title="Visit shop"
                              aria-label={`Visit ${product.vendorName}`}
                            >
                              <Store className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={outOfStock || inBagQty >= product.stock}
                              onClick={() => onAddToCart(product)}
                              className="inline-flex items-center gap-1 px-3 min-h-[40px] text-xs font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-40"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              {inBagQty > 0 ? `In Bag (${inBagQty})` : 'ADD'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600 px-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0C831F]" />
              Checking neighbourhood inventory...
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 bg-white space-y-3 pb-safe">
          {messages.length <= 2 && (
            <div className="flex sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {STARTER_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="text-xs font-medium text-amber-950 bg-amber-50 border border-amber-200/80 hover:bg-amber-100 px-3 py-1.5 rounded-xl text-left transition-colors cursor-pointer whitespace-nowrap sm:whitespace-normal shrink-0"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about items, recipes, delivery, or shops..."
              className="flex-1 px-3.5 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="w-11 h-11 flex items-center justify-center text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer disabled:opacity-40 shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
