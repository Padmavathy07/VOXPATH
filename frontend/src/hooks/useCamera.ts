import { useCallback, useEffect, useRef, useState } from 'react';

function describeCameraError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : (err as { name?: string })?.name || '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera permission denied. Allow camera access in your browser site settings, or upload a photo below.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera device was found on this device. Connect a webcam or upload a photo below.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Your camera is currently in use by another application (such as Zoom, Teams, or Camera app). Close it and try again.';
    case 'OverconstrainedError':
      return 'The selected camera does not support the requested resolution. Try switching cameras or uploading a photo.';
    case 'SecurityError':
      return 'Camera access requires a secure context (HTTPS or localhost).';
    default:
      return 'Unable to start the camera. Check browser permissions or upload a photo below.';
  }
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasConsent, setHasConsent] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStream(null);
    setActive(false);
    setVideoReady(false);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = all.filter((d) => d.kind === 'videoinput');
      setDevices(videoInputs);
      if (videoInputs.length > 0 && !selectedDeviceId) {
        const currentTrack = streamRef.current?.getVideoTracks()[0];
        const currentId = currentTrack?.getSettings().deviceId;
        if (currentId) setSelectedDeviceId(currentId);
      }
    } catch {
      // Ignore enumerateDevices errors on restricted browsers
    }
  }, [selectedDeviceId]);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode, deviceId?: string) => {
      setError(null);
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setError(
          'Camera access is blocked because this page is not running over HTTPS or localhost. Open the app via http://localhost:5173 or HTTPS.'
        );
        return false;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Live camera streaming is unsupported in this browser. You can upload an image instead.');
        return false;
      }

      stopCamera();
      setStarting(true);

      const candidates: MediaStreamConstraints[] = deviceId
        ? [{ video: { deviceId: { exact: deviceId } }, audio: false }]
        : [
            { video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
            { video: { facingMode: mode }, audio: false },
            { video: true, audio: false },
          ];

      let acquired: MediaStream | null = null;
      let lastErr: unknown = null;

      for (const constraints of candidates) {
        try {
          acquired = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastErr = err;
          const errName = err instanceof DOMException ? err.name : '';
          if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
            break;
          }
        }
      }

      if (!acquired) {
        setStarting(false);
        setActive(false);
        setError(describeCameraError(lastErr));
        return false;
      }

      streamRef.current = acquired;
      const track = acquired.getVideoTracks()[0];
      if (track) {
        const trackDeviceId = track.getSettings().deviceId;
        if (trackDeviceId) setSelectedDeviceId(trackDeviceId);
        track.onended = () => {
          setActive(false);
          setVideoReady(false);
          setStream(null);
        };
      }

      setStream(acquired);
      setHasConsent(true);
      setActive(true);
      setStarting(false);
      await refreshDevices();
      return true;
    },
    [facingMode, stopCamera, refreshDevices]
  );

  // Attach stream to video element after render so display is never hidden
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream || !active) return;

    let cancelled = false;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;

    const markReady = () => {
      if (!cancelled && video.videoWidth > 0 && video.videoHeight > 0) {
        setVideoReady(true);
      }
    };

    const tryPlay = async () => {
      try {
        await video.play();
        markReady();
      } catch {
        // Fallback: retry once metadata arrives
      }
    };

    video.addEventListener('loadedmetadata', tryPlay);
    video.addEventListener('loadeddata', markReady);
    video.addEventListener('playing', markReady);

    if (video.readyState >= 1) {
      tryPlay();
    }

    return () => {
      cancelled = true;
      video.removeEventListener('loadedmetadata', tryPlay);
      video.removeEventListener('loadeddata', markReady);
      video.removeEventListener('playing', markReady);
    };
  }, [stream, active]);

  const selectCamera = useCallback(
    async (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      await startCamera(facingMode, deviceId);
    },
    [facingMode, startCamera]
  );

  const switchCamera = useCallback(async () => {
    if (devices.length > 1) {
      const currentIdx = devices.findIndex((d) => d.deviceId === selectedDeviceId);
      const nextDevice = devices[(currentIdx + 1) % devices.length];
      setSelectedDeviceId(nextDevice.deviceId);
      if (active) {
        await startCamera(facingMode, nextDevice.deviceId);
      }
      return;
    }
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (active) {
      await startCamera(next);
    }
  }, [devices, selectedDeviceId, facingMode, active, startCamera]);

  const captureFrameBlob = useCallback(async (maxWidth = 0): Promise<{
    blob: Blob;
    width: number;
    height: number;
    dataUrl: string;
  } | null> => {
    const video = videoRef.current;
    if (!video) return null;

    if (video.videoWidth === 0 || video.videoHeight === 0) {
      await new Promise<void>((resolve) => {
        const deadline = window.setTimeout(() => {
          video.removeEventListener('loadeddata', onReady);
          resolve();
        }, 1500);
        const onReady = () => {
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            window.clearTimeout(deadline);
            video.removeEventListener('loadeddata', onReady);
            resolve();
          }
        };
        video.addEventListener('loadeddata', onReady);
      });
    }

    if (!video.videoWidth || !video.videoHeight) return null;
    const scale =
      maxWidth > 0 && video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82)
    );
    if (!blob) return null;
    return { blob, width: canvas.width, height: canvas.height, dataUrl };
  }, []);

  useEffect(() => {
    const onUnload = () => stopCamera();
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      stopCamera();
    };
  }, [stopCamera]);

  return {
    videoRef,
    active,
    starting,
    videoReady,
    error,
    facingMode,
    devices,
    selectedDeviceId,
    hasConsent,
    startCamera,
    stopCamera,
    switchCamera,
    selectCamera,
    captureFrameBlob,
  };
}
