import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crosshair, Filter, LocateFixed, RefreshCw, Search, Square } from 'lucide-react';
import { DemoDataBadge } from '../components/DemoDataBadge';
import { MapCanvas } from '../components/MapCanvas';
import { SeverityBadge, StatusBadge } from '../components/StatusBadge';
import { useGeolocation } from '../hooks/useGeolocation';
import { apiRequest } from '../services/api';
import { AccessibilityReport } from '../types';

const DEFAULT_MAP_VIEW: [number, number] = [13.0418, 80.2341];

export function MapPage() {
  const { geo, startWatching, stopWatching } = useGeolocation();
  const [reports, setReports] = useState<AccessibilityReport[]>([]);
  const [selected, setSelected] = useState<AccessibilityReport | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [includeSample, setIncludeSample] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_MAP_VIEW);
  const [recenterTrigger, setRecenterTrigger] = useState(0);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all' && statusFilter !== 'nearby' && statusFilter !== 'unverified') {
        params.set('status', statusFilter);
      }
      if (categoryFilter !== 'all') {
        params.set('category', categoryFilter);
      }
      params.set('include_sample', String(includeSample));

      let url = `/map/reports?${params.toString()}`;
      if (statusFilter === 'nearby') {
        if (geo.latitude === null || geo.longitude === null) {
          setReports([]);
          setLoading(false);
          return;
        }
        params.set('lat', String(geo.latitude));
        params.set('lng', String(geo.longitude));
        params.set('radius_m', '2500');
        url = `/map/nearby?${params.toString()}`;
      }

      const rows = await apiRequest<AccessibilityReport[]>(url);
      const filtered =
        statusFilter === 'unverified'
          ? rows.filter((r) => r.status === 'submitted' || r.status === 'pending_verification')
          : rows;
      setReports(filtered);
    } catch {
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, includeSample, geo.latitude, geo.longitude]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchNotice(null);
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          searchQuery.trim()
        )}`
      );
      const data = await resp.json();
      if (Array.isArray(data) && data.length > 0) {
        setMapCenter([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
        setRecenterTrigger((t) => t + 1);
      } else {
        setSearchNotice('No matching location found on OpenStreetMap.');
      }
    } catch {
      setSearchNotice('Location search unavailable offline. Pan or zoom the map directly.');
    }
  };

  const recenterOnUser = () => {
    if (geo.latitude !== null && geo.longitude !== null) {
      setMapCenter([geo.latitude, geo.longitude]);
      setRecenterTrigger((t) => t + 1);
    } else {
      startWatching();
    }
  };

  const liveCount = reports.filter((r) => !r.is_sample).length;
  const sampleCount = reports.filter((r) => r.is_sample).length;

  return (
    <div className="w-full space-y-4">
      {/* Floating Glassmorphic Search & Filter Header */}
      <div className="vox-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              VOX MAP – Accessibility Intelligence
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Showing {liveCount} live report(s)
              {includeSample ? ` and ${sampleCount} sample demo record(s)` : ' (sample data hidden)'}.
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
            <button type="button" onClick={recenterOnUser} className="vox-btn-secondary text-sm">
              <Crosshair size={18} />
              <span>Recenter Map</span>
            </button>
            <button
              type="button"
              onClick={loadReports}
              disabled={loading}
              className="vox-btn-secondary text-sm"
              title="Refresh reports"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Live GPS Status Pill */}
        <div className="vox-surface-subtle px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Actual GPS:</strong>{' '}
            {geo.source === 'gps' && geo.latitude !== null
              ? `${geo.latitude.toFixed(5)}, ${geo.longitude?.toFixed(5)} (±${geo.accuracy ?? '?'}m)`
              : geo.error || 'GPS not started — click Start GPS to track your live position.'}
          </span>
          <span className="text-slate-500 dark:text-slate-400 font-semibold uppercase">
            Status: {geo.status}
          </span>
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <form onSubmit={handleSearch} className="lg:col-span-5 flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search street or neighbourhood..."
              aria-label="Search map location"
              className="vox-input flex-1 text-sm"
            />
            <button type="submit" className="vox-btn-primary py-2.5 px-4 text-sm min-h-[44px]">
              <Search size={16} />
              <span>Find</span>
            </button>
          </form>

          <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
            <Filter size={16} className="text-slate-500 dark:text-slate-400" />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="vox-input py-2 text-sm font-semibold"
            >
              <option value="all">All Reports</option>
              <option value="nearby">Nearby Obstacles (GPS)</option>
              <option value="verified">Verified Live Reports</option>
              <option value="unverified">Unverified Reports</option>
              <option value="resolved">Resolved Reports</option>
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="vox-input py-2 text-sm font-semibold"
            >
              <option value="all">All Categories</option>
              <option value="pothole">Pothole</option>
              <option value="construction_materials">Construction</option>
              <option value="road_barrier">Road Barrier</option>
              <option value="blocked_footpath">Blocked Footpath</option>
              <option value="footpath_obstruction">Footpath Obstruction</option>
              <option value="stairs">Stairs</option>
              <option value="ramp">Accessible Ramp</option>
            </select>

            <label className="vox-surface-subtle inline-flex items-center gap-2 px-3 py-2 text-xs font-bold cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={includeSample}
                onChange={(e) => setIncludeSample(e.target.checked)}
                className="accent-[#132238] dark:accent-amber-400"
              />
              <span>Show Sample Data</span>
            </label>
          </div>
        </div>
        {searchNotice && (
          <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">{searchNotice}</p>
        )}
      </div>

      {/* Edge-to-Edge Map Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8">
          <MapCanvas
            center={mapCenter}
            zoom={13}
            reports={reports}
            userLocation={
              geo.source === 'gps' && geo.latitude !== null && geo.longitude !== null
                ? [geo.latitude, geo.longitude]
                : null
            }
            userAccuracyM={geo.accuracy}
            recenterTrigger={recenterTrigger}
            onSelectReport={(r) => setSelected(r)}
            heightClass="h-[calc(100dvh-16rem)] min-h-[420px]"
          />
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold">Markers:</span>
            <span>Blue Dot = Your Live GPS</span>
            <span>Teal = Verified Live / Ramp</span>
            <span>Amber = Pending Verification</span>
            <span>Navy = Submitted Live</span>
            <span>Green = Resolved</span>
            <span>Slate Dashed = Sample Demo Data</span>
          </div>
        </div>

        {/* Selected Report / Report List Panel */}
        <aside className="vox-card p-5 space-y-4 xl:col-span-4">
          <h2 className="text-lg font-extrabold">
            {selected ? 'Selected Obstacle Details' : `Reports Shown (${reports.length})`}
          </h2>
          {selected ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={selected.status} isSample={selected.is_sample} />
                <SeverityBadge severity={selected.severity} />
                {selected.is_sample && <DemoDataBadge />}
              </div>
              <h3 className="text-lg font-bold">{selected.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">{selected.description}</p>
              <div className="vox-surface-subtle text-xs space-y-1 p-3">
                <div>
                  <strong>Category:</strong> {selected.category.replace(/_/g, ' ')}
                </div>
                <div>
                  <strong>Source:</strong> {selected.source.replace(/_/g, ' ')}
                </div>
                <div>
                  <strong>Coordinates:</strong> {selected.latitude.toFixed(5)},{' '}
                  {selected.longitude.toFixed(5)}
                </div>
                <div>
                  <strong>Reported:</strong> {new Date(selected.created_at).toLocaleString()}
                </div>
                <div>
                  <strong>Updated:</strong> {new Date(selected.updated_at).toLocaleString()}
                </div>
              </div>
              <div className="flex gap-2">
                <Link to={`/reports/${selected.id}`} className="vox-btn-primary flex-1 text-sm">
                  Full Report & History
                </Link>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="vox-btn-secondary text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          ) : reports.length === 0 ? (
            <div className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
              <p>
                {statusFilter === 'nearby' && geo.latitude === null
                  ? 'Start GPS above to search reports near your actual coordinates.'
                  : 'No live community reports match your current filters.'}
              </p>
              {!includeSample && (
                <button
                  type="button"
                  onClick={() => setIncludeSample(true)}
                  className="vox-btn-secondary text-xs min-h-[40px]"
                >
                  Show Sample Demo Data
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[calc(100dvh-21rem)] overflow-y-auto pr-1">
              {reports.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelected(r);
                    setMapCenter([r.latitude, r.longitude]);
                    setRecenterTrigger((t) => t + 1);
                  }}
                  className="vox-surface-subtle w-full text-left p-3.5 hover:border-slate-400 dark:hover:border-white/25 space-y-1.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={r.status} isSample={r.is_sample} />
                    {r.is_sample && <DemoDataBadge />}
                  </div>
                  <div className="font-bold text-sm">{r.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Source: {r.source} • {new Date(r.created_at).toLocaleDateString()}
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
