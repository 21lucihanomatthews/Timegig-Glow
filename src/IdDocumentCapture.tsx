import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, RefreshCw, Upload, AlertCircle, CreditCard, X } from 'lucide-react';

interface IdDocumentCaptureProps {
  frontImage: string | null;
  backImage: string | null;
  onFrontChange: (dataUrl: string | null) => void;
  onBackChange: (dataUrl: string | null) => void;
  singleSided?: boolean;
  onSingleSidedChange?: (singleSided: boolean) => void;
}

type CaptureSide = 'front' | 'back';

export const IdDocumentCapture: React.FC<IdDocumentCaptureProps> = ({
  frontImage,
  backImage,
  onFrontChange,
  onBackChange,
  singleSided = false,
  onSingleSidedChange,
}) => {
  const [activeCameraSide, setActiveCameraSide] = useState<CaptureSide | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frontFileRef = useRef<HTMLInputElement | null>(null);
  const backFileRef = useRef<HTMLInputElement | null>(null);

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

  const startCamera = async (side: CaptureSide) => {
    stopCamera();
    setCameraError(null);
    setActiveCameraSide(side);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported here. Please use Upload instead.');
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        setIsCameraReady(true);
      }
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError('Camera permission was denied. Allow camera access or upload an image file.');
      } else {
        setCameraError('Unable to open camera right now. Please upload an image file instead.');
      }
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleCaptureFromVideo = () => {
    const video = videoRef.current;
    if (!video || !activeCameraSide || video.videoWidth === 0 || video.videoHeight === 0) return;

    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const targetW = Math.max(1, Math.round(video.videoWidth * scale));
    const targetH = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, targetW, targetH);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.74);

    if (activeCameraSide === 'front') {
      onFrontChange(dataUrl);
    } else {
      onBackChange(dataUrl);
    }

    stopCamera();
    setActiveCameraSide(null);
  };

  const handleFileChange = (side: CaptureSide) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.74);

        if (side === 'front') {
          onFrontChange(dataUrl);
        } else {
          onBackChange(dataUrl);
        }

        if (activeCameraSide === side) {
          stopCamera();
          setActiveCameraSide(null);
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const renderSlot = (side: CaptureSide, label: string, imageSrc: string | null) => {
    const isCameraOpenForSide = activeCameraSide === side;

    return (
      <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-teal-600 shrink-0" />
            <span className="text-xs font-extrabold text-slate-800">{label}</span>
          </div>
          {imageSrc ? (
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              <span>Ready</span>
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
              Required
            </span>
          )}
        </div>

        {isCameraOpenForSide ? (
          <div className="flex flex-col gap-2">
            <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900 border border-slate-300 flex items-center justify-center">
              {cameraError ? (
                <div className="p-4 text-center flex flex-col items-center gap-2">
                  <AlertCircle className="w-6 h-6 text-amber-400" />
                  <p className="text-[11px] text-slate-200 leading-relaxed">{cameraError}</p>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {!isCameraReady && (
                    <div className="absolute inset-0 bg-slate-900/80 flex flex-col items-center justify-center gap-2">
                      <div className="w-6 h-6 border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
                      <span className="text-[11px] text-slate-300">Starting camera...</span>
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setActiveCameraSide(null);
                  setCameraError(null);
                }}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
              {!cameraError && (
                <button
                  type="button"
                  onClick={handleCaptureFromVideo}
                  disabled={!isCameraReady}
                  className="flex-1 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Capture {side === 'front' ? 'Front ID' : 'Back ID'}</span>
                </button>
              )}
            </div>
          </div>
        ) : imageSrc ? (
          <div className="flex flex-col gap-2">
            <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-950 border border-slate-200 flex items-center justify-center">
              <img
                src={imageSrc}
                alt={label}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => startCamera(side)}
                className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retake</span>
              </button>
              <button
                type="button"
                onClick={() => (side === 'front' ? frontFileRef.current?.click() : backFileRef.current?.click())}
                className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Replace File</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => startCamera(side)}
              className="py-3 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
            >
              <Camera className="w-4 h-4" />
              <span>Capture ID</span>
            </button>
            <button
              type="button"
              onClick={() => (side === 'front' ? frontFileRef.current?.click() : backFileRef.current?.click())}
              className="py-3 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-slate-200 transition-colors"
            >
              <Upload className="w-4 h-4 text-teal-700" />
              <span>Upload Image</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={frontFileRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange('front')}
        className="hidden"
      />
      <input
        ref={backFileRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange('back')}
        className="hidden"
      />

      {onSingleSidedChange && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-slate-600">
            Depending on how your ID looks:
          </span>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => onSingleSidedChange(false)}
              className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                !singleSided
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Front &amp; Back ID
            </button>
            <button
              type="button"
              onClick={() => onSingleSidedChange(true)}
              className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                singleSided
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Front Only (e.g. Passport)
            </button>
          </div>
        </div>
      )}

      {renderSlot('front', singleSided ? 'ID Document — Photo Page / Front' : 'ID Document — Front Side', frontImage)}
      {!singleSided && renderSlot('back', 'ID Document — Back Side', backImage)}
    </div>
  );
};
