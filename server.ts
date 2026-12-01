import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PAYMENT_SECRET =
  process.env.PAYMENT_GATEWAY_SECRET || crypto.randomBytes(32).toString('hex');

const VALID_ID_RE = /^[a-zA-Z0-9_\-]{1,128}$/;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callGeminiWithRetry<T>(
  fn: () => Promise<T>,
  retries = 1
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const lower = msg.toLowerCase();
      const isDailyQuota = lower.includes('perday') || lower.includes('exceeded your current quota');
      const isTransient =
        !isDailyQuota &&
        (msg.includes('429') ||
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('RESOURCE_EXHAUSTED'));
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 300 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

async function generateWithModelFallback(
  ai: GoogleGenAI,
  buildRequest: (model: string, includeThinking: boolean) => Parameters<GoogleGenAI['models']['generateContent']>[0]
) {
  try {
    return await callGeminiWithRetry(
      () => ai.models.generateContent(buildRequest('gemini-4-hydrogen', true)),
      1
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    const shouldFallback =
      msg.includes('503') ||
      msg.includes('UNAVAILABLE') ||
      msg.includes('high demand') ||
      msg.includes('429') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      lower.includes('quota');
    if (!shouldFallback) {
      throw err;
    }
    return await callGeminiWithRetry(
      () => ai.models.generateContent(buildRequest('gemini-3.1-flash-lite', false)),
      1
    );
  }
}

function sendGeminiError(res: Response, error: unknown, fallbackMessage: string) {
  const fullError = error instanceof Error ? error.message : fallbackMessage;
  let raw = fullError;
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; status?: string; code?: number } };
    if (parsed?.error?.message) {
      raw = parsed.error.message;
    }
  } catch {
    // plain text error
  }
  const combined = `${fullError}\n${raw}`;
  const combinedLower = combined.toLowerCase();
  if (combined.includes('API_KEY_INVALID') || combined.includes('PERMISSION_DENIED')) {
    res.status(403).json({
      error:
        'Gemini API access failed. Please verify your GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (
    combined.includes('RESOURCE_EXHAUSTED') ||
    combined.includes('429') ||
    combinedLower.includes('quota')
  ) {
    res.status(429).json({
      error: 'Gemini AI rate limit reached. Please wait a moment and try again.',
    });
    return;
  }
  if (
    combined.includes('UNAVAILABLE') ||
    combined.includes('503') ||
    combinedLower.includes('high demand')
  ) {
    res.status(503).json({
      error: 'Gemini AI is temporarily experiencing high demand. Please try again in a moment.',
    });
    return;
  }
  res.status(502).json({ error: raw || fallbackMessage });
}

function signHmac(payload: string): string {
  return crypto.createHmac('sha256', PAYMENT_SECRET).update(payload).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function parseJsonSafely<T>(rawText: string | undefined): T {
  const trimmed = (rawText || '{}').trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(unfenced || '{}') as T;
  } catch {
    return {} as T;
  }
}

interface CatalogProductInput {
  id: string;
  name: string;
  category: string;
  price: number;
  unit: string;
  stock: number;
  isAvailable?: boolean;
  vendorId: string;
  vendorName: string;
  description?: string;
}

interface CatalogVendorInput {
  id: string;
  shopName: string;
  category: string;
  neighborhood: string;
  address?: string;
  isOpen: boolean;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'mohalla-mart-api' });
  });

  app.get('/api/maps/config', (_req: Request, res: Response) => {
    const apiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
    res.json({ apiKey });
  });

  // --- 1. Gemini Customer Shopping Assistant Chatbot ---
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { messages, products, vendors, neighborhood, cartItems } = req.body as {
      messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
      products?: CatalogProductInput[];
      vendors?: CatalogVendorInput[];
      neighborhood?: string;
      cartItems?: Array<{ name?: string; quantity?: number; vendorName?: string }>;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Conversation messages are required.' });
      return;
    }

    const safeProducts = (Array.isArray(products) ? products : []).slice(0, 60).map((p) => ({
      id: String(p.id).slice(0, 128),
      name: String(p.name).slice(0, 120),
      category: String(p.category).slice(0, 60),
      price: Number(p.price),
      unit: String(p.unit).slice(0, 30),
      stock: Number(p.stock),
      isAvailable: p.isAvailable !== false,
      vendorName: String(p.vendorName).slice(0, 100),
      description: String(p.description || '').slice(0, 200),
    }));

    const availableProductIds = new Set(
      safeProducts
        .filter((p) => p.isAvailable && p.stock > 0)
        .map((p) => p.id)
    );

    const safeVendors = (Array.isArray(vendors) ? vendors : []).slice(0, 30).map((v) => ({
      id: String(v.id).slice(0, 128),
      shopName: String(v.shopName).slice(0, 100),
      category: String(v.category).slice(0, 60),
      neighborhood: String(v.neighborhood).slice(0, 100),
      address: String(v.address || '').slice(0, 150),
      isOpen: Boolean(v.isOpen),
    }));

    const safeCart = (Array.isArray(cartItems) ? cartItems : []).slice(0, 20).map((c) => ({
      name: String(c.name || '').slice(0, 80),
      quantity: Number(c.quantity || 1),
      vendorName: String(c.vendorName || '').slice(0, 80),
    }));

    const systemInstruction = `You are the Mohalla Mart Neighbourhood Shopping Assistant ("Your Neighbourhood, Your Marketplace").
Customer neighborhood context: ${neighborhood ? String(neighborhood).slice(0, 100) : 'Local Neighbourhood'}.
Marketplace facts:
- Mohalla Mart connects local neighbourhood shops, customers, and dedicated delivery partners on one platform.
- Standard local delivery fee is ₹25 per shop order.
- Payments are verified securely via UPI, card token, or netbanking before the vendor dispatches a local delivery partner.
Customer current shopping basket: ${JSON.stringify(safeCart)}
Available local shops right now:
${JSON.stringify(safeVendors)}

Available marketplace products right now:
${JSON.stringify(safeProducts)}

Rules:
1. Only recommend products and shops that exist in the provided live marketplace inventory above. Never invent products, prices, or shops.
2. Mention exact prices (in INR ₹) and shop names so the customer knows where to buy.
3. Only include product IDs in recommendedProductIds if isAvailable is true and stock > 0. If a requested item is paused or out of stock, explain that clearly and suggest an in-stock alternative if one exists.
4. Answer general marketplace questions (delivery, checkout, shops, categories) accurately using the facts above.
5. Keep responses warm, concise, and practical (under 140 words).`;

    const lastUserMessage = String(messages[messages.length - 1]?.content || '')
      .trim()
      .slice(0, 1000);
    if (!lastUserMessage) {
      res.status(400).json({ error: 'Message content cannot be empty.' });
      return;
    }
    const historyContext = messages
      .slice(-6, -1)
      .map((m) => `${m.role === 'user' ? 'Customer' : 'Assistant'}: ${String(m.content).slice(0, 500)}`)
      .join('\n');

    try {
      const response = await generateWithModelFallback(ai, (model, includeThinking) => ({
        model,
        contents: historyContext
          ? `Recent conversation:\n${historyContext}\n\nCustomer: ${lastUserMessage}`
          : lastUserMessage,
        config: {
          systemInstruction,
          ...(includeThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Helpful conversational answer grounded strictly in live catalog.',
              },
              recommendedProductIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 4 matching in-stock product IDs from the live inventory.',
              },
            },
            required: ['reply', 'recommendedProductIds'],
          },
        },
      }));

      const parsed = parseJsonSafely<{
        reply?: string;
        recommendedProductIds?: string[];
      }>(response.text);

      const verifiedIds = Array.isArray(parsed.recommendedProductIds)
        ? Array.from(
            new Set(
              parsed.recommendedProductIds.filter((id) =>
                availableProductIds.has(String(id))
              )
            )
          ).slice(0, 4)
        : [];

      res.json({
        reply: parsed.reply || 'Here are the closest matches from your neighbourhood shops.',
        recommendedProductIds: verifiedIds,
      });
    } catch (error) {
      console.error('Gemini chat error:', error);
      sendGeminiError(res, error, 'Unable to reach Gemini AI service.');
    }
  });

  // --- 2. Gemini Vendor Product Description Generator ---
  app.post('/api/ai/describe-product', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { productName, category, features, keywords, unit, price, shopName } =
      req.body as {
        productName?: string;
        category?: string;
        features?: string;
        keywords?: string;
        unit?: string;
        price?: number;
        shopName?: string;
      };

    if (!productName || typeof productName !== 'string' || productName.trim().length < 2) {
      res.status(400).json({ error: 'Product name is required.' });
      return;
    }

    const featureNotes = String(features || keywords || '').trim().slice(0, 300);

    try {
      const response = await generateWithModelFallback(ai, (model, includeThinking) => ({
        model,
        contents: `Write an attractive, honest, customer-friendly product description for a local Mohalla Mart shop listing.
Product Name: ${productName.trim().slice(0, 120)}
Category: ${String(category || 'Grocery').slice(0, 60)}
Key Features / Highlights: ${featureNotes || 'Fresh neighbourhood quality, carefully packed'}
Pack / Unit: ${String(unit || 'unit').slice(0, 30)}
Price: ₹${Number(price || 0)}${shopName ? `\nStorefront: ${String(shopName).slice(0, 100)}` : ''}
Incorporate the product name, category, and key features naturally in 2-3 clear, appetizing sentences without emojis or exaggerated claims.`,
        config: includeThinking
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : undefined,
      }));

      res.json({
        description: (response.text || '').trim().slice(0, 1400),
      });
    } catch (error) {
      console.error('Gemini describe-product error:', error);
      sendGeminiError(res, error, 'Failed to generate product description.');
    }
  });

  // --- 3. Gemini Natural Language Product Search ---
  app.post('/api/ai/search', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { query, products } = req.body as {
      query?: string;
      products?: CatalogProductInput[];
    };

    if (!query || typeof query !== 'string' || query.trim().length < 2) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }

    const catalog = (Array.isArray(products) ? products : [])
      .filter((p) => p.isAvailable !== false)
      .slice(0, 80)
      .map((p) => ({
        id: String(p.id),
        name: String(p.name),
        category: String(p.category),
        price: Number(p.price),
        unit: String(p.unit),
        stock: Number(p.stock),
        vendorName: String(p.vendorName),
        description: String(p.description || '').slice(0, 160),
      }));
    const validIds = new Set(catalog.map((p) => p.id));

    try {
      const response = await generateWithModelFallback(ai, (model, includeThinking) => ({
        model,
        contents: `User natural language search: "${query.trim().slice(0, 300)}"
Live product catalog:
${JSON.stringify(catalog)}

Return matching product IDs ranked by relevance and a brief 1-sentence summary of what was matched.`,
        config: {
          ...(includeThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matchedProductIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              summary: { type: Type.STRING },
            },
            required: ['matchedProductIds', 'summary'],
          },
        },
      }));

      const parsed = parseJsonSafely<{
        matchedProductIds?: string[];
        summary?: string;
      }>(response.text);

      res.json({
        matchedProductIds: Array.isArray(parsed.matchedProductIds)
          ? parsed.matchedProductIds.filter((id) => validIds.has(String(id)))
          : [],
        summary: parsed.summary || 'Filtered marketplace catalog.',
      });
    } catch (error) {
      console.error('Gemini natural search error:', error);
      sendGeminiError(res, error, 'Smart search failed.');
    }
  });

  // --- 4. Gemini Personalized Product Recommendations ---
  app.post('/api/ai/recommendations', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const {
      interests,
      selectedCategory,
      searchQuery,
      cartNames,
      recentOrders,
      products,
    } = req.body as {
      interests?: string | string[];
      selectedCategory?: string;
      searchQuery?: string;
      cartNames?: string[];
      recentOrders?: string[];
      products?: CatalogProductInput[];
    };

    const catalog = (Array.isArray(products) ? products : [])
      .filter((p) => p.isAvailable !== false && Number(p.stock) > 0)
      .slice(0, 60)
      .map((p) => ({
        id: String(p.id),
        name: String(p.name),
        category: String(p.category),
        price: Number(p.price),
        unit: String(p.unit),
        vendorName: String(p.vendorName),
        description: String(p.description || '').slice(0, 120),
      }));
    const validIds = new Set(catalog.map((p) => p.id));

    if (catalog.length === 0) {
      res.json({ productIds: [], reason: 'No products currently in stock.' });
      return;
    }

    const interestSummary = Array.isArray(interests)
      ? interests.map((x) => String(x).slice(0, 80)).join(', ')
      : String(interests || '').slice(0, 200);

    try {
      const response = await generateWithModelFallback(ai, (model, includeThinking) => ({
        model,
        contents: `Customer stated interests: ${interestSummary || 'Fresh daily neighbourhood essentials'}
Active category filter: ${String(selectedCategory || 'All').slice(0, 60)}
Recent search query: ${String(searchQuery || '').slice(0, 120)}
Customer cart items: ${JSON.stringify((cartNames || []).slice(0, 15))}
Past ordered items: ${JSON.stringify((recentOrders || []).slice(0, 15))}
In-stock marketplace catalog: ${JSON.stringify(catalog)}
Select up to 4 relevant or complementary in-stock product IDs from the catalog above that best match the customer's interests and basket, and provide a concise 1-sentence reason.`,
        config: {
          ...(includeThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              productIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              reason: { type: Type.STRING },
            },
            required: ['productIds', 'reason'],
          },
        },
      }));

      const parsed = parseJsonSafely<{
        productIds?: string[];
        reason?: string;
      }>(response.text);

      const verifiedIds = Array.isArray(parsed.productIds)
        ? Array.from(
            new Set(parsed.productIds.filter((id) => validIds.has(String(id))))
          ).slice(0, 4)
        : [];

      res.json({
        productIds: verifiedIds,
        reason: parsed.reason || 'Fresh neighbourhood essentials matched to your interests.',
      });
    } catch (error) {
      console.error('Gemini recommendations error:', error);
      sendGeminiError(res, error, 'Unable to fetch recommendations.');
    }
  });

  // --- 5. Secure Sandbox Payment Gateway (Intent + Server-Side Verification) ---
  app.post('/api/payments/create-intent', (req: Request, res: Response) => {
    const { orderId, amount, currency, customerId, vendorId } = req.body as {
      orderId?: string;
      amount?: number;
      currency?: string;
      customerId?: string;
      vendorId?: string;
    };

    if (
      !orderId ||
      !VALID_ID_RE.test(orderId) ||
      !customerId ||
      !VALID_ID_RE.test(customerId) ||
      !vendorId ||
      !VALID_ID_RE.test(vendorId) ||
      typeof amount !== 'number' ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 1000000
    ) {
      res.status(400).json({ error: 'Invalid payment intent parameters.' });
      return;
    }

    const normalizedAmount = Math.round(amount * 100) / 100;
    const normalizedCurrency = String(currency || 'INR').slice(0, 10).toUpperCase();
    const gatewayOrderId = `mm_gw_${crypto.randomBytes(8).toString('hex')}`;
    const expiresAt = Date.now() + 15 * 60 * 1000;
    const intentToken = signHmac(
      `${orderId}|${gatewayOrderId}|${normalizedAmount}|${normalizedCurrency}|${customerId}|${vendorId}|${expiresAt}`
    );

    res.json({
      gatewayOrderId,
      intentToken,
      expiresAt,
      amount: normalizedAmount,
      currency: normalizedCurrency,
      mode: 'sandbox',
    });
  });

  app.post('/api/payments/verify', (req: Request, res: Response) => {
    const {
      orderId,
      gatewayOrderId,
      intentToken,
      expiresAt,
      amount,
      currency,
      customerId,
      vendorId,
      method,
      sandboxOutcome,
    } = req.body as {
      orderId?: string;
      gatewayOrderId?: string;
      intentToken?: string;
      expiresAt?: number;
      amount?: number;
      currency?: string;
      customerId?: string;
      vendorId?: string;
      method?: string;
      sandboxOutcome?: 'succeed' | 'fail';
    };

    if (
      !orderId ||
      !VALID_ID_RE.test(orderId) ||
      !gatewayOrderId ||
      !VALID_ID_RE.test(gatewayOrderId) ||
      !intentToken ||
      typeof intentToken !== 'string' ||
      !/^[0-9a-f]{64}$/i.test(intentToken) ||
      !customerId ||
      !VALID_ID_RE.test(customerId) ||
      !vendorId ||
      !VALID_ID_RE.test(vendorId) ||
      typeof amount !== 'number' ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 1000000 ||
      typeof expiresAt !== 'number' ||
      !Number.isFinite(expiresAt)
    ) {
      res.status(400).json({ error: 'Incomplete payment verification payload.' });
      return;
    }

    if (Date.now() > expiresAt) {
      res.status(400).json({ error: 'Payment session expired. Please initiate payment again.' });
      return;
    }

    const normalizedAmount = Math.round(amount * 100) / 100;
    const normalizedCurrency = String(currency || 'INR').slice(0, 10).toUpperCase();
    const expectedIntent = signHmac(
      `${orderId}|${gatewayOrderId}|${normalizedAmount}|${normalizedCurrency}|${customerId}|${vendorId}|${expiresAt}`
    );

    if (!safeEqualHex(intentToken, expectedIntent)) {
      res.status(403).json({ error: 'Payment signature mismatch. Verification rejected.' });
      return;
    }

    if (sandboxOutcome === 'fail') {
      res.status(402).json({
        verified: false,
        error: 'Sandbox payment declined as requested. Order remains unpaid.',
      });
      return;
    }

    const allowedMethods = ['upi_sandbox', 'card_token_sandbox', 'netbanking_sandbox'];
    const safeMethod = allowedMethods.includes(String(method))
      ? String(method)
      : 'upi_sandbox';

    const paymentId = `pay_${crypto.randomBytes(10).toString('hex')}`;
    const gatewayPaymentId = `gwpay_${crypto.randomBytes(8).toString('hex')}`;
    const gatewaySignature = signHmac(
      `${orderId}|${gatewayOrderId}|${gatewayPaymentId}|${normalizedAmount}|${customerId}`
    );

    res.json({
      verified: true,
      paymentId,
      gatewayOrderId,
      gatewayPaymentId,
      gatewaySignature,
      amount: normalizedAmount,
      currency: normalizedCurrency,
      method: safeMethod,
      verifiedAt: new Date().toISOString(),
    });
  });

  // --- 6. Server-side Geocoding Proxy (Google Geocoding with Nominatim fallback if Cloud Billing is disabled) ---
  app.get('/api/maps/geocode', async (req: Request, res: Response) => {
    const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
    const address = typeof req.query.address === 'string' ? req.query.address.trim().slice(0, 250) : '';
    const latlng = typeof req.query.latlng === 'string' ? req.query.latlng.trim() : '';
    const hasValidLatLng = /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(latlng);

    if (!address && !hasValidLatLng) {
      res.status(400).json({ error: 'Provide a valid address or latlng query parameter.' });
      return;
    }

    const extractShortArea = (formatted: string, fallback = ''): string => {
      const parts = formatted
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0) return parts[0].slice(0, 100);
      return fallback.slice(0, 100);
    };

    // 1. Try Google Maps Platform Geocoding API first when key is configured
    if (mapsKey) {
      const params = new URLSearchParams({ key: mapsKey });
      if (address) {
        params.set('address', address);
      } else {
        params.set('latlng', latlng);
      }

      try {
        const response = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`
        );
        if (response.status === 429) {
          res.status(429).json({ error: { status: 'RESOURCE_EXHAUSTED' } });
          return;
        }
        const data = (await response.json()) as {
          status?: string;
          results?: Array<{
            formatted_address?: string;
            geometry?: { location?: { lat: number; lng: number } };
            address_components?: Array<{ long_name: string; types: string[] }>;
          }>;
          error_message?: string;
        };

        if (data.status === 'OVER_QUERY_LIMIT') {
          res.status(429).json({ error: { status: 'RESOURCE_EXHAUSTED' } });
          return;
        }

        if (data.status === 'OK' && data.results && data.results.length > 0) {
          const top = data.results[0];
          const neighborhoodComp = top.address_components?.find(
            (c) =>
              c.types.includes('neighborhood') ||
              c.types.includes('sublocality_level_1') ||
              c.types.includes('sublocality_level_2') ||
              c.types.includes('sublocality') ||
              c.types.includes('locality')
          );
          const formattedAddress = top.formatted_address || address;
          res.json({
            formattedAddress,
            neighborhood:
              neighborhoodComp?.long_name ||
              extractShortArea(formattedAddress, address),
            lat: top.geometry?.location?.lat,
            lng: top.geometry?.location?.lng,
          });
          return;
        }
      } catch (error) {
        console.warn('Google Geocoding lookup failed, attempting fallback:', error);
      }
    }

    // 2. Resilient OpenStreetMap Nominatim fallback (when Cloud Billing is not enabled on demo key)
    try {
      const headers = {
        'User-Agent': 'MohallaMartApp/1.0 (https://mohallamart.local)',
        Accept: 'application/json',
      };

      if (address) {
        const nomParams = new URLSearchParams({
          q: address,
          format: 'jsonv2',
          addressdetails: '1',
          limit: '1',
        });
        const nomRes = await fetch(
          `https://nominatim.openstreetmap.org/search?${nomParams.toString()}`,
          { headers }
        );
        if (nomRes.ok) {
          const results = (await nomRes.json()) as Array<{
            lat?: string;
            lon?: string;
            display_name?: string;
            name?: string;
            address?: Record<string, string>;
          }>;
          if (Array.isArray(results) && results.length > 0) {
            const top = results[0];
            const parsedLat = Number(top.lat);
            const parsedLng = Number(top.lon);
            if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
              const addrObj = top.address || {};
              const area =
                addrObj.neighbourhood ||
                addrObj.suburb ||
                addrObj.quarter ||
                addrObj.city_district ||
                addrObj.town ||
                addrObj.village ||
                addrObj.city ||
                top.name ||
                extractShortArea(top.display_name || address, address);
              const formatted = top.display_name || address;
              res.json({
                formattedAddress: formatted,
                neighborhood: String(area).slice(0, 100),
                lat: Number(parsedLat.toFixed(6)),
                lng: Number(parsedLng.toFixed(6)),
              });
              return;
            }
          }
        }
      } else if (hasValidLatLng) {
        const [latStr, lngStr] = latlng.split(',');
        const nomParams = new URLSearchParams({
          lat: latStr,
          lon: lngStr,
          format: 'jsonv2',
          addressdetails: '1',
        });
        const nomRes = await fetch(
          `https://nominatim.openstreetmap.org/reverse?${nomParams.toString()}`,
          { headers }
        );
        if (nomRes.ok) {
          const top = (await nomRes.json()) as {
            display_name?: string;
            name?: string;
            address?: Record<string, string>;
          };
          const addrObj = top.address || {};
          const area =
            addrObj.neighbourhood ||
            addrObj.suburb ||
            addrObj.quarter ||
            addrObj.city_district ||
            addrObj.town ||
            addrObj.village ||
            addrObj.city ||
            top.name ||
            extractShortArea(top.display_name || '', 'Current Location');
          res.json({
            formattedAddress: top.display_name || `GPS (${latStr}, ${lngStr})`,
            neighborhood: String(area).slice(0, 100),
            lat: Number(latStr),
            lng: Number(lngStr),
          });
          return;
        }
      }

      res.status(404).json({
        error: 'Could not find that address. Try adding a city or locality name.',
      });
    } catch (error) {
      console.error('Geocode fallback error:', error);
      res.status(502).json({ error: 'Unable to reach geocoding service.' });
    }
  });

  // Return JSON 404 for unknown API endpoints instead of falling through to SPA HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // --- Vite Dev Middleware / Production Static Assets ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mohalla Mart server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start Mohalla Mart server:', err);
  process.exit(1);
});
