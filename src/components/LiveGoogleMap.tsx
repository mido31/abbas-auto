import { useEffect, useRef, useState } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
  useApiLoadingStatus,
  APILoadingStatus,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { Truck, Wrench, MapPin, Navigation, Route as RouteIcon } from 'lucide-react';
import type { Lang } from '../data/abbasAutoData';

const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const MAP_ID = 'DEMO_MAP_ID';

export interface MapLatLng {
  lat: number;
  lng: number;
}

export interface FleetMarkerItem {
  id: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  position: MapLatLng;
  kind: 'request' | 'driver' | 'workshop';
}

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('QuotaExceeded') ||
    text.includes('429')
  );
}

function MapCameraSync({ center, zoom }: { center: MapLatLng; zoom?: number }) {
  const map = useMap();
  const lat = center.lat;
  const lng = center.lng;

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
    if (typeof zoom === 'number') {
      map.setZoom(zoom);
    }
  }, [map, lat, lng, zoom]);

  return null;
}

interface LiveRouteOverlayProps {
  origin: MapLatLng;
  destination: MapLatLng;
  enabled: boolean;
  onSummary?: (summary: RouteSummary | null) => void;
}

interface MapPolylineLike {
  getMap: () => unknown;
  setMap: (map: unknown) => void;
  setOptions: (options: { strokeColor?: string; strokeOpacity?: number; strokeWeight?: number }) => void;
}

interface ComputedRouteLike {
  createPolylines: () => MapPolylineLike[];
  viewport?: unknown;
  distanceMeters?: number;
  durationMillis?: number;
}

interface RoutesLibraryLike {
  Route: {
    computeRoutes: (request: {
      origin: MapLatLng;
      destination: MapLatLng;
      travelMode: 'DRIVING';
      fields: string[];
    }) => Promise<{ routes?: ComputedRouteLike[] }>;
  };
}

function LiveRouteOverlay({
  origin,
  destination,
  enabled,
  onSummary,
}: LiveRouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes') as unknown as RoutesLibraryLike | null;
  const polylinesRef = useRef<MapPolylineLike[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const onSummaryRef = useRef(onSummary);

  useEffect(() => {
    onSummaryRef.current = onSummary;
  });

  const originKey = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}`;
  const destKey = `${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}`;

  useEffect(() => {
    if (!enabled || !map || !routesLib) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      return;
    }

    const requestKey = `${originKey}->${destKey}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    routesLib.Route.computeRoutes({
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    })
      .then((res) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        const primaryRoute = res?.routes?.[0];
        if (!primaryRoute) {
          onSummaryRef.current?.(null);
          return;
        }
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((poly) => {
          poly.setOptions({
            strokeColor: '#E85A50',
            strokeOpacity: 0.92,
            strokeWeight: 5,
          });
          poly.setMap(map);
        });
        polylinesRef.current = newPolylines;
        if (primaryRoute.viewport && typeof (map as unknown as { fitBounds?: (b: unknown) => void }).fitBounds === 'function') {
          (map as unknown as { fitBounds: (b: unknown) => void }).fitBounds(primaryRoute.viewport);
        }
        onSummaryRef.current?.({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onSummaryRef.current?.(null);
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [enabled, map, routesLib, originKey, destKey, origin.lat, origin.lng, destination.lat, destination.lng]);

  return null;
}

// ================= 1. PICKUP PIN MAP (STEP 2 OF SERVICE REQUEST) =================

interface PickupPinMapProps {
  lang: Lang;
  position: MapLatLng;
  label: string;
  onPickPosition: (pos: MapLatLng) => void;
}

export function PickupPinMap({
  lang,
  position,
  label,
  onPickPosition,
}: PickupPinMapProps) {
  const isAr = lang === 'ar';
  const status = useApiLoadingStatus();

  const handleMapClick = (ev: MapMouseEvent) => {
    const latLng = ev.detail?.latLng;
    if (latLng && typeof latLng.lat === 'number' && typeof latLng.lng === 'number') {
      onPickPosition({
        lat: Number(latLng.lat.toFixed(5)),
        lng: Number(latLng.lng.toFixed(5)),
      });
    }
  };

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="h-40 rounded-xl border border-[#D8DFE9] bg-[#E8EEF7] flex flex-col items-center justify-center p-3 text-center">
        <MapPin className="w-5 h-5 text-[#E85A50] mb-1" aria-hidden="true" />
        <p className="text-[11px] font-semibold text-[#14182B]">{label}</p>
        <p className="text-[10px] text-[#5A657D] font-mono mt-0.5" dir="ltr">
          {position.lat.toFixed(4)}, {position.lng.toFixed(4)}
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-40 rounded-xl overflow-hidden border border-[#D8DFE9] bg-[#E8EEF7]">
      <GoogleMap
        defaultCenter={position}
        defaultZoom={13}
        mapId={MAP_ID}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        onClick={handleMapClick}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        className="w-full h-full"
      >
        <MapCameraSync center={position} />
        <AdvancedMarker position={position} title={label}>
          <Pin background="#E85A50" borderColor="#1E223D" glyphColor="#FFFFFF" />
        </AdvancedMarker>
      </GoogleMap>
      <div className="pointer-events-none absolute bottom-2 inset-x-2 bg-white/95 backdrop-blur-sm rounded-lg px-2.5 py-1.5 border border-[#E2E7F0] flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold text-[#14182B] truncate">{label}</span>
        <span className="text-[9px] font-mono text-[#5A657D] shrink-0" dir="ltr">
          {isAr ? 'اضغط لتغيير النقطة' : 'Cliquez sur la carte'}
        </span>
      </div>
    </div>
  );
}

// ================= 2. LIVE TRACKING MAP (MY GARAGE -> TRACKING TAB) =================

interface LiveTrackingMapProps {
  lang: Lang;
  driverPosition: MapLatLng;
  pickupPosition: MapLatLng;
  workshopPosition: MapLatLng;
  driverLabel: string;
  pickupLabel: string;
  workshopLabel: string;
}

export function LiveTrackingMap({
  lang,
  driverPosition,
  pickupPosition,
  workshopPosition,
  driverLabel,
  pickupLabel,
  workshopLabel,
}: LiveTrackingMapProps) {
  const isAr = lang === 'ar';
  const status = useApiLoadingStatus();
  const [showRoute, setShowRoute] = useState(false);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="h-52 rounded-2xl border border-[#D8DFE9] bg-[#E5EDF7] flex flex-col items-center justify-center p-4 text-center">
        <Navigation className="w-5 h-5 text-[#E85A50] mb-1.5" aria-hidden="true" />
        <p className="text-xs font-bold text-[#14182B]">{driverLabel}</p>
        <p className="text-[11px] text-[#5A657D] mt-0.5">{pickupLabel}</p>
      </div>
    );
  }

  return (
    <div className="relative h-52 rounded-2xl overflow-hidden border border-[#D8DFE9] bg-[#E5EDF7]">
      <GoogleMap
        defaultCenter={driverPosition}
        defaultZoom={12}
        mapId={MAP_ID}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        className="w-full h-full"
      >
        <MapCameraSync center={driverPosition} />

        {/* Tow Truck / Driver Marker */}
        <AdvancedMarker position={driverPosition} title={driverLabel}>
          <div className="w-9 h-9 rounded-full bg-[#E85A50] text-white border-2 border-white shadow-lg flex items-center justify-center">
            <Truck className="w-4 h-4" aria-hidden="true" />
          </div>
        </AdvancedMarker>

        {/* Customer Pickup Marker */}
        <AdvancedMarker position={pickupPosition} title={pickupLabel}>
          <Pin background="#192A57" borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={0.9} />
        </AdvancedMarker>

        {/* Certified Workshop Marker */}
        <AdvancedMarker position={workshopPosition} title={workshopLabel}>
          <div className="w-7 h-7 rounded-lg bg-[#1E223D] text-white border-2 border-white shadow-md flex items-center justify-center">
            <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
          </div>
        </AdvancedMarker>

        <LiveRouteOverlay
          origin={driverPosition}
          destination={pickupPosition}
          enabled={showRoute}
          onSummary={setRouteSummary}
        />
      </GoogleMap>

      {/* Top Overlay: Live Route Button & Distance/ETA */}
      <div className="absolute top-2 inset-x-2 flex items-center justify-between gap-2 pointer-events-none">
        <button
          type="button"
          onClick={() => setShowRoute((prev) => !prev)}
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold shadow-sm transition-colors cursor-pointer ${
            showRoute
              ? 'bg-[#E85A50] text-white'
              : 'bg-[#1E223D]/95 text-white hover:bg-[#192A57]'
          }`}
        >
          <RouteIcon className="w-3 h-3" aria-hidden="true" />
          <span>
            {showRoute
              ? isAr
                ? 'إخفاء المسار'
                : 'Masquer trajet'
              : isAr
                ? 'عرض مسار Google'
                : 'Trajet Google'}
          </span>
        </button>

        {routeSummary && showRoute && (
          <div className="bg-white/95 text-[#14182B] rounded-lg px-2 py-1 text-[10px] font-mono font-bold border border-[#E2E7F0] tabular-num shadow-sm" dir="ltr">
            {(routeSummary.distanceMeters / 1000).toFixed(1)} km ·{' '}
            {Math.max(1, Math.round(routeSummary.durationMillis / 60000))} min
          </div>
        )}
      </div>
    </div>
  );
}

// ================= 3. DISPATCH FLEET MAP (ADMIN & DRIVER CONSOLE) =================

interface DispatchFleetMapProps {
  lang: Lang;
  markers: FleetMarkerItem[];
  focusPosition?: MapLatLng;
  routeOrigin?: MapLatLng | null;
  routeDestination?: MapLatLng | null;
}

export function DispatchFleetMap({
  lang,
  markers,
  focusPosition,
  routeOrigin,
  routeDestination,
}: DispatchFleetMapProps) {
  const isAr = lang === 'ar';
  const status = useApiLoadingStatus();
  const [selectedMarker, setSelectedMarker] = useState<FleetMarkerItem | null>(null);
  const [showDispatchRoute, setShowDispatchRoute] = useState(false);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);

  const defaultCenter: MapLatLng = focusPosition || { lat: 35.7225, lng: -0.5624 };

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="h-[360px] rounded-2xl border border-[#E2E7F0] bg-[#EEF2F8] flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-7 h-7 text-[#E85A50] mb-2" aria-hidden="true" />
        <p className="text-sm font-bold text-[#14182B]">
          {isAr ? 'خريطة التوجيه المباشر — وهران والجزائر' : 'Carte de Dispatch Live — Oran & Alger'}
        </p>
        <p className="text-xs text-[#5A657D] mt-1">
          {isAr
            ? 'تعذر تحميل طبقة الخرائط حالياً — البيانات المباشرة في القائمة الجانبية نشطة.'
            : 'Couche cartographique indisponible — les demandes temps réel restent actives.'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[380px] rounded-2xl overflow-hidden border border-[#E2E7F0] bg-[#EEF2F8]">
      <GoogleMap
        defaultCenter={defaultCenter}
        defaultZoom={11}
        mapId={MAP_ID}
        gestureHandling="greedy"
        fullscreenControl={false}
        streetViewControl={false}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        className="w-full h-full"
      >
        {focusPosition && <MapCameraSync center={focusPosition} />}

        {markers.map((item) => (
          <AdvancedMarker
            key={item.id}
            position={item.position}
            title={item.title}
            onClick={() => setSelectedMarker(item)}
          >
            {item.kind === 'driver' ? (
              <div className="w-9 h-9 rounded-full bg-[#192A57] text-white border-2 border-white shadow-lg flex items-center justify-center cursor-pointer">
                <Truck className="w-4 h-4" aria-hidden="true" />
              </div>
            ) : item.kind === 'workshop' ? (
              <div className="w-8 h-8 rounded-lg bg-[#0F8A5F] text-white border-2 border-white shadow-md flex items-center justify-center cursor-pointer">
                <Wrench className="w-4 h-4" aria-hidden="true" />
              </div>
            ) : (
              <Pin background="#E85A50" borderColor="#1E223D" glyphColor="#FFFFFF" />
            )}
          </AdvancedMarker>
        ))}

        {selectedMarker && (
          <InfoWindow
            position={selectedMarker.position}
            onCloseClick={() => setSelectedMarker(null)}
            maxWidth={240}
          >
            <div className="p-1 text-[#14182B]">
              <p className="text-xs font-bold">{selectedMarker.title}</p>
              <p className="text-[11px] text-[#5A657D] mt-0.5">{selectedMarker.subtitle}</p>
              <p className="text-[10px] font-semibold text-[#E85A50] mt-1">
                {selectedMarker.statusLabel}
              </p>
            </div>
          </InfoWindow>
        )}

        {routeOrigin && routeDestination && (
          <LiveRouteOverlay
            origin={routeOrigin}
            destination={routeDestination}
            enabled={showDispatchRoute}
            onSummary={setRouteSummary}
          />
        )}
      </GoogleMap>

      {/* Bottom Floating Legend + On-Demand Route Button */}
      <div className="absolute bottom-3 inset-x-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur-sm border border-[#E2E7F0] rounded-xl px-3 py-1.5 flex items-center gap-3 text-[11px] text-[#14182B] shadow-sm">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E85A50]" />
            {isAr ? 'طلبات الإنقاذ' : 'Demandes'}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#192A57]" />
            {isAr ? 'السطحات المتوفرة' : 'Plateaux'}
          </span>
        </div>

        {routeOrigin && routeDestination && (
          <div className="pointer-events-auto flex items-center gap-2">
            {routeSummary && showDispatchRoute && (
              <span
                dir="ltr"
                className="bg-[#1E223D] text-white rounded-xl px-2.5 py-1.5 text-[11px] font-mono font-bold tabular-num shadow-sm"
              >
                {(routeSummary.distanceMeters / 1000).toFixed(1)} km ·{' '}
                {Math.max(1, Math.round(routeSummary.durationMillis / 60000))} min
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowDispatchRoute((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold shadow-sm transition-colors cursor-pointer ${
                showDispatchRoute
                  ? 'bg-[#E85A50] text-white'
                  : 'bg-white text-[#14182B] border border-[#E2E7F0] hover:border-[#192A57]'
              }`}
            >
              <RouteIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {showDispatchRoute
                  ? isAr
                    ? 'إخفاء المسار'
                    : 'Masquer route'
                  : isAr
                    ? 'حساب مسار التدخل'
                    : 'Calculer l’itinéraire'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
