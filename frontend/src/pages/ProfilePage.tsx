import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Plus, Trash2, User as UserIcon } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { usePreferences } from '../contexts/PreferencesContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { apiRequest } from '../services/api';
import { AccessibilityReport, SavedLocation } from '../types';

export function ProfilePage() {
  const { user, logout, deleteAccount } = useAuth();
  const { resetGuestData } = usePreferences();
  const { geo, startWatching } = useGeolocation();
  const navigate = useNavigate();

  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([]);
  const [myReports, setMyReports] = useState<AccessibilityReport[]>([]);
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [locError, setLocError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    apiRequest<SavedLocation[]>('/users/saved-locations')
      .then(setSavedLocations)
      .catch(() => {});
    apiRequest<{ items: AccessibilityReport[] }>('/reports?mine_only=true')
      .then((res) => setMyReports(res.items || []))
      .catch(() => {});
  }, [user]);

  const addLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocError(null);
    if (!label.trim()) return;
    if (geo.latitude === null || geo.longitude === null) {
      setLocError('Start GPS first so your actual coordinates can be saved.');
      startWatching();
      return;
    }
    const loc = await apiRequest<SavedLocation>('/users/saved-locations', {
      method: 'POST',
      body: JSON.stringify({
        label: label.trim(),
        address: address.trim() || null,
        latitude: geo.latitude,
        longitude: geo.longitude,
      }),
    });
    setSavedLocations((prev) => [loc, ...prev]);
    setLabel('');
    setAddress('');
  };

  const removeLocation = async (id: string) => {
    await apiRequest(`/users/saved-locations/${id}`, { method: 'DELETE' });
    setSavedLocations((prev) => prev.filter((l) => l.id !== id));
  };

  const handleDeleteAll = async () => {
    if (!window.confirm('Permanently delete your account and stored preferences?')) return;
    if (user) {
      await deleteAccount();
    } else {
      resetGuestData();
    }
    navigate('/onboarding');
  };

  return (
    <div className="w-full space-y-6">
      <section className="vox-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="rounded-2xl bg-[#132238] dark:bg-amber-400 p-4 text-white dark:text-slate-950">
            <UserIcon size={28} />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">
              {user ? user.full_name : 'Guest Explorer'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {user ? `${user.email} • Role: ${user.role}` : 'Exploring in local guest mode'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {user ? (
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/auth');
              }}
              className="vox-btn-secondary text-sm"
            >
              Sign Out
            </button>
          ) : (
            <Link to="/auth" className="vox-btn-primary text-sm">
              Sign In / Create Account
            </Link>
          )}
        </div>
      </section>

      {user && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="vox-card p-6 space-y-4">
            <h2 className="text-xl font-extrabold">Saved Locations</h2>
            <form onSubmit={addLocation} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label (e.g. Home, Metro)"
                className="vox-input"
              />
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Address hint (optional)"
                className="vox-input"
              />
              <button type="submit" className="vox-btn-teal">
                <Plus size={18} /> Save Current Spot
              </button>
            </form>
            {locError && (
              <p className="text-xs text-red-700 dark:text-red-300 font-semibold">{locError}</p>
            )}

            {savedLocations.length === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-400">No saved locations yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedLocations.map((loc) => (
                  <div
                    key={loc.id}
                    className="vox-surface-subtle p-4 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold flex items-center gap-1.5">
                        <MapPin size={16} className="text-teal-600 dark:text-teal-300" /> {loc.label}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        {loc.address || `${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeLocation(loc.id)}
                      aria-label={`Delete ${loc.label}`}
                      className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="vox-card p-6 space-y-3">
            <h2 className="text-xl font-extrabold">My Submitted Reports</h2>
            {myReports.length === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                You have not submitted any reports yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {myReports.map((r) => (
                  <Link
                    key={r.id}
                    to={`/reports/${r.id}`}
                    className="vox-surface-subtle flex items-center justify-between p-3.5 hover:border-slate-400 dark:hover:border-white/25 transition-colors"
                  >
                    <span className="font-bold text-sm">{r.title}</span>
                    <StatusBadge status={r.status} isSample={r.is_sample} />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <section className="vox-card border-red-200 dark:border-red-900/50 p-6 space-y-3">
        <h2 className="text-lg font-extrabold text-red-800 dark:text-red-300">
          Privacy & Data Deletion
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          VOXPATH minimizes stored personal data and never stores camera frames continuously.
        </p>
        <button type="button" onClick={handleDeleteAll} className="vox-btn-danger text-sm">
          {user ? 'Delete Account & Personal Data' : 'Clear Guest Preferences'}
        </button>
      </section>
    </div>
  );
}
