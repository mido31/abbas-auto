export interface GeoCoords {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

/**
 * Calculates great-circle distance between two coordinates in kilometers (Haversine).
 */
export function calculateDistanceKm(a: GeoCoords, b: GeoCoords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Estimates urban driving ETA in minutes using road-adjusted factor (1.28x)
 * and either current speed or typical Algerian urban flatbed speed (34 km/h).
 */
export function estimateEtaMinutes(
  distanceKm: number,
  speedKmh?: number | null
): number {
  if (distanceKm <= 0.08) return 0;
  const roadDistanceKm = distanceKm * 1.28;
  const effectiveSpeed =
    typeof speedKmh === 'number' && speedKmh >= 12 && speedKmh <= 110
      ? speedKmh
      : 34;
  return Math.max(1, Math.round((roadDistanceKm / effectiveSpeed) * 60));
}
