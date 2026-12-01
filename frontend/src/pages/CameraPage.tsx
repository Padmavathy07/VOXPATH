import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  StopCircle,
  Upload,
} from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import { useCamera } from '../hooks/useCamera';
import { useGeolocation } from '../hooks/useGeolocation';
import { apiRequest } from '../services/api';
import { DetectionItem, VisionDetectResponse, VisionStatusResponse } from '../types';
import { shouldTriggerCooldownAlert } from '../utils/alertEngine';

const ALERT_COOLDOWN_MS = 10000;

export function CameraPage() {
  const navigate = useNavigate();
  const { notifyMultimodal, unlockSpeech } = useNotifications();
  const { geo } = useGeolocation();
  const {
    videoRef,
    active,
    starting,
    videoReady,
    error: cameraError,
    facingMode,
    devices,
    selectedDeviceId,
    startCamera,
    stopCamera,
    switchCamera,
    selectCamera,
    captureFrameBlob,
  } = useCamera();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const detectingRef = useRef<boolean>(false);
  const lastAlertByClassRef = useRef<Record<string, number>>({});

  const [visionStatus, setVisionStatus] = useState<VisionStatusResponse | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [detectionMode, setDetectionMode] = useState<'idle' | 'continuous' | 'paused'>('idle');
  const [confThreshold, setConfThreshold] = useState<number>(0.4);
  const [lastResult, setLastResult] = useState<VisionDetectResponse | null>(null);
  const [lastFrameUrl, setLastFrameUrl] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<VisionStatusResponse>('/vision/status')
      .then((st) => {
        setVisionStatus(st);
        if (st.confidence_threshold) {
          setConfThreshold(st.confidence_threshold);
        }
      })
      .catch(() => { });
  }, []);

  const clearOverlay = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const drawBoxes = useCallback((detections: DetectionItem[], imgW: number, imgH: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = imgW || 640;
    canvas.height = imgH || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    detections.forEach((d) => {
      const [x1, y1, x2, y2] = d.bbox_xyxy;
      const color =
        d.severity === 'high' ? '#DC2626' : d.severity === 'medium' ? '#F59E0B' : '#0D9488';
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

      const label = `${d.class_name} ${(d.confidence * 100).toFixed(0)}%`;
      ctx.font = 'bold 15px Inter, sans-serif';
      const textWidth = ctx.measureText(label).width;
      ctx.fillStyle = color;
      ctx.fillRect(x1, Math.max(0, y1 - 24), textWidth + 12, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(label, x1 + 6, Math.max(17, y1 - 6));
    });
  }, []);

  const runDetectionOnBlob = useCallback(
    async (blob: Blob, previewUrl?: string, logDetection = true) => {
      if (detectingRef.current) return;
      detectingRef.current = true;
      setDetecting(true);
      setScanError(null);
      try {
        const form = new FormData();
        form.append('file', blob, 'frame.jpg');
        form.append('confidence_threshold', String(confThreshold));
        form.append('log_detection', String(logDetection));
        if (geo.latitude !== null && geo.longitude !== null) {
          form.append('latitude', String(geo.latitude));
          form.append('longitude', String(geo.longitude));
        }
        const res = await apiRequest<VisionDetectResponse>('/vision/detect', {
          method: 'POST',
          body: form,
          timeoutMs: 15000,
          retries: 0,
        });
        setLastResult(res);
        if (previewUrl) setLastFrameUrl(previewUrl);
        if (res.image_width && res.image_height) {
          drawBoxes(res.detections, res.image_width, res.image_height);
        }

        if (res.primary_alert) {
          const shouldAlert = shouldTriggerCooldownAlert(
            lastAlertByClassRef.current,
            res.primary_alert.class_name,
            Date.now(),
            ALERT_COOLDOWN_MS,
            logDetection
          );
          if (shouldAlert) {
            notifyMultimodal({
              title: res.primary_alert.warning_title,
              message: `${res.primary_alert.warning_message} (${(
                res.primary_alert.confidence * 100
              ).toFixed(0)}% model confidence)`,
              spokenMessage: `${res.primary_alert.warning_title}. ${res.primary_alert.warning_message}`,
              severity: res.primary_alert.severity === 'high' ? 'critical' : 'warning',
              category: res.primary_alert.obstacle_category,
              source: 'vision',
            });
          }
        }
      } catch (err: any) {
        setScanError(err?.message || 'Detection request failed.');
      } finally {
        detectingRef.current = false;
        setDetecting(false);
      }
    },
    [confThreshold, geo.latitude, geo.longitude, drawBoxes, notifyMultimodal]
  );

  const handleCaptureAndDetect = useCallback(async () => {
    unlockSpeech();
    setScanError(null);
    const cap = await captureFrameBlob(640);
    if (!cap) {
      setScanError('Camera video frame is not ready yet. Wait a second and tap Capture & Detect again.');
      return;
    }
    await runDetectionOnBlob(cap.blob, cap.dataUrl, true);
  }, [captureFrameBlob, runDetectionOnBlob, unlockSpeech]);

  const handleStartCamera = async () => {
    unlockSpeech();
    setScanError(null);
    setLastFrameUrl(null);
    clearOverlay();
    await startCamera();
  };

  const handleStopCamera = () => {
    setDetectionMode('idle');
    clearOverlay();
    stopCamera();
  };

  const handleSwitchCamera = async () => {
    setScanError(null);
    clearOverlay();
    await switchCamera();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (active) {
      setDetectionMode('idle');
      stopCamera();
    }
    clearOverlay();
    const url = URL.createObjectURL(file);
    await runDetectionOnBlob(file, url, true);
    e.target.value = '';
  };

  useEffect(() => {
    if (!active || !videoReady || detectionMode !== 'continuous') return;
    let cancelled = false;
    let timer: number | null = null;

    const tick = async () => {
      if (cancelled) return;
      if (!document.hidden && !detectingRef.current) {
        const cap = await captureFrameBlob(640);
        if (cap && !cancelled) {
          await runDetectionOnBlob(cap.blob, undefined, false);
        }
      }
      if (!cancelled) {
        timer = window.setTimeout(tick, 1800);
      }
    };

    timer = window.setTimeout(tick, 350);
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [active, videoReady, detectionMode, captureFrameBlob, runDetectionOnBlob]);

  const goToConfirm = (alertItem: DetectionItem) => {
    navigate('/camera/confirm', {
      state: {
        detection: alertItem,
        frameDataUrl: lastFrameUrl,
        latitude: geo.latitude,
        longitude: geo.longitude,
      },
    });
  };

  return (
    <div className="w-full space-y-5">
      {/* Header Bar */}
      <div className="vox-card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">CAMERA OBSTACLE AI</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {visionStatus
              ? `${visionStatus.backend} • ${visionStatus.available ? 'Model Ready' : 'Model Unavailable'}`
              : 'Checking computer-vision service...'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!active ? (
            <button
              type="button"
              disabled={starting}
              onClick={handleStartCamera}
              className="vox-btn-primary"
            >
              <Camera size={20} />
              <span>{starting ? 'Starting Camera...' : 'Enable Camera'}</span>
            </button>
          ) : (
            <>
              {devices.length > 1 && (
                <select
                  aria-label="Select camera device"
                  value={selectedDeviceId}
                  onChange={(e) => {
                    clearOverlay();
                    selectCamera(e.target.value);
                  }}
                  className="vox-input text-sm font-semibold min-h-[48px]"
                >
                  {devices.map((dev, idx) => (
                    <option key={dev.deviceId} value={dev.deviceId}>
                      {dev.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}
              <button type="button" onClick={handleSwitchCamera} className="vox-btn-secondary">
                <RefreshCw size={18} />
                <span>
                  {devices.length > 1
                    ? 'Switch Cam'
                    : facingMode === 'environment'
                      ? 'Rear Cam'
                      : 'Front Cam'}
                </span>
              </button>
              <button type="button" onClick={handleStopCamera} className="vox-btn-danger">
                <StopCircle size={18} />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Safety, Model Scope & Privacy Disclosure */}
      <div className="rounded-2xl border border-amber-300/90 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/40 backdrop-blur-md p-4 flex items-start gap-3 text-sm text-amber-950 dark:text-amber-100">
        <ShieldAlert size={20} className="shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
        <div className="space-y-1">
          <p>
            <strong>Safety & Model Scope:</strong> Uses YOLOv8n (COCO 80 classes: people, cars,
            motorcycles, buses, trucks, bicycles, traffic signals, benches, bags, etc.). It does{' '}
            <strong>not</strong> detect potholes, road cracks, stairs, or tactile paving, and a
            camera detection does not confirm an object is in your walking lane or its distance.
          </p>
          <p className="text-xs opacity-90">
            <strong>Privacy Disclosure:</strong> While detection is active, resized video frames are
            sent to the VOXPATH backend for YOLO inference only and are discarded immediately—no
            images are stored unless you confirm a report and opt in to evidence upload.
          </p>
        </div>
      </div>

      {visionStatus && !visionStatus.available && (
        <div
          role="alert"
          className="rounded-2xl border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/50 p-4 text-sm text-red-900 dark:text-red-100"
        >
          <strong>Vision Model Unavailable:</strong> {visionStatus.message}
        </div>
      )}

      {cameraError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/50 p-4 text-sm text-red-900 dark:text-red-100"
        >
          {cameraError}
        </div>
      )}

      {/* Full-Width Camera Viewport Card */}
      <div className="vox-card p-4 sm:p-5 space-y-4">
        <div className="relative w-full overflow-hidden rounded-2xl bg-[#0B1524] aspect-video max-h-[62dvh] flex items-center justify-center border border-slate-800/40">
          {/* Non-intrusive top status/warning pill */}
          <div className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center gap-2 rounded-full bg-slate-950/75 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-white border border-white/15">
            <span
              className={`h-2 w-2 rounded-full ${
                detectionMode === 'continuous'
                  ? 'bg-emerald-400'
                  : active
                    ? 'bg-amber-400'
                    : 'bg-slate-400'
              }`}
            />
            <span>
              {detectionMode === 'continuous'
                ? 'Live YOLO Scanning'
                : active
                  ? 'Camera Ready'
                  : 'Camera Standby'}
            </span>
          </div>

          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-contain transition-opacity ${active ? 'relative opacity-100' : 'pointer-events-none absolute inset-0 opacity-0'
              }`}
          />
          {active && !videoReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#0B1524]/75 text-white text-sm font-semibold">
              Initializing camera video feed...
            </div>
          )}
          {!active && lastFrameUrl && (
            <img
              src={lastFrameUrl}
              alt="Captured still frame for obstacle analysis"
              className="h-full w-full object-contain"
            />
          )}
          {!active && !lastFrameUrl && (
            <div className="text-center text-white/80 p-6 space-y-2">
              <Camera size={48} className="mx-auto text-amber-400" />
              <p className="font-semibold">
                Tap "Enable Camera" to stream live video, or upload an image below.
              </p>
            </div>
          )}
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          />
        </div>

        {/* Continuous Detection Controls + Confidence Slider */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {detectionMode !== 'continuous' ? (
              <button
                type="button"
                disabled={!active || !videoReady}
                onClick={() => {
                  unlockSpeech();
                  setDetectionMode('continuous');
                }}
                className="vox-btn-primary text-sm"
              >
                <Play size={18} />
                <span>
                  {detectionMode === 'paused'
                    ? 'Resume Continuous Detection'
                    : 'Start Continuous Detection'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setDetectionMode('paused')}
                className="vox-btn-secondary text-sm"
              >
                <Pause size={18} />
                <span>Pause Detection</span>
              </button>
            )}

            <button
              type="button"
              disabled={!active || !videoReady || detecting}
              onClick={handleCaptureAndDetect}
              className="vox-btn-teal text-sm"
            >
              <Camera size={18} />
              <span>{detecting ? 'Analyzing...' : 'Capture & Detect'}</span>
            </button>
          </div>

          <label className="vox-btn-secondary cursor-pointer text-sm">
            <Upload size={18} />
            <span>Upload Still Image</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </label>
        </div>

        <div className="vox-surface-subtle flex flex-wrap items-center justify-between gap-4 px-4 py-3 text-sm">
          <label htmlFor="conf-slider" className="font-bold">
            Confidence Threshold: {(confThreshold * 100).toFixed(0)}%
          </label>
          <input
            id="conf-slider"
            type="range"
            min="0.2"
            max="0.85"
            step="0.05"
            value={confThreshold}
            onChange={(e) => setConfThreshold(parseFloat(e.target.value))}
            className="w-48 accent-[#132238] dark:accent-amber-400"
          />
          <span className="text-xs text-slate-600 dark:text-slate-400">
            Status:{' '}
            <strong>
              {detectionMode === 'continuous'
                ? 'Continuous scanning (10s alert cooldown)'
                : detectionMode === 'paused'
                  ? 'Paused'
                  : 'Manual capture'}
            </strong>
          </span>
        </div>

        {scanError && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-700 p-3 text-sm text-red-900 dark:text-red-100"
          >
            {scanError}
          </div>
        )}
      </div>

      {/* Primary Warning Card */}
      {lastResult && lastResult.primary_alert && (
        <section className="vox-card border-2 border-amber-400 bg-amber-50/90 dark:bg-amber-950/40 p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-amber-400 p-3 text-slate-950">
                <AlertTriangle size={28} />
              </div>
              <div>
                <h2 className="text-xl font-extrabold">{lastResult.primary_alert.warning_title}</h2>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Class: {lastResult.primary_alert.class_name} (
                  {(lastResult.primary_alert.confidence * 100).toFixed(1)}% model confidence)
                </p>
              </div>
            </div>
          </div>

          <p className="text-base font-medium">{lastResult.primary_alert.warning_message}</p>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => goToConfirm(lastResult.primary_alert!)}
              className="vox-btn-primary flex-1 text-base"
            >
              CONFIRM REPORT
            </button>
            <button
              type="button"
              onClick={async () => {
                if (lastResult.primary_alert?.detection_id) {
                  await apiRequest(
                    `/vision/detections/${lastResult.primary_alert.detection_id}/dismiss`,
                    { method: 'POST' }
                  ).catch(() => { });
                }
                setLastResult(null);
              }}
              className="vox-btn-secondary flex-1 text-base"
            >
              DISMISS
            </button>
          </div>
        </section>
      )}

      {/* All Detections List */}
      {lastResult && (
        <section className="vox-card p-5 space-y-3">
          <h2 className="font-extrabold text-lg">Detection Output</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">{lastResult.message}</p>
          {lastResult.detections.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {lastResult.detections.map((d, idx) => (
                <div
                  key={d.detection_id || `${d.class_name}-${idx}`}
                  className="vox-surface-subtle p-3.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold capitalize">{d.class_name}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      Category: {d.obstacle_category.replace(/_/g, ' ')} •{' '}
                      {(d.confidence * 100).toFixed(1)}% confidence
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToConfirm(d)}
                    className="rounded-xl bg-[#132238] dark:bg-amber-400 px-3 py-2 text-xs font-bold text-white dark:text-slate-950"
                  >
                    Report
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
