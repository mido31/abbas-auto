import { useCallback, useEffect, useRef, useState } from 'react';
import {
  updateDriverUnitLocation,
  updateRequestProgress,
  type DispatchStatus,
} from '../services/firestoreService';
import { calculateDistanceKm, type GeoCoords } from '../utils/geo';

export type GpsErrorCode =
  | 'unsupported'
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'sync_error';

export interface LiveGpsFix {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  speedKmh: number | null;
  headingDeg: number | null;
  capturedAt: number;
}

interface UseDriverGpsTrackerOptions {
  requestId: string | null;
  requestStatus?: DispatchStatus;
  driverUnitId?: string | null;
  canBroadcast: boolean;
}

interface UseDriverGpsTrackerResult {
  isTracking: boolean;
  isSyncing: boolean;
  wakeLockActive: boolean;
  lastFix: LiveGpsFix | null;
  lastSyncedAt: number | null;
  syncCount: number;
  errorCode: GpsErrorCode | null;
  errorMessage: string | null;
  startTracking: () => void;
  stopTracking: () => void;
  syncFixNow: () => void;
}

const MIN_SYNC_INTERVAL_MS = 4000;
const HEARTBEAT_INTERVAL_MS = 15000;
const MIN_MOVEMENT_METERS = 10;

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export function useDriverGpsTracker({
  requestId,
  requestStatus,
  driverUnitId,
  canBroadcast,
}: UseDriverGpsTrackerOptions): UseDriverGpsTrackerResult {
  const [isTracking, setIsTracking] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [lastFix, setLastFix] = useState<LiveGpsFix | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncCount, setSyncCount] = useState(0);
  const [errorCode, setErrorCode] = useState<GpsErrorCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const lastSyncedCoordsRef = useRef<GeoCoords | null>(null);
  const lastSyncedTimeRef = useRef<number>(0);
  const syncInFlightRef = useRef<boolean>(false);

  // Keep latest target props in refs so active watchPosition never restarts needlessly
  const targetRef = useRef({ requestId, requestStatus, driverUnitId, canBroadcast });
  useEffect(() => {
    targetRef.current = { requestId, requestStatus, driverUnitId, canBroadcast };
  }, [requestId, requestStatus, driverUnitId, canBroadcast]);

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // Ignore already released sentinel
      }
      wakeLockRef.current = null;
      setWakeLockActive(false);
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    try {
      const nav = navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (nav.wakeLock) {
        wakeLockRef.current = await nav.wakeLock.request('screen');
        setWakeLockActive(true);
      }
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  const pushFixToFirestore = useCallback(async (fix: LiveGpsFix, force: boolean) => {
    const { requestId: activeReqId, requestStatus: activeStatus, driverUnitId: activeUnitId, canBroadcast: allowed } =
      targetRef.current;

    if (!allowed || !activeReqId) return;
    if (activeStatus === 'completed' || activeStatus === 'cancelled') return;
    if (syncInFlightRef.current) return;

    const now = Date.now();
    const elapsedMs = now - lastSyncedTimeRef.current;
    const prevCoords = lastSyncedCoordsRef.current;
    const movedMeters = prevCoords
      ? calculateDistanceKm(prevCoords, { lat: fix.lat, lng: fix.lng }) * 1000
      : Infinity;

    const shouldSync =
      force ||
      !prevCoords ||
      (elapsedMs >= MIN_SYNC_INTERVAL_MS && movedMeters >= MIN_MOVEMENT_METERS) ||
      elapsedMs >= HEARTBEAT_INTERVAL_MS;

    if (!shouldSync) return;

    syncInFlightRef.current = true;
    setIsSyncing(true);
    try {
      const updates: Array<Promise<void>> = [
        updateRequestProgress(activeReqId, {
          driverLat: Number(fix.lat.toFixed(6)),
          driverLng: Number(fix.lng.toFixed(6)),
          ...(activeStatus === 'searching' ? { status: 'en_route' as const } : {}),
        }),
      ];

      if (activeUnitId) {
        updates.push(
          updateDriverUnitLocation(activeUnitId, fix.lat, fix.lng).catch(() => {
            // Non-blocking if user is admin operating a pool unit without matching uid
          })
        );
      }

      await Promise.all(updates);
      lastSyncedCoordsRef.current = { lat: fix.lat, lng: fix.lng };
      lastSyncedTimeRef.current = Date.now();
      setLastSyncedAt(lastSyncedTimeRef.current);
      setSyncCount((c) => c + 1);
      setErrorCode(null);
      setErrorMessage(null);
    } catch (err) {
      setErrorCode('sync_error');
      setErrorMessage(err instanceof Error ? err.message : 'GPS sync failed');
    } finally {
      syncInFlightRef.current = false;
      setIsSyncing(false);
    }
  }, []);

  const handlePositionSuccess = useCallback(
    (position: GeolocationPosition, force = false) => {
      const coords = position.coords;
      const fix: LiveGpsFix = {
        lat: Number(coords.latitude.toFixed(6)),
        lng: Number(coords.longitude.toFixed(6)),
        accuracyMeters:
          typeof coords.accuracy === 'number' && Number.isFinite(coords.accuracy)
            ? Math.round(coords.accuracy)
            : null,
        speedKmh:
          typeof coords.speed === 'number' && Number.isFinite(coords.speed) && coords.speed >= 0
            ? Math.round(coords.speed * 3.6)
            : null,
        headingDeg:
          typeof coords.heading === 'number' && Number.isFinite(coords.heading)
            ? Math.round(coords.heading)
            : null,
        capturedAt: position.timestamp || Date.now(),
      };
      setLastFix(fix);
      setErrorCode(null);
      setErrorMessage(null);
      void pushFixToFirestore(fix, force);
    },
    [pushFixToFirestore]
  );

  const handlePositionError = useCallback((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      setErrorCode('permission_denied');
      setErrorMessage(err.message || 'Location permission denied');
      setIsTracking(false);
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      void releaseWakeLock();
    } else if (err.code === err.TIMEOUT) {
      setErrorCode('timeout');
      setErrorMessage(err.message || 'GPS signal timeout');
    } else {
      setErrorCode('position_unavailable');
      setErrorMessage(err.message || 'GPS position unavailable');
    }
  }, [releaseWakeLock]);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
    void releaseWakeLock();
  }, [releaseWakeLock]);

  const startTracking = useCallback(() => {
    if (!targetRef.current.canBroadcast || !targetRef.current.requestId) return;
    if (!('geolocation' in navigator)) {
      setErrorCode('unsupported');
      setErrorMessage('Geolocation API is not supported on this device.');
      return;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }

    setErrorCode(null);
    setErrorMessage(null);
    lastSyncedCoordsRef.current = null;
    lastSyncedTimeRef.current = 0;
    setIsTracking(true);
    void acquireWakeLock();

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => handlePositionSuccess(pos, false),
      handlePositionError,
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 15000,
      }
    );
  }, [acquireWakeLock, handlePositionError, handlePositionSuccess]);

  const syncFixNow = useCallback(() => {
    if (!targetRef.current.canBroadcast || !targetRef.current.requestId) return;
    if (!('geolocation' in navigator)) {
      setErrorCode('unsupported');
      setErrorMessage('Geolocation API is not supported on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => handlePositionSuccess(pos, true),
      handlePositionError,
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 12000,
      }
    );
  }, [handlePositionError, handlePositionSuccess]);

  // Stop broadcasting automatically if request finishes, changes to null, or component unmounts
  useEffect(() => {
    if (
      isTracking &&
      (!requestId ||
        !canBroadcast ||
        requestStatus === 'completed' ||
        requestStatus === 'cancelled')
    ) {
      stopTracking();
    }
  }, [isTracking, requestId, requestStatus, canBroadcast, stopTracking]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      void releaseWakeLock();
    };
  }, [releaseWakeLock]);

  return {
    isTracking,
    isSyncing,
    wakeLockActive,
    lastFix,
    lastSyncedAt,
    syncCount,
    errorCode,
    errorMessage,
    startTracking,
    stopTracking,
    syncFixNow,
  };
}
