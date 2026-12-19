import type { GeoPoint } from '../types/market';

export type GeoErrorCode =
  | 'unsupported'
  | 'insecure'
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'unknown';

export type GeoResult =
  | {
      ok: true;
      coords: GeoPoint;
      accuracy?: number;
      usedFallback: boolean;
    }
  | {
      ok: false;
      code: GeoErrorCode;
      message: string;
    };

function getPositionOnce(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function toGeoPoint(pos: GeolocationPosition): GeoPoint {
  return {
    lat: Number(pos.coords.latitude.toFixed(6)),
    lng: Number(pos.coords.longitude.toFixed(6)),
  };
}

function isPermissionsPolicyError(err: GeolocationPositionError): boolean {
  const msg = (err.message || '').toLowerCase();
  return (
    msg.includes('permissions policy') ||
    msg.includes('feature policy') ||
    msg.includes('disallowed')
  );
}

/**
 * Reliable one-tap location lookup:
 * 1) Attempts high-accuracy GPS first.
 * 2) If it times out or GPS hardware is unavailable (common on desktop/indoor Wi-Fi),
 *    automatically retries using fast network/Wi-Fi positioning.
 * 3) Returns clear, actionable Arabic feedback for every failure mode.
 */
export async function requestCurrentLocation(): Promise<GeoResult> {
  if (typeof window === 'undefined' || !navigator.geolocation) {
    return {
      ok: false,
      code: 'unsupported',
      message: 'متصفحك لا يدعم تحديد الموقع تلقائياً. ابحث عن منطقتك أو اضغط على الخريطة.',
    };
  }

  if (!window.isSecureContext && window.location.hostname !== 'localhost') {
    return {
      ok: false,
      code: 'insecure',
      message: 'تحديد الموقع التلقائي يتطلب اتصالاً آمناً (HTTPS).',
    };
  }

  try {
    const pos = await getPositionOnce({
      enableHighAccuracy: true,
      timeout: 7000,
      maximumAge: 15000,
    });
    return {
      ok: true,
      coords: toGeoPoint(pos),
      accuracy: pos.coords.accuracy,
      usedFallback: false,
    };
  } catch (firstErr) {
    const err = firstErr as GeolocationPositionError;

    // Permission explicitly denied — retrying won't help
    if (err && err.code === err.PERMISSION_DENIED) {
      let policyBlocked = isPermissionsPolicyError(err);
      if (!policyBlocked && navigator.permissions?.query) {
        try {
          const status = await navigator.permissions.query({
            name: 'geolocation' as PermissionName,
          });
          if (status.state === 'prompt') {
            // Frame permissions policy blocked the call before prompting the user
            policyBlocked = true;
          }
        } catch {
          // Ignore browsers that reject permissions.query
        }
      }

      return {
        ok: false,
        code: 'permission_denied',
        message: policyBlocked
          ? 'المتصفح أو نافذة العرض منعت الوصول للموقع. افتح التطبيق في علامة تبويب جديدة أو اكتب منطقتك في البحث.'
          : 'تم رفض صلاحية الموقع. اضغط على أيقونة القفل بجانب الرابط واسمح بالموقع ثم حاول مجدداً.',
      };
    }

    // Retry with standard Wi-Fi / network accuracy (much faster indoors & on desktop)
    try {
      const fallbackPos = await getPositionOnce({
        enableHighAccuracy: false,
        timeout: 12000,
        maximumAge: 60000,
      });
      return {
        ok: true,
        coords: toGeoPoint(fallbackPos),
        accuracy: fallbackPos.coords.accuracy,
        usedFallback: true,
      };
    } catch (secondErr) {
      const err2 = secondErr as GeolocationPositionError;
      if (err2 && err2.code === err2.PERMISSION_DENIED) {
        return {
          ok: false,
          code: 'permission_denied',
          message:
            'تم رفض صلاحية الموقع. اضغط على أيقونة القفل بجانب الرابط واسمح بالموقع ثم حاول مجدداً.',
        };
      }
      if (err2 && err2.code === err2.TIMEOUT) {
        return {
          ok: false,
          code: 'timeout',
          message:
            'استغرق تحديد الموقع وقتاً طويلاً. تأكد من تفعيل الموقع (GPS) أو اكتب منطقتك في البحث.',
        };
      }
      if (err2 && err2.code === err2.POSITION_UNAVAILABLE) {
        return {
          ok: false,
          code: 'position_unavailable',
          message:
            'تعذر التقاط إشارة الموقع حالياً. تأكد من تفعيل الموقع بالجهاز أو اكتب منطقتك في البحث.',
        };
      }
      return {
        ok: false,
        code: 'unknown',
        message: 'تعذر تحديد موقعك الآن. جرّب مرة أخرى أو اكتب منطقتك في البحث.',
      };
    }
  }
}
