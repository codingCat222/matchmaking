'use client';

import { Camera, Check, RefreshCw, ScanFace, ShieldCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { getAccessToken, getRefreshToken, getStoredUser, saveAuthSession } from '@/lib/auth';

export function FaceScanModal({
  onClose,
  onVerified,
}: {
  onClose: () => void;
  onVerified: (avatarUrl: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [captured, setCaptured] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState('');
  const [uploading, setUploading] = useState(false);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const startCamera = async () => {
    setCameraError('');
    setCaptured(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraError(
        'Camera permission was denied. Please allow camera access in your browser to scan your face.',
      );
    }
  };

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const captureSelfie = () => {
    const video = videoRef.current;
    if (!video) return;
    const size = Math.min(video.videoWidth || 480, video.videoHeight || 480);
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sx = ((video.videoWidth || size) - size) / 2;
    const sy = ((video.videoHeight || size) - size) / 2;
    ctx.drawImage(video, sx, sy, size, size, 0, 0, 480, 480);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCaptured(dataUrl);
    stopCamera();
  };

  const handleVerifyUpload = async () => {
    if (!captured) return;
    setUploading(true);
    setCameraError('');
    try {
      const res = await apiRequest<{ verified: boolean; avatarUrl: string }>(
        '/profiles/face-verify',
        {
          method: 'POST',
          body: JSON.stringify({ imageBase64: captured }),
        },
      );

      // Update cached user avatar & verified flag immediately
      const storedUser = getStoredUser();
      const access = getAccessToken();
      const refresh = getRefreshToken();
      if (storedUser && access && refresh) {
        saveAuthSession(access, refresh, {
          ...storedUser,
          isStudentVerified: true,
          profile: {
            ...storedUser.profile,
            avatarUrl: res.avatarUrl,
          },
        });
      }

      onVerified(res.avatarUrl);
      onClose();
    } catch (err: any) {
      setCameraError(err?.message || 'Face verification failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div
        className="relative w-full max-w-sm rounded-[32px] bg-white border border-[#6C5CE7]/25 p-6 text-center shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onClose();
          }}
          aria-label="Close"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F6F4FF] text-[#171525] flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-extrabold">
            <ScanFace className="w-3.5 h-3.5" /> Live Face Verification
          </span>
          <h2 className="text-xl font-extrabold text-[#171525]">Verify Your Identity</h2>
          <p className="text-xs text-[#65607C]">
            Center your face inside the purple ring to get your Verified Student badge &amp; real
            profile photo.
          </p>
        </div>

        {/* Circular Face Scan Frame */}
        <div className="relative w-60 h-60 mx-auto rounded-full p-1.5 border-4 border-[#6C5CE7] bg-[#F6F4FF] overflow-hidden">
          {captured ? (
            <img
              src={captured}
              alt="Captured selfie"
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full rounded-full object-cover scale-x-[-1]"
            />
          )}
        </div>

        {cameraError && (
          <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-2xl p-3">
            {cameraError}
          </p>
        )}

        <div className="space-y-2.5">
          {!captured ? (
            <button
              type="button"
              onClick={captureSelfie}
              className="w-full py-3.5 rounded-full bg-[#6C5CE7] text-white font-bold text-sm hover:bg-[#5848D6] transition inline-flex items-center justify-center gap-2"
            >
              <Camera className="w-4 h-4" /> Capture Live Selfie
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={uploading}
                onClick={handleVerifyUpload}
                className="w-full py-3.5 rounded-full bg-[#6C5CE7] text-white font-bold text-sm hover:bg-[#5848D6] transition inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {uploading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Verifying &amp; Uploading...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" /> Verify Face &amp; Save Photo
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={startCamera}
                className="w-full py-2.5 rounded-full bg-[#F6F4FF] text-[#6C5CE7] font-bold text-xs hover:bg-[#ECE8FF] transition inline-flex items-center justify-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" /> Retake Photo
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
