import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { AccessibilityReport, RouteOption } from '../types';

export interface MapCanvasProps {
  center: [number, number];
  zoom?: number;
  reports?: AccessibilityReport[];
  userLocation?: [number, number] | null;
  userAccuracyM?: number | null;
  followUser?: boolean;
  recenterTrigger?: number;
  routes?: RouteOption[];
  selectedRouteIndex?: number;
  pickedPoint?: [number, number] | null;
  manualOriginPoint?: [number, number] | null;
  destinationPoint?: [number, number] | null;
  onSelectReport?: (report: AccessibilityReport) => void;
  onMapClick?: (lat: number, lng: number) => void;
  heightClass?: string;
}

const STATUS_COLOR: Record<string, string> = {
  verified: '#0D9488',
  resolved: '#16A34A',
  pending_verification: '#F59E0B',
  submitted: '#1C3D73',
  rejected: '#DC2626',
  expired: '#64748B',
};

function createPinIcon(color: string, label: string, isSample: boolean) {
  const border = isSample ? '2px dashed #0F2447' : '2px solid #FFFFFF';
  return L.divIcon({
    className: 'vox-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${color};border:${border};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;box-shadow:0 2px 8px rgba(0,0,0,0.28);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function categoryGlyph(category: string): string {
  switch (category) {
    case 'pothole':
      return 'P';
    case 'construction_materials':
      return 'C';
    case 'road_barrier':
      return 'B';
    case 'blocked_footpath':
    case 'footpath_obstruction':
      return 'F';
    case 'ramp':
      return 'R';
    case 'stairs':
      return 'S';
    default:
      return '!';
  }
}

export function MapCanvas({
  center,
  zoom = 14,
  reports = [],
  userLocation = null,
  userAccuracyM = null,
  followUser = false,
  recenterTrigger = 0,
  routes = [],
  selectedRouteIndex = 0,
  pickedPoint = null,
  manualOriginPoint = null,
  destinationPoint = null,
  onSelectReport,
  onMapClick,
  heightClass = 'h-[420px]',
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapClickRef.current?.(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    layersRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  // Only recenter automatically when explicitly requested via recenterTrigger or followUser
  useEffect(() => {
    if (!mapRef.current) return;
    if (recenterTrigger > 0) {
      mapRef.current.setView(center, zoom, { animate: true });
    }
  }, [recenterTrigger]);

  useEffect(() => {
    if (!mapRef.current || !followUser || !userLocation) return;
    mapRef.current.panTo(userLocation, { animate: true });
  }, [followUser, userLocation?.[0], userLocation?.[1]]);

  useEffect(() => {
    const group = layersRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    if (userLocation) {
      if (userAccuracyM && userAccuracyM > 0) {
        L.circle(userLocation, {
          radius: Math.min(userAccuracyM, 500),
          color: '#2563EB',
          weight: 1,
          fillColor: '#3B82F6',
          fillOpacity: 0.14,
        }).addTo(group);
      }
      L.circleMarker(userLocation, {
        radius: 9,
        color: '#FFFFFF',
        weight: 3,
        fillColor: '#2563EB',
        fillOpacity: 1,
      })
        .bindPopup(
          `Your Live GPS Position${userAccuracyM ? ` (±${userAccuracyM}m)` : ''}`
        )
        .addTo(group);
    }

    if (manualOriginPoint) {
      L.marker(manualOriginPoint, {
        icon: createPinIcon('#F59E0B', 'O', false),
        title: 'Manual Origin Pin',
      })
        .bindPopup('Manual Origin')
        .addTo(group);
    }

    if (destinationPoint) {
      L.marker(destinationPoint, {
        icon: createPinIcon('#0F2447', 'D', false),
        title: 'Destination',
      })
        .bindPopup('Destination')
        .addTo(group);
    }

    if (pickedPoint) {
      L.circleMarker(pickedPoint, {
        radius: 10,
        color: '#DC2626',
        weight: 3,
        fillColor: '#F59E0B',
        fillOpacity: 0.9,
      })
        .bindPopup('Selected coordinate')
        .addTo(group);
    }

    routes.forEach((route, idx) => {
      const coords = (route.geometry_geojson?.coordinates || []).map(
        ([lng, lat]) => [lat, lng] as [number, number]
      );
      if (coords.length > 0) {
        const isSelected = idx === selectedRouteIndex;
        L.polyline(coords, {
          color: isSelected ? '#0F2447' : '#64748B',
          weight: isSelected ? 6 : 4,
          opacity: isSelected ? 0.92 : 0.55,
          dashArray: isSelected ? undefined : '6 6',
        }).addTo(group);
      }
    });

    reports.forEach((report) => {
      const color =
        report.is_sample
          ? '#64748B'
          : report.category === 'ramp' && report.status === 'verified'
            ? '#0D9488'
            : STATUS_COLOR[report.status] || '#0F2447';
      const marker = L.marker([report.latitude, report.longitude], {
        icon: createPinIcon(color, categoryGlyph(report.category), report.is_sample),
        title: report.is_sample ? `[SAMPLE] ${report.title}` : report.title,
      });
      marker.on('click', () => {
        onSelectReport?.(report);
      });
      marker.addTo(group);
    });
  }, [
    reports,
    userLocation,
    userAccuracyM,
    routes,
    selectedRouteIndex,
    pickedPoint,
    manualOriginPoint,
    destinationPoint,
    onSelectReport,
  ]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-2xl border border-vox-navy/15 overflow-hidden ${heightClass}`}
      role="region"
      aria-label="Interactive OpenStreetMap accessibility map"
    />
  );
}
