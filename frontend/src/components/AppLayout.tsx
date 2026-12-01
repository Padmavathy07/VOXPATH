import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Camera,
  Compass,
  Home,
  Map as MapIcon,
  Mic,
  MoreHorizontal,
  Navigation,
  PlusCircle,
  Settings,
  Shield,
  User as UserIcon,
  Volume2,
  X,
} from 'lucide-react';
import { subscribeLiveAnnouncements } from '../accessibility/announcer';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { usePreferences } from '../contexts/PreferencesContext';
import { LanguageCode } from '../types';
import { AmbientBackground } from './AmbientBackground';
import { ThemeToggle } from './ThemeToggle';
import { VoxLogo } from './VoxLogo';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  const { preferences, updatePreferences } = usePreferences();
  const { activeAlerts, dismissAlert, repeatLastSpoken } = useNotifications();
  const [livePolite, setLivePolite] = useState('');
  const [liveAssertive, setLiveAssertive] = useState('');
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    return subscribeLiveAnnouncements((text, priority) => {
      if (priority === 'assertive') setLiveAssertive(text);
      else setLivePolite(text);
    });
  }, []);

  const mainNavItems = [
    { to: '/dashboard', label: 'Home', icon: Home },
    { to: '/assistant', label: 'VOX AI', icon: Mic },
    { to: '/camera', label: 'Camera AI', icon: Camera },
    { to: '/map', label: 'Map', icon: MapIcon },
    { to: '/routes', label: 'Routes', icon: Navigation },
    { to: '/reports/new', label: 'Report', icon: PlusCircle },
    { to: '/reports/nearby', label: 'Nearby', icon: Compass },
    { to: '/notifications', label: 'Alerts', icon: Bell },
    { to: '/profile', label: 'Profile', icon: UserIcon },
  ];

  const moreDrawerItems = [
    { to: '/assistant', label: 'VOX AI', icon: Mic },
    { to: '/reports/new', label: 'Report', icon: PlusCircle },
    { to: '/reports/nearby', label: 'Nearby', icon: Compass },
    { to: '/notifications', label: 'Alerts', icon: Bell },
    { to: '/profile', label: 'Profile', icon: UserIcon },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const navLinkClass = (isActive: boolean) =>
    `flex items-center md:justify-center lg:justify-start gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all min-h-[44px] ${
      isActive
        ? 'bg-[#132238] text-white dark:bg-amber-400 dark:text-slate-950 shadow-sm'
        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
    }`;

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden flex flex-col bg-[#FAF9F6] dark:bg-[#12161F] text-slate-900 dark:text-slate-50 transition-colors duration-200">
      <AmbientBackground />

      {/* Skip to content for keyboard & screen reader users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-[#132238] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>

      {/* ARIA live regions */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {livePolite}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {liveAssertive}
      </div>

      {/* Persistent Full-Width Top Header */}
      <header className="sticky top-0 z-40 h-16 w-full border-b border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#12161F]/80 backdrop-blur-md">
        <div className="flex h-full w-full items-center justify-between gap-2 px-3 sm:px-4 lg:px-8">
          <Link to="/dashboard" className="flex items-center gap-2.5 shrink-0">
            <VoxLogo size={36} />
            <div className="leading-tight">
              <div className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                VOXPATH
              </div>
              <div className="hidden sm:block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Your Voice. Your Path.
              </div>
            </div>
          </Link>

          {/* Right Control Cluster: Theme -> Language -> Replay -> (Admin) -> Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <ThemeToggle />

            <label htmlFor="header-lang" className="sr-only">
              Select Language
            </label>
            <select
              id="header-lang"
              value={preferences.language}
              onChange={(e) =>
                updatePreferences({ language: e.target.value as LanguageCode })
              }
              className="rounded-full border border-slate-200/90 dark:border-white/15 bg-white/90 dark:bg-[#1B2230] px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 min-h-[40px]"
            >
              <option value="en">English</option>
              <option value="ta">தமிழ்</option>
              <option value="tanglish">Tanglish</option>
            </select>

            <button
              type="button"
              onClick={repeatLastSpoken}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 dark:border-white/15 bg-white/90 dark:bg-[#1B2230] px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 min-h-[40px] transition-colors"
              title="Replay last spoken announcement"
            >
              <Volume2 size={16} />
              <span>Replay</span>
            </button>

            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/60 px-3 py-1.5 text-xs font-bold text-amber-900 dark:text-amber-200 min-h-[40px]"
              >
                <Shield size={15} />
                <span className="hidden md:inline">Admin</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => navigate(user ? '/profile' : '/auth')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#132238] dark:bg-amber-400 px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-white dark:text-slate-950 min-h-[40px] shadow-sm hover:opacity-95 transition-opacity"
            >
              <UserIcon size={16} />
              <span className="hidden min-[460px]:inline">
                {user ? user.full_name.split(' ')[0] : 'Sign In'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Multimodal Visual Toast / Banner Area */}
      {activeAlerts.length > 0 && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,42rem)] space-y-2 pointer-events-none"
          role="status"
          aria-live="assertive"
        >
          {activeAlerts.map((alert) => {
            const bg =
              alert.severity === 'critical'
                ? 'bg-red-700 text-white border-red-900'
                : alert.severity === 'warning'
                  ? 'bg-amber-100 dark:bg-amber-950/95 text-amber-950 dark:text-amber-100 border-amber-400 dark:border-amber-600'
                  : alert.severity === 'success'
                    ? 'bg-teal-50 dark:bg-teal-950/95 text-teal-950 dark:text-teal-100 border-teal-500'
                    : 'bg-white/95 dark:bg-[#1B2230]/95 text-slate-900 dark:text-slate-50 border-slate-300 dark:border-white/20';
            return (
              <div
                key={alert.id}
                className={`pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border-2 px-4 py-3 shadow-elevated backdrop-blur-md ${bg}`}
              >
                <div>
                  <div className="font-bold text-sm uppercase tracking-wide">
                    {alert.title}{' '}
                    <span className="font-normal opacity-80">• {alert.timestamp}</span>
                  </div>
                  <p className="text-sm mt-0.5">{alert.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissAlert(alert.id)}
                  aria-label="Dismiss notification"
                  className="rounded-lg p-1 hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <X size={18} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Width Desktop & Tablet Workspace */}
      <div className="flex w-full flex-1">
        {/* Left Navigation Rail (md: icon rail, lg: full 224px rail) */}
        <aside
          className="hidden md:flex md:w-20 lg:w-56 shrink-0 flex-col justify-between border-r border-slate-200/70 dark:border-white/10 bg-white/55 dark:bg-[#1B2230]/55 backdrop-blur-md p-3 sticky top-16 h-[calc(100dvh-4rem)] overflow-y-auto"
          aria-label="Primary navigation"
        >
          <div className="space-y-1">
            {mainNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className={({ isActive }) => navLinkClass(isActive)}
                >
                  <Icon size={20} className="shrink-0" />
                  <span className="hidden lg:inline">{item.label}</span>
                </NavLink>
              );
            })}

            {isAdmin && (
              <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-1">
                <NavLink
                  to="/admin"
                  end
                  title="Admin Overview"
                  className={({ isActive }) => navLinkClass(isActive)}
                >
                  <Shield size={20} className="shrink-0" />
                  <span className="hidden lg:inline">Admin Overview</span>
                </NavLink>
                <NavLink
                  to="/admin/reports"
                  title="Verify Queue"
                  className={({ isActive }) => navLinkClass(isActive)}
                >
                  <Shield size={20} className="shrink-0" />
                  <span className="hidden lg:inline">Verify Queue</span>
                </NavLink>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200/80 dark:border-white/10">
            <NavLink
              to="/settings"
              title="Settings"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              <Settings size={20} className="shrink-0" />
              <span className="hidden lg:inline">Settings</span>
            </NavLink>
          </div>
        </aside>

        {/* Main Content Fluid Canvas */}
        <main
          id="main-content"
          className="flex-1 min-w-0 w-full px-4 md:px-6 lg:px-8 py-5 pb-28 md:pb-8"
        >
          {children}
        </main>
      </div>

      {/* Mobile "More" Slide-Up Drawer (< 768px) */}
      {moreDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm md:hidden flex items-end"
          onClick={() => setMoreDrawerOpen(false)}
        >
          <nav
            className="w-full rounded-t-3xl bg-white/95 dark:bg-[#1B2230]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/15 p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
            aria-label="More navigation tools"
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 pb-3">
              <span className="font-extrabold text-base">More VOXPATH Tools</span>
              <button
                type="button"
                onClick={() => setMoreDrawerOpen(false)}
                aria-label="Close drawer"
                className="rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-white/10 min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X size={20} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {moreDrawerItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMoreDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold min-h-[52px] border ${
                        isActive
                          ? 'bg-[#132238] text-white border-[#132238] dark:bg-amber-400 dark:text-slate-950 dark:border-amber-400'
                          : 'bg-slate-50/90 dark:bg-white/5 text-slate-800 dark:text-slate-100 border-slate-200/80 dark:border-white/10'
                      }`
                    }
                  >
                    <Icon size={20} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
              {isAdmin && (
                <>
                  <NavLink
                    to="/admin"
                    end
                    onClick={() => setMoreDrawerOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold min-h-[52px] bg-amber-400/20 text-amber-900 dark:text-amber-200 border border-amber-400/50"
                  >
                    <Shield size={20} />
                    <span>Admin</span>
                  </NavLink>
                  <NavLink
                    to="/admin/reports"
                    onClick={() => setMoreDrawerOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold min-h-[52px] bg-amber-400/20 text-amber-900 dark:text-amber-200 border border-amber-400/50"
                  >
                    <Shield size={20} />
                    <span>Verify Queue</span>
                  </NavLink>
                </>
              )}
            </div>
          </nav>
        </div>
      )}

      {/* Floating Mobile Bottom Navigation Dock (< 768px) */}
      <nav
        className="fixed bottom-3 left-3 right-3 z-40 flex md:hidden items-center justify-around rounded-2xl bg-white/92 dark:bg-[#1B2230]/95 backdrop-blur-xl border border-slate-200/80 dark:border-white/15 shadow-elevated px-1.5 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]"
        aria-label="Mobile quick navigation"
      >
        {[
          { to: '/dashboard', label: 'Home', icon: Home },
          { to: '/map', label: 'Map', icon: MapIcon },
          { to: '/camera', label: 'Camera', icon: Camera },
          { to: '/routes', label: 'Routes', icon: Navigation },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center rounded-xl min-h-[52px] min-w-[52px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#132238] text-white dark:bg-amber-400 dark:text-slate-950'
                    : 'text-slate-700 dark:text-slate-300'
                }`
              }
            >
              <Icon size={20} />
              <span className="mt-0.5">{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreDrawerOpen(true)}
          aria-label="More tools"
          aria-expanded={moreDrawerOpen}
          className="flex flex-col items-center justify-center rounded-xl min-h-[52px] min-w-[52px] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
        >
          <MoreHorizontal size={20} />
          <span className="mt-0.5">More</span>
        </button>
      </nav>
    </div>
  );
}
