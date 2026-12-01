import type { RouteStep } from '../types';

const EARTH_RADIUS_M = 6371000;

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dPhi = toRad(lat2 - lat1);
  const dLam = toRad(lng2 - lng1);
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dLam / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function pointToSegmentProjection(
  pLat: number,
  pLng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number
): { distM: number; projLat: number; projLng: number } {
  const cosLat = Math.max(Math.cos((pLat * Math.PI) / 180), 0.1);
  const mLat = 111320;
  const mLng = 111320 * cosLat;

  const ax = (aLng - pLng) * mLng;
  const ay = (aLat - pLat) * mLat;
  const bx = (bLng - pLng) * mLng;
  const by = (bLat - pLat) * mLat;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    return { distM: Math.hypot(ax, ay), projLat: aLat, projLng: aLng };
  }
  const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
  const px = ax + t * dx;
  const py = ay + t * dy;
  return {
    distM: Math.hypot(px, py),
    projLat: aLat + t * (bLat - aLat),
    projLng: aLng + t * (bLng - aLng),
  };
}

export interface RouteProjection {
  distanceFromRouteM: number;
  closestSegmentIndex: number;
  remainingDistanceM: number;
  totalDistanceM: number;
  progressPct: number;
}

export function projectPointOntoRoute(
  lat: number,
  lng: number,
  coordsLngLat: [number, number][]
): RouteProjection {
  if (!coordsLngLat || coordsLngLat.length === 0) {
    return {
      distanceFromRouteM: Infinity,
      closestSegmentIndex: 0,
      remainingDistanceM: 0,
      totalDistanceM: 0,
      progressPct: 0,
    };
  }
  if (coordsLngLat.length === 1) {
    const d = haversineMeters(lat, lng, coordsLngLat[0][1], coordsLngLat[0][0]);
    return {
      distanceFromRouteM: d,
      closestSegmentIndex: 0,
      remainingDistanceM: d,
      totalDistanceM: d,
      progressPct: 0,
    };
  }

  const segLengths: number[] = [];
  let totalDistanceM = 0;
  for (let i = 0; i < coordsLngLat.length - 1; i++) {
    const len = haversineMeters(
      coordsLngLat[i][1],
      coordsLngLat[i][0],
      coordsLngLat[i + 1][1],
      coordsLngLat[i + 1][0]
    );
    segLengths.push(len);
    totalDistanceM += len;
  }

  let minDist = Infinity;
  let bestIdx = 0;
  let bestProjLat = coordsLngLat[0][1];
  let bestProjLng = coordsLngLat[0][0];

  for (let i = 0; i < coordsLngLat.length - 1; i++) {
    const proj = pointToSegmentProjection(
      lat,
      lng,
      coordsLngLat[i][1],
      coordsLngLat[i][0],
      coordsLngLat[i + 1][1],
      coordsLngLat[i + 1][0]
    );
    if (proj.distM < minDist) {
      minDist = proj.distM;
      bestIdx = i;
      bestProjLat = proj.projLat;
      bestProjLng = proj.projLng;
    }
  }

  let remainingDistanceM = haversineMeters(
    bestProjLat,
    bestProjLng,
    coordsLngLat[bestIdx + 1][1],
    coordsLngLat[bestIdx + 1][0]
  );
  for (let i = bestIdx + 1; i < segLengths.length; i++) {
    remainingDistanceM += segLengths[i];
  }

  const progressPct =
    totalDistanceM > 0
      ? Math.max(0, Math.min(100, Math.round(((totalDistanceM - remainingDistanceM) / totalDistanceM) * 100)))
      : 0;

  return {
    distanceFromRouteM: minDist,
    closestSegmentIndex: bestIdx,
    remainingDistanceM,
    totalDistanceM,
    progressPct,
  };
}

export function estimateRemainingSeconds(
  remainingDistanceM: number,
  totalDistanceM: number,
  totalDurationS: number
): number | null {
  if (totalDistanceM <= 0 || totalDurationS <= 0 || !Number.isFinite(remainingDistanceM)) {
    return null;
  }
  const ratio = Math.max(0, Math.min(1, remainingDistanceM / totalDistanceM));
  return Math.round(totalDurationS * ratio);
}

export function findActiveStepIndex(
  lat: number,
  lng: number,
  steps: RouteStep[],
  currentIdx: number
): number {
  if (!steps || steps.length === 0) return 0;
  const start = Math.max(0, Math.min(currentIdx, steps.length - 1));
  for (let i = start; i < steps.length; i++) {
    const loc = steps[i].location;
    if (loc && loc.length >= 2) {
      const distToManeuver = haversineMeters(lat, lng, loc[1], loc[0]);
      if (i > start && distToManeuver <= 25) {
        return i;
      }
    }
  }
  return start;
}
