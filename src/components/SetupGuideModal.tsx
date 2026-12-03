import React from 'react';
import { X } from 'lucide-react';

interface SetupGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SetupGuideModal: React.FC<SetupGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col pb-safe">
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-300" />
        </div>
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Mohalla Mart — Setup, Deployment &amp; Role Testing Guide
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              End-to-end verification across Customer, Vendor, and Delivery Partner workspaces
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer shrink-0"
            aria-label="Close guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-6 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h3 className="font-display text-base font-bold text-slate-900">
              1. Environment &amp; API Keys
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
              <li>
                <span className="font-semibold text-slate-900">Firebase (Spark Free Plan)</span>: Configured via <span className="font-mono">firebase-applet-config.json</span> with Phone Number OTP &amp; Google Sign-In and Cloud Firestore (<span className="font-mono">firestore.rules</span>). Shop and product image URLs are stored directly in Firestore with no Firebase Storage or Blaze plan required.
              </li>
              <li>
                <span className="font-semibold text-slate-900">Gemini AI</span>: Uses server-side <span className="font-mono">GEMINI_API_KEY</span> via <span className="font-mono">/api/ai/*</span> routes (never exposed in browser code).
              </li>
              <li>
                <span className="font-semibold text-slate-900">Google Maps</span>: Uses <span className="font-mono">VITE_GOOGLE_MAPS_API_KEY</span> with <span className="font-mono">@vis.gl/react-google-maps</span> and server-side Geocoding proxy (<span className="font-mono">/api/maps/geocode</span>).
              </li>
              <li>
                <span className="font-semibold text-slate-900">Payments</span>: Sandbox checkout creates server-signed payment intents and verifies HMAC signatures via <span className="font-mono">/api/payments/verify</span>. No card numbers or CVVs are ever stored.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h3 className="font-display text-base font-bold text-slate-900">
              2. Testing All Three User Roles (Strict Role Isolation)
            </h3>
            <p className="text-xs text-slate-600">
              Each registered Phone Number or Google account is permanently bound to its chosen role (<span className="font-semibold">Customer</span>, <span className="font-semibold">Vendor</span>, or <span className="font-semibold">Delivery Partner</span>) and automatically redirected only to that role&apos;s dashboard. Sign out between accounts to test all three workflows.
            </p>
            <div className="space-y-3 text-xs sm:text-sm">
              <div className="p-3.5 rounded-xl bg-[#F7F9F8] border border-slate-200">
                <div className="font-bold text-[#0C831F]">Step A · Vendor Registration &amp; Catalog</div>
                <p className="mt-1">
                  Open <strong>Sign Up &rarr; Vendor</strong> and verify via Phone OTP or Google. Enter your shop profile (or click <strong>Seed Sample Shop &amp; Products</strong>), add products with an image URL or curated preset, and generate descriptions with Gemini AI.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F9F8] border border-slate-200">
                <div className="font-bold text-[#0C831F]">Step B · Delivery Partner Registration</div>
                <p className="mt-1">
                  Open <strong>Sign Up &rarr; Delivery Partner</strong> with a second phone number or Google account, choose your vehicle type, and ensure your status is toggled <strong>Online</strong> so local vendors can assign deliveries to you.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F9F8] border border-slate-200">
                <div className="font-bold text-[#0C831F]">Step C · Customer Registration, Order &amp; End-to-End Fulfillment</div>
                <p className="mt-1">
                  Register with a Customer phone number or Google account, browse nearby shops, add items to your cart, and complete Mohalla Pay checkout. Sign back in as the Vendor to accept, prepare, and dispatch the order to the Delivery Partner, then sign in as the Delivery Partner to confirm pickup and mark it delivered.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="font-display text-base font-bold text-slate-900">
              3. Production Build &amp; Deployment
            </h3>
            <div className="p-3.5 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs space-y-1">
              <div>npm run build</div>
              <div>NODE_ENV=production npm start</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
