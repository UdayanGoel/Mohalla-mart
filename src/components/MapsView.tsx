import React, { useCallback, useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useApiLoadingStatus,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, Navigation, Search, Store } from 'lucide-react';
import type { VendorShop } from '../types/marketplace';
import {
  DEFAULT_CENTER,
  deriveNeighborhoodFromAddress,
  formatDistanceKm,
  haversineKm,
  LOCATION_AREA_SUGGESTIONS,
} from '../lib/geo';
import { safeParseJsonResponse } from '../lib/http';

const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

export const MapsProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const envKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [apiKey, setApiKey] = useState<string>(envKey);
  const [resolved, setResolved] = useState<boolean>(Boolean(envKey));

  useEffect(() => {
    if (envKey) {
      setApiKey(envKey);
      setResolved(true);
      return;
    }
    let cancelled = false;
    fetch('/api/maps/config')
      .then(async (res) => {
        const parsed = await safeParseJsonResponse<{ apiKey?: string }>(res);
        if (!cancelled) {
          setApiKey(
            parsed.ok && parsed.isJson ? parsed.data?.apiKey || '' : ''
          );
          setResolved(true);
        }
      })
      .catch(() => {
        if (!cancelled) setResolved(true);
      });
    return () => {
      cancelled = true;
    };
  }, [envKey]);

  if (!resolved) {
    return <>{children}</>;
  }

  if (!apiKey) {
    return <>{children}</>;
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="en"
      libraries={['marker']}
    >
      {children}
    </APIProvider>
  );
};

interface VendorMarkerProps {
  vendor: VendorShop;
  userCoords: { lat: number; lng: number } | null;
  onSelectVendor: (vendor: VendorShop) => void;
}

const VendorMarkerWithInfo: React.FC<VendorMarkerProps> = ({
  vendor,
  userCoords,
  onSelectVendor,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  const dist = userCoords
    ? haversineKm(userCoords.lat, userCoords.lng, vendor.lat, vendor.lng)
    : null;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: vendor.lat, lng: vendor.lng }}
        onClick={() => setOpen(true)}
        title={vendor.shopName}
      >
        <Pin
          background={vendor.isOpen ? '#15803D' : '#64748B'}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={240}>
          <div className="p-1 text-slate-900">
            <p className="font-semibold text-sm">{vendor.shopName}</p>
            <p className="text-xs text-slate-600 mt-0.5">
              {vendor.category} · {vendor.neighborhood}
            </p>
            <p className="text-xs text-emerald-700 font-medium mt-1 tabular-nums">
              {formatDistanceKm(dist)} · {vendor.isOpen ? 'Open now' : 'Closed'}
            </p>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSelectVendor(vendor);
              }}
              className="mt-2 w-full px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              Visit Shop
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const ShopLocatorMap: React.FC<{
  vendors: VendorShop[];
  userCoords: { lat: number; lng: number } | null;
  onSelectVendor: (vendor: VendorShop) => void;
}> = ({ vendors, userCoords, onSelectVendor }) => {
  const status = useApiLoadingStatus();
  const isLoaded = useApiIsLoaded();
  const center = userCoords || (vendors[0] ? { lat: vendors[0].lat, lng: vendors[0].lng } : DEFAULT_CENTER);

  if (
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE ||
    !isLoaded
  ) {
    return (
      <div className="min-h-[260px] sm:h-[420px] rounded-2xl border border-slate-200 bg-[#F7F9F8] flex flex-col items-center justify-center p-4 sm:p-6 text-center">
        <MapPin className="w-8 h-8 text-[#0C831F] mb-2.5" />
        <h3 className="text-base font-bold text-slate-900">
          {status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE
            ? 'Interactive Map Unavailable'
            : 'Loading Neighbourhood Map...'}
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 max-w-md mt-1">
          Showing {vendors.length} local shops sorted by distance from your neighbourhood coordinates.
        </p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 w-full max-w-xl text-left">
          {vendors.slice(0, 4).map((v) => {
            const dist = userCoords
              ? haversineKm(userCoords.lat, userCoords.lng, v.lat, v.lng)
              : null;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectVendor(v)}
                className="p-3 min-h-[56px] bg-white border border-slate-200 rounded-xl hover:border-[#0C831F] transition-colors text-left cursor-pointer"
              >
                <div className="font-semibold text-sm text-slate-900 truncate">{v.shopName}</div>
                <div className="text-xs text-slate-500 mt-0.5 truncate">
                  {v.neighborhood} · {formatDistanceKm(dist)}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="h-[260px] sm:h-[420px] w-full rounded-2xl overflow-hidden border border-slate-200 shadow-2xs">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={center}
        center={center}
        defaultZoom={13}
        gestureHandling="greedy"
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ width: '100%', height: '100%' }}
      >
        {userCoords && (
          <AdvancedMarker position={userCoords} title="Your Neighbourhood Location">
            <Pin background="#0F172A" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
          </AdvancedMarker>
        )}
        {vendors.map((vendor) => (
          <VendorMarkerWithInfo
            key={vendor.id}
            vendor={vendor}
            userCoords={userCoords}
            onSelectVendor={onSelectVendor}
          />
        ))}
      </GoogleMap>
    </div>
  );
};

export const DeliveryRouteMap: React.FC<{
  pickupLat?: number;
  pickupLng?: number;
  pickupLabel: string;
  dropoffLat?: number;
  dropoffLng?: number;
  dropoffLabel: string;
}> = ({
  pickupLat,
  pickupLng,
  pickupLabel,
  dropoffLat,
  dropoffLng,
  dropoffLabel,
}) => {
  const status = useApiLoadingStatus();
  const isLoaded = useApiIsLoaded();

  const pCoords = {
    lat: pickupLat ?? DEFAULT_CENTER.lat,
    lng: pickupLng ?? DEFAULT_CENTER.lng,
  };
  const dCoords = {
    lat: dropoffLat ?? DEFAULT_CENTER.lat + 0.01,
    lng: dropoffLng ?? DEFAULT_CENTER.lng + 0.01,
  };
  const midCenter = {
    lat: (pCoords.lat + dCoords.lat) / 2,
    lng: (pCoords.lng + dCoords.lng) / 2,
  };

  if (
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE ||
    !isLoaded
  ) {
    const km = haversineKm(pCoords.lat, pCoords.lng, dCoords.lat, dCoords.lng);
    return (
      <div className="min-h-[180px] sm:h-[220px] rounded-xl border border-slate-200 bg-[#F7F9F8] p-4 flex flex-col justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Navigation className="w-4 h-4 text-[#0C831F]" />
          <span>Route Overview · {formatDistanceKm(km)}</span>
        </div>
        <div className="space-y-2 text-xs text-slate-600">
          <div className="flex items-start gap-2">
            <Store className="w-4 h-4 text-[#0C831F] shrink-0 mt-0.5" />
            <span>Pickup: {pickupLabel}</span>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-slate-900 shrink-0 mt-0.5" />
            <span>Dropoff: {dropoffLabel}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[200px] sm:h-[240px] w-full rounded-xl overflow-hidden border border-slate-200">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={midCenter}
        center={midCenter}
        defaultZoom={13}
        gestureHandling="cooperative"
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ width: '100%', height: '100%' }}
      >
        <AdvancedMarker position={pCoords} title={`Pickup: ${pickupLabel}`}>
          <Pin background="#0C831F" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
        </AdvancedMarker>
        <AdvancedMarker position={dCoords} title={`Dropoff: ${dropoffLabel}`}>
          <Pin background="#0F172A" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
        </AdvancedMarker>
      </GoogleMap>
    </div>
  );
};

export const LocationPicker: React.FC<{
  address: string;
  neighborhood: string;
  lat: number;
  lng: number;
  onChange: (next: {
    address: string;
    neighborhood: string;
    lat: number;
    lng: number;
  }) => void;
}> = ({ address, neighborhood, lat, lng, onChange }) => {
  const [searchText, setSearchText] = useState(address);
  const [areaText, setAreaText] = useState(neighborhood);
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const isLoaded = useApiIsLoaded();
  const status = useApiLoadingStatus();

  useEffect(() => {
    setSearchText(address);
  }, [address]);

  useEffect(() => {
    setAreaText(neighborhood);
  }, [neighborhood]);

  useEffect(() => {
    const onQuota = () => setQuotaBlocked(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const geocodeQuery = useCallback(
    async (queryInput: string) => {
      const trimmed = queryInput.trim();
      if (!trimmed) return;
      setIsLocating(true);
      setGeoError(null);
      setGeoStatus(null);
      try {
        const res = await fetch(
          `/api/maps/geocode?address=${encodeURIComponent(trimmed)}`
        );
        const parsed = await safeParseJsonResponse<{
          formattedAddress?: string;
          neighborhood?: string;
          lat?: number;
          lng?: number;
          error?: string | { status?: string };
        }>(res);
        if (res.status === 429) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setGeoError(
            'Geocoding quota reached; you can still edit the area name or click on the map.'
          );
          return;
        }
        const data = parsed.data;
        if (
          !parsed.ok ||
          !parsed.isJson ||
          typeof data?.lat !== 'number' ||
          typeof data?.lng !== 'number'
        ) {
          setGeoError(
            parsed.errorMessage ||
              (typeof data?.error === 'string'
                ? data.error
                : 'Could not resolve that address. Try adding a city or locality name.')
          );
          return;
        }
        const nextAddress = data.formattedAddress || trimmed;
        const nextArea =
          data.neighborhood?.trim() ||
          deriveNeighborhoodFromAddress(trimmed, 'Local Mohalla');
        setSearchText(nextAddress);
        setAreaText(nextArea);
        setGeoStatus(`Pinned: ${nextArea}`);
        onChange({
          address: nextAddress,
          neighborhood: nextArea,
          lat: data.lat,
          lng: data.lng,
        });
      } catch {
        setGeoError('Unable to reach geocoding service.');
      } finally {
        setIsLocating(false);
      }
    },
    [onChange]
  );

  const geocodeAddress = useCallback(async () => {
    await geocodeQuery(searchText);
  }, [geocodeQuery, searchText]);

  const useCurrentGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is unavailable.');
      return;
    }
    setIsLocating(true);
    setGeoError(null);
    setGeoStatus(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        try {
          const res = await fetch(`/api/maps/geocode?latlng=${nextLat},${nextLng}`);
          const parsed = await safeParseJsonResponse<{
            formattedAddress?: string;
            neighborhood?: string;
          }>(res);
          const data = parsed.data;
          if (parsed.ok && parsed.isJson && data?.formattedAddress) {
            const nextArea =
              data.neighborhood?.trim() ||
              deriveNeighborhoodFromAddress(data.formattedAddress, 'Current Neighbourhood');
            setSearchText(data.formattedAddress);
            setAreaText(nextArea);
            setGeoStatus(`GPS pinned: ${nextArea}`);
            onChange({
              address: data.formattedAddress,
              neighborhood: nextArea,
              lat: nextLat,
              lng: nextLng,
            });
          } else {
            const gpsLabel = `GPS (${nextLat.toFixed(4)}, ${nextLng.toFixed(4)})`;
            setSearchText(gpsLabel);
            setAreaText('Current Location');
            setGeoStatus('GPS coordinates updated.');
            onChange({
              address: gpsLabel,
              neighborhood: 'Current Location',
              lat: nextLat,
              lng: nextLng,
            });
          }
        } catch {
          const gpsLabel = `GPS (${nextLat.toFixed(4)}, ${nextLng.toFixed(4)})`;
          setSearchText(gpsLabel);
          setAreaText('Current Location');
          onChange({
            address: gpsLabel,
            neighborhood: 'Current Location',
            lat: nextLat,
            lng: nextLng,
          });
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setIsLocating(false);
        setGeoError('Location permission denied. Search an area above or pick a quick area.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [onChange]);

  const mapsReady =
    !quotaBlocked &&
    isLoaded &&
    status !== APILoadingStatus.FAILED &&
    status !== APILoadingStatus.AUTH_FAILURE;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={searchText}
            onChange={(e) => {
              const val = e.target.value;
              setSearchText(val);
              const derived =
                areaText === DEFAULT_CENTER.neighborhood || !areaText.trim()
                  ? deriveNeighborhoodFromAddress(val, areaText || DEFAULT_CENTER.neighborhood)
                  : areaText;
              onChange({
                address: val,
                neighborhood: derived,
                lat,
                lng,
              });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void geocodeAddress();
              }
            }}
            placeholder="Search street, area, or city (e.g. Indiranagar, Bengaluru)"
            className="w-full px-3.5 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F] focus:border-[#0C831F]"
          />
        </div>
        <div className="grid grid-cols-2 sm:flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void geocodeAddress()}
            disabled={isLocating || !searchText.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Search className="w-3.5 h-3.5" />
            {isLocating ? 'Locating...' : 'Find on Map'}
          </button>
          <button
            type="button"
            onClick={useCurrentGps}
            disabled={isLocating}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] text-xs font-semibold text-[#0C831F] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Crosshair className="w-3.5 h-3.5" />
            Use GPS
          </button>
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
          Area / Neighbourhood Name
        </label>
        <input
          type="text"
          value={areaText}
          onChange={(e) => {
            const nextArea = e.target.value;
            setAreaText(nextArea);
            onChange({
              address: searchText,
              neighborhood: nextArea,
              lat,
              lng,
            });
          }}
          placeholder="e.g. Indiranagar, Bandra West, Connaught Place"
          className="w-full px-3.5 min-h-[42px] text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
        />
      </div>

      {/* Live Quick-Area Lookup Chips */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-slate-500">
          Quick lookup popular areas:
        </div>
        <div className="flex flex-wrap gap-1.5">
          {LOCATION_AREA_SUGGESTIONS.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={isLocating}
              onClick={() => {
                setSearchText(preset);
                void geocodeQuery(preset);
              }}
              className="px-2.5 min-h-[34px] text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-emerald-50 hover:text-[#0C831F] border border-slate-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {geoError && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {geoError}
        </p>
      )}
      {geoStatus && !geoError && (
        <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
          {geoStatus}
        </p>
      )}

      {mapsReady && (
        <div className="h-[175px] sm:h-[190px] w-full rounded-xl overflow-hidden border border-slate-200">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            center={{ lat, lng }}
            defaultZoom={14}
            gestureHandling="greedy"
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ width: '100%', height: '100%' }}
            onClick={(ev) => {
              const clickLat = ev.detail.latLng?.lat;
              const clickLng = ev.detail.latLng?.lng;
              if (typeof clickLat === 'number' && typeof clickLng === 'number') {
                onChange({
                  address: searchText || address,
                  neighborhood: areaText || neighborhood,
                  lat: Number(clickLat.toFixed(6)),
                  lng: Number(clickLng.toFixed(6)),
                });
              }
            }}
          >
            <AdvancedMarker position={{ lat, lng }} title="Selected Location">
              <Pin background="#0C831F" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          </GoogleMap>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 tabular-nums">
        <span>Lat: {lat.toFixed(4)}</span>
        <span>Lng: {lng.toFixed(4)}</span>
        {mapsReady && <span>Click anywhere on map to adjust pin</span>}
      </div>
    </div>
  );
};
