import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Camera,
  Ear,
  Eye,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Mic,
  Navigation,
  PlusCircle,
  Settings,
  Square,
} from 'lucide-react';
import { DemoDataBadge } from '../components/DemoDataBadge';
import { SoundwaveButton } from '../components/SoundwaveButton';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { usePreferences } from '../contexts/PreferencesContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { apiRequest } from '../services/api';
import { AccessibilityReport } from '../types';

export function DashboardPage() {
  const { user } = useAuth();
  const { preferences } = usePreferences();
  const { recentAlerts } = useNotifications();
  const { geo, startWatching, stopWatching } = useGeolocation();
  const [recentReports, setRecentReports] = useState<AccessibilityReport[]>([]);
  const [includeSample, setIncludeSample] = useState(false);
  const [loadingReports, setLoadingReports] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    setLoadingReports(true);
    const path =
      geo.latitude !== null && geo.longitude !== null
        ? `/map/nearby?lat=${geo.latitude}&lng=${geo.longitude}&radius_m=3000&include_sample=${includeSample}&limit=4`
        : `/reports?page=1&page_size=4&include_sample=${includeSample}`;
    apiRequest<AccessibilityReport[] | { items: AccessibilityReport[] }>(path)
      .then((res) => {
        if (Array.isArray(res)) setRecentReports(res);
        else setRecentReports(res.items || []);
      })
      .catch(() => setRecentReports([]))
      .finally(() => setLoadingReports(false));
  }, [geo.latitude, geo.longitude, includeSample]);

  const greeting = user
    ? `Welcome back, ${user.full_name.split(' ')[0]}`
    : 'Welcome, Traveller (Guest)';

  const bentoActions = [
    {
      to: '/camera',
      title: 'Start Camera Detection',
      desc: 'Continuous YOLOv8 obstacle checks with spoken & visual alerts.',
      icon: Camera,
      badgeCls:
        'bg-slate-900/10 text-[#132238] dark:bg-indigo-500/20 dark:text-indigo-200',
    },
    {
      to: '/map',
      title: 'Explore Accessibility Map',
      desc: 'View live community reports, ramps, potholes, and sample data.',
      icon: MapIcon,
      badgeCls: 'bg-teal-500/15 text-teal-700 dark:bg-teal-500/20 dark:text-teal-200',
    },
    {
      to: '/reports/new',
      title: 'Report an Obstacle',
      desc: 'Speak or type a hazard; VOX AI helps structure your report.',
      icon: PlusCircle,
      badgeCls:
        'bg-amber-400/25 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200',
    },
    {
      to: '/routes',
      title: 'Live Pedestrian Navigation',
      desc: 'Walking directions with live GPS progress and reported barriers.',
      icon: Navigation,
      badgeCls:
        'bg-indigo-500/15 text-indigo-800 dark:bg-sky-500/20 dark:text-sky-200',
    },
  ];

  return (
    <div className="w-full space-y-6">
      {/* Top Hero Welcome Card (Full Width) */}
      <section className="vox-card vox-hero-dark p-6 sm:p-8 bg-[#132238] dark:bg-[#1B2230]/95 text-white border-slate-800/40 dark:border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {greeting}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              {preferences.visual_assist && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-3 py-1 text-xs font-bold text-amber-200">
                  <Eye size={14} /> VISUAL ASSIST ACTIVE
                </span>
              )}
              {preferences.hearing_assist && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-400/20 border border-teal-300/40 px-3 py-1 text-xs font-bold text-teal-200">
                  <Ear size={14} /> HEARING ASSIST ACTIVE
                </span>
              )}
              <span className="inline-flex items-center rounded-full bg-white/15 border border-white/15 px-3 py-1 text-xs font-semibold uppercase text-slate-100">
                Lang: {preferences.language}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-start lg:justify-end">
            <SoundwaveButton active={false}>
              <button
                type="button"
                onClick={() => navigate('/assistant')}
                className="inline-flex items-center justify-center gap-3 rounded-2xl bg-amber-400 hover:bg-amber-300 px-6 py-4 text-slate-950 font-extrabold text-lg shadow-elevated transition-colors min-h-[58px]"
              >
                <Mic size={24} />
                <span>Talk to VOX AI</span>
              </button>
            </SoundwaveButton>
          </div>
        </div>

        {/* Embedded Compact Live GPS Status Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/10 border border-white/10 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 text-slate-100">
            <MapPin size={18} className="text-amber-300 shrink-0" />
            {geo.latitude !== null && geo.longitude !== null ? (
              <span>
                {geo.source === 'gps' ? 'Live GPS' : 'Manual Location'}:{' '}
                {geo.latitude.toFixed(5)}, {geo.longitude.toFixed(5)}
                {geo.accuracy !== null ? ` (±${geo.accuracy}m)` : ''}
              </span>
            ) : (
              <span>{geo.error || 'Live GPS not started yet.'}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {!geo.watching ? (
              <button
                type="button"
                onClick={startWatching}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#132238] px-3.5 py-2 font-bold text-xs min-h-[38px] hover:bg-amber-50 transition-colors"
              >
                <LocateFixed size={14} />
                <span>Start GPS</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopWatching}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white px-3.5 py-2 font-bold text-xs min-h-[38px] hover:bg-red-700 transition-colors"
              >
                <Square size={12} />
                <span>Stop GPS</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Middle 4-Column Bento Action Row */}
      <section
        aria-label="Core mobility tools"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {bentoActions.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="vox-card p-5 flex flex-col justify-between gap-4 hover:border-slate-400/70 dark:hover:border-white/25 hover:-translate-y-0.5 transition-all min-h-[144px]"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${item.badgeCls}`}>
                <Icon size={24} />
              </div>
              <div>
                <div className="text-base font-extrabold text-slate-900 dark:text-white">
                  {item.title}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                  {item.desc}
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Bottom Live Reports & Active Alerts Bento */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="vox-card p-6 space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg sm:text-xl font-extrabold flex items-center gap-2">
              <AlertTriangle size={20} className="text-amber-500" />
              <span>{geo.latitude !== null ? 'Recent Nearby Reports' : 'Recent Live Reports'}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeSample}
                  onChange={(e) => setIncludeSample(e.target.checked)}
                  className="accent-[#132238] dark:accent-amber-400"
                />
                <span>Show Sample Data</span>
              </label>
              <Link
                to="/reports/nearby"
                className="text-sm font-bold text-teal-700 dark:text-teal-300 hover:underline"
              >
                View All Nearby
              </Link>
              <Link
                to="/settings"
                className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:underline"
              >
                <Settings size={15} /> Settings
              </Link>
            </div>
          </div>

          {loadingReports ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Loading accessibility reports...
            </p>
          ) : recentReports.length === 0 ? (
            <div className="vox-surface-subtle p-4 text-sm text-slate-600 dark:text-slate-400 space-y-2.5">
              <p>No live community accessibility reports found yet.</p>
              {!includeSample && (
                <button
                  type="button"
                  onClick={() => setIncludeSample(true)}
                  className="vox-btn-secondary py-2 px-3.5 text-xs min-h-[40px]"
                >
                  Show Sample Demo Reports
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recentReports.map((rep) => (
                <Link
                  key={rep.id}
                  to={`/reports/${rep.id}`}
                  className="vox-surface-subtle p-4 hover:border-slate-400 dark:hover:border-white/25 transition-colors space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={rep.status} isSample={rep.is_sample} />
                    {rep.is_sample && <DemoDataBadge />}
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white">{rep.title}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between">
                    <span className="truncate">
                      {rep.address_hint || `${rep.latitude.toFixed(4)}, ${rep.longitude.toFixed(4)}`}
                    </span>
                    {rep.distance_m != null && (
                      <span className="shrink-0 font-semibold">{Math.round(rep.distance_m)}m</span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Active Session Alerts Card */}
        <div className="vox-card p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold flex items-center gap-2">
                <Bell size={20} className="text-teal-600 dark:text-teal-300" />
                <span>Active Alerts</span>
              </h2>
              <Link
                to="/notifications"
                className="text-xs font-bold text-teal-700 dark:text-teal-300 hover:underline"
              >
                Open Alerts
              </Link>
            </div>

            {recentAlerts.length === 0 ? (
              <div className="vox-surface-subtle p-4 text-sm text-slate-600 dark:text-slate-400">
                No alerts triggered in this session yet. Camera AI and Navigation alerts appear here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentAlerts.slice(0, 3).map((alert) => (
                  <div key={alert.id} className="vox-surface-subtle p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="truncate">{alert.title}</span>
                      <span className="text-slate-500 dark:text-slate-400 font-normal shrink-0">
                        {alert.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {alert.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link to="/notifications" className="vox-btn-secondary w-full text-sm">
            Test & Configure Alerts
          </Link>
        </div>
      </section>
    </div>
  );
}
