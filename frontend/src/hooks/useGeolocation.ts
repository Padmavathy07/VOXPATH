import { useLocationContext } from '../contexts/LocationContext';

export type { GeoState, LocationSource, LocationStatus } from '../contexts/LocationContext';

export function useGeolocation() {
  return useLocationContext();
}
