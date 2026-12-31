import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  StopCircle,
  Download,
  Heart,
  RotateCcw,
  ShoppingBag,
  Columns2,
  Bookmark,
  ScanFace,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { FrameOverlaySvg } from '../components/common/FrameOverlaySvg';
import { apiRequest, formatINR } from '../services/api';

declare global {
  interface Window {
    FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => {
      detect: (source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement) => Promise<
        Array<{
          boundingBox: DOMRectReadOnly;
          landmarks?: Array<{ type: string; locations: Array<{ x: number; y: number }> }>;
        }>
      >;
    };
  }
}

export const VirtualTryOnPage: React.FC = () => {
  const {
    products,
    tryOnProductId,
    addToCart,
    wishlist,
    toggleWishlist,
    navigate,
    user,
    refreshUser,
    showToast,
  } = useStore();

  const tryOnProducts = products.filter((p) => p.tryOnSupported);
  const [selectedId, setSelectedId] = useState<string>(
    tryOnProductId || tryOnProducts[0]?.id || ''
  );
  const [compareMode, setCompareMode] = useState(false);
  const [compareSecondId, setCompareSecondId] = useState<string>(
    tryOnProducts[1]?.id || ''
  );
  const [colorIdx, setColorIdx] = useState(0);

  const [mode, setMode] = useState<'studio' | 'camera' | 'photo'>('studio');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadedPhoto, setUploadedPhoto] = useState<string | null>(null);
  const [trackingLabel, setTrackingLabel] = useState<string>('Manual alignment ready');

  // Normalized frame overlay transform relative to stage center (%)
  const [posX, setPosX] = useState(50);
  const [posY, setPosY] = useState(41);
  const [scale, setScale] = useState(56);
  const [rotation, setRotation] = useState(0);
  const [dragging, setDragging] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const detectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (tryOnProductId && tryOnProducts.some((p) => p.id === tryOnProductId)) {
      setSelectedId(tryOnProductId);
      setColorIdx(0);
    }
  }, [tryOnProductId, tryOnProducts.length]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (detectTimerRef.current) {
      window.clearInterval(detectTimerRef.current);
      detectTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const runLandmarkDetection = async (source: HTMLVideoElement | HTMLImageElement, mirrored: boolean) => {
    if (!window.FaceDetector) {
      setTrackingLabel('Fine-tune position by dragging frames onto your eyes');
      return;
    }
    try {
      const detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
      const faces = await detector.detect(source);
      if (faces.length === 0) return;
      const face = faces[0];
      const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
      const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
      if (!sw || !sh) return;

      const eyeMarks = face.landmarks?.filter((l) => l.type === 'eye') || [];
      if (eyeMarks.length >= 2) {
        const p1 = eyeMarks[0].locations[0];
        const p2 = eyeMarks[1].locations[0];
        const left = p1.x < p2.x ? p1 : p2;
        const right = p1.x < p2.x ? p2 : p1;
        const cx = ((left.x + right.x) / 2) / sw;
        const cy = ((left.y + right.y) / 2) / sh;
        const dist = Math.hypot(right.x - left.x, right.y - left.y);
        const angleDeg = (Math.atan2(right.y - left.y, right.x - left.x) * 180) / Math.PI;
        setPosX((mirrored ? 1 - cx : cx) * 100);
        setPosY(cy * 100);
        setScale(Math.max(28, Math.min(82, (dist / sw) * 245)));
        setRotation(mirrored ? -angleDeg : angleDeg);
        setTrackingLabel('Live eye landmark tracking active');
      } else {
        const box = face.boundingBox;
        const cx = (box.x + box.width / 2) / sw;
        const cy = (box.y + box.height * 0.37) / sh;
        setPosX((mirrored ? 1 - cx : cx) * 100);
        setPosY(cy * 100);
        setScale(Math.max(30, Math.min(80, (box.width / sw) * 105)));
        setTrackingLabel('Face bounding box aligned');
      }
    } catch {
      // Fallback to manual alignment
    }
  };

  const startCamera = async () => {
    stopCamera();
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Upload a portrait photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setMode('camera');
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          detectTimerRef.current = window.setInterval(() => {
            if (videoRef.current && videoRef.current.readyState >= 2) {
              runLandmarkDetection(videoRef.current, true);
            }
          }, 220);
        }
      }, 60);
    } catch {
      setCameraError('Camera permission was declined or unavailable. You can upload a photo or use Studio Preview below.');
      setMode('studio');
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'error');
      return;
    }
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setUploadedPhoto(dataUrl);
      setMode('photo');
      const img = new Image();
      img.onload = () => runLandmarkDetection(img, false);
      img.src = dataUrl;
      showToast('Photo loaded. Drag or use sliders to perfect the bridge alignment.');
    };
    reader.readAsDataURL(file);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPosX(Math.max(15, Math.min(85, x)));
    setPosY(Math.max(15, Math.min(85, y)));
  };

  const resetTransform = () => {
    setPosX(50);
    setPosY(41);
    setScale(56);
    setRotation(0);
  };

  const activeProduct =
    tryOnProducts.find((p) => p.id === selectedId) || tryOnProducts[0];
  const secondProduct =
    tryOnProducts.find((p) => p.id === compareSecondId) || tryOnProducts[1];
  const activeColor = activeProduct?.colors[colorIdx] || activeProduct?.colors[0];

  const captureSnapshot = async (saveToAccount = false) => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#F4F2EE';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (mode === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
      ctx.save();
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    } else if (mode === 'photo' && uploadedPhoto) {
      const img = new Image();
      img.src = uploadedPhoto;
      await new Promise((res) => {
        img.onload = res;
        img.onerror = res;
      });
      const ratio = Math.max(canvas.width / img.width, canvas.height / img.height);
      const nw = img.width * ratio;
      const nh = img.height * ratio;
      ctx.drawImage(img, (canvas.width - nw) / 2, (canvas.height - nh) / 2, nw, nh);
    }

    // Draw frame label watermark cleanly
    if (activeProduct) {
      ctx.fillStyle = 'rgba(17,17,16,0.75)';
      ctx.fillRect(16, canvas.height - 54, 340, 38);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 15px Plus Jakarta Sans, sans-serif';
      ctx.fillText(`Royal Optical · ${activeProduct.name} (${activeColor?.name})`, 28, canvas.height - 30);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

    if (saveToAccount) {
      if (!user) {
        showToast('Sign in to save try-on snapshots to your account.', 'info');
        return;
      }
      if (!activeProduct) return;
      try {
        await apiRequest('/api/profile/try-ons', {
          method: 'POST',
          body: JSON.stringify({
            productId: activeProduct.id,
            productName: activeProduct.name,
            colorName: activeColor?.name || 'Standard',
            colorHex: activeColor?.hex || '#1C1C1E',
            imageDataUrl: dataUrl,
          }),
        });
        await refreshUser();
        showToast('Try-on look saved to your profile gallery.');
      } catch (err: any) {
        showToast(err.message || 'Could not save snapshot.', 'error');
      }
    } else {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `royal-optical-tryon-${activeProduct?.slug || 'frame'}.jpg`;
      a.click();
      showToast('Snapshot downloaded.');
    }
  };

  if (!activeProduct) return null;

  const renderTryOnStage = (product: typeof activeProduct, colorHex: string, lensTint?: string) => (
    <div
      ref={product.id === activeProduct.id ? stageRef : undefined}
      onPointerMove={product.id === activeProduct.id ? handlePointerMove : undefined}
      onPointerUp={() => setDragging(false)}
      onPointerLeave={() => setDragging(false)}
      className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#EAE7E1] dark:bg-[#18181B] border border-neutral-200 dark:border-neutral-800 select-none touch-none"
    >
      {/* Background Video / Photo / Architectural Portrait Guide */}
      {mode === 'camera' ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover scale-x-[-1]"
        />
      ) : mode === 'photo' && uploadedPhoto ? (
        <img
          src={uploadedPhoto}
          alt="Uploaded portrait for virtual try-on"
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center relative">
          <svg
            viewBox="0 0 360 320"
            className="w-[72%] max-w-[360px] text-neutral-400/50 dark:text-neutral-600/60"
            fill="none"
          >
            {/* Refined neutral portrait silhouette */}
            <ellipse cx="180" cy="142" rx="76" ry="96" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.5" />
            <path d="M142 130 C148 125 156 125 162 130" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M198 130 C204 125 212 125 218 130" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M180 138 L176 164 H184" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M164 190 Q180 198 196 190" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M90 305 C106 250 144 236 180 236 C216 236 254 250 270 305" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Studio Guide · Enable camera or upload a front-facing photo
          </p>
        </div>
      )}

      {/* Draggable / Tracked Eyewear Overlay */}
      <div
        onPointerDown={() => setDragging(true)}
        style={{
          left: `${posX}%`,
          top: `${posY}%`,
          width: `${scale}%`,
          transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
        }}
        className="absolute cursor-grab active:cursor-grabbing drop-shadow-[0_6px_12px_rgba(0,0,0,0.28)]"
      >
        <FrameOverlaySvg
          shape={product.frameShape}
          frameColor={colorHex}
          lensTint={lensTint}
          isSunglass={product.category === 'sunglasses'}
          className="w-full"
        />
      </div>

      {/* Subtle corner product caption */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 bg-white/85 dark:bg-neutral-900/85 backdrop-blur-sm px-2.5 py-1 rounded text-[11px] font-medium text-neutral-800 dark:text-neutral-200">
        {product.name} · {product.frameShape}
      </div>
    </div>
  );

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800 mb-8">
        <div>
          <p className="text-xs font-medium text-[#8C6D46] dark:text-[#C8A97E] mb-1">
            Interactive Optical Fitting Room
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-neutral-950 dark:text-white">
            Virtual Try-On Studio
          </h1>
          <p className="text-sm text-neutral-500 mt-1">{trackingLabel}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'camera' ? (
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setMode('studio');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-rose-600 text-white rounded-lg"
            >
              <StopCircle className="w-3.5 h-3.5" />
              Stop Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded-lg"
            >
              <Camera className="w-3.5 h-3.5" />
              Start Live Camera
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-neutral-300 dark:border-neutral-700 rounded-lg"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Photo
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setCompareMode(!compareMode)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border ${
              compareMode
                ? 'border-[#8C6D46] bg-[#8C6D46] text-white'
                : 'border-neutral-300 dark:border-neutral-700'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            Compare 2
          </button>
          <button
            type="button"
            onClick={() => navigate('face-analysis')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-neutral-300 dark:border-neutral-700 rounded-lg hover:border-[#8C6D46]"
          >
            <ScanFace className="w-3.5 h-3.5" />
            Analyze Face Shape
          </button>
        </div>
      </div>

      {cameraError && (
        <div className="mb-6 p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200">
          {cameraError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Stage Left */}
        <div className="lg:col-span-8 space-y-5">
          <div className={`grid gap-4 ${compareMode ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
            {renderTryOnStage(activeProduct, activeColor?.hex || '#1C1C1E', activeColor?.lensTint)}
            {compareMode && secondProduct &&
              renderTryOnStage(
                secondProduct,
                secondProduct.colors[0]?.hex || '#1C1C1E',
                secondProduct.colors[0]?.lensTint
              )}
          </div>

          {/* Fine-tune Sliders */}
          <div className="p-5 bg-[#F4F2EE] dark:bg-[#121214] rounded-xl border border-neutral-200/70 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-4 gap-5 items-center">
            <div>
              <div className="flex justify-between text-[11px] text-neutral-500 mb-1">
                <span>Frame Width</span>
                <span className="font-mono-num">{Math.round(scale)}%</span>
              </div>
              <input
                type="range"
                min={28}
                max={82}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="w-full accent-[#8C6D46]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-neutral-500 mb-1">
                <span>Bridge Height</span>
                <span className="font-mono-num">{Math.round(posY)}%</span>
              </div>
              <input
                type="range"
                min={18}
                max={75}
                value={posY}
                onChange={(e) => setPosY(Number(e.target.value))}
                className="w-full accent-[#8C6D46]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-neutral-500 mb-1">
                <span>Head Tilt</span>
                <span className="font-mono-num">{Math.round(rotation)}°</span>
              </div>
              <input
                type="range"
                min={-25}
                max={25}
                value={rotation}
                onChange={(e) => setRotation(Number(e.target.value))}
                className="w-full accent-[#8C6D46]"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={resetTransform}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-md"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => captureSnapshot(false)}
                aria-label="Download snapshot"
                className="p-2 border border-neutral-300 dark:border-neutral-700 rounded-md"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => captureSnapshot(true)}
                aria-label="Save look to profile"
                title="Save try-on look"
                className="p-2 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded-md"
              >
                <Bookmark className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Selector Right */}
        <div className="lg:col-span-4 space-y-6">
          <div className="p-5 bg-white dark:bg-[#121214] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-4">
            <div>
              <p className="text-xs text-neutral-500">{activeProduct.brand}</p>
              <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-white">
                {activeProduct.name}
              </h2>
              <p className="text-sm font-mono-num text-[#8C6D46] dark:text-[#C8A97E] mt-1">
                {formatINR(activeProduct.price)} · {activeProduct.frameWidthMm} mm wide
              </p>
            </div>

            <div>
              <p className="text-xs text-neutral-500 mb-2">
                Finish: <span className="text-neutral-900 dark:text-neutral-100 font-medium">{activeColor?.name}</span>
              </p>
              <div className="flex gap-2.5">
                {activeProduct.colors.map((c, idx) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setColorIdx(idx)}
                    className={`w-6 h-6 rounded-full ${
                      idx === colorIdx
                        ? 'ring-2 ring-offset-2 ring-neutral-900 dark:ring-white dark:ring-offset-neutral-950'
                        : 'opacity-75'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  addToCart(activeProduct, {
                    colorName: activeColor?.name,
                    colorHex: activeColor?.hex,
                  })
                }
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Add to Bag
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(activeProduct.id)}
                className="p-2.5 border border-neutral-300 dark:border-neutral-700 rounded-lg"
              >
                <Heart
                  className="w-4 h-4"
                  fill={wishlist.includes(activeProduct.id) ? 'currentColor' : 'none'}
                />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                Switch Frames ({tryOnProducts.length})
              </p>
              {compareMode && (
                <select
                  value={compareSecondId}
                  onChange={(e) => setCompareSecondId(e.target.value)}
                  className="text-[11px] px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                >
                  {tryOnProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      Right: {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {tryOnProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    setColorIdx(0);
                  }}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    p.id === selectedId
                      ? 'border-neutral-900 dark:border-[#C8A97E] bg-neutral-50 dark:bg-neutral-900'
                      : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-400'
                  }`}
                >
                  <div className="aspect-[4/3] studio-backdrop rounded flex items-center justify-center p-2 mb-2">
                    <FrameOverlaySvg
                      shape={p.frameShape}
                      frameColor={p.colors[0]?.hex || '#1C1C1E'}
                      isSunglass={p.category === 'sunglasses'}
                      className="w-full"
                    />
                  </div>
                  <p className="text-[11px] font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                    {p.name}
                  </p>
                  <p className="text-[10px] text-neutral-500 font-mono-num">
                    {formatINR(p.price)} · {p.frameShape}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
