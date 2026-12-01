import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  LocateFixed,
  Navigation,
  Pause,
  Play,
  Search,
  ShieldAlert,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DemoDataBadge } from '../components/DemoDataBadge';
import { MapCanvas } from '../components/MapCanvas';
import { SoundwaveButton } from '../components/SoundwaveButton';
import { useNotifications } from '../contexts/NotificationContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { useSpeechOutput } from '../hooks/useSpeechOutput';
import { apiRequest } from '../services/api';
import { AccessibilityReport, RouteCompareResponse } from '../types';
import {
  estimateRemainingSeconds,
  findActiveStepIndex,
  haversineMeters,
  projectPointOntoRoute,
} from '../utils/geo';

const DEFAULT_VIEW: [number, number] = [13.0418, 80.2341];

export function RouteComparisonPage() {
  const { geo, startWatching, stopWatching } = useGeolocation();
  const { stop: stopSpeech } = useSpeechOutput();
  const { notifyMultimodal, unlockSpeech } = useNotifications();

  const [originSource, setOriginSource] = useState<'gps' | 'manual'>('gps');
  const [manualOrigin, setManualOrigin] = useState<[number, number] | null>(null);
  const [destination, setDestination] = useState<[number, number] | null>(null);
  const [destQuery, setDestQuery] = useState('');
  const [destLabel, setDestLabel] = useState<string>('');
  const [destSearchError, setDestSearchError] = useState<string | null>(null);
  const [searchingDest, setSearchingDest] = useState(false);

  const [avoidCategories, setAvoidCategories] = useState<string[]>([
    'construction_materials',
    'pothole',
    'blocked_footpath',
  ]);
  const [preferRamps, setPreferRamps] = useState(true);
  const [includeSample, setIncludeSample] = useState(false);
  const [clickMode, setClickMode] = useState<'dest' | 'origin'>('dest');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RouteCompareResponse | null>(null);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [recenterTrigger, setRecenterTrigger] = useState(0);

  // Live pedestrian navigation state
  const [navState, setNavState] = useState<'idle' | 'active' | 'paused'>('idle');
  const [voiceGuidance, setVoiceGuidance] = useState(true);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [offRouteNotice, setOffRouteNotice] = useState<string | null>(null);
  const [arrived, setArrived] = useState(false);
  const lastSpokenStepRef = useRef<number>(-1);
  const lastRecalcAtRef = useRef<number>(0);
  const recalcInFlightRef = useRef<boolean>(false);

  const effectiveOrigin: [number, number] | null =
    originSource === 'gps'
      ? geo.latitude !== null && geo.longitude !== null
        ? [geo.latitude, geo.longitude]
        : null
      : manualOrigin;

  const toggleAvoid = (cat: string) => {
    setAvoidCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const fetchRoutes = useCallback(
    async (
      origLat: number,
      origLng: number,
      destLat: number,
      destLng: number,
      keepNav = false
    ) => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<RouteCompareResponse>('/routes/compare', {
          method: 'POST',
          body: JSON.stringify({
            origin_lat: origLat,
            origin_lng: origLng,
            dest_lat: destLat,
            dest_lng: destLng,
            avoid_categories: avoidCategories,
            prefer_ramps: preferRamps,
            include_sample: includeSample,
          }),
        });
        setResult(res);
        setSelectedRouteIdx(0);
        setActiveStepIdx(0);
        lastSpokenStepRef.current = -1;
        setArrived(false);
        if (!keepNav) {
          setNavState('idle');
        }
        return res;
      } catch (err: any) {
        setError(err?.message || 'Unable to compare pedestrian routes right now.');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [avoidCategories, preferRamps, includeSample]
  );

  const handleCompareClick = async () => {
    if (!effectiveOrigin) {
      setError(
        originSource === 'gps'
          ? 'Live GPS position is not active yet. Click "Start GPS" or switch Origin Mode to Manual.'
          : 'Click on the map to set a manual origin point.'
      );
      return;
    }
    if (!destination) {
      setError('Please search for a destination or click on the map to set your destination.');
      return;
    }
    await fetchRoutes(effectiveOrigin[0], effectiveOrigin[1], destination[0], destination[1]);
    setRecenterTrigger((t) => t + 1);
  };

  const handleSearchDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destQuery.trim()) return;
    setSearchingDest(true);
    setDestSearchError(null);
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          destQuery.trim()
        )}`
      );
      const data = await resp.json();
      if (Array.isArray(data) && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lng = parseFloat(data[0].lon);
        setDestination([lat, lng]);
        setDestLabel(data[0].display_name || destQuery.trim());
        setRecenterTrigger((t) => t + 1);
      } else {
        setDestSearchError('No matching destination found. Try adding city name or tap on the map.');
      }
    } catch {
      setDestSearchError(
        'Destination geocoding unavailable. You can still click directly on the map to set a destination.'
      );
    } finally {
      setSearchingDest(false);
    }
  };

  const activeRoute = result?.routes?.[selectedRouteIdx] || null;

  const projection = useMemo(() => {
    if (
      !activeRoute ||
      geo.latitude === null ||
      geo.longitude === null ||
      !activeRoute.geometry_geojson?.coordinates?.length
    ) {
      return null;
    }
    return projectPointOntoRoute(
      geo.latitude,
      geo.longitude,
      activeRoute.geometry_geojson.coordinates
    );
  }, [activeRoute, geo.latitude, geo.longitude]);

  const remainingSeconds = useMemo(() => {
    if (!projection || !activeRoute) return null;
    return estimateRemainingSeconds(
      projection.remainingDistanceM,
      activeRoute.distance_m,
      activeRoute.duration_s
    );
  }, [projection, activeRoute]);

  const startNavigation = () => {
    if (!activeRoute || !destination) {
      setError('Find a pedestrian route first before starting live navigation.');
      return;
    }
    unlockSpeech();
    setOriginSource('gps');
    if (!geo.watching) {
      startWatching();
    }
    setNavState('active');
    setOffRouteNotice(null);
    setArrived(false);
    setRecenterTrigger((t) => t + 1);
    const firstStep = activeRoute.steps[0]?.instruction || `Heading toward ${destLabel || 'destination'}`;
    notifyMultimodal({
      title: 'Navigation Started',
      message: firstStep,
      spokenMessage: `Starting pedestrian navigation. ${firstStep}`,
      severity: 'info',
      category: 'navigation',
      source: 'navigation',
      suppressVoice: !voiceGuidance,
    });
    lastSpokenStepRef.current = 0;
  };

  const pauseNavigation = () => {
    setNavState('paused');
    stopSpeech();
  };

  const resumeNavigation = () => {
    unlockSpeech();
    if (!geo.watching) startWatching();
    setNavState('active');
    if (activeRoute?.steps[activeStepIdx]) {
      const instr = activeRoute.steps[activeStepIdx].instruction;
      notifyMultimodal({
        title: 'Navigation Resumed',
        message: instr,
        spokenMessage: `Resuming navigation. ${instr}`,
        severity: 'info',
        category: 'navigation',
        source: 'navigation',
        suppressVoice: !voiceGuidance,
      });
    }
  };

  const endNavigation = () => {
    setNavState('idle');
    setOffRouteNotice(null);
    stopSpeech();
  };

  useEffect(() => {
    if (
      navState !== 'active' ||
      !activeRoute ||
      !destination ||
      geo.latitude === null ||
      geo.longitude === null ||
      geo.source !== 'gps'
    ) {
      return;
    }

    const distToDest = haversineMeters(
      geo.latitude,
      geo.longitude,
      destination[0],
      destination[1]
    );
    if (distToDest <= 20 && !arrived) {
      setArrived(true);
      setNavState('idle');
      notifyMultimodal({
        title: 'Destination Reached',
        message: `You have arrived within ${Math.round(distToDest)}m of your destination.`,
        spokenMessage: 'You have arrived near your destination. Ending pedestrian navigation.',
        severity: 'success',
        category: 'navigation',
        source: 'navigation',
        suppressVoice: !voiceGuidance,
      });
      return;
    }

    if (activeRoute.steps.length > 0) {
      const nextStepIdx = findActiveStepIndex(
        geo.latitude,
        geo.longitude,
        activeRoute.steps,
        activeStepIdx
      );
      if (nextStepIdx !== activeStepIdx) {
        setActiveStepIdx(nextStepIdx);
      }
      if (lastSpokenStepRef.current !== nextStepIdx) {
        lastSpokenStepRef.current = nextStepIdx;
        const step = activeRoute.steps[nextStepIdx];
        if (step) {
          notifyMultimodal({
            title: `Turn Instruction (${nextStepIdx + 1}/${activeRoute.steps.length})`,
            message: `${step.instruction} (${Math.round(step.distance_m)}m)`,
            spokenMessage: `${step.instruction}. ${Math.round(step.distance_m)} meters.`,
            severity: 'info',
            category: 'navigation',
            source: 'navigation',
            suppressVoice: !voiceGuidance,
          });
        }
      }
    }

    if (
      projection &&
      projection.distanceFromRouteM > 45 &&
      (geo.accuracy === null || geo.accuracy <= 60)
    ) {
      const now = Date.now();
      if (!recalcInFlightRef.current && now - lastRecalcAtRef.current >= 15000) {
        lastRecalcAtRef.current = now;
        recalcInFlightRef.current = true;
        const offMsg = `Off route by ${Math.round(projection.distanceFromRouteM)}m. Recalculating from live GPS...`;
        setOffRouteNotice(offMsg);
        notifyMultimodal({
          title: 'Off-Route Warning',
          message: offMsg,
          spokenMessage: 'Off route detected. Recalculating pedestrian route.',
          severity: 'warning',
          category: 'navigation',
          source: 'navigation',
          suppressVoice: !voiceGuidance,
        });
        fetchRoutes(geo.latitude, geo.longitude, destination[0], destination[1], true).finally(
          () => {
            recalcInFlightRef.current = false;
            setOffRouteNotice(null);
          }
        );
      }
    } else if (offRouteNotice && projection && projection.distanceFromRouteM <= 35) {
      setOffRouteNotice(null);
    }
  }, [
    navState,
    geo.latitude,
    geo.longitude,
    geo.accuracy,
    geo.source,
    activeRoute,
    destination,
    projection,
    activeStepIdx,
    voiceGuidance,
    arrived,
    fetchRoutes,
    notifyMultimodal,
    offRouteNotice,
  ]);

  const mapReports: AccessibilityReport[] = (result?.area_reports || []).map((a) => ({
    id: a.id,
    title: a.title,
    category: a.category,
    severity: (a.severity as 'low' | 'medium' | 'high') || 'medium',
    status: a.status,
    is_sample: a.is_sample,
    latitude: a.latitude,
    longitude: a.longitude,
    description: a.title,
    address_hint: null,
    source: a.source || 'map',
    reporter_id: null,
    ai_confidence: null,
    flag_count: 0,
    duplicate_of_id: null,
    created_at: a.created_at || new Date().toISOString(),
    updated_at: a.created_at || new Date().toISOString(),
    evidence_items: [],
    verifications: [],
  }));

  const mapCenter: [number, number] =
    effectiveOrigin && destination
      ? [(effectiveOrigin[0] + destination[0]) / 2, (effectiveOrigin[1] + destination[1]) / 2]
      : effectiveOrigin || destination || DEFAULT_VIEW;

  return (
    <div className="w-full space-y-4">
      {/* Glassmorphic Route & GPS Control Panel */}
      <div className="vox-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              VOX ROUTE – Live Pedestrian Navigation
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Uses real browser GPS and OSRM walking directions with reported accessibility barriers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!geo.watching ? (
              <button type="button" onClick={startWatching} className="vox-btn-teal text-sm">
                <LocateFixed size={18} />
                <span>Start GPS</span>
              </button>
            ) : (
              <button type="button" onClick={stopWatching} className="vox-btn-danger text-sm">
                <Square size={16} />
                <span>Stop GPS</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setRecenterTrigger((t) => t + 1)}
              className="vox-btn-secondary text-sm"
            >
              <Crosshair size={18} />
              <span>Recenter Map</span>
            </button>
          </div>
        </div>

        {/* GPS & Origin Status */}
        <div className="vox-surface-subtle p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
          <div>
            <strong>Origin ({originSource === 'gps' ? 'Live GPS' : 'Manual Pin'}):</strong>{' '}
            {effectiveOrigin ? (
              <span>
                {effectiveOrigin[0].toFixed(5)}, {effectiveOrigin[1].toFixed(5)}
                {originSource === 'gps' && geo.accuracy !== null ? ` (±${geo.accuracy}m)` : ''}
              </span>
            ) : (
              <span className="text-slate-600 dark:text-slate-400">
                {geo.error || 'GPS not started yet — click Start GPS or switch to Manual Origin.'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOriginSource('gps');
                if (!geo.watching) startWatching();
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold min-h-[36px] ${
                originSource === 'gps'
                  ? 'bg-[#132238] text-white dark:bg-amber-400 dark:text-slate-950'
                  : 'bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15'
              }`}
            >
              Use Live GPS
            </button>
            <button
              type="button"
              onClick={() => {
                setOriginSource('manual');
                setClickMode('origin');
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold min-h-[36px] ${
                originSource === 'manual'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15'
              }`}
            >
              Manual Origin
            </button>
          </div>
        </div>

        {/* Destination Search & Map Picker */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <form onSubmit={handleSearchDestination} className="lg:col-span-7 flex gap-2">
            <input
              type="text"
              value={destQuery}
              onChange={(e) => setDestQuery(e.target.value)}
              placeholder="Search destination address or landmark (OpenStreetMap)..."
              aria-label="Search destination"
              className="vox-input flex-1 text-sm"
            />
            <button type="submit" disabled={searchingDest} className="vox-btn-secondary py-2.5 px-4 text-sm min-h-[44px]">
              <Search size={16} />
              <span>{searchingDest ? 'Finding...' : 'Search'}</span>
            </button>
          </form>

          <div className="vox-surface-subtle lg:col-span-5 flex flex-wrap items-center justify-between gap-2 text-xs px-3.5 py-2.5 min-h-[44px]">
            <span>
              <strong>Destination:</strong>{' '}
              {destination
                ? `${destLabel ? `${destLabel.slice(0, 32)} ` : ''}(${destination[0].toFixed(4)}, ${destination[1].toFixed(4)})`
                : 'Not set (search or click map)'}
            </span>
            <button
              type="button"
              onClick={() => setClickMode((m) => (m === 'dest' ? 'origin' : 'dest'))}
              className="font-bold underline text-[#132238] dark:text-amber-300"
            >
              Click sets: {clickMode.toUpperCase()}
            </button>
          </div>
        </div>
        {destSearchError && (
          <p className="text-xs text-red-700 dark:text-red-300 font-semibold">{destSearchError}</p>
        )}

        {/* Pill Avoidance Toggles + Sample Data */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mr-1">
            Preferences:
          </span>
          {[
            ['pothole', 'Avoid Potholes'],
            ['construction_materials', 'Construction'],
            ['blocked_footpath', 'Blocked Footpaths'],
            ['stairs', 'Avoid Stairs'],
          ].map(([code, label]) => {
            const active = avoidCategories.includes(code);
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => toggleAvoid(code)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors min-h-[36px] ${
                  active
                    ? 'bg-[#132238] text-white border-[#132238] dark:bg-amber-400 dark:text-slate-950 dark:border-amber-400'
                    : 'bg-white/80 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/15'
                }`}
              >
                {label}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={preferRamps}
            onClick={() => setPreferRamps((v) => !v)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors min-h-[36px] ${
              preferRamps
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white/80 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/15'
            }`}
          >
            Prefer Ramps
          </button>
          <label className="vox-surface-subtle inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer ml-auto min-h-[36px]">
            <input
              type="checkbox"
              checked={includeSample}
              onChange={(e) => setIncludeSample(e.target.checked)}
              className="accent-[#132238] dark:accent-amber-400"
            />
            <span>Include Sample Data</span>
          </label>
        </div>

        {/* Route Action Row */}
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={handleCompareClick} disabled={loading} className="vox-btn-primary">
            <Navigation size={18} />
            <span>{loading ? 'Calculating Walking Route...' : 'Find Walking Routes'}</span>
          </button>

          {activeRoute && navState === 'idle' && (
            <button type="button" onClick={startNavigation} className="vox-btn-teal">
              <Play size={18} />
              <span>Start Navigation</span>
            </button>
          )}
          {navState === 'active' && (
            <>
              <button type="button" onClick={pauseNavigation} className="vox-btn-secondary">
                <Pause size={18} />
                <span>Pause Navigation</span>
              </button>
              <button type="button" onClick={endNavigation} className="vox-btn-danger">
                <Square size={16} />
                <span>End Navigation</span>
              </button>
            </>
          )}
          {navState === 'paused' && (
            <>
              <button type="button" onClick={resumeNavigation} className="vox-btn-teal">
                <Play size={18} />
                <span>Resume Navigation</span>
              </button>
              <button type="button" onClick={endNavigation} className="vox-btn-danger">
                <Square size={16} />
                <span>End Navigation</span>
              </button>
            </>
          )}

          <div className="ml-auto">
            <SoundwaveButton active={navState === 'active' && voiceGuidance}>
              <button
                type="button"
                onClick={() => setVoiceGuidance((v) => !v)}
                className="vox-btn-secondary text-sm"
              >
                {voiceGuidance ? <Volume2 size={18} /> : <VolumeX size={18} />}
                <span>Voice Guidance: {voiceGuidance ? 'On' : 'Off'}</span>
              </button>
            </SoundwaveButton>
          </div>
        </div>
      </div>

      {/* Live Navigation HUD */}
      {activeRoute && navState !== 'idle' && (
        <section
          className="vox-card border-2 border-teal-500 bg-teal-50/90 dark:bg-teal-950/50 p-5 space-y-3"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-extrabold text-lg">
              {navState === 'paused' ? 'Navigation Paused' : 'Active Pedestrian Navigation'}
            </div>
            {projection && (
              <div className="text-sm font-bold text-teal-700 dark:text-teal-200">
                Progress: {projection.progressPct}% • Remaining:{' '}
                {projection.remainingDistanceM >= 1000
                  ? `${(projection.remainingDistanceM / 1000).toFixed(2)} km`
                  : `${Math.round(projection.remainingDistanceM)} m`}
                {remainingSeconds !== null && ` (~${Math.max(1, Math.round(remainingSeconds / 60))} min)`}
              </div>
            )}
          </div>

          {projection && (
            <div className="h-2.5 w-full rounded-full bg-white dark:bg-slate-900 overflow-hidden border border-teal-500/30">
              <div
                className="h-full bg-teal-600 dark:bg-teal-400 transition-all"
                style={{ width: `${projection.progressPct}%` }}
              />
            </div>
          )}

          {activeRoute.steps[activeStepIdx] && (
            <div className="vox-surface-subtle p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase text-teal-700 dark:text-teal-300">
                  Next Turn ({activeStepIdx + 1}/{activeRoute.steps.length})
                </div>
                <div className="text-base font-extrabold">
                  {activeRoute.steps[activeStepIdx].instruction}
                </div>
              </div>
              <div className="text-sm font-bold text-slate-600 dark:text-slate-300 shrink-0">
                {Math.round(activeRoute.steps[activeStepIdx].distance_m)}m
              </div>
            </div>
          )}

          {offRouteNotice && (
            <div
              role="alert"
              className="rounded-xl bg-amber-100 dark:bg-amber-950/80 border border-amber-400 p-3 text-sm font-semibold text-amber-950 dark:text-amber-100"
            >
              {offRouteNotice}
            </div>
          )}
        </section>
      )}

      {arrived && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border-2 border-emerald-500 p-4 font-bold text-emerald-950 dark:text-emerald-100">
          Arrived within 20 meters of your destination.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-700 p-4 text-sm text-red-900 dark:text-red-100"
        >
          {error}
        </div>
      )}

      {/* Edge-to-Edge Map + Route Option A/B Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8">
          <MapCanvas
            center={mapCenter}
            zoom={14}
            reports={mapReports}
            userLocation={
              geo.latitude !== null && geo.longitude !== null
                ? [geo.latitude, geo.longitude]
                : null
            }
            userAccuracyM={geo.accuracy}
            followUser={navState === 'active'}
            recenterTrigger={recenterTrigger}
            manualOriginPoint={originSource === 'manual' ? manualOrigin : null}
            destinationPoint={destination}
            routes={result?.routes || []}
            selectedRouteIndex={selectedRouteIdx}
            onMapClick={(lat, lng) => {
              if (clickMode === 'dest') {
                setDestination([lat, lng]);
                setDestLabel('Selected on map');
              } else {
                setOriginSource('manual');
                setManualOrigin([lat, lng]);
              }
            }}
            heightClass="h-[calc(100dvh-16rem)] min-h-[420px]"
          />
        </div>

        <div className="xl:col-span-4 space-y-3">
          {!result ? (
            <div className="vox-card p-5 text-sm text-slate-600 dark:text-slate-400">
              Set your origin (Live GPS or Manual) and destination, then click{' '}
              <strong>Find Walking Routes</strong> to inspect distance, travel time, turn-by-turn
              steps, and reported barriers.
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/40 p-3 text-xs text-amber-950 dark:text-amber-100 flex items-start gap-2">
                <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                <span>{result.safety_disclaimer}</span>
              </div>

              {!result.routing_available && (
                <div className="vox-card border-amber-400 bg-amber-50/90 dark:bg-amber-950/40 p-4 text-sm space-y-2">
                  <div className="font-bold flex items-center gap-2">
                    <AlertTriangle size={18} /> Routing Service Unavailable
                  </div>
                  <p>{result.message}</p>
                </div>
              )}

              {result.routes.map((route, idx) => (
                <button
                  key={route.route_index}
                  type="button"
                  onClick={() => {
                    setSelectedRouteIdx(idx);
                    setActiveStepIdx(0);
                  }}
                  className={`w-full text-left vox-card p-4 border-2 transition-all space-y-2 ${
                    selectedRouteIdx === idx
                      ? 'border-[#132238] dark:border-amber-400 shadow-card'
                      : 'border-transparent opacity-85 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold">
                      Route {String.fromCharCode(65 + idx)}: {route.summary}
                    </span>
                    <span className="rounded-full bg-[#132238] dark:bg-amber-400 text-white dark:text-slate-950 px-2.5 py-0.5 text-xs font-bold shrink-0">
                      {route.live_obstacles_count} live
                      {route.sample_obstacles_count > 0 ? ` + ${route.sample_obstacles_count} sample` : ''}
                    </span>
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-300 flex gap-4">
                    <span>{(route.distance_m / 1000).toFixed(2)} km</span>
                    <span>~{Math.max(1, Math.round(route.duration_s / 60))} min walk</span>
                    <span>{route.verified_obstacles_count} verified live</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Updated: {new Date(route.data_freshness).toLocaleTimeString()}
                  </div>
                  {route.barriers.length > 0 && (
                    <div className="pt-1 space-y-1">
                      {route.barriers.slice(0, 3).map((b) => (
                        <div
                          key={b.id}
                          className="vox-surface-subtle text-xs flex items-center justify-between gap-2 p-2"
                        >
                          <span className="truncate">{b.title}</span>
                          {b.is_sample && <DemoDataBadge />}
                        </div>
                      ))}
                    </div>
                  )}
                </button>
              ))}

              {activeRoute && activeRoute.steps.length > 0 && (
                <div className="vox-card p-4 space-y-2 max-h-64 overflow-y-auto">
                  <h3 className="font-extrabold text-sm">Turn-by-Turn Directions</h3>
                  <ol className="space-y-1.5 text-xs">
                    {activeRoute.steps.map((step, i) => (
                      <li
                        key={i}
                        className={`rounded-xl p-2.5 ${
                          navState !== 'idle' && i === activeStepIdx
                            ? 'bg-teal-600 text-white font-bold'
                            : 'vox-surface-subtle'
                        }`}
                      >
                        <div className="flex justify-between gap-2">
                          <span>
                            {i + 1}. {step.instruction}
                          </span>
                          <span className="shrink-0 opacity-80">{Math.round(step.distance_m)}m</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {result.area_reports.length > 0 && result.routes.length === 0 && (
                <div className="vox-card p-4 space-y-2">
                  <h3 className="font-bold text-sm">Known Reports in Area</h3>
                  {result.area_reports.slice(0, 5).map((r) => (
                    <div key={r.id} className="vox-surface-subtle text-xs flex items-center justify-between p-2">
                      <span className="truncate">{r.title}</span>
                      {r.is_sample && <DemoDataBadge />}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
