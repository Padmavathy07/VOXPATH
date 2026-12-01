import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, MapPin, XCircle } from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { apiRequest } from '../services/api';
import { AccessibilityReport, DetectionItem } from '../types';

interface LocationState {
  detection?: DetectionItem;
  frameDataUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export function DetectionConfirmPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { notifyMultimodal } = useNotifications();
  const { geo, startWatching } = useGeolocation();

  const state = (location.state as LocationState) || {};
  const detection = state.detection;

  const [description, setDescription] = useState(
    detection?.warning_message || 'Obstacle detected via Camera AI on pedestrian pathway.'
  );
  const [addressHint, setAddressHint] = useState('');
  const [consentEvidence, setConsentEvidence] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdReport, setCreatedReport] = useState<AccessibilityReport | null>(null);

  const lat = state.latitude ?? geo.latitude;
  const lng = state.longitude ?? geo.longitude;

  if (!detection) {
    return (
      <div className="vox-card p-6 space-y-4">
        <h1 className="text-2xl font-extrabold">Detection Confirmation</h1>
        <p className="text-slate-600 dark:text-slate-400">
          No active camera detection was selected. Run a detection in Camera Obstacle AI first.
        </p>
        <button type="button" onClick={() => navigate('/camera')} className="vox-btn-primary">
          Go to Camera Obstacle AI
        </button>
      </div>
    );
  }

  const handleConfirm = async () => {
    if (lat === null || lng === null) {
      setError('GPS coordinates are required to place this obstacle on the accessibility map.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const report = await apiRequest<AccessibilityReport>('/reports', {
        method: 'POST',
        body: JSON.stringify({
          category: detection.obstacle_category,
          title: `${detection.warning_title.replace(' DETECTED', '')} (${detection.class_name})`,
          description,
          severity: detection.severity,
          latitude: lat,
          longitude: lng,
          address_hint: addressHint || null,
          source: 'camera_ai',
          ai_confidence: detection.confidence,
          detection_id: detection.detection_id,
        }),
      });

      if (consentEvidence && state.frameDataUrl) {
        const blob = await (await fetch(state.frameDataUrl)).blob();
        const form = new FormData();
        form.append('file', blob, 'detection_evidence.jpg');
        form.append('user_consented', 'true');
        await apiRequest(`/reports/${report.id}/evidence`, {
          method: 'POST',
          body: form,
        }).catch(() => {});
      }

      setCreatedReport(report);
      notifyMultimodal({
        title: 'Report Submitted',
        message: 'Obstacle report saved to VOXPATH and added to the map as pending verification.',
        severity: 'success',
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDismiss = async (falsePositive: boolean) => {
    if (detection.detection_id) {
      await apiRequest(
        `/vision/detections/${detection.detection_id}/dismiss?false_positive=${falsePositive}`,
        { method: 'POST' }
      ).catch(() => {});
    }
    navigate('/camera');
  };

  if (createdReport) {
    return (
      <div className="vox-card p-6 space-y-4 max-w-3xl">
        <div className="flex items-center gap-3 text-teal-600 dark:text-teal-300">
          <CheckCircle2 size={32} />
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Report Saved Successfully
          </h1>
        </div>
        <p className="text-slate-600 dark:text-slate-300">
          Your report <strong>{createdReport.title}</strong> is saved with status{' '}
          <strong>{createdReport.status.replace(/_/g, ' ')}</strong> (AI-assisted reports await
          community or admin verification).
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate(`/reports/${createdReport.id}`)}
            className="vox-btn-primary"
          >
            View Report Details
          </button>
          <button type="button" onClick={() => navigate('/map')} className="vox-btn-teal">
            View on Accessibility Map
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-5">
      <section className="vox-card border-2 border-amber-400 bg-amber-50/90 dark:bg-amber-950/40 p-6 space-y-4">
        <div className="flex items-center gap-3">
          <AlertTriangle size={32} className="text-amber-600 dark:text-amber-300 shrink-0" />
          <div>
            <h1 className="text-2xl font-extrabold">{detection.warning_title}</h1>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Category: <strong>{detection.obstacle_category.replace(/_/g, ' ')}</strong> •
              Confidence: <strong>{(detection.confidence * 100).toFixed(1)}%</strong> • Severity:{' '}
              <strong className="uppercase">{detection.severity}</strong>
            </p>
          </div>
        </div>
        <div className="text-xs text-slate-600 dark:text-slate-400">
          Detected at: {new Date(detection.timestamp).toLocaleString()}
        </div>

        {state.frameDataUrl && (
          <img
            src={state.frameDataUrl}
            alt="Captured obstacle snapshot"
            className="w-full max-h-64 object-contain rounded-xl border border-slate-300 dark:border-white/15 bg-black"
          />
        )}

        <div className="space-y-2">
          <label htmlFor="confirm-desc" className="font-bold text-sm">
            Confirm or refine obstacle description
          </label>
          <textarea
            id="confirm-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="vox-input w-full"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="confirm-landmark" className="font-bold text-sm">
            Nearby landmark or street name (optional)
          </label>
          <input
            id="confirm-landmark"
            type="text"
            value={addressHint}
            onChange={(e) => setAddressHint(e.target.value)}
            placeholder="e.g., Near Pondy Bazaar bus stop"
            className="vox-input w-full"
          />
        </div>

        <div className="vox-surface-subtle p-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2 font-medium">
            <MapPin size={18} className="text-teal-600 dark:text-teal-300" />
            {lat !== null && lng !== null
              ? `Location: ${lat.toFixed(5)}, ${lng.toFixed(5)}`
              : 'No GPS coordinates yet'}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={startWatching} className="vox-btn-secondary py-1.5 px-3 text-xs min-h-[38px]">
              Start Live GPS
            </button>
          </div>
        </div>

        {state.frameDataUrl && (
          <label className="vox-surface-subtle flex items-start gap-3 p-3.5 cursor-pointer text-sm">
            <input
              type="checkbox"
              checked={consentEvidence}
              onChange={(e) => setConsentEvidence(e.target.checked)}
              className="mt-1 h-5 w-5 accent-[#132238] dark:accent-amber-400"
            />
            <span>
              I consent to upload this captured image as public accessibility report evidence.
            </span>
          </label>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-700 p-3 text-sm text-red-900 dark:text-red-100"
          >
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirm}
            className="vox-btn-primary flex-1 text-base"
          >
            {submitting ? 'Submitting...' : 'CONFIRM REPORT'}
          </button>
          <button
            type="button"
            onClick={() => handleDismiss(false)}
            className="vox-btn-secondary flex-1 text-base"
          >
            DISMISS
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleDismiss(true)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300 underline"
        >
          <XCircle size={14} /> Mark detection as incorrect (false positive)
        </button>
      </section>
    </div>
  );
}
