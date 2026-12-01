import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LocateFixed, MapPin, RefreshCw, Square } from 'lucide-react';
import { DemoDataBadge } from '../components/DemoDataBadge';
import { SeverityBadge, StatusBadge } from '../components/StatusBadge';
import { useGeolocation } from '../hooks/useGeolocation';
import { apiRequest } from '../services/api';
import { AccessibilityReport } from '../types';

export function NearbyReportsPage() {
  const { geo, startWatching, stopWatching } = useGeolocation();
  const [radiusM, setRadiusM] = useState(3000);
  const [includeSample, setIncludeSample] = useState(false);
  const [reports, setReports] = useState<AccessibilityReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchNearby = useCallback(async () => {
    if (geo.latitude === null || geo.longitude === null) {
      setReports([]);
      return;
    }
    setLoading(true);
    setFetchError(null);
    try {
      const rows = await apiRequest<AccessibilityReport[]>(
        `/map/nearby?lat=${geo.latitude}&lng=${geo.longitude}&radius_m=${radiusM}&include_sample=${includeSample}&limit=50`
      );
      setReports(rows);
    } catch (err: any) {
      setFetchError(err?.message || 'Unable to load nearby reports.');
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, [geo.latitude, geo.longitude, radiusM, includeSample]);

  useEffect(() => {
    fetchNearby();
  }, [fetchNearby]);

  return (
    <div className="w-full space-y-5">
      <div className="vox-card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Nearby Accessibility Reports</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-1">
            <MapPin size={16} />
            {geo.latitude !== null && geo.longitude !== null ? (
              <span>
                Actual {geo.source === 'gps' ? 'GPS' : 'Manual'} Position:{' '}
                {geo.latitude.toFixed(5)}, {geo.longitude.toFixed(5)}
                {geo.accuracy !== null ? ` (±${geo.accuracy}m)` : ''}
              </span>
            ) : (
              <span>{geo.error || 'GPS not started. Activate GPS to scan nearby barriers.'}</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Search radius"
            value={radiusM}
            onChange={(e) => setRadiusM(Number(e.target.value))}
            className="vox-input py-2 font-semibold text-sm"
          >
            <option value={500}>Within 500m</option>
            <option value={1500}>Within 1.5 km</option>
            <option value={3000}>Within 3 km</option>
            <option value={10000}>Within 10 km</option>
          </select>

          <label className="vox-surface-subtle inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={includeSample}
              onChange={(e) => setIncludeSample(e.target.checked)}
              className="accent-[#132238] dark:accent-amber-400"
            />
            <span>Include Sample Data</span>
          </label>

          {!geo.watching ? (
            <button type="button" onClick={startWatching} className="vox-btn-teal py-2 px-3.5 text-sm">
              <LocateFixed size={16} />
              <span>Start GPS</span>
            </button>
          ) : (
            <button type="button" onClick={stopWatching} className="vox-btn-danger py-2 px-3.5 text-sm">
              <Square size={14} />
              <span>Stop GPS</span>
            </button>
          )}

          <button
            type="button"
            onClick={fetchNearby}
            disabled={geo.latitude === null || loading}
            className="vox-btn-primary py-2 px-3.5 text-sm"
            title="Refresh nearby reports"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {fetchError && (
        <div
          role="alert"
          className="vox-card border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/60 p-4 text-sm text-red-900 dark:text-red-100"
        >
          {fetchError}
        </div>
      )}

      {geo.latitude === null ? (
        <div className="vox-card p-6 space-y-3">
          <p className="font-bold">Live GPS is currently inactive.</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Click <strong>Start GPS</strong> to query accessibility reports around your real
            position, or open the{' '}
            <Link to="/map" className="underline font-semibold text-teal-700 dark:text-teal-300">
              Accessibility Map
            </Link>
            .
          </p>
        </div>
      ) : loading ? (
        <div className="vox-card p-6">Searching nearby reports...</div>
      ) : reports.length === 0 ? (
        <div className="vox-card p-6 space-y-3">
          <p className="font-bold">
            No {includeSample ? '' : 'live '}reports found within {radiusM}m of your position.
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Absence of reports does not guarantee an obstacle-free path.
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
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {reports.map((rep) => (
            <Link
              key={rep.id}
              to={`/reports/${rep.id}`}
              className="vox-card p-5 hover:border-slate-400 dark:hover:border-white/25 transition-colors space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status={rep.status} isSample={rep.is_sample} />
                  <SeverityBadge severity={rep.severity} />
                </div>
                {rep.is_sample && <DemoDataBadge />}
              </div>
              <h2 className="text-lg font-bold">{rep.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                {rep.description}
              </p>
              <div className="flex items-center justify-between text-xs font-semibold pt-1">
                <span className="text-slate-600 dark:text-slate-400">
                  {rep.address_hint || rep.category.replace(/_/g, ' ')} • {rep.source}
                </span>
                <span>{rep.distance_m != null ? `${Math.round(rep.distance_m)}m away` : ''}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
