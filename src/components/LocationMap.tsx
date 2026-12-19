import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Clock,
  Crosshair,
  ExternalLink,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Maximize2,
  MessageCircle,
  Navigation,
  Phone,
  Radio,
  Route,
  Satellite,
  Search,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { GeoPoint, Order } from '../types/market';
import { fmtTime, STATUS_LABELS, VEHICLES } from '../utils/format';
import { requestCurrentLocation } from '../utils/geolocation';
import {
  fetchOsrmRoutes,
  formatEtaArabic,
  reverseGeocodeArabic,
  searchPlacesArabic,
  type PlaceSearchResult,
  type RouteOption,
} from '../utils/routing';
import {
  buildCourierArrivedWhatsAppMessage,
  buildDirectionsUrl,
  buildWhatsAppUrl,
  formatDistanceArabic,
  getOrderWhatsAppPhone,
  haversineMeters,
} from '../utils/whatsapp';

// Default center: Cairo, Egypt
const DEFAULT_CENTER: [number, number] = [30.0444, 31.2357];
const KEY_MAP_LAYER = 'sari3_map_layer_v1';

type MapLayerMode = 'street' | 'satellite';

function readInitialMapLayer(): MapLayerMode {
  try {
    return window.localStorage.getItem(KEY_MAP_LAYER) === 'satellite' ? 'satellite' : 'street';
  } catch {
    return 'street';
  }
}

function useMapLayerMode(): [MapLayerMode, (next: MapLayerMode) => void] {
  const [mode, setMode] = useState<MapLayerMode>(readInitialMapLayer);
  const update = useCallback((next: MapLayerMode) => {
    setMode(next);
    try {
      window.localStorage.setItem(KEY_MAP_LAYER, next);
    } catch {
      // ignore storage errors
    }
  }, []);
  return [mode, update];
}

function applyBaseMapLayers(
  map: L.Map,
  layersRef: React.MutableRefObject<L.TileLayer[]>,
  mode: MapLayerMode
) {
  for (const layer of layersRef.current) {
    layer.remove();
  }
  layersRef.current = [];

  if (mode === 'satellite') {
    const imagery = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: '&copy; Esri World Imagery',
      }
    ).addTo(map);
    const labels = L.tileLayer(
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        opacity: 0.9,
      }
    ).addTo(map);
    layersRef.current = [imagery, labels];
    imagery.bringToBack();
  } else {
    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    layersRef.current = [osm];
    osm.bringToBack();
  }
}

function MapLayerToggle({
  mode,
  onChange,
}: {
  mode: MapLayerMode;
  onChange: (next: MapLayerMode) => void;
}) {
  return (
    <div
      className="absolute top-2.5 right-2.5 z-[400] inline-flex items-center rounded-xl bg-white/95 dark:bg-[#131D31]/95 backdrop-blur-sm border border-slate-200 dark:border-[#2A3A58] shadow-md p-0.5 gap-0.5"
      role="group"
      aria-label="نوع عرض الخريطة"
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onChange('street');
        }}
        aria-pressed={mode === 'street'}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
          mode === 'street'
            ? 'bg-orange-600 text-white shadow-sm'
            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2D4A]'
        }`}
      >
        <MapIcon className="w-3 h-3" />
        <span>خريطة</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onChange('satellite');
        }}
        aria-pressed={mode === 'satellite'}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
          mode === 'satellite'
            ? 'bg-emerald-600 text-white shadow-sm'
            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2D4A]'
        }`}
      >
        <Satellite className="w-3 h-3" />
        <span>قمر صناعي</span>
      </button>
    </div>
  );
}

function createHomeIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(234,88,12,0.24);"></span>
      <span style="width:28px;height:28px;border-radius:9999px;background:#EA580C;border:2.5px solid #FFFFFF;box-shadow:0 4px 12px rgba(234,88,12,0.5);display:flex;align-items:center;justify-content:center;font-size:14px;">🏠</span>
    </div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function createCourierIcon(vehicleIcon: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
      <span class="animate-ping" style="position:absolute;inset:2px;border-radius:9999px;background:rgba(16,185,129,0.45);"></span>
      <span style="position:relative;width:32px;height:32px;border-radius:9999px;background:#0F172A;border:2.5px solid #10B981;box-shadow:0 6px 16px rgba(15,23,42,0.5);display:flex;align-items:center;justify-content:center;font-size:16px;">${vehicleIcon}</span>
    </div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

function useRoutes(origin?: GeoPoint | null, dest?: GeoPoint | null) {
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [loading, setLoading] = useState(false);
  const lastKeyRef = useRef<{ lat1: number; lng1: number; lat2: number; lng2: number } | null>(
    null
  );

  useEffect(() => {
    if (!origin || !dest) {
      setRoutes([]);
      lastKeyRef.current = null;
      return;
    }

    const prev = lastKeyRef.current;
    const originMoved =
      !prev ||
      haversineMeters({ lat: prev.lat1, lng: prev.lng1 }, origin) >= 40;
    const destMoved =
      !prev ||
      haversineMeters({ lat: prev.lat2, lng: prev.lng2 }, dest) >= 25;

    if (!originMoved && !destMoved) return;

    lastKeyRef.current = {
      lat1: origin.lat,
      lng1: origin.lng,
      lat2: dest.lat,
      lng2: dest.lng,
    };

    let cancelled = false;
    setLoading(true);
    void fetchOsrmRoutes(origin, dest).then((result) => {
      if (cancelled) return;
      setRoutes(result);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [origin?.lat, origin?.lng, dest?.lat, dest?.lng]);

  return { routes, loading };
}

/**
 * Interactive delivery pin picker for checkout / active order editing.
 * One-tap GPS detection fills coordinates AND resolves the Arabic street address automatically.
 */
export function DeliveryLocationPicker({
  value,
  onChange,
  onAddressResolved,
  heightClass = 'h-56',
}: {
  value: GeoPoint | null;
  onChange: (loc: GeoPoint | null) => void;
  onAddressResolved?: (address: string) => void;
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayersRef = useRef<L.TileLayer[]>([]);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const onAddrRef = useRef(onAddressResolved);
  onChangeRef.current = onChange;
  onAddrRef.current = onAddressResolved;

  const [layerMode, setLayerMode] = useMapLayerMode();
  const [locating, setLocating] = useState(false);
  const [resolvingAddr, setResolvingAddr] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [geoSuccess, setGeoSuccess] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);
  const [searchHint, setSearchHint] = useState('');

  const resolveAddr = useCallback(async (loc: GeoPoint) => {
    if (!onAddrRef.current) return;
    setResolvingAddr(true);
    try {
      const addr = await reverseGeocodeArabic(loc);
      if (addr && onAddrRef.current) {
        onAddrRef.current(addr);
      }
    } finally {
      setResolvingAddr(false);
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: [number, number] = value
      ? [value.lat, value.lng]
      : DEFAULT_CENTER;

    const map = L.map(el, {
      center: initialCenter,
      zoom: value ? 16 : 12,
      attributionControl: true,
    });

    applyBaseMapLayers(map, baseLayersRef, layerMode);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const next = {
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      };
      onChangeRef.current(next);
      setGeoError('');
      void resolveAddr(next);
    });

    mapRef.current = map;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      baseLayersRef.current = [];
      markerRef.current = null;
    };
  }, [resolveAddr]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    applyBaseMapLayers(map, baseLayersRef, layerMode);
  }, [layerMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!value) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    if (!markerRef.current) {
      const marker = L.marker([value.lat, value.lng], {
        icon: createHomeIcon(),
        draggable: true,
      }).addTo(map);
      marker.on('dragend', () => {
        const ll = marker.getLatLng();
        const next = {
          lat: Number(ll.lat.toFixed(6)),
          lng: Number(ll.lng.toFixed(6)),
        };
        onChangeRef.current(next);
        void resolveAddr(next);
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([value.lat, value.lng]);
    }

    map.invalidateSize();
    map.setView([value.lat, value.lng], Math.max(map.getZoom(), 16), { animate: true });
  }, [resolveAddr, value]);

  const handleUseCurrentGps = async () => {
    setLocating(true);
    setGeoError('');
    setGeoSuccess('');
    setSearchResults([]);
    setSearchHint('');
    try {
      const res = await requestCurrentLocation();
      if (!res.ok) {
        setGeoError(res.message);
        return;
      }
      onChange(res.coords);
      setGeoSuccess(
        res.usedFallback
          ? 'تم تحديد موقعك عبر الشبكة — يمكنك تحريك الدبوس لتعديل الدقة'
          : 'تم تحديد موقعك الحالي بنجاح ✓'
      );
      void resolveAddr(res.coords);
    } finally {
      setLocating(false);
    }
  };

  const handleSearchPlace = async () => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchHint('اكتب اسم الشارع أو المنطقة أولاً.');
      setSearchResults([]);
      return;
    }
    setSearching(true);
    setSearchHint('');
    setGeoError('');
    try {
      const list = await searchPlacesArabic(q);
      setSearchResults(list);
      if (list.length === 0) {
        setSearchHint('لم نعثر على نتائج مطابقة — جرّب اسم منطقة أو مدينة أقرب.');
      }
    } finally {
      setSearching(false);
    }
  };

  const handleSelectPlace = (place: PlaceSearchResult) => {
    onChange(place.coords);
    setSearchResults([]);
    setSearchHint('');
    setGeoError('');
    setGeoSuccess('تم الانتقال إلى المنطقة المحددة ✓');
    if (onAddrRef.current) {
      onAddrRef.current(place.label);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={locating}
          onClick={() => void handleUseCurrentGps()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm transition-colors"
        >
          <Crosshair className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
          <span>
            {locating
              ? 'جاري تحديد موقعك...'
              : resolvingAddr
                ? 'جاري جلب العنوان...'
                : 'تحديد موقعي الآن بضغطة زر'}
          </span>
        </button>

        {value && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2 py-1 rounded-lg tabular-nums">
              {value.lat.toFixed(4)}, {value.lng.toFixed(4)}
            </span>
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setGeoSuccess('');
              }}
              aria-label="مسح الموقع"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] text-slate-500 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Quick area/street search so users never have to pan the whole map */}
      <div className="relative">
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSearchPlace();
              }
            }}
            placeholder="ابحث بالمنطقة أو الشارع (مثال: مدينة نصر، فيصل...)"
            className="flex-1 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3 py-2 text-xs focus:border-orange-600 focus:outline-none"
          />
          <button
            type="button"
            disabled={searching}
            onClick={() => void handleSearchPlace()}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-slate-50 dark:bg-[#131D31] hover:bg-slate-100 dark:hover:bg-[#1F2D4A] text-slate-700 dark:text-slate-200 text-xs font-bold shrink-0 disabled:opacity-60"
          >
            <Search className={`w-3.5 h-3.5 ${searching ? 'animate-pulse' : ''}`} />
            <span>{searching ? 'جاري البحث...' : 'بحث'}</span>
          </button>
        </div>

        {searchResults.length > 0 && (
          <div className="mt-1.5 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-white dark:bg-[#131D31] shadow-lg divide-y divide-slate-100 dark:divide-[#24324D] overflow-hidden max-h-44 overflow-y-auto">
            {searchResults.map((place) => (
              <button
                key={place.id}
                type="button"
                onClick={() => handleSelectPlace(place)}
                className="w-full text-right px-3 py-2 text-xs text-slate-800 dark:text-slate-100 hover:bg-orange-50 dark:hover:bg-orange-500/15 flex items-center gap-2 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                <span className="truncate">{place.label}</span>
              </button>
            ))}
          </div>
        )}

        {searchHint && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{searchHint}</p>
        )}
      </div>

      <div
        className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 dark:border-[#24324D] bg-slate-100 dark:bg-[#0B1220] z-0`}
      >
        <div ref={containerRef} className="w-full h-full" />

        <MapLayerToggle mode={layerMode} onChange={setLayerMode} />

        <button
          type="button"
          onClick={() => void handleUseCurrentGps()}
          aria-label="إعادة التمركز على موقعي الحالي"
          title="تحديد موقعي"
          className="absolute left-2.5 bottom-9 z-[400] w-9 h-9 rounded-xl bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] shadow-md flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-[#19253D]"
        >
          <LocateFixed className={`w-4 h-4 ${locating ? 'animate-spin' : ''}`} />
        </button>

        <div className="pointer-events-none absolute bottom-2 right-2 z-[400] bg-white/95 dark:bg-[#131D31]/95 backdrop-blur-sm border border-slate-200 dark:border-[#24324D] rounded-lg px-2 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 shadow-sm">
          اضغط على الخريطة أو اسحب الدبوس لتعديل الموقع بدقة
        </div>
      </div>

      {geoSuccess && !geoError && (
        <p className="text-xs text-emerald-700 dark:text-emerald-400 font-bold">{geoSuccess}</p>
      )}
      {geoError && <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">{geoError}</p>}
    </div>
  );
}

/**
 * Live order tracking map with real OSRM street-level routing (fastest / shortest / alternative),
 * ETA, distance, pulsing courier pin, next-turn banner for couriers, and recenter control.
 */
export function LiveOrderMap({
  order,
  heightClass = 'h-60',
  viewer = 'customer',
  onOpenFullscreen,
  selectedRouteId: controlledRouteId,
  onSelectRouteId,
  showRouteCards = true,
}: {
  order: Order;
  heightClass?: string;
  viewer?: 'customer' | 'courier' | 'admin';
  onOpenFullscreen?: () => void;
  selectedRouteId?: string;
  onSelectRouteId?: (routeId: string) => void;
  showRouteCards?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayersRef = useRef<L.TileLayer[]>([]);
  const homeMarkerRef = useRef<L.Marker | null>(null);
  const courierMarkerRef = useRef<L.Marker | null>(null);
  const routeLayersRef = useRef<L.Polyline[]>([]);
  const fittedOnceRef = useRef(false);

  const [layerMode, setLayerMode] = useMapLayerMode();
  const customerLoc = order.customerLocation;
  const courierLoc = order.courierLocation;
  const vehicle = VEHICLES[order.courierVehicle] || VEHICLES.moto;
  const hasAnyPin = Boolean(customerLoc || courierLoc);

  const { routes, loading: loadingRoutes } = useRoutes(courierLoc, customerLoc);
  const [internalRouteId, setInternalRouteId] = useState<string>('route_0');
  const activeRouteId = controlledRouteId ?? internalRouteId;
  const setRouteId = onSelectRouteId ?? setInternalRouteId;

  const activeRoute = useMemo(() => {
    if (routes.length === 0) return null;
    return routes.find((r) => r.id === activeRouteId) || routes[0];
  }, [activeRouteId, routes]);

  const fallbackDistanceMeters =
    customerLoc && courierLoc ? haversineMeters(courierLoc, customerLoc) : null;
  const displayDistance = activeRoute ? activeRoute.distanceMeters : fallbackDistanceMeters;
  const displayEta = activeRoute
    ? activeRoute.durationSeconds
    : fallbackDistanceMeters !== null
      ? Math.max(60, Math.round(fallbackDistanceMeters / 7.5)) // ~27 km/h urban avg estimate
      : null;

  const recenterMap = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (activeRoute && activeRoute.coords.length >= 2) {
      map.fitBounds(L.latLngBounds(activeRoute.coords), { padding: [44, 44], maxZoom: 16 });
      return;
    }
    const pts: [number, number][] = [];
    if (customerLoc) pts.push([customerLoc.lat, customerLoc.lng]);
    if (courierLoc) pts.push([courierLoc.lat, courierLoc.lng]);
    if (pts.length === 2) {
      map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 16 });
    } else if (pts.length === 1) {
      map.setView(pts[0], 16, { animate: true });
    }
  }, [activeRoute, courierLoc, customerLoc]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !hasAnyPin || mapRef.current) return;

    const initial = courierLoc
      ? ([courierLoc.lat, courierLoc.lng] as [number, number])
      : customerLoc
        ? ([customerLoc.lat, customerLoc.lng] as [number, number])
        : DEFAULT_CENTER;

    const map = L.map(el, {
      center: initial,
      zoom: 15,
      attributionControl: true,
    });

    applyBaseMapLayers(map, baseLayersRef, layerMode);

    mapRef.current = map;
    fittedOnceRef.current = false;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      baseLayersRef.current = [];
      homeMarkerRef.current = null;
      courierMarkerRef.current = null;
      routeLayersRef.current = [];
      fittedOnceRef.current = false;
    };
  }, [hasAnyPin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    applyBaseMapLayers(map, baseLayersRef, layerMode);
  }, [layerMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Update customer pin
    if (customerLoc) {
      if (!homeMarkerRef.current) {
        homeMarkerRef.current = L.marker([customerLoc.lat, customerLoc.lng], {
          icon: createHomeIcon(),
        })
          .bindTooltip('موقع التوصيل', { direction: 'top', offset: [0, -14] })
          .addTo(map);
      } else {
        homeMarkerRef.current.setLatLng([customerLoc.lat, customerLoc.lng]);
      }
    } else if (homeMarkerRef.current) {
      homeMarkerRef.current.remove();
      homeMarkerRef.current = null;
    }

    // Update courier pin
    if (courierLoc) {
      if (!courierMarkerRef.current) {
        courierMarkerRef.current = L.marker([courierLoc.lat, courierLoc.lng], {
          icon: createCourierIcon(vehicle.icon),
        })
          .bindTooltip(`المندوب: ${order.courierName}`, { direction: 'top', offset: [0, -16] })
          .addTo(map);
      } else {
        courierMarkerRef.current.setLatLng([courierLoc.lat, courierLoc.lng]);
      }
    } else if (courierMarkerRef.current) {
      courierMarkerRef.current.remove();
      courierMarkerRef.current = null;
    }

    // Clear old route polylines
    for (const layer of routeLayersRef.current) {
      layer.remove();
    }
    routeLayersRef.current = [];

    // Draw road routes (inactive first, active on top)
    if (routes.length > 0 && activeRoute) {
      for (const route of routes) {
        if (route.id === activeRoute.id || route.coords.length < 2) continue;
        const altLine = L.polyline(route.coords, {
          color: '#64748B',
          weight: 5,
          opacity: 0.5,
          dashArray: '6 8',
        }).addTo(map);
        altLine.on('click', () => setRouteId(route.id));
        routeLayersRef.current.push(altLine);
      }

      if (activeRoute.coords.length >= 2) {
        const mainColor = activeRoute.tag === 'fastest' ? '#10B981' : '#EA580C';
        // Subtle glow outline like inDrive
        const glow = L.polyline(activeRoute.coords, {
          color: '#FFFFFF',
          weight: 9,
          opacity: 0.7,
        }).addTo(map);
        const mainLine = L.polyline(activeRoute.coords, {
          color: mainColor,
          weight: 5.5,
          opacity: 0.96,
        }).addTo(map);
        routeLayersRef.current.push(glow, mainLine);
      }
    } else if (customerLoc && courierLoc) {
      // Fallback dashed straight line while OSRM loads or offline
      const line = L.polyline(
        [
          [courierLoc.lat, courierLoc.lng],
          [customerLoc.lat, customerLoc.lng],
        ],
        {
          color: '#EA580C',
          weight: 4,
          dashArray: '8 8',
          opacity: 0.85,
        }
      ).addTo(map);
      routeLayersRef.current.push(line);
    }

    if (!fittedOnceRef.current) {
      recenterMap();
      fittedOnceRef.current = true;
    }
  }, [activeRoute, courierLoc, customerLoc, order.courierName, recenterMap, routes, setRouteId, vehicle.icon]);

  // Refit smoothly when routes first arrive from OSRM
  useEffect(() => {
    if (routes.length > 0 && mapRef.current) {
      recenterMap();
    }
  }, [routes.length]);

  if (!hasAnyPin) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2A3A58] bg-slate-50 dark:bg-[#0F1729] p-4 text-center space-y-1.5">
        <MapPin className="w-5 h-5 text-slate-400 mx-auto" />
        <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
          {viewer === 'courier'
            ? 'العميل لم يضف موقع GPS — اضغط «بدء الملاحة» أو «تفعيل مشاركة موقعي المباشر» ليراك العميل.'
            : 'في انتظار مشاركة موقع المندوب المباشر أو تحديد موقع التوصيل على الخريطة.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Compact inDrive-style status bar above map */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {courierLoc ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>لايف الآن</span>
              {courierLoc.updatedAt && (
                <span className="text-[10px] font-normal text-emerald-700 dark:text-emerald-300/80 tabular-nums">
                  ({fmtTime(courierLoc.updatedAt)})
                </span>
              )}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 font-bold">
              بانتظار تحرك المندوب
            </span>
          )}

          {displayDistance !== null && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-[#19253D] dark:border dark:border-[#24324D] text-white font-bold tabular-nums">
              <Navigation className="w-3 h-3 text-emerald-400" />
              <span>{formatDistanceArabic(displayDistance)}</span>
            </span>
          )}

          {displayEta !== null && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-500/30 text-orange-800 dark:text-orange-300 font-bold tabular-nums">
              <Clock className="w-3 h-3" />
              <span>~{formatEtaArabic(displayEta)}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenFullscreen && (
            <button
              type="button"
              onClick={onOpenFullscreen}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors"
            >
              <Maximize2 className="w-3 h-3" />
              <span>شاشة الملاحة</span>
            </button>
          )}
          {customerLoc && (
            <a
              href={buildDirectionsUrl(customerLoc, courierLoc || null)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] hover:bg-slate-50 dark:hover:bg-[#24324D] text-slate-700 dark:text-slate-200 font-bold"
            >
              <ExternalLink className="w-3 h-3 text-orange-600 dark:text-orange-400" />
              <span>{viewer === 'courier' ? 'خرائط جوجل' : 'الخريطة'}</span>
            </a>
          )}
        </div>
      </div>

      {/* Turn-by-turn banner for Courier */}
      {viewer === 'courier' && activeRoute && (
        <div className="rounded-xl bg-slate-900 dark:bg-[#19253D] border border-slate-800 dark:border-[#2A3A58] text-white px-3.5 py-2 flex items-center gap-2.5 text-xs">
          <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Navigation className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold truncate">{activeRoute.nextInstruction}</div>
            {activeRoute.summary && (
              <div className="text-[10px] text-slate-300 truncate">عبر: {activeRoute.summary}</div>
            )}
          </div>
          <span className="text-[10px] font-extrabold text-emerald-300 shrink-0">
            {activeRoute.tag === 'fastest' ? 'الأسرع' : activeRoute.tag === 'shortest' ? 'الأقصر' : 'بديل'}
          </span>
        </div>
      )}

      {/* Map canvas */}
      <div
        className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 dark:border-[#24324D] bg-slate-100 dark:bg-[#0B1220] z-0`}
      >
        <div ref={containerRef} className="w-full h-full" />

        <MapLayerToggle mode={layerMode} onChange={setLayerMode} />

        {loadingRoutes && (
          <div className="pointer-events-none absolute top-12 right-2.5 z-[400] bg-white/95 dark:bg-[#131D31]/95 backdrop-blur-sm border border-slate-200 dark:border-[#24324D] rounded-lg px-2.5 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 shadow-sm">
            جاري حساب أسرع طريق...
          </div>
        )}

        <button
          type="button"
          onClick={recenterMap}
          aria-label="إعادة توسيط المسار"
          title="توسيط المسار"
          className="absolute left-2.5 bottom-2.5 z-[400] w-9 h-9 rounded-xl bg-white/95 dark:bg-[#131D31]/95 border border-slate-200 dark:border-[#24324D] shadow-md flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#19253D]"
        >
          <LocateFixed className="w-4 h-4" />
        </button>

        <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-[400] flex items-center gap-2 bg-white/95 dark:bg-[#131D31]/95 backdrop-blur-sm border border-slate-200 dark:border-[#24324D] rounded-lg px-2.5 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 shadow-sm">
          <span>🏠 العميل</span>
          <span>•</span>
          <span>{vehicle.icon} المندوب</span>
        </div>
      </div>

      {/* Fastest / Shortest / Alternative Route Selector Cards */}
      {showRouteCards && routes.length > 0 && viewer === 'courier' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {routes.map((r) => {
            const selected = activeRoute?.id === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setRouteId(r.id)}
                className={`text-right rounded-xl border px-3 py-2 transition-all ${
                  selected
                    ? r.tag === 'fastest'
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/30'
                      : 'border-orange-500 bg-orange-50 dark:bg-orange-500/15 text-orange-950 dark:text-orange-200 ring-1 ring-orange-500/30'
                    : 'border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#19253D]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-xs font-extrabold">
                  <span className="inline-flex items-center gap-1">
                    {r.tag === 'fastest' ? (
                      <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Route className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                    )}
                    {r.label}
                  </span>
                  <span className="tabular-nums">{formatEtaArabic(r.durationSeconds)}</span>
                </div>
                <div className="text-[11px] opacity-80 mt-0.5 tabular-nums truncate">
                  {formatDistanceArabic(r.distanceMeters)}
                  {r.summary ? ` · ${r.summary}` : ''}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Full-screen inDrive-style live navigation modal for Couriers.
 * Shows full-viewport interactive street map, fastest/shortest route switcher,
 * next-turn guidance HUD, live GPS broadcast, call/WhatsApp, arrival alert, and status update.
 */
export function CourierNavigationModal({
  order,
  storeName,
  isLiveSharing,
  sendingGps,
  arriving,
  onToggleLive,
  onSendSingleGps,
  onMarkArrived,
  onAdvanceStatus,
  onClose,
}: {
  order: Order;
  storeName: string;
  isLiveSharing: boolean;
  sendingGps: boolean;
  arriving: boolean;
  onToggleLive: () => void;
  onSendSingleGps: () => void;
  onMarkArrived: () => void;
  onAdvanceStatus: () => void;
  onClose: () => void;
}) {
  const [selectedRouteId, setSelectedRouteId] = useState('route_0');
  const { routes } = useRoutes(order.courierLocation, order.customerLocation);
  const activeRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) || routes[0] || null,
    [routes, selectedRouteId]
  );

  const waPhone = getOrderWhatsAppPhone(order);
  const waArrivedUrl = waPhone
    ? buildWhatsAppUrl(waPhone, buildCourierArrivedWhatsAppMessage(order, storeName))
    : '';
  const nextLabel = STATUS_LABELS[order.status + 1];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1220] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`شاشة ملاحة الطلب ${order.no}`}
    >
      {/* Top Floating Navigation Bar */}
      <div className="bg-[#0F1729] border-b border-[#24324D] text-white px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <span className="tabular-nums">{order.no}</span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-orange-600/20 text-orange-300">
              {STATUS_LABELS[order.status]}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 truncate mt-0.5">
            {order.customer} · {order.address}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق شاشة الملاحة"
          className="w-9 h-9 rounded-xl bg-[#19253D] border border-[#2A3A58] hover:bg-[#223252] flex items-center justify-center text-slate-100 shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Full-Height Map Area */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-4 bg-slate-50 dark:bg-[#0B1220]">
        <LiveOrderMap
          order={order}
          heightClass="h-[52dvh] sm:h-[58dvh]"
          viewer="courier"
          selectedRouteId={selectedRouteId}
          onSelectRouteId={setSelectedRouteId}
          showRouteCards={false}
        />

        {/* Fastest / Shortest Route Picker inside Bottom Area */}
        {routes.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">
            {routes.map((r) => {
              const selected = activeRoute?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRouteId(r.id)}
                  className={`text-right rounded-xl border px-3.5 py-2.5 transition-all ${
                    selected
                      ? r.tag === 'fastest'
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/30'
                        : 'border-orange-500 bg-orange-50 dark:bg-orange-500/15 text-orange-950 dark:text-orange-200 ring-1 ring-orange-500/30'
                      : 'border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#131D31] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                    <span className="inline-flex items-center gap-1">
                      {r.tag === 'fastest' ? (
                        <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Route className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                      )}
                      {r.label}
                    </span>
                    <span className="tabular-nums">{formatEtaArabic(r.durationSeconds)}</span>
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5 tabular-nums truncate">
                    {formatDistanceArabic(r.distanceMeters)}
                    {r.summary ? ` · ${r.summary}` : ''}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom inDrive-Style Action Sheet */}
      <div className="bg-white dark:bg-[#131D31] border-t border-slate-200 dark:border-[#24324D] p-3 sm:p-4 space-y-2.5 shrink-0 shadow-[0_-8px_24px_rgba(0,0,0,0.12)]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleLive}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-colors ${
              isLiveSharing
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 dark:bg-orange-600 text-white'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${isLiveSharing ? 'animate-pulse' : ''}`} />
            <span>{isLiveSharing ? 'بث GPS نشط (إيقاف)' : 'تشغيل البث المباشر'}</span>
          </button>

          <button
            type="button"
            disabled={sendingGps}
            onClick={onSendSingleGps}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-slate-50 dark:bg-[#19253D] text-slate-800 dark:text-slate-100 text-xs font-bold disabled:opacity-60"
          >
            <LocateFixed className={`w-3.5 h-3.5 text-orange-600 dark:text-orange-400 ${sendingGps ? 'animate-spin' : ''}`} />
            <span>{sendingGps ? 'جاري التحديث...' : 'تحديث موقعي'}</span>
          </button>

          <a
            href={`tel:${order.phone}`}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2A3A58] bg-slate-50 dark:bg-[#19253D] text-slate-800 dark:text-slate-100 text-xs font-bold"
          >
            <Phone className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
            <span>اتصال بالعميل</span>
          </a>

          {order.customerLocation && (
            <a
              href={buildDirectionsUrl(order.customerLocation, order.courierLocation || null)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 text-xs font-bold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>توجيه صوتي (Google Maps)</span>
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            disabled={arriving}
            onClick={onMarkArrived}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-extrabold border transition-colors ${
              order.arrivedAtDoorAt
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-300'
            }`}
          >
            <BellRing className="w-4 h-4" />
            <span>{order.arrivedAtDoorAt ? 'تم إشعار الوصول ✓' : 'أنا قدام الباب'}</span>
          </button>

          {waArrivedUrl ? (
            <a
              href={waArrivedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>واتساب: وصلت للباب</span>
            </a>
          ) : (
            <div />
          )}

          {nextLabel && (
            <button
              type="button"
              onClick={onAdvanceStatus}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold transition-colors"
            >
              {order.status === 2 ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <ArrowLeft className="w-4 h-4" />
              )}
              <span>تحديث إلى: {nextLabel}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
