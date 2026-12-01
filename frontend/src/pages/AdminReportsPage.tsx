import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Shield, XCircle } from 'lucide-react';
import { DemoDataBadge } from '../components/DemoDataBadge';
import { SeverityBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { apiRequest } from '../services/api';
import { AccessibilityReport } from '../types';

export function AdminReportsPage() {
  const { user, isAdmin } = useAuth();
  const { notifyMultimodal } = useNotifications();
  const [reports, setReports] = useState<AccessibilityReport[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = () => {
    if (!isAdmin) return;
    setLoading(true);
    const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    apiRequest<{ items: AccessibilityReport[] }>(`/admin/reports${qs}`)
      .then((res) => setReports(res.items || []))
      .catch(() => setReports([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [isAdmin, statusFilter]);

  if (!user || !isAdmin) {
    return (
      <div className="vox-card p-6 space-y-4">
        <h1 className="text-2xl font-extrabold flex items-center gap-2 text-red-700 dark:text-red-300">
          <Shield size={24} /> Administrator Access Required
        </h1>
        <Link to="/auth" className="vox-btn-primary">
          Sign In as Administrator
        </Link>
      </div>
    );
  }

  const updateStatus = async (reportId: string, status: string) => {
    const updated = await apiRequest<AccessibilityReport>(
      `/admin/reports/${reportId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          notes: notesById[reportId] || `Updated to ${status} by administrator.`,
        }),
      }
    );
    setReports((prev) => prev.map((r) => (r.id === reportId ? updated : r)));
    notifyMultimodal({
      title: 'Moderation Action Saved',
      message: `Report status set to ${status}.`,
      severity: 'info',
    });
  };

  return (
    <div className="w-full space-y-5">
      <div className="vox-card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-50">
            Administrator Report Verification
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Inspect evidence, verify genuine hazards, mark resolved, or reject false reports.
          </p>
        </div>
        <select
          aria-label="Filter moderation queue by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="vox-input sm:w-56 py-2.5 text-sm font-semibold"
        >
          <option value="">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="pending_verification">Pending Verification</option>
          <option value="verified">Verified</option>
          <option value="resolved">Resolved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {loading ? (
        <div className="vox-card p-6 text-slate-600 dark:text-slate-300">
          Loading moderation queue...
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {reports.map((rep) => (
            <div key={rep.id} className="vox-card p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={rep.status} isSample={rep.is_sample} />
                    <SeverityBadge severity={rep.severity} />
                    {rep.is_sample && <DemoDataBadge />}
                    {rep.flag_count > 0 && (
                      <span className="rounded-full bg-red-100 dark:bg-red-950/60 border border-red-300 dark:border-red-500/40 text-red-900 dark:text-red-200 px-2.5 py-0.5 text-xs font-bold">
                        {rep.flag_count} Flag(s)
                      </span>
                    )}
                  </div>
                  <Link
                    to={`/reports/${rep.id}`}
                    className="text-xs font-bold underline text-vox-navy dark:text-amber-300"
                  >
                    Inspect Details
                  </Link>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">{rep.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                    {rep.description}
                  </p>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {rep.address_hint || `${rep.latitude.toFixed(5)}, ${rep.longitude.toFixed(5)}`} •
                    Source: {rep.source}
                  </div>
                </div>

                {rep.evidence_items.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {rep.evidence_items.map((ev) => (
                      <img
                        key={ev.id}
                        src={ev.file_path}
                        alt="Submitted report evidence"
                        className="h-20 w-28 object-cover rounded-lg border border-slate-200 dark:border-white/10"
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col md:flex-row gap-2 pt-2">
                <input
                  type="text"
                  value={notesById[rep.id] || ''}
                  onChange={(e) =>
                    setNotesById((prev) => ({ ...prev, [rep.id]: e.target.value }))
                  }
                  placeholder="Optional verification note..."
                  className="vox-input flex-1 py-2 text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateStatus(rep.id, 'verified')}
                    className="vox-btn-teal py-2 px-3 text-xs min-h-[40px]"
                  >
                    <Check size={15} /> Verify
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(rep.id, 'resolved')}
                    className="vox-btn-primary py-2 px-3 text-xs min-h-[40px]"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(rep.id, 'rejected')}
                    className="vox-btn-danger py-2 px-3 text-xs min-h-[40px]"
                  >
                    <XCircle size={15} /> Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
