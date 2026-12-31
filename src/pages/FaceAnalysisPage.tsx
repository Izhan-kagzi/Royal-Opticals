import React, { useRef, useState } from 'react';
import { Camera, Upload, ScanFace, AlertCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { FaceAnalysisResponse } from '../types';
import { apiRequest } from '../services/api';
import { ProductCard } from '../components/common/ProductCard';

export const FaceAnalysisPage: React.FC = () => {
  const { navigate, showToast } = useStore();
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<FaceAnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const openCamera = async () => {
    setError(null);
    setResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setError('Camera access was denied or unavailable. Please upload a clear front-facing photo.');
    }
  };

  const captureFrame = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setImageDataUrl(dataUrl);
    stopCamera();
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Please upload a JPEG, PNG, or WebP photograph.', 'error');
      return;
    }
    stopCamera();
    setResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setImageDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const runAnalysis = async () => {
    if (!imageDataUrl) return;
    setAnalyzing(true);
    setError(null);
    try {
      const res = await apiRequest<FaceAnalysisResponse>('/api/ai/face-analysis', {
        method: 'POST',
        body: JSON.stringify({ imageDataUrl }),
      });
      setResult(res);
      showToast(`Estimated face shape: ${res.faceShape}.`);
    } catch (err: any) {
      setError(err.message || 'Face analysis could not be completed.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="max-w-[1300px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="max-w-2xl">
        <p className="text-xs font-medium text-[#8C6D46] dark:text-[#C8A97E] mb-1.5">
          AI Optical Proportions
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-neutral-950 dark:text-white leading-tight">
          Face Shape Analysis
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-3 leading-relaxed">
          Upload a clear, straight-on portrait or capture one using your camera. Our Gemini optical analyst estimates your facial proportions and pairs them with frames from our live catalog.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Input Stage */}
        <div className="lg:col-span-5 space-y-4">
          <div className="aspect-[4/3] rounded-xl overflow-hidden studio-backdrop border border-neutral-200 dark:border-neutral-800 flex items-center justify-center relative">
            {cameraActive ? (
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
            ) : imageDataUrl ? (
              <img src={imageDataUrl} alt="Portrait for face analysis" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center p-8 space-y-2 text-neutral-400">
                <ScanFace className="w-12 h-12 mx-auto opacity-50" />
                <p className="text-xs">Upload or capture a well-lit front portrait</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {cameraActive ? (
              <button
                type="button"
                onClick={captureFrame}
                className="flex-1 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
              >
                Capture Photo
              </button>
            ) : (
              <button
                type="button"
                onClick={openCamera}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 border border-neutral-300 dark:border-neutral-700 text-xs font-medium rounded-lg"
              >
                <Camera className="w-3.5 h-3.5" />
                Use Camera
              </button>
            )}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 border border-neutral-300 dark:border-neutral-700 text-xs font-medium rounded-lg"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Photo
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUpload} className="hidden" />
          </div>

          <button
            type="button"
            disabled={!imageDataUrl || analyzing}
            onClick={runAnalysis}
            className="w-full py-3 bg-[#8C6D46] hover:bg-[#7A5E3B] text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-40"
          >
            {analyzing ? 'Analyzing facial proportions...' : 'Analyze Face Shape'}
          </button>

          <p className="text-[11px] text-neutral-500 leading-relaxed flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Your photo is sent securely for one-time estimation and is not permanently stored. Face-shape classification is a styling estimate, not a professional optometric measurement.
            </span>
          </p>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-7">
          {error && (
            <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {!result && !analyzing && !error && (
            <div className="p-10 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800 space-y-4">
              <p className="font-display text-2xl text-neutral-900 dark:text-white">How our styling estimate works</p>
              <ul className="space-y-2.5 text-sm text-neutral-600 dark:text-neutral-400">
                <li>1. Keep hair away from temples and look directly at the camera lens.</li>
                <li>2. Compare forehead width, cheekbones, jawline, and face length.</li>
                <li>3. Discover matching frames from our live catalog and launch Virtual Try-On instantly.</li>
              </ul>
            </div>
          )}

          {analyzing && (
            <div className="p-12 text-center space-y-3 bg-[#F4F2EE] dark:bg-[#121214] rounded-xl">
              <div className="w-8 h-8 rounded-full border-2 border-neutral-300 border-t-[#8C6D46] animate-spin mx-auto" />
              <p className="text-sm text-neutral-600 dark:text-neutral-300">
                Measuring forehead, cheekbone, jawline, and vertical ratio...
              </p>
            </div>
          )}

          {result && (
            <div className="space-y-8 animate-fade-up">
              <div className="pb-6 border-b border-neutral-200 dark:border-neutral-800">
                <p className="text-xs text-neutral-500 mb-1">Estimated Face Shape</p>
                <div className="flex flex-wrap items-baseline gap-4">
                  <h2 className="font-display text-5xl font-semibold text-neutral-950 dark:text-white">
                    {result.faceShape}
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('catalog', { filters: { faceShape: result.faceShape } })}
                    className="text-xs font-medium text-[#8C6D46] dark:text-[#C8A97E] underline underline-offset-4"
                  >
                    Browse all {result.faceShape} matches
                  </button>
                </div>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 mt-3 leading-relaxed">
                  {result.explanation}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                {[
                  ['Forehead Width', result.proportions.foreheadWidth],
                  ['Cheekbone Width', result.proportions.cheekboneWidth],
                  ['Jawline Width', result.proportions.jawlineWidth],
                  ['Face Length', result.proportions.faceLength],
                  ['Width : Length Ratio', result.proportions.widthToLengthRatio],
                  ['Observation Note', result.confidenceNote],
                ].map(([label, val]) => (
                  <div key={label} className="p-3.5 rounded-lg bg-[#F4F2EE] dark:bg-[#161619]">
                    <p className="text-neutral-400 text-[11px]">{label}</p>
                    <p className="font-medium text-neutral-900 dark:text-neutral-100 mt-1">{val}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
                <div>
                  <p className="font-semibold text-neutral-900 dark:text-neutral-100 mb-2">Recommended Frame Styles</p>
                  <ul className="space-y-1.5 text-neutral-600 dark:text-neutral-300">
                    {result.recommendedStyles.map((s) => (
                      <li key={s}>· {s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-neutral-900 dark:text-neutral-100 mb-2">Styles to Balance Carefully</p>
                  <ul className="space-y-1.5 text-neutral-600 dark:text-neutral-400">
                    {result.stylesToAvoid.map((s) => (
                      <li key={s}>· {s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <p className="text-[11px] text-neutral-400">{result.disclaimer}</p>
            </div>
          )}
        </div>
      </div>

      {result && result.recommendedProducts.length > 0 && (
        <section className="pt-10 border-t border-neutral-200 dark:border-neutral-800">
          <h2 className="font-display text-3xl font-semibold text-neutral-900 dark:text-white mb-6">
            Curated Matches for Your {result.faceShape} Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {result.recommendedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
