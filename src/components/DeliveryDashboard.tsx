import React, { useMemo, useState } from 'react';
import {
  Truck,
  MapPin,
  Store,
  CheckCircle2,
  PackageCheck,
  Navigation,
  Phone,
  Package,
  Search,
  AlertCircle,
  ShieldAlert,
  Save,
  IndianRupee,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { type User } from 'firebase/auth';
import { db, makeId } from '../lib/firebase';
import { formatDateTime, formatINR } from '../lib/geo';
import type {
  Delivery,
  DeliveryStatus,
  Order,
  UserProfile,
} from '../types/marketplace';
import { DeliveryRouteMap } from './MapsView';

interface DeliveryDashboardProps {
  firebaseUser: User;
  profile: UserProfile;
  deliveries: Delivery[];
  assignedOrders: Order[];
}

const DELIVERY_STEPS: Array<{ key: DeliveryStatus; label: string }> = [
  { key: 'assigned', label: 'Assigned' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'picked_up', label: 'Picked Up' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export const DeliveryDashboard: React.FC<DeliveryDashboardProps> = ({
  firebaseUser,
  profile,
  deliveries,
  assignedOrders,
}) => {
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'assigned' | 'pickup' | 'transit'
  >('all');
  const [historySearch, setHistorySearch] = useState('');
  const [notesDraftMap, setNotesDraftMap] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [routeMapOpenMap, setRouteMapOpenMap] = useState<Record<string, boolean>>({});

  const orderMap = useMemo(() => {
    const map: Record<string, Order> = {};
    for (const o of assignedOrders) {
      map[o.id] = o;
    }
    return map;
  }, [assignedOrders]);

  const activeDeliveries = useMemo(
    () => deliveries.filter((d) => d.status !== 'delivered'),
    [deliveries]
  );

  const filteredActiveDeliveries = useMemo(() => {
    if (statusFilter === 'all') return activeDeliveries;
    if (statusFilter === 'assigned') {
      return activeDeliveries.filter((d) => d.status === 'assigned');
    }
    if (statusFilter === 'pickup') {
      return activeDeliveries.filter(
        (d) => d.status === 'accepted' || d.status === 'picked_up'
      );
    }
    return activeDeliveries.filter((d) => d.status === 'out_for_delivery');
  }, [activeDeliveries, statusFilter]);

  const completedDeliveries = useMemo(
    () => deliveries.filter((d) => d.status === 'delivered'),
    [deliveries]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return completedDeliveries;
    return completedDeliveries.filter(
      (d) =>
        d.orderId.toLowerCase().includes(q) ||
        d.vendorName.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.customerAddress.toLowerCase().includes(q) ||
        (d.notes || '').toLowerCase().includes(q)
    );
  }, [completedDeliveries, historySearch]);

  const totalEarnings = useMemo(
    () => completedDeliveries.reduce((sum, d) => sum + d.payoutAmount, 0),
    [completedDeliveries]
  );

  const toggleAvailability = async () => {
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        isAvailableForDelivery: !profile.isAvailableForDelivery,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Delivery availability update failed:', err);
      setErrorMsg('Unable to update your online availability.');
    }
  };

  const handleSaveNote = async (delivery: Delivery) => {
    const noteText = (notesDraftMap[delivery.id] ?? delivery.notes ?? '')
      .trim()
      .slice(0, 300);
    setSavingNoteId(delivery.id);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'deliveries', delivery.id), {
        notes: noteText,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Save delivery note failed:', err);
      setErrorMsg('Unable to save delivery note.');
    } finally {
      setSavingNoteId(null);
    }
  };

  const advanceStatus = async (
    delivery: Delivery,
    nextStatus: DeliveryStatus
  ) => {
    setUpdatingId(delivery.id);
    setErrorMsg(null);
    try {
      const batch = writeBatch(db);
      const draftNote = notesDraftMap[delivery.id];
      const deliveryPatch: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (typeof draftNote === 'string') {
        deliveryPatch.notes = draftNote.trim().slice(0, 300);
      }
      batch.update(doc(db, 'deliveries', delivery.id), deliveryPatch);

      if (nextStatus === 'out_for_delivery' || nextStatus === 'delivered') {
        batch.update(doc(db, 'orders', delivery.orderId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }

      const custNotifId = makeId('notif');
      batch.set(doc(db, 'notifications', custNotifId), {
        id: custNotifId,
        userId: delivery.customerId,
        title:
          nextStatus === 'delivered'
            ? 'Order Delivered'
            : 'Delivery Status Updated',
        message:
          nextStatus === 'delivered'
            ? `Your order from ${delivery.vendorName} has been delivered!`
            : `Your delivery from ${delivery.vendorName} is now ${nextStatus.replace(/_/g, ' ')}.`,
        type: 'delivery',
        relatedId: delivery.orderId,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      if (
        nextStatus === 'accepted' ||
        nextStatus === 'picked_up' ||
        nextStatus === 'delivered'
      ) {
        const vendorNotifId = makeId('notif');
        batch.set(doc(db, 'notifications', vendorNotifId), {
          id: vendorNotifId,
          userId: delivery.vendorOwnerId,
          title:
            nextStatus === 'delivered'
              ? 'Order Completed by Rider'
              : nextStatus === 'picked_up'
                ? 'Order Picked Up'
                : 'Delivery Task Accepted',
          message: `${profile.displayName} marked order ${delivery.orderId} as ${nextStatus.replace(/_/g, ' ')}.`,
          type: 'delivery',
          relatedId: delivery.orderId,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } catch (err) {
      console.error('Advance delivery status failed:', err);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to update delivery status.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // Defense-in-depth authorization guard
  if (profile.role !== 'delivery') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-red-600 mx-auto" />
        <h1 className="font-display text-xl font-bold text-slate-900">
          Authorized Delivery Partners Only
        </h1>
        <p className="text-sm text-slate-600">
          Your account is registered as a {profile.role}. Only authorized delivery partners can access assigned deliveries.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-6">
      {/* Rider Workspace Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0C831F] flex items-center justify-center shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#0C831F]">
                  Delivery Partner Workspace
                </span>
                {profile.vehicleType && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600">{profile.vehicleType}</span>
                  </>
                )}
                {profile.neighborhood && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600 truncate">
                      {profile.neighborhood}
                    </span>
                  </>
                )}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 truncate">
                {profile.displayName}
              </h1>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => void toggleAvailability()}
              className={`w-full sm:w-auto px-4 min-h-[46px] sm:min-h-[42px] text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                profile.isAvailableForDelivery
                  ? 'bg-[#0C831F] border-[#0C831F] text-white hover:bg-emerald-800'
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {profile.isAvailableForDelivery
                ? 'Online · Accepting Deliveries'
                : 'Offline · Tap to Go Online'}
            </button>

            <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-[#F7F9F8] border border-slate-200 rounded-xl w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setTab('active')}
                className={`px-3.5 min-h-[40px] sm:min-h-[36px] text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                  tab === 'active'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active ({activeDeliveries.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`px-3.5 min-h-[40px] sm:min-h-[36px] text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                  tab === 'history'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                History ({completedDeliveries.length})
              </button>
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 flex items-center justify-between gap-3 text-xs text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="underline font-medium cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Strip (compact 2+1 layout on phones so active jobs fit cleanly) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
        <div className="p-3.5 sm:p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500">
              Assigned Orders
            </span>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="font-mono text-xl sm:text-2xl font-bold text-slate-900 mt-1.5 sm:mt-2 tabular-nums">
            {activeDeliveries.length}
          </div>
        </div>

        <div className="p-3.5 sm:p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500">
              Completed
            </span>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-[#0C831F] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="font-mono text-xl sm:text-2xl font-bold text-slate-900 mt-1.5 sm:mt-2 tabular-nums">
            {completedDeliveries.length}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 p-3.5 sm:p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs flex sm:block items-center justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500">
              Total Payout Earnings
            </span>
            <span className="hidden sm:flex w-8 h-8 rounded-lg bg-emerald-50 text-[#0C831F] items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono text-xl sm:text-2xl font-bold text-[#0C831F] sm:mt-2 tabular-nums">
            {formatINR(totalEarnings)}
          </div>
        </div>
      </div>

      {tab === 'active' ? (
        activeDeliveries.length === 0 ? (
          <div className="p-10 rounded-2xl border border-slate-200 bg-white text-center space-y-2 shadow-2xs">
            <Truck className="w-8 h-8 text-[#0C831F] mx-auto" />
            <h2 className="text-base font-bold text-slate-900">
              No active deliveries assigned
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Ensure your status is Online. When a local vendor dispatches an order to you, pickup locations, order items, and customer addresses appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Active Status Filter */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {[
                { key: 'all', label: `All Active (${activeDeliveries.length})` },
                {
                  key: 'assigned',
                  label: `New Assigned (${
                    activeDeliveries.filter((d) => d.status === 'assigned').length
                  })`,
                },
                {
                  key: 'pickup',
                  label: `Pickup Stage (${
                    activeDeliveries.filter(
                      (d) => d.status === 'accepted' || d.status === 'picked_up'
                    ).length
                  })`,
                },
                {
                  key: 'transit',
                  label: `Out for Delivery (${
                    activeDeliveries.filter(
                      (d) => d.status === 'out_for_delivery'
                    ).length
                  })`,
                },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    setStatusFilter(
                      item.key as 'all' | 'assigned' | 'pickup' | 'transit'
                    )
                  }
                  className={`px-3.5 min-h-[38px] text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    statusFilter === item.key
                      ? 'bg-[#0C831F] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {filteredActiveDeliveries.length === 0 ? (
              <div className="p-8 rounded-2xl border border-slate-200 bg-white text-center text-sm text-slate-500">
                No deliveries in this stage right now.
              </div>
            ) : (
              filteredActiveDeliveries.map((d) => {
                const linkedOrder = orderMap[d.orderId];
                const stepIdx = DELIVERY_STEPS.findIndex(
                  (s) => s.key === d.status
                );
                const noteValue =
                  notesDraftMap[d.id] !== undefined
                    ? notesDraftMap[d.id]
                    : d.notes || '';

                return (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-5 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                          <span className="font-mono text-slate-700">{d.id}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">Order {d.orderId}</span>
                          {d.createdAt ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Assigned {formatDateTime(d.createdAt)}</span>
                            </>
                          ) : null}
                        </div>
                        <h3 className="font-display text-lg font-bold text-slate-900 mt-1">
                          Pickup at {d.vendorName}
                        </h3>
                        <div className="text-xs text-[#0C831F] font-semibold capitalize mt-0.5">
                          Current Status: {d.status.replace(/_/g, ' ')}
                        </div>
                      </div>
                      <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-right shrink-0">
                        <div className="text-[11px] font-medium text-emerald-800">
                          Delivery Payout
                        </div>
                        <div className="font-mono text-lg font-bold text-[#0C831F] tabular-nums">
                          {formatINR(d.payoutAmount)}
                        </div>
                      </div>
                    </div>

                    {/* 5-step Delivery Progress Indicator (compact readout on narrow phones, full labels on sm+) */}
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                        {DELIVERY_STEPS.map((st, idx) => {
                          const done = stepIdx >= idx;
                          return (
                            <div key={st.key} className="space-y-1">
                              <div
                                className={`h-2 sm:h-1.5 rounded-full ${
                                  done ? 'bg-[#0C831F]' : 'bg-slate-200'
                                }`}
                              />
                              <div
                                className={`hidden sm:block text-[11px] truncate ${
                                  done
                                    ? 'font-semibold text-[#0C831F]'
                                    : 'text-slate-400'
                                }`}
                              >
                                {st.label}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="sm:hidden flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                        <span className="font-semibold text-[#0C831F]">
                          {DELIVERY_STEPS[Math.max(0, stepIdx)]?.label || 'Assigned'}
                        </span>
                        <span>
                          Step {Math.max(1, stepIdx + 1)} of {DELIVERY_STEPS.length}
                        </span>
                      </div>
                    </div>

                    {/* Pickup & Customer Dropoff Locations */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 text-xs">
                      <div className="p-4 rounded-xl bg-[#F7F9F8] border border-slate-200 space-y-1.5">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span className="w-6 h-6 rounded-lg bg-emerald-100 text-[#0C831F] flex items-center justify-center shrink-0">
                            <Store className="w-3.5 h-3.5" />
                          </span>
                          Pickup Location
                        </div>
                        <div className="text-slate-900 font-semibold text-sm">
                          {d.vendorName}
                        </div>
                        <div className="text-slate-600 leading-relaxed">
                          {d.vendorAddress}
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-[#F7F9F8] border border-slate-200 space-y-1.5">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span className="w-6 h-6 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                            <MapPin className="w-3.5 h-3.5" />
                          </span>
                          Customer Delivery Address
                        </div>
                        <div className="text-slate-900 font-semibold text-sm">
                          {d.customerName}
                        </div>
                        <div className="text-slate-600 leading-relaxed">
                          {d.customerAddress}
                        </div>
                        {d.customerPhone && (() => {
                          const safeTel = d.customerPhone
                            .replace(/[^0-9+\-().\s]/g, '')
                            .trim();
                          return safeTel ? (
                            <a
                              href={`tel:${safeTel}`}
                              className="inline-flex items-center gap-1.5 text-[#0C831F] font-semibold hover:underline pt-1 min-h-[44px]"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              {d.customerPhone}
                            </a>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-slate-600 pt-1">
                              <Phone className="w-3.5 h-3.5" />
                              {d.customerPhone}
                            </span>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Assigned Order Item Manifest */}
                    {linkedOrder && (
                      <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                          <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                            <Package className="w-4 h-4 text-[#0C831F]" />
                            Assigned Order Items ({linkedOrder.items.length})
                          </span>
                          <span className="text-slate-600 tabular-nums">
                            Order Total:{' '}
                            <span className="font-mono font-bold text-slate-900">
                              {formatINR(linkedOrder.totalAmount)}
                            </span>
                            {' · '}
                            <span className="text-[#0C831F] font-semibold">
                              {linkedOrder.paymentStatus === 'paid'
                                ? 'Prepaid (Verified)'
                                : linkedOrder.paymentStatus}
                            </span>
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                          {linkedOrder.items.map((it, idx) => (
                            <div
                              key={`${it.productId}-${idx}`}
                              className="flex items-center justify-between gap-2 bg-[#F7F9F8] px-3 py-2 rounded-lg tabular-nums"
                            >
                              <span className="truncate font-medium">
                                {it.quantity} × {it.name} ({it.unit})
                              </span>
                              <span className="font-mono font-semibold text-slate-900 shrink-0">
                                {formatINR(it.price * it.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Route Map (Collapsible on phones so action buttons remain immediately reachable) */}
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          setRouteMapOpenMap((prev) => ({
                            ...prev,
                            [d.id]: !prev[d.id],
                          }))
                        }
                        className="sm:hidden w-full min-h-[42px] px-3.5 rounded-xl bg-[#F7F9F8] border border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-800 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Navigation className="w-3.5 h-3.5 text-[#0C831F]" />
                          <span>
                            {routeMapOpenMap[d.id] ? 'Hide Route Map' : 'Show Route Map'}
                          </span>
                        </span>
                        {routeMapOpenMap[d.id] ? (
                          <ChevronUp className="w-4 h-4 text-slate-500" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-500" />
                        )}
                      </button>
                      <div className={routeMapOpenMap[d.id] ? 'block' : 'hidden sm:block'}>
                        <DeliveryRouteMap
                          pickupLat={d.vendorLat}
                          pickupLng={d.vendorLng}
                          pickupLabel={d.vendorName}
                          dropoffLat={d.customerLat}
                          dropoffLng={d.customerLng}
                          dropoffLabel={d.customerAddress}
                        />
                      </div>
                    </div>

                    {/* Delivery Notes + Action Bar */}
                    <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 max-w-lg">
                        <input
                          type="text"
                          maxLength={300}
                          value={noteValue}
                          onChange={(e) =>
                            setNotesDraftMap((prev) => ({
                              ...prev,
                              [d.id]: e.target.value,
                            }))
                          }
                          placeholder="Add pickup or dropoff note (e.g. Left at gate)..."
                          className="flex-1 px-3.5 min-h-[44px] text-xs sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                        />
                        <button
                          type="button"
                          disabled={savingNoteId === d.id}
                          onClick={() => void handleSaveNote(d)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {savingNoteId === d.id ? 'Saving...' : 'Save Note'}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {d.status === 'assigned' && (
                          <button
                            type="button"
                            disabled={updatingId === d.id}
                            onClick={() => void advanceStatus(d, 'accepted')}
                            className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-5 min-h-[48px] sm:min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50 shadow-2xs"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {updatingId === d.id
                              ? 'Updating...'
                              : 'Accept Delivery Task'}
                          </button>
                        )}
                        {d.status === 'accepted' && (
                          <button
                            type="button"
                            disabled={updatingId === d.id}
                            onClick={() => void advanceStatus(d, 'picked_up')}
                            className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-5 min-h-[48px] sm:min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50 shadow-2xs"
                          >
                            <PackageCheck className="w-4 h-4" />
                            {updatingId === d.id
                              ? 'Updating...'
                              : 'Confirm Pickup from Shop'}
                          </button>
                        )}
                        {d.status === 'picked_up' && (
                          <button
                            type="button"
                            disabled={updatingId === d.id}
                            onClick={() =>
                              void advanceStatus(d, 'out_for_delivery')
                            }
                            className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-5 min-h-[48px] sm:min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl cursor-pointer disabled:opacity-50 shadow-2xs"
                          >
                            <Navigation className="w-4 h-4" />
                            {updatingId === d.id
                              ? 'Updating...'
                              : 'Mark Out for Delivery'}
                          </button>
                        )}
                        {d.status === 'out_for_delivery' && (
                          <button
                            type="button"
                            disabled={updatingId === d.id}
                            onClick={() => void advanceStatus(d, 'delivered')}
                            className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-5 min-h-[48px] sm:min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50 shadow-2xs"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {updatingId === d.id
                              ? 'Completing...'
                              : 'Complete Delivery'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )
      ) : completedDeliveries.length === 0 ? (
        <div className="p-10 rounded-2xl border border-slate-200 bg-white text-center text-sm text-slate-500">
          No completed deliveries yet.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Completed Delivery History ({filteredHistory.length})
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search order, shop, or address..."
                className="w-full pl-9 pr-3.5 min-h-[40px] text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
              />
            </div>
          </div>

          {/* Desktop History Table */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F9F8] border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Order</th>
                  <th className="py-3.5 px-4 font-semibold">Shop Pickup</th>
                  <th className="py-3.5 px-4 font-semibold">Customer &amp; Dropoff</th>
                  <th className="py-3.5 px-4 font-semibold">Notes</th>
                  <th className="py-3.5 px-4 font-semibold">Completed</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredHistory.map((d) => {
                  const linkedOrder = orderMap[d.orderId];
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-mono text-slate-700">
                        <div className="font-semibold text-slate-900">{d.orderId}</div>
                        {linkedOrder && (
                          <div className="font-sans text-[11px] text-slate-500 mt-0.5">
                            {linkedOrder.items.length} items ·{' '}
                            {formatINR(linkedOrder.totalAmount)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-900 font-semibold">
                          {d.vendorName}
                        </div>
                        <div className="text-slate-500 text-[11px]">
                          {d.vendorAddress}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-900 font-semibold">
                          {d.customerName}
                        </div>
                        <div className="text-slate-600 text-[11px]">
                          {d.customerAddress}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-500 max-w-[180px] truncate">
                        {d.notes || '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {formatDateTime(d.updatedAt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#0C831F] tabular-nums">
                        {formatINR(d.payoutAmount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Trip History Cards */}
          <div className="md:hidden space-y-3">
            {filteredHistory.map((d) => {
              const linkedOrder = orderMap[d.orderId];
              return (
                <div
                  key={d.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {d.orderId}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatDateTime(d.updatedAt)}
                      </div>
                    </div>
                    <div className="font-mono text-base font-bold text-[#0C831F] tabular-nums shrink-0">
                      {formatINR(d.payoutAmount)}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F7F9F8] p-3 space-y-2 text-xs">
                    <div>
                      <span className="font-semibold text-[#0C831F]">Pickup: </span>
                      <span className="font-medium text-slate-900">{d.vendorName}</span>
                      <span className="text-slate-500"> · {d.vendorAddress}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">Dropoff: </span>
                      <span className="font-medium text-slate-900">{d.customerName}</span>
                      <span className="text-slate-500"> · {d.customerAddress}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    {linkedOrder ? (
                      <span className="tabular-nums">
                        {linkedOrder.items.length} items · {formatINR(linkedOrder.totalAmount)}
                      </span>
                    ) : (
                      <span>Delivered</span>
                    )}
                    {d.notes && <span className="truncate max-w-[200px]">Note: {d.notes}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
