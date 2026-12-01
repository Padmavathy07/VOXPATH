import { useCallback, useEffect, useState } from 'react';
import { Activity, ChevronDown, ChevronUp, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useLocationContext } from '../contexts/LocationContext';
import { apiRequest } from '../services/api';
import { HealthStatus } from '../types';

export function ServiceStatusBar() {
  const { geo } = useLocationContext();
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [online, setOnline] = useState<boolean>(true);
  const [expanded, setExpanded] = useState(false);
  const [checking, setChecking] = useState(false);

  const checkHealth = useCallback(async () => {
    setChecking(true);
    try {
      const data = await apiRequest<HealthStatus>('/health', { timeoutMs: 7000, retries: 1 });
      setHealth(data);
      setOnline(data.status === 'ok');
    } catch {
      setOnline(false);
      setHealth(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
    const id = window.setInterval(() => {
      if (!document.hidden) checkHealth();
    }, 45000);
    return () => window.clearInterval(id);
  }, [checkHealth]);

  const cameraSupported =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

  return (
    <div className="border-b border-vox-navy/10 bg-vox-cream/80 text-xs">
      <div className="mx-auto max-w-7xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-2 font-semibold text-vox-navy hover:underline"
          aria-expanded={expanded}
        >
          {online ? (
            <Wifi size={14} className="text-vox-teal" />
          ) : (
            <WifiOff size={14} className="text-vox-red" />
          )}
          <span>
            System: {online ? 'Backend Connected' : 'Backend Unreachable'}
          </span>
          {health && (
            <span className="hidden sm:inline text-vox-slate font-normal">
              • DB: {health.database.connected ? 'OK' : 'Err'} ({health.database.live_reports_count ?? 0} live /{' '}
              {health.database.sample_reports_count ?? 0} sample) • YOLO:{' '}
              {health.vision.available ? 'Ready' : 'Off'} • Routing:{' '}
              {health.routing.reachable ? 'OSRM Ready' : 'OSRM Unchecked/Down'}
            </span>
          )}
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        <div className="flex items-center gap-2">
          <span className="font-medium text-vox-slate">
            GPS:{' '}
            {geo.source === 'gps' && geo.latitude !== null
              ? `${geo.latitude.toFixed(4)}, ${geo.longitude?.toFixed(4)} (±${geo.accuracy ?? '?'}m)`
              : geo.source === 'manual'
                ? 'Manual Pin'
                : geo.status}
          </span>
          <button
            type="button"
            onClick={checkHealth}
            disabled={checking}
            title="Refresh service health status"
            className="inline-flex items-center gap-1 rounded-md border border-vox-navy/15 bg-white px-2 py-0.5 font-semibold text-vox-navy"
          >
            <RefreshCw size={12} className={checking ? 'animate-spin' : ''} />
            <span>Check</span>
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mx-auto max-w-7xl px-4 pb-2.5 pt-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <div className="rounded-lg bg-white p-2 border border-vox-navy/10">
            <div className="font-bold flex items-center gap-1">
              <Activity size={12} /> Backend API
            </div>
            <div className={online ? 'text-vox-teal font-semibold' : 'text-vox-red font-semibold'}>
              {online ? `Online (${Math.round(health?.uptime_seconds || 0)}s)` : 'Offline'}
            </div>
          </div>
          <div className="rounded-lg bg-white p-2 border border-vox-navy/10">
            <div className="font-bold">Database</div>
            <div className="text-vox-slate">
              {health?.database.connected
                ? `${health.database.dialect} • ${health.database.live_reports_count ?? 0} live`
                : 'Disconnected'}
            </div>
          </div>
          <div className="rounded-lg bg-white p-2 border border-vox-navy/10">
            <div className="font-bold">YOLO Vision</div>
            <div className={health?.vision.available ? 'text-vox-teal font-semibold' : 'text-vox-red'}>
              {health?.vision.available
                ? `Loaded (${health.vision.supported_class_count ?? 80} classes)`
                : 'Unavailable'}
            </div>
          </div>
          <div className="rounded-lg bg-white p-2 border border-vox-navy/10">
            <div className="font-bold">OSRM Walking</div>
            <div className={health?.routing.reachable ? 'text-vox-teal font-semibold' : 'text-amber-700'}>
              {health?.routing.reachable ? 'Reachable' : 'Unreachable / Offline'}
            </div>
          </div>
          <div className="rounded-lg bg-white p-2 border border-vox-navy/10">
            <div className="font-bold">Groq AI</div>
            <div className={health?.ai.groq_configured ? 'text-vox-teal font-semibold' : 'text-amber-700'}>
              {health?.ai.groq_configured ? 'Configured' : 'Key Not Set'}
            </div>
          </div>
          <div className="rounded-lg bg-white p-2 border border-vox-navy/10">
            <div className="font-bold">GPS & Camera</div>
            <div className="text-vox-slate">
              GPS: {geo.status} • Cam: {cameraSupported ? 'Supported' : 'No'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
