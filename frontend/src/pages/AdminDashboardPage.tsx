import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, CheckCircle2, Shield, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../services/api';

interface AdminDashboardData {
  totals: {
    total_reports: number;
    pending_verification: number;
    verified: number;
    resolved: number;
    rejected: number;
    active_users: number;
    sample_reports: number;
  };
  by_category: Record<string, number>;
  by_location: Record<string, number>;
  clusters: Array<{ cluster_id: string; latitude: number; longitude: number; count: number }>;
  trends: Array<{ date: string; count: number }>;
  recent_activity: Array<{
    id: string;
    action: string;
    target_id: string;
    details: Record<string, any> | null;
    created_at: string;
  }>;
}

export function AdminDashboardPage() {
  const { user, isAdmin } = useAuth();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    apiRequest<AdminDashboardData>('/admin/dashboard')
      .then(setData)
      .catch((err) => setError(err?.message || 'Unable to load admin metrics.'));
  }, [isAdmin]);

  if (!user || !isAdmin) {
    return (
      <div className="vox-card p-6 space-y-4">
        <h1 className="text-2xl font-extrabold flex items-center gap-2 text-red-700 dark:text-red-300">
          <Shield size={24} /> Administrator Access Required
        </h1>
        <p className="text-slate-600 dark:text-slate-300">
          Only authorised administrators can access the VOXPATH governance dashboard.
        </p>
        <Link to="/auth" className="vox-btn-primary">
          Sign In as Administrator
        </Link>
      </div>
    );
  }

  if (error) return <div className="vox-card p-6 text-red-700 dark:text-red-300">{error}</div>;
  if (!data) {
    return (
      <div className="vox-card p-6 text-slate-600 dark:text-slate-300">
        Loading administrator analytics...
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <div className="vox-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2 text-slate-900 dark:text-slate-50">
            <Shield size={24} className="text-amber-600 dark:text-amber-400" />
            <span>Administrator & Community Dashboard</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Moderation metrics, category breakdowns, geographic clusters, and audit logs.
          </p>
        </div>
        <Link to="/admin/reports" className="vox-btn-primary shrink-0">
          Open Report Verification Queue
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Reports', val: data.totals.total_reports, icon: Activity },
          { label: 'Pending Review', val: data.totals.pending_verification, icon: AlertTriangle },
          { label: 'Verified', val: data.totals.verified, icon: CheckCircle2 },
          { label: 'Resolved', val: data.totals.resolved, icon: CheckCircle2 },
          { label: 'Rejected', val: data.totals.rejected, icon: AlertTriangle },
          { label: 'Active Users', val: data.totals.active_users, icon: Users },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="vox-card p-4 space-y-1">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>{kpi.label}</span>
                <Icon size={16} />
              </div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-slate-50">
                {kpi.val}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="vox-card p-5 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
            Reports by Category
          </h2>
          <div className="space-y-2">
            {Object.entries(data.by_category).map(([cat, count]) => (
              <div
                key={cat}
                className="vox-surface-subtle flex items-center justify-between text-sm px-3.5 py-2.5"
              >
                <span className="capitalize font-semibold text-slate-800 dark:text-slate-100">
                  {cat.replace(/_/g, ' ')}
                </span>
                <span className="font-extrabold text-slate-900 dark:text-slate-50">{count}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="vox-card p-5 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
            Top Locations & Clusters
          </h2>
          <div className="space-y-2">
            {Object.entries(data.by_location).map(([loc, count]) => (
              <div
                key={loc}
                className="vox-surface-subtle flex items-center justify-between text-sm px-3.5 py-2.5 gap-3"
              >
                <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                  {loc}
                </span>
                <span className="font-extrabold text-slate-900 dark:text-slate-50 shrink-0">
                  {count}
                </span>
              </div>
            ))}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 pt-2">
            Active geographic clusters:{' '}
            <strong className="text-slate-900 dark:text-slate-100">{data.clusters.length}</strong>
          </div>
        </section>
      </div>

      <section className="vox-card p-5 space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
          Recent Administrator Activity
        </h2>
        {data.recent_activity.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No moderation actions logged yet.
          </p>
        ) : (
          <div className="space-y-2">
            {data.recent_activity.map((log) => (
              <div
                key={log.id}
                className="vox-surface-subtle p-3.5 text-sm flex flex-wrap items-center justify-between gap-2"
              >
                <div className="text-slate-800 dark:text-slate-100">
                  <strong className="capitalize">{log.action.replace(/_/g, ' ')}</strong> on report{' '}
                  <code className="font-mono text-xs">{log.target_id.slice(0, 8)}</code>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
