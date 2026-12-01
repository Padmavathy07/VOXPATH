import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { haversineMeters } from '../utils/geo';

export type LocationSource = 'gps' | 'manual' | 'none';
export type LocationStatus =
  | 'idle'
  | 'requesting'
  | 'watching'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'insecure';

export interface GeoState {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  heading: number | null;
  speed: number | null;
  updatedAt: string | null;
  watching: boolean;
  source: LocationSource;
  status: LocationStatus;
  error: string | null;
}

const INITIAL_GEO: GeoState = {
  latitude: null,
  longitude: null,
  accuracy: null,
  heading: null,
  speed: null,
  updatedAt: null,
  watching: false,
  source: 'none',
  status: 'idle',
  error: null,
};

interface LocationContextValue {
  geo: GeoState;
  startWatching: () => void;
  stopWatching: () => void;
  requestLocation: () => void;
  setManualLocation: (lat: number, lng: number) => void;
  clearLocation: () => void;
}

const LocationContext = createContext<LocationContextValue | null>(null);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [geo, setGeo] = useState<GeoState>(INITIAL_GEO);
  const watchIdRef = useRef<number | null>(null);
  const lastAcceptRef = useRef<{ lat: number; lng: number; acc: number; ts: number } | null>(null);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGeo((prev) => ({
      ...prev,
      watching: false,
      status: prev.latitude !== null ? (prev.source === 'gps' ? 'idle' : prev.status) : 'idle',
    }));
  }, []);

  const startWatching = useCallback(() => {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setGeo((prev) => ({
        ...prev,
        watching: false,
        status: 'insecure',
        error:
          'GPS requires a secure origin (HTTPS or localhost). Open VOXPATH over HTTPS or http://localhost:5173.',
      }));
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeo((prev) => ({
        ...prev,
        watching: false,
        status: 'unavailable',
        error: 'Browser Geolocation API is not supported on this device.',
      }));
      return;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    setGeo((prev) => ({
      ...prev,
      watching: true,
      status: 'requesting',
      error: null,
    }));

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        const nextAcc = Math.round(pos.coords.accuracy);
        const now = Date.now();

        const prev = lastAcceptRef.current;
        if (prev) {
          const moved = haversineMeters(prev.lat, prev.lng, nextLat, nextLng);
          const elapsed = now - prev.ts;
          const accImproved = prev.acc - nextAcc > 20;
          if (moved < 2 && elapsed < 1500 && !accImproved) {
            return;
          }
        }

        lastAcceptRef.current = { lat: nextLat, lng: nextLng, acc: nextAcc, ts: now };
        setGeo({
          latitude: nextLat,
          longitude: nextLng,
          accuracy: nextAcc,
          heading: pos.coords.heading ?? null,
          speed: pos.coords.speed ?? null,
          updatedAt: new Date(pos.timestamp || now).toISOString(),
          watching: true,
          source: 'gps',
          status: 'watching',
          error: null,
        });
      },
      (err) => {
        let status: LocationStatus = 'unavailable';
        let errorMsg = 'GPS position is currently unavailable.';
        if (err.code === 1) {
          status = 'denied';
          errorMsg =
            'Location permission was denied. Enable location access in browser settings or pick a point manually on the map.';
          if (watchIdRef.current !== null) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
          }
        } else if (err.code === 2) {
          status = 'unavailable';
          errorMsg = 'GPS signal unavailable. Move outdoors or pick a location manually.';
        } else if (err.code === 3) {
          status = 'timeout';
          errorMsg = 'GPS fix timed out. Waiting for signal or try again.';
        }
        setGeo((prev) => ({
          ...prev,
          watching: err.code !== 1 && prev.watching,
          status,
          error: errorMsg,
        }));
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 5000,
      }
    );
  }, []);

  const setManualLocation = useCallback((lat: number, lng: number) => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    lastAcceptRef.current = null;
    setGeo({
      latitude: lat,
      longitude: lng,
      accuracy: null,
      heading: null,
      speed: null,
      updatedAt: new Date().toISOString(),
      watching: false,
      source: 'manual',
      status: 'idle',
      error: null,
    });
  }, []);

  const clearLocation = useCallback(() => {
    stopWatching();
    lastAcceptRef.current = null;
    setGeo(INITIAL_GEO);
  }, [stopWatching]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return (
    <LocationContext.Provider
      value={{
        geo,
        startWatching,
        stopWatching,
        requestLocation: startWatching,
        setManualLocation,
        clearLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocationContext must be used inside LocationProvider');
  }
  return ctx;
}
