import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, MapPin, Mic, MicOff, Sparkles, Upload } from 'lucide-react';
import { MapCanvas } from '../components/MapCanvas';
import { useNotifications } from '../contexts/NotificationContext';
import { usePreferences } from '../contexts/PreferencesContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { useSpeechInput } from '../hooks/useSpeechInput';
import { ApiError, apiRequest } from '../services/api';
import { AccessibilityReport } from '../types';

const DEFAULT_PICKER_VIEW: [number, number] = [13.0418, 80.2341];

export function ReportObstaclePage() {
  const navigate = useNavigate();
  const { preferences } = usePreferences();
  const { notifyMultimodal } = useNotifications();
  const { geo, startWatching } = useGeolocation();
  const { listening, startListening, stopListening } = useSpeechInput();

  const [naturalText, setNaturalText] = useState('');
  const [category, setCategory] = useState('blocked_footpath');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high'>('medium');
  const [addressHint, setAddressHint] = useState('');
  const [lat, setLat] = useState<number | null>(geo.latitude);
  const [lng, setLng] = useState<number | null>(geo.longitude);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceConsent, setEvidenceConsent] = useState(false);
  const [duplicateInfo, setDuplicateInfo] = useState<{ id: string; title: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (lat === null && geo.latitude !== null && geo.longitude !== null) {
      setLat(geo.latitude);
      setLng(geo.longitude);
    }
  }, [geo.latitude, geo.longitude, lat]);

  const analyzeWithAI = async (textOverride?: string) => {
    const raw = (textOverride ?? naturalText).trim();
    if (raw.length < 3) {
      setError('Please describe the obstacle by speaking or typing first.');
      return;
    }
    setError(null);
    try {
      const draft = await apiRequest<{
        category: string;
        title: string;
        description: string;
        severity: 'low' | 'medium' | 'high';
        address_hint: string | null;
        follow_up_questions: string[];
        note: string | null;
      }>('/ai/structure-report', {
        method: 'POST',
        body: JSON.stringify({
          description: raw,
          preferred_language: preferences.language,
          latitude: lat,
          longitude: lng,
        }),
      });
      setCategory(draft.category);
      setTitle(draft.title);
      setDescription(draft.description);
      setSeverity(draft.severity);
      if (draft.address_hint) setAddressHint(draft.address_hint);
      setFollowUps(draft.follow_up_questions || []);
      setAiNote(draft.note);
    } catch (err: any) {
      setError(err?.message || 'Unable to analyze report text.');
    }
  };

  const submitReport = async (allowDuplicate = false) => {
    if (!title.trim() || !description.trim()) {
      setError('Please provide a title and description before submitting.');
      return;
    }
    if (lat === null || lng === null) {
      setError('Please enable GPS or click on the map to pin the exact obstacle location.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await apiRequest<AccessibilityReport>('/reports', {
        method: 'POST',
        body: JSON.stringify({
          category,
          title: title.trim(),
          description: description.trim(),
          severity,
          latitude: lat,
          longitude: lng,
          address_hint: addressHint || null,
          source: naturalText ? 'voice_ai' : 'manual',
          allow_duplicate: allowDuplicate,
        }),
      });

      if (evidenceFile && evidenceConsent) {
        const form = new FormData();
        form.append('file', evidenceFile);
        form.append('user_consented', 'true');
        await apiRequest(`/reports/${created.id}/evidence`, {
          method: 'POST',
          body: form,
        }).catch(() => {});
      }

      notifyMultimodal({
        title: 'Accessibility Report Submitted',
        message: 'Thank you! Your report is now visible on the VOXPATH map.',
        severity: 'success',
      });
      navigate(`/reports/${created.id}`);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 409 && err.detail && typeof err.detail === 'object') {
        const det = err.detail as { existing_report_id?: string; existing_title?: string };
        setDuplicateInfo({
          id: det.existing_report_id || '',
          title: det.existing_title || 'Existing nearby report',
        });
      } else {
        setError(err?.message || 'Submission failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="vox-card p-6 space-y-4">
        <h1 className="text-2xl font-extrabold tracking-tight">Report an Obstacle</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Speak or type naturally in English, Tamil, or Tanglish. VOX AI extracts structured fields
          and asks follow-up questions if anything is missing.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() =>
              listening
                ? stopListening()
                : startListening((spoken) => {
                    setNaturalText(spoken);
                    analyzeWithAI(spoken);
                  })
            }
            className={`px-5 py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 min-h-[48px] ${
              listening ? 'bg-red-600 text-white' : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
            }`}
          >
            {listening ? <MicOff size={20} /> : <Mic size={20} />}
            <span>{listening ? 'Stop Recording' : 'Describe by Voice'}</span>
          </button>

          <input
            type="text"
            value={naturalText}
            onChange={(e) => setNaturalText(e.target.value)}
            placeholder="e.g., Construction debris blocking footpath near Pondy Bazaar..."
            className="vox-input flex-1"
          />

          <button type="button" onClick={() => analyzeWithAI()} className="vox-btn-teal">
            <Sparkles size={18} />
            <span>Structure with AI</span>
          </button>
        </div>

        {aiNote && (
          <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">{aiNote}</p>
        )}
        {followUps.length > 0 && (
          <div className="rounded-xl bg-teal-50/90 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-700/60 p-3.5 text-sm text-teal-950 dark:text-teal-100">
            <strong>Follow-up checks:</strong>
            <ul className="list-disc list-inside mt-1">
              {followUps.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Structured Fields */}
        <div className="vox-card p-6 space-y-4">
          <h2 className="text-lg font-extrabold">Review Report Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rep-category" className="block text-sm font-bold mb-1">
                Category
              </label>
              <select
                id="rep-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="vox-input w-full"
              >
                <option value="pothole">Pothole</option>
                <option value="construction_materials">Construction Materials</option>
                <option value="road_barrier">Road Barrier</option>
                <option value="blocked_footpath">Blocked Footpath</option>
                <option value="footpath_obstruction">Footpath Obstruction</option>
                <option value="stairs">Stairs / Steps</option>
                <option value="ramp">Accessible Ramp</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="rep-severity" className="block text-sm font-bold mb-1">
                Severity
              </label>
              <select
                id="rep-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as 'low' | 'medium' | 'high')}
                className="vox-input w-full"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="rep-title" className="block text-sm font-bold mb-1">
              Title
            </label>
            <input
              id="rep-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short summary of the obstacle"
              className="vox-input w-full"
            />
          </div>

          <div>
            <label htmlFor="rep-desc" className="block text-sm font-bold mb-1">
              Description
            </label>
            <textarea
              id="rep-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the barrier clearly..."
              className="vox-input w-full"
            />
          </div>

          <div>
            <label htmlFor="rep-hint" className="block text-sm font-bold mb-1">
              Landmark / Street Hint
            </label>
            <input
              id="rep-hint"
              type="text"
              value={addressHint}
              onChange={(e) => setAddressHint(e.target.value)}
              placeholder="e.g., Opposite Central Metro Gate 2"
              className="vox-input w-full"
            />
          </div>

          <div className="vox-surface-subtle space-y-2 p-3.5">
            <label className="inline-flex items-center gap-2 font-bold text-sm cursor-pointer">
              <Upload size={16} />
              <span>Attach Photo Evidence (Optional)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
            {evidenceFile && (
              <label className="flex items-start gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={evidenceConsent}
                  onChange={(e) => setEvidenceConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I consent to upload <strong>{evidenceFile.name}</strong> publicly with this report.
                </span>
              </label>
            )}
          </div>

          {duplicateInfo && (
            <div className="rounded-xl border border-amber-400 bg-amber-50/90 dark:bg-amber-950/50 p-4 space-y-2 text-sm">
              <p className="font-bold">
                Possible duplicate found nearby: "{duplicateInfo.title}"
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/reports/${duplicateInfo.id}`)}
                  className="vox-btn-secondary py-1.5 px-3 text-xs min-h-[38px]"
                >
                  View Existing Report
                </button>
                <button
                  type="button"
                  onClick={() => submitReport(true)}
                  className="vox-btn-primary py-1.5 px-3 text-xs min-h-[38px]"
                >
                  Submit Anyway
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-700 p-3 text-sm text-red-900 dark:text-red-100"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={() => submitReport(false)}
            className="vox-btn-primary w-full text-base"
          >
            <CheckCircle2 size={20} />
            <span>{submitting ? 'Submitting...' : 'Submit Accessibility Report'}</span>
          </button>
        </div>

        {/* Map Location Picker */}
        <div className="vox-card p-6 space-y-3 flex flex-col">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <MapPin size={20} className="text-teal-600 dark:text-teal-300" />
              <span>Pin Location on Map</span>
            </h2>
            <button
              type="button"
              onClick={() => {
                startWatching();
                if (geo.latitude !== null && geo.longitude !== null) {
                  setLat(geo.latitude);
                  setLng(geo.longitude);
                }
              }}
              className="vox-btn-secondary py-1.5 px-3 text-xs min-h-[38px]"
            >
              Use Live GPS
            </button>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {lat !== null && lng !== null
              ? `Selected coordinate: ${lat.toFixed(5)}, ${lng.toFixed(5)} (click map to adjust).`
              : 'No location pinned yet — click anywhere on the map or tap Use Live GPS.'}
          </p>
          <MapCanvas
            center={lat !== null && lng !== null ? [lat, lng] : DEFAULT_PICKER_VIEW}
            zoom={15}
            pickedPoint={lat !== null && lng !== null ? [lat, lng] : null}
            userLocation={
              geo.latitude !== null && geo.longitude !== null
                ? [geo.latitude, geo.longitude]
                : null
            }
            onMapClick={(newLat, newLng) => {
              setLat(newLat);
              setLng(newLng);
            }}
            heightClass="h-[420px] flex-1"
          />
        </div>
      </div>
    </div>
  );
}
