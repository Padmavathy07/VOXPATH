import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle, Edit3, Flag, Volume2 } from 'lucide-react';
import { DemoDataBadge } from '../components/DemoDataBadge';
import { MapCanvas } from '../components/MapCanvas';
import { SeverityBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { useSpeechOutput } from '../hooks/useSpeechOutput';
import { apiRequest, resolveAssetUrl } from '../services/api';
import { AccessibilityReport } from '../types';

export function ReportDetailPage() {
  const { reportId } = useParams<{ reportId: string }>();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { speak } = useSpeechOutput();
  const { notifyMultimodal } = useNotifications();

  const [report, setReport] = useState<AccessibilityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [flagNote, setFlagNote] = useState('');
  const [showFlagBox, setShowFlagBox] = useState(false);

  const load = async () => {
    if (!reportId) return;
    setLoading(true);
    try {
      const data = await apiRequest<AccessibilityReport>(`/reports/${reportId}`);
      setReport(data);
      setEditTitle(data.title);
      setEditDesc(data.description);
    } catch {
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [reportId]);

  if (loading) return <div className="vox-card p-6">Loading report details...</div>;
  if (!report) return <div className="vox-card p-6">Report not found.</div>;

  const canModify = Boolean(user && (isAdmin || user.id === report.reporter_id));

  const saveEdit = async () => {
    const updated = await apiRequest<AccessibilityReport>(`/reports/${report.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: editTitle, description: editDesc }),
    });
    setReport(updated);
    setEditing(false);
    notifyMultimodal({
      title: 'Report Updated',
      message: 'Your edits were saved.',
      severity: 'success',
    });
  };

  const resolveReport = async () => {
    const updated = await apiRequest<AccessibilityReport>(`/reports/${report.id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ notes: 'Marked resolved by user/admin.' }),
    });
    setReport(updated);
    notifyMultimodal({
      title: 'Report Resolved',
      message: 'Status updated to resolved.',
      severity: 'success',
    });
  };

  const submitFlag = async () => {
    const updated = await apiRequest<AccessibilityReport>(`/reports/${report.id}/flag`, {
      method: 'POST',
      body: JSON.stringify({ notes: flagNote || 'Flagged as outdated or inaccurate.' }),
    });
    setReport(updated);
    setShowFlagBox(false);
    setFlagNote('');
    notifyMultimodal({
      title: 'Report Flagged',
      message: 'Administrators have been notified to review this report.',
      severity: 'info',
    });
  };

  return (
    <div className="w-full space-y-5">
      <button type="button" onClick={() => navigate(-1)} className="vox-btn-secondary py-2 px-4 text-sm">
        <ArrowLeft size={16} />
        <span>Back</span>
      </button>

      <section className="vox-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={report.status} isSample={report.is_sample} />
            <SeverityBadge severity={report.severity} />
            <span className="vox-surface-subtle rounded-full px-3 py-0.5 text-xs font-semibold">
              Source: {report.source.replace(/_/g, ' ')}
            </span>
            {report.is_sample && <DemoDataBadge />}
          </div>
          <button
            type="button"
            onClick={() =>
              speak(`${report.title}. Status: ${report.status}. ${report.description}`)
            }
            className="vox-btn-secondary py-2 px-3.5 text-xs min-h-[40px]"
          >
            <Volume2 size={16} /> Read Aloud
          </button>
        </div>

        {editing ? (
          <div className="space-y-3">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="vox-input w-full font-bold"
            />
            <textarea
              rows={3}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="vox-input w-full"
            />
            <div className="flex gap-2">
              <button type="button" onClick={saveEdit} className="vox-btn-primary text-sm">
                Save Changes
              </button>
              <button type="button" onClick={() => setEditing(false)} className="vox-btn-secondary text-sm">
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold">{report.title}</h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {report.description}
            </p>
          </>
        )}

        <div className="vox-surface-subtle grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm p-4">
          <div>
            <strong>Category:</strong> {report.category.replace(/_/g, ' ')}
          </div>
          <div>
            <strong>Coordinates:</strong> {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}
          </div>
          <div>
            <strong>Location Hint:</strong> {report.address_hint || 'Not specified'}
          </div>
          <div>
            <strong>Community Flags:</strong> {report.flag_count}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {canModify && (
            <>
              <button type="button" onClick={() => setEditing(true)} className="vox-btn-secondary text-sm">
                <Edit3 size={16} /> Edit Report
              </button>
              {report.status !== 'resolved' && (
                <button type="button" onClick={resolveReport} className="vox-btn-teal text-sm">
                  <CheckCircle size={16} /> Mark Resolved
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => setShowFlagBox((v) => !v)}
            className="vox-btn-secondary text-sm"
          >
            <Flag size={16} /> Flag Outdated / Incorrect
          </button>
        </div>

        {showFlagBox && (
          <div className="vox-surface-subtle p-4 space-y-2.5">
            <label className="block text-sm font-bold">Reason for flagging</label>
            <input
              type="text"
              value={flagNote}
              onChange={(e) => setFlagNote(e.target.value)}
              placeholder="e.g., Construction debris has been cleared"
              className="vox-input w-full text-sm"
            />
            <button type="button" onClick={submitFlag} className="vox-btn-primary py-2 px-4 text-sm">
              Submit Flag
            </button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="vox-card p-5 space-y-3">
          <h2 className="text-lg font-extrabold">Location on Map</h2>
          <MapCanvas
            center={[report.latitude, report.longitude]}
            zoom={16}
            reports={[report]}
            heightClass="h-[300px]"
          />
        </div>

        <div className="vox-card p-5 space-y-4">
          <h2 className="text-lg font-extrabold">Verification History & Evidence</h2>
          {report.evidence_items.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {report.evidence_items.map((ev) => (
                <img
                  key={ev.id}
                  src={resolveAssetUrl(ev.file_path)}
                  alt="User-consented obstacle evidence"
                  className="rounded-xl border border-slate-200 dark:border-white/15 object-cover h-36 w-full"
                />
              ))}
            </div>
          )}

          {report.verifications.length === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No verification events recorded yet.
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {report.verifications.map((v) => (
                <li key={v.id} className="vox-surface-subtle p-3">
                  <div className="font-bold capitalize">
                    {v.action} → {v.new_status.replace(/_/g, ' ')}
                  </div>
                  {v.notes && <div className="text-slate-600 dark:text-slate-300">{v.notes}</div>}
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {new Date(v.created_at).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
