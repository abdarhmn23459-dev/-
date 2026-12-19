import type { GeoPoint } from '../types/market';

export interface RouteOption {
  id: string;
  tag: 'fastest' | 'shortest' | 'alt';
  label: string;
  coords: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  summary: string;
  nextInstruction: string;
}

interface OsrmManeuver {
  type?: string;
  modifier?: string;
}

interface OsrmStep {
  name?: string;
  distance?: number;
  maneuver?: OsrmManeuver;
}

interface OsrmLeg {
  summary?: string;
  steps?: OsrmStep[];
}

interface OsrmRoute {
  distance: number;
  duration: number;
  geometry?: { coordinates?: [number, number][] };
  legs?: OsrmLeg[];
}

function translateManeuver(step?: OsrmStep): string {
  if (!step) return 'اتبع المسار الموضح على الخريطة';
  const type = step.maneuver?.type || '';
  const mod = step.maneuver?.modifier || '';
  const name = step.name?.trim() ? ` نحو ${step.name.trim()}` : '';

  if (type === 'arrive') return 'لقد وصلت إلى موقع العميل 🎉';
  if (type === 'depart') return `ابدأ التحرك${name}`;
  if (type === 'roundabout' || type === 'rotary') return `ادخل الدوار${name}`;

  if (mod === 'right' || mod === 'sharp right') return `انعطف يميناً${name}`;
  if (mod === 'slight right') return `انحرف قليلاً لليمين${name}`;
  if (mod === 'left' || mod === 'sharp left') return `انعطف يساراً${name}`;
  if (mod === 'slight left') return `انحرف قليلاً لليسار${name}`;
  if (mod === 'uturn') return `قم بالالتفاف للخلف${name}`;
  if (mod === 'straight' || type === 'continue') return `استمر للأمام مباشرة${name}`;

  if (name) return `اتجه${name}`;
  return 'اتبع المسار الموضح على الخريطة';
}

export function formatEtaArabic(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'أقل من دقيقة';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins === 1) return 'دقيقة واحدة';
  if (mins === 2) return 'دقيقتان';
  if (mins <= 10) return `${mins} دقائق`;
  if (mins < 60) return `${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  const hLabel = hours === 1 ? 'ساعة' : hours === 2 ? 'ساعتان' : `${hours} ساعات`;
  if (rem === 0) return hLabel;
  return `${hLabel} و${rem} د`;
}

/**
 * Fetches real street-level driving routes from OSRM with alternatives,
 * tagging the fastest and shortest routes like inDrive / ride-hailing apps.
 */
export async function fetchOsrmRoutes(
  origin: GeoPoint,
  dest: GeoPoint
): Promise<RouteOption[]> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7000);

  try {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${origin.lng.toFixed(6)},${origin.lat.toFixed(6)};${dest.lng.toFixed(6)},${dest.lat.toFixed(6)}` +
      `?overview=full&geometries=geojson&alternatives=true&steps=true`;

    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const data = (await res.json()) as { code?: string; routes?: OsrmRoute[] };
    if (data.code !== 'Ok' || !Array.isArray(data.routes) || data.routes.length === 0) {
      return [];
    }

    // Limit to top 3 distinct options
    const rawRoutes = data.routes.slice(0, 3);
    let fastestIdx = 0;
    let shortestIdx = 0;

    rawRoutes.forEach((r, i) => {
      if (r.duration < rawRoutes[fastestIdx].duration) fastestIdx = i;
      if (r.distance < rawRoutes[shortestIdx].distance) shortestIdx = i;
    });

    const mapped: RouteOption[] = rawRoutes.map((r, idx) => {
      const coords: [number, number][] = (r.geometry?.coordinates || []).map(
        ([lng, lat]) => [lat, lng] as [number, number]
      );
      const leg = r.legs?.[0];
      const steps = leg?.steps || [];
      // Pick the first meaningful upcoming step (skip immediate 0m depart if a second exists)
      const activeStep = steps.length > 1 && (steps[0].distance ?? 0) < 20 ? steps[1] : steps[0];

      let tag: RouteOption['tag'] = 'alt';
      let label = `طريق بديل ${idx + 1}`;
      if (idx === fastestIdx) {
        tag = 'fastest';
        label = 'الطريق الأسرع';
      } else if (idx === shortestIdx) {
        tag = 'shortest';
        label = 'الطريق الأقصر';
      }

      return {
        id: `route_${idx}`,
        tag,
        label,
        coords,
        distanceMeters: r.distance,
        durationSeconds: r.duration,
        summary: leg?.summary?.trim() || '',
        nextInstruction: translateManeuver(activeStep),
      };
    });

    // Put fastest route first
    return mapped.sort((a, b) => {
      const rank = { fastest: 0, shortest: 1, alt: 2 };
      return rank[a.tag] - rank[b.tag];
    });
  } catch {
    return [];
  } finally {
    window.clearTimeout(timeout);
  }
}

/**
 * Reverse-geocodes GPS coordinates into a concise Arabic street/area address
 * using OpenStreetMap Nominatim. Never throws — returns '' on network issues.
 */
export async function reverseGeocodeArabic(loc: GeoPoint): Promise<string> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 6000);
  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2` +
      `&lat=${loc.lat.toFixed(6)}&lon=${loc.lng.toFixed(6)}&accept-language=ar&zoom=18`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return '';
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        road?: string;
        neighbourhood?: string;
        suburb?: string;
        city?: string;
        town?: string;
        village?: string;
        state?: string;
      };
    };
    const a = data.address;
    if (a) {
      const parts = [
        a.state || a.city || a.town,
        a.suburb || a.neighbourhood || a.village,
        a.road,
      ].filter((p): p is string => Boolean(p && p.trim()));
      const unique = Array.from(new Set(parts));
      if (unique.length >= 2) {
        return unique.join(' - ').slice(0, 220);
      }
    }
    return (data.display_name || '').split(',').slice(0, 4).join('، ').trim().slice(0, 220);
  } catch {
    return '';
  } finally {
    window.clearTimeout(timeout);
  }
}

export interface PlaceSearchResult {
  id: string;
  label: string;
  coords: GeoPoint;
}

/**
 * Searches Arabic streets, neighborhoods, and cities in Egypt via OpenStreetMap Nominatim
 * so users can jump straight to their location without panning the whole map.
 */
export async function searchPlacesArabic(rawQuery: string): Promise<PlaceSearchResult[]> {
  const q = rawQuery.trim();
  if (q.length < 2) return [];

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7000);
  try {
    const url =
      `https://nominatim.openstreetmap.org/search?format=jsonv2` +
      `&accept-language=ar&countrycodes=eg&limit=5&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const items = (await res.json()) as Array<{
      place_id?: number;
      display_name?: string;
      lat?: string;
      lon?: string;
    }>;
    if (!Array.isArray(items)) return [];

    return items
      .map((item, idx) => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const label = (item.display_name || '')
          .split(',')
          .slice(0, 4)
          .join('، ')
          .trim()
          .slice(0, 140);
        if (!label) return null;
        return {
          id: String(item.place_id ?? idx),
          label,
          coords: {
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
          },
        };
      })
      .filter((x): x is PlaceSearchResult => Boolean(x));
  } catch {
    return [];
  } finally {
    window.clearTimeout(timeout);
  }
}

