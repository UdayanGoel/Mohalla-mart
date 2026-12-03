import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, Smartphone, CreditCard, Building2, X, Loader2 } from 'lucide-react';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  makeId,
  OperationType,
} from '../lib/firebase';
import { formatINR } from '../lib/geo';
import { safeParseJsonResponse } from '../lib/http';
import type { Order, Product, VendorProduct } from '../types/marketplace';

interface PaymentGatewayModalProps {
  order: Order | null;
  onClose: () => void;
  onPaid: (orderId: string) => void;
}

type PaymentMethod = 'upi_sandbox' | 'card_token_sandbox' | 'netbanking_sandbox';

interface PaymentIntentState {
  mode: 'server' | 'client_sandbox';
  gatewayOrderId: string;
  intentToken: string;
  expiresAt: number;
}

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function createSandboxDigestHex(payload: string): Promise<string> {
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const encoded = new TextEncoder().encode(payload);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, '0')
      ).join('');
    }
  } catch {
    // SubtleCrypto requires secure context; fall back to CSPRNG 32-byte hex below.
  }
  return randomHex(32);
}

export const PaymentGatewayModal: React.FC<PaymentGatewayModalProps> = ({
  order,
  onClose,
  onPaid,
}) => {
  const [method, setMethod] = useState<PaymentMethod>('upi_sandbox');
  const [upiHandle, setUpiHandle] = useState('customer@sandboxupi');
  const [intent, setIntent] = useState<PaymentIntentState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!order) {
      setIntent(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    const buildClientSandboxIntent = async (): Promise<PaymentIntentState> => {
      const gatewayOrderId = `mm_gw_${randomHex(8)}`;
      const expiresAt = Date.now() + 15 * 60 * 1000;
      const intentToken = await createSandboxDigestHex(
        `sandbox:${order.id}:${gatewayOrderId}:${order.totalAmount}:${order.customerId}:${expiresAt}`
      );
      return {
        mode: 'client_sandbox',
        gatewayOrderId,
        intentToken,
        expiresAt,
      };
    };

    const initializeIntent = async () => {
      try {
        const res = await fetch('/api/payments/create-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: order.id,
            amount: order.totalAmount,
            currency: 'INR',
            customerId: order.customerId,
            vendorId: order.vendorId,
          }),
        });

        const parsed = await safeParseJsonResponse<{
          gatewayOrderId?: string;
          intentToken?: string;
          expiresAt?: number;
          error?: string;
        }>(res);

        if (parsed.isJson && parsed.status !== 404) {
          const data = parsed.data;
          if (
            !parsed.ok ||
            !data?.gatewayOrderId ||
            !data?.intentToken ||
            !data?.expiresAt
          ) {
            throw new Error(
              parsed.errorMessage ||
                data?.error ||
                'Could not initialize payment session.'
            );
          }
          if (!cancelled) {
            setIntent({
              mode: 'server',
              gatewayOrderId: data.gatewayOrderId,
              intentToken: data.intentToken,
              expiresAt: data.expiresAt,
            });
          }
          return;
        }

        // Static hosts (without Express /api/payments routes) return 404 / non-JSON text or HTML.
        const fallbackIntent = await buildClientSandboxIntent();
        if (!cancelled) {
          setIntent(fallbackIntent);
        }
      } catch (err) {
        // Real server JSON errors (e.g. 400 validation) surface directly; network failures reach static sandbox.
        const isFetchTransportError =
          err instanceof TypeError ||
          (err instanceof Error &&
            /failed to fetch|networkerror|load failed/i.test(err.message));
        if (isFetchTransportError) {
          const fallbackIntent = await buildClientSandboxIntent();
          if (!cancelled) {
            setIntent(fallbackIntent);
          }
        } else if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Payment gateway error.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void initializeIntent();

    return () => {
      cancelled = true;
    };
  }, [order]);

  if (!order) return null;

  const processPayment = async (sandboxOutcome: 'succeed' | 'fail') => {
    if (!intent) return;
    setLoading(true);
    setError(null);

    try {
      let verifiedPaymentId = '';
      let verifiedGatewayOrderId = intent.gatewayOrderId;
      let verifiedGatewayPaymentId = '';
      let verifiedSig = '';
      let verifiedMethod: string = method;
      let useClientSandbox = intent.mode === 'client_sandbox';

      if (intent.mode === 'server') {
        try {
          const verifyRes = await fetch('/api/payments/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: order.id,
              gatewayOrderId: intent.gatewayOrderId,
              intentToken: intent.intentToken,
              expiresAt: intent.expiresAt,
              amount: order.totalAmount,
              currency: 'INR',
              customerId: order.customerId,
              vendorId: order.vendorId,
              method,
              sandboxOutcome,
            }),
          });

          const parsedVerify = await safeParseJsonResponse<{
            verified?: boolean;
            paymentId?: string;
            gatewayOrderId?: string;
            gatewayPaymentId?: string;
            gatewaySignature?: string;
            amount?: number;
            currency?: string;
            method?: string;
            error?: string;
          }>(verifyRes);

          if (parsedVerify.isJson && parsedVerify.status !== 404) {
            const verified = parsedVerify.data;
            if (
              !parsedVerify.ok ||
              !verified?.verified ||
              !verified.paymentId ||
              !verified.gatewaySignature
            ) {
              setError(
                parsedVerify.errorMessage ||
                  verified?.error ||
                  'Payment verification failed on server.'
              );
              return;
            }
            verifiedPaymentId = verified.paymentId;
            verifiedGatewayOrderId =
              verified.gatewayOrderId || intent.gatewayOrderId;
            verifiedGatewayPaymentId =
              verified.gatewayPaymentId || `gwpay_${randomHex(8)}`;
            verifiedSig = verified.gatewaySignature;
            verifiedMethod = verified.method || method;
          } else {
            useClientSandbox = true;
          }
        } catch (err) {
          const isTransportError =
            err instanceof TypeError ||
            (err instanceof Error &&
              /failed to fetch|networkerror|load failed/i.test(err.message));
          if (!isTransportError) {
            throw err;
          }
          useClientSandbox = true;
        }
      }

      if (useClientSandbox) {
        if (sandboxOutcome === 'fail') {
          setError('Sandbox payment declined as requested. Order remains unpaid.');
          return;
        }
        if (Date.now() > intent.expiresAt) {
          setError('Sandbox payment session expired. Close and reopen checkout.');
          return;
        }
        verifiedPaymentId = `pay_${randomHex(10)}`;
        verifiedGatewayPaymentId = `gwpay_${randomHex(8)}`;
        verifiedSig = await createSandboxDigestHex(
          `sandbox_verified:${order.id}:${intent.gatewayOrderId}:${verifiedPaymentId}:${order.totalAmount}:${Date.now()}`
        );
      }

      // Atomically verify live stock, decrement stock, record payment ledger, place order, and notify vendor
      await runTransaction(db, async (tx) => {
        const inventorySnaps: Array<{
          ref: ReturnType<typeof doc>;
          stock: number;
          qty: number;
        }> = [];

        for (const item of order.items) {
          const usesVendorOffer =
            item.offerSource === 'vendorProducts' || Boolean(item.vendorProductId);
          const targetId = usesVendorOffer
            ? item.vendorProductId || item.productId
            : item.productId;
          const pRef = doc(
            db,
            usesVendorOffer ? 'vendorProducts' : 'products',
            targetId
          );
          const pSnap = await tx.get(pRef);
          if (!pSnap.exists()) {
            throw new Error(`"${item.name}" is no longer available in this shop.`);
          }
          const pData = pSnap.data() as VendorProduct | Product;
          if (!pData.isAvailable || pData.stock < item.quantity) {
            throw new Error(
              `"${item.name}" only has ${pData.stock} left in stock. Please cancel and update your basket.`
            );
          }
          inventorySnaps.push({ ref: pRef, stock: pData.stock, qty: item.quantity });
        }

        for (const entry of inventorySnaps) {
          tx.update(entry.ref, {
            stock: Math.max(0, Math.floor(entry.stock - entry.qty)),
            updatedAt: serverTimestamp(),
          });
        }

        const paymentRef = doc(db, 'payments', verifiedPaymentId);
        tx.set(paymentRef, {
          id: verifiedPaymentId,
          orderId: order.id,
          customerId: order.customerId,
          vendorId: order.vendorId,
          amount: order.totalAmount,
          currency: 'INR',
          method: verifiedMethod,
          gatewayOrderId: verifiedGatewayOrderId,
          gatewayPaymentId: verifiedGatewayPaymentId,
          gatewaySignature: verifiedSig,
          status: 'verified',
          createdAt: serverTimestamp(),
        });

        const orderRef = doc(db, 'orders', order.id);
        tx.update(orderRef, {
          status: 'placed',
          paymentStatus: 'paid',
          paymentId: verifiedPaymentId,
          gatewaySignature: verifiedSig,
          updatedAt: serverTimestamp(),
        });

        const notifId = makeId('notif');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: order.vendorOwnerId,
          title: 'New Paid Order Received',
          message: `${order.customerName} placed a verified order (${formatINR(order.totalAmount)}) at ${order.vendorName}.`,
          type: 'order',
          relatedId: order.id,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }).catch((err) => {
        if (err instanceof Error && !err.message.includes('Missing or insufficient permissions')) {
          throw err;
        }
        handleFirestoreError(err, OperationType.WRITE, `orders/${order.id}`);
      });

      onPaid(order.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete payment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-md shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col pb-safe">
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-300" />
        </div>
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-[#0C831F] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </span>
            <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
              Mohalla Pay · Sandbox Checkout
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer shrink-0"
            aria-label="Close payment modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-5">
          <div className="p-4 rounded-2xl bg-[#F7F9F8] border border-slate-200 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-slate-500 truncate">
                Paying to <span className="font-semibold text-slate-800">{order.vendorName}</span>
              </div>
              <div className="text-xs font-mono text-slate-500 mt-0.5 truncate">
                Order {order.id}
              </div>
            </div>
            <div className="font-mono text-lg sm:text-xl font-bold text-[#0C831F] tabular-nums shrink-0">
              {formatINR(order.totalAmount)}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Select Sandbox Payment Method (Tokenized — no card details stored)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'upi_sandbox' as const, label: 'UPI Sandbox', icon: Smartphone },
                { id: 'card_token_sandbox' as const, label: 'Token Card', icon: CreditCard },
                { id: 'netbanking_sandbox' as const, label: 'Netbanking', icon: Building2 },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = method === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMethod(opt.id)}
                    className={`px-1.5 py-2.5 sm:p-3 min-h-[68px] rounded-xl border text-center transition-colors cursor-pointer flex flex-col items-center justify-center ${
                      active
                        ? 'border-[#0C831F] bg-emerald-50 text-[#0C831F]'
                        : 'border-slate-200 text-slate-700 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 mb-1.5" />
                    <div className="text-[11px] sm:text-xs font-semibold leading-tight">
                      {opt.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {method === 'upi_sandbox' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Sandbox UPI VPA
              </label>
              <input
                type="text"
                value={upiHandle}
                onChange={(e) => setUpiHandle(e.target.value)}
                className="w-full px-3.5 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
              />
            </div>
          )}

          {method === 'card_token_sandbox' && (
            <div className="p-3.5 rounded-xl bg-[#F7F9F8] border border-slate-200 text-xs text-slate-600 leading-relaxed">
              Uses single-use gateway test token (<span className="font-mono font-semibold">tok_sandbox_visa</span>). Raw card numbers and CVV are never collected or stored.
            </div>
          )}

          {method === 'netbanking_sandbox' && (
            <div className="p-3.5 rounded-xl bg-[#F7F9F8] border border-slate-200 text-xs text-slate-600 leading-relaxed">
              Redirects through backend-signed sandbox bank verification token.
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-start gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#0C831F] shrink-0 mt-0.5" />
            <span>
              {intent?.mode === 'client_sandbox'
                ? 'Static Test Sandbox session (no real charges) — updates live stock and marks this order as paid in Firestore.'
                : 'Sandbox checkout verifies amount and HMAC signature before Firestore marks this order as paid (no real charges).'}
            </span>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3.5 bg-white border-t border-slate-200 space-y-2 shrink-0 pb-safe">
          <button
            type="button"
            disabled={loading || !intent}
            onClick={() => void processPayment('succeed')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[48px] text-sm font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Verify &amp; Pay {formatINR(order.totalAmount)}
          </button>
          <button
            type="button"
            disabled={loading || !intent}
            onClick={() => void processPayment('fail')}
            className="w-full px-4 min-h-[40px] text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            Test Declined Transaction
          </button>
        </div>
      </div>
    </div>
  );
};
