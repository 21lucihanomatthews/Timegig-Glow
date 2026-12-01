import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, RefreshCw, Upload, MapPin, AlertCircle, Lock, Calendar } from 'lucide-react';

interface FaceSelfieModalProps {
  isOpen: boolean;
  isMandatoryForNewUser?: boolean;
  existingSelfie?: string | null;
  nextAllowedUpdateAt?: number | null;
  onSave: (dataUrl: string) => Promise<void> | void;
  onClose?: () => void;
}

export const FaceSelfieModal: React.FC<FaceSelfieModalProps> = ({
  isOpen,
  isMandatoryForNewUser = false,
  existingSelfie = null,
  nextAllowedUpdateAt = null,
  onSave,
  onClose,
}) => {
  const isLocked = Boolean(existingSelfie && nextAllowedUpdateAt && Date.now() < nextAllowedUpdateAt);
  const remainingDays = isLocked && nextAllowedUpdateAt
    ? Math.max(1, Math.ceil((nextAllowedUpdateAt - Date.now()) / (24 * 60 * 60 * 1000)))
    : 0;
  const formattedUnlockDate = nextAllowedUpdateAt
    ? new Date(nextAllowedUpdateAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : '';
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraReady(false);
  };

  const startCamera = async () => {
    stopCamera();
    setCameraError(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. You can upload a face photo below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 640 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        setIsCameraReady(true);
      }
    } catch (err: any) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError('Camera permission was denied. Allow camera access and click Retry, or upload a photo.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No front camera was detected on this device. Upload a face photo to use on the map.');
      } else {
        setCameraError('Unable to open camera right now. You can retry or upload a face photo.');
      }
    }
  };

  useEffect(() => {
    if (!isOpen || isLocked) {
      stopCamera();
      setCapturedImage(null);
      setCameraError(null);
      setIsSaving(false);
      return;
    }

    setCapturedImage(null);
    startCamera();

    return () => {
      stopCamera();
    };
  }, [isOpen, isLocked]);

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const size = 200;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const minDim = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - minDim) / 2;
    const sy = (video.videoHeight - minDim) / 2;

    // Mirror horizontally to match front-facing selfie preview
    ctx.save();
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, minDim, minDim, 0, 0, size, size);
    ctx.restore();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    setCapturedImage(dataUrl);
    stopCamera();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        setCapturedImage(dataUrl);
        stopCamera();
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRetake = () => {
    setCapturedImage(null);
    startCamera();
  };

  const handleConfirmSave = async () => {
    if (!capturedImage || isSaving) return;
    setIsSaving(true);
    try {
      await onSave(capturedImage);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={() => {
        if (onClose) {
          stopCamera();
          onClose();
        }
      }}
      className="fixed inset-0 bg-black/65 backdrop-blur-sm z-[1350] flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 flex flex-col gap-4 relative"
      >

        <div className="flex flex-col items-center text-center gap-1.5 pt-1">
          <div className={`w-11 h-11 rounded-full flex items-center justify-center ${isLocked ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'}`}>
            {isLocked ? <Lock className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            {isLocked
              ? 'Face Selfie Updated This Month'
              : existingSelfie
                ? 'Update Your Location Selfie'
                : 'Capture Your Face Selfie'}
          </h3>
          <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
            {isLocked
              ? 'For security and consistency, users can only update their face selfie once a month.'
              : isMandatoryForNewUser
                ? 'Welcome! Take a quick face selfie so your live GPS location pin displays your face on the map.'
                : 'Your face selfie appears as your live location marker on the map (updatable once per month).'}
          </p>
        </div>

        {/* Circular Selfie Camera / Preview Stage */}
        <div className="flex flex-col items-center justify-center py-2">
          <div className={`relative w-56 h-56 rounded-full p-1.5 shadow-[0_0_24px_rgba(37,99,235,0.35)] ${
            isLocked
              ? 'bg-gradient-to-tr from-amber-500 via-orange-400 to-amber-500'
              : 'bg-gradient-to-tr from-blue-600 via-cyan-400 to-emerald-500'
          }`}>
            <div className="w-full h-full rounded-full overflow-hidden bg-slate-900 border-4 border-white relative flex items-center justify-center">
              {isLocked && existingSelfie ? (
                <img
                  src={existingSelfie}
                  alt="Current face selfie"
                  className="w-full h-full object-cover"
                />
              ) : capturedImage ? (
                <img
                  src={capturedImage}
                  alt="Captured face selfie"
                  className="w-full h-full object-cover"
                />
              ) : cameraError ? (
                <div className="flex flex-col items-center justify-center text-center px-5 gap-2 text-slate-200">
                  <AlertCircle className="w-7 h-7 text-amber-400" />
                  <span className="text-[11px] leading-snug text-slate-300">{cameraError}</span>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                  {/* Subtle Face Guide Ring */}
                  <div className="absolute inset-4 rounded-full border-2 border-dashed border-white/50 pointer-events-none" />
                  {!isCameraReady && (
                    <div className="absolute inset-0 bg-slate-900/80 flex flex-col items-center justify-center gap-2 text-white">
                      <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                      <span className="text-[11px] text-slate-300">Starting camera...</span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Live Pin Badge Preview */}
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-black tracking-wider uppercase border-2 border-white shadow-md flex items-center gap-1 whitespace-nowrap">
              <MapPin className="w-3 h-3" />
              <span>Your Location</span>
            </div>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="user"
          onChange={handleFileUpload}
          className="hidden"
        />

        {/* Action Controls */}
        {isLocked ? (
          <div className="flex flex-col gap-3 pt-1">
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-left">
              <Calendar className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5 text-xs text-amber-900">
                <span className="font-bold">
                  Next update available on {formattedUnlockDate}
                </span>
                <span className="text-[11px] text-amber-700">
                  {remainingDays} {remainingDays === 1 ? 'day' : 'days'} remaining until you can change your selfie.
                </span>
              </div>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onClose();
                }}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-2xl shadow-md transition-colors cursor-pointer"
              >
                Got It
              </button>
            )}
          </div>
        ) : capturedImage ? (
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={handleRetake}
              disabled={isSaving}
              className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-2xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retake</span>
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={isSaving}
              className="py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs rounded-2xl shadow-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              {isSaving ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Use as Location</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 pt-2">
            {!cameraError ? (
              <button
                type="button"
                onClick={handleCapturePhoto}
                disabled={!isCameraReady}
                className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm rounded-2xl shadow-lg transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <Camera className="w-5 h-5" />
                <span>Capture Face Selfie</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-2xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Camera</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-2xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Face Photo</span>
            </button>

            {onClose && (
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onClose();
                }}
                className="w-full py-2 text-slate-400 hover:text-slate-600 font-semibold text-xs transition-colors cursor-pointer"
              >
                {isMandatoryForNewUser ? 'Skip for Now' : 'Cancel'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
