import React from 'react';
import { FrameShape } from '../../types';

interface FrameOverlaySvgProps {
  shape: FrameShape;
  frameColor: string;
  lensTint?: string;
  isSunglass?: boolean;
  angle?: 'front' | 'side' | 'detail';
  className?: string;
}

/**
 * Crisp optical vector frame used for live Virtual Try-On overlays,
 * side-angle previews, and interactive 360° viewer states.
 */
export const FrameOverlaySvg: React.FC<FrameOverlaySvgProps> = ({
  shape,
  frameColor,
  lensTint,
  isSunglass = false,
  angle = 'front',
  className = '',
}) => {
  const strokeColor = frameColor || '#1C1C1E';
  const isThin = shape === 'Round' || shape === 'Aviator' || shape === 'Rimless' || shape === 'Half Rim';
  const strokeWidth = shape === 'Rimless' ? 2.2 : isThin ? 6 : 11;
  const fillLens = isSunglass
    ? lensTint || 'rgba(24, 24, 28, 0.72)'
    : 'rgba(218, 232, 248, 0.14)';
  const lensOpacity = isSunglass ? 0.78 : 0.25;

  if (angle === 'side') {
    return (
      <svg viewBox="0 0 360 140" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="sideMetal" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={strokeColor} />
            <stop offset="50%" stopColor="#8C6D46" stopOpacity="0.45" />
            <stop offset="100%" stopColor={strokeColor} />
          </linearGradient>
        </defs>
        {/* Front lens edge */}
        <path
          d="M60 36 C60 28 74 28 74 42 L70 92 C69 102 58 102 58 92 Z"
          fill={fillLens}
          stroke={strokeColor}
          strokeWidth={isThin ? 4 : 7}
        />
        {/* Hinge block */}
        <rect x="72" y="42" width="18" height="10" rx="2" fill="#C8A97E" />
        {/* Temple arm */}
        <path
          d="M88 46 L278 46 C296 46 310 58 318 82 L322 96"
          stroke={strokeColor}
          strokeWidth={isThin ? 5 : 10}
          strokeLinecap="round"
        />
        <path d="M98 46 L262 46" stroke="url(#sideMetal)" strokeWidth="2" />
      </svg>
    );
  }

  if (angle === 'detail') {
    return (
      <svg viewBox="0 0 360 180" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="48" y="44" width="130" height="90" rx="18" stroke={strokeColor} strokeWidth="14" fill={fillLens} />
        <rect x="178" y="70" width="44" height="24" rx="4" fill="#C8A97E" />
        <circle cx="192" cy="82" r="4" fill="#1C1C1E" />
        <circle cx="208" cy="82" r="4" fill="#1C1C1E" />
        <path d="M222 82 H324" stroke={strokeColor} strokeWidth="16" strokeLinecap="round" />
        <path d="M236 82 H310" stroke="#C8A97E" strokeWidth="2.5" strokeDasharray="6 4" />
        <text x="58" y="156" fill="currentColor" fontSize="11" fontFamily="JetBrains Mono" opacity="0.55">
          5-Barrel Riveted Optical Hinge · Precision Calibrated
        </text>
      </svg>
    );
  }

  const renderShapePaths = () => {
    switch (shape) {
      case 'Round':
        return (
          <>
            <circle cx="106" cy="70" r="50" fill={fillLens} fillOpacity={lensOpacity} stroke={strokeColor} strokeWidth={strokeWidth} />
            <circle cx="254" cy="70" r="50" fill={fillLens} fillOpacity={lensOpacity} stroke={strokeColor} strokeWidth={strokeWidth} />
            <path d="M156 64 Q180 48 204 64" stroke={strokeColor} strokeWidth={isThin ? 5 : 8} strokeLinecap="round" />
          </>
        );
      case 'Aviator':
        return (
          <>
            <path
              d="M46 46 C46 34 148 32 156 54 C162 84 140 120 102 120 C62 120 44 88 46 46 Z"
              fill={fillLens}
              fillOpacity={lensOpacity}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
            />
            <path
              d="M314 46 C314 34 212 32 204 54 C198 84 220 120 258 120 C298 120 316 88 314 46 Z"
              fill={fillLens}
              fillOpacity={lensOpacity}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
            />
            <path d="M142 36 H218" stroke={strokeColor} strokeWidth="4.5" strokeLinecap="round" />
            <path d="M156 54 Q180 46 204 54" stroke={strokeColor} strokeWidth="4.5" strokeLinecap="round" />
          </>
        );
      case 'Cat Eye':
        return (
          <>
            <path
              d="M38 36 C78 30 132 38 158 56 C160 88 140 112 104 112 C62 112 44 86 38 36 Z"
              fill={fillLens}
              fillOpacity={lensOpacity}
              stroke={strokeColor}
              strokeWidth={11}
              strokeLinejoin="round"
            />
            <path
              d="M322 36 C282 30 228 38 202 56 C200 88 220 112 256 112 C298 112 316 86 322 36 Z"
              fill={fillLens}
              fillOpacity={lensOpacity}
              stroke={strokeColor}
              strokeWidth={11}
              strokeLinejoin="round"
            />
            <path d="M157 54 Q180 43 203 54" stroke={strokeColor} strokeWidth="9" strokeLinecap="round" />
          </>
        );
      case 'Square':
      case 'Wayfarer':
        return (
          <>
            <path
              d="M44 34 H156 C160 34 162 40 160 56 L154 96 C152 108 140 114 102 114 C64 114 52 106 48 90 L42 46 C41 38 42 34 44 34 Z"
              fill={fillLens}
              fillOpacity={lensOpacity}
              stroke={strokeColor}
              strokeWidth={12}
              strokeLinejoin="round"
            />
            <path
              d="M316 34 H204 C200 34 198 40 200 56 L206 96 C208 108 220 114 258 114 C296 114 308 106 312 90 L318 46 C319 38 318 34 316 34 Z"
              fill={fillLens}
              fillOpacity={lensOpacity}
              stroke={strokeColor}
              strokeWidth={12}
              strokeLinejoin="round"
            />
            <path d="M158 46 Q180 38 202 46" stroke={strokeColor} strokeWidth="11" strokeLinecap="round" />
          </>
        );
      case 'Half Rim':
        return (
          <>
            <rect x="46" y="38" width="110" height="72" rx="18" fill={fillLens} fillOpacity={lensOpacity} stroke={strokeColor} strokeWidth="2.5" />
            <rect x="204" y="38" width="110" height="72" rx="18" fill={fillLens} fillOpacity={lensOpacity} stroke={strokeColor} strokeWidth="2.5" />
            <path d="M44 50 C60 34 138 34 158 46" stroke={strokeColor} strokeWidth="11" strokeLinecap="round" />
            <path d="M202 46 C222 34 300 34 316 50" stroke={strokeColor} strokeWidth="11" strokeLinecap="round" />
            <path d="M157 49 Q180 42 203 49" stroke={strokeColor} strokeWidth="5" strokeLinecap="round" />
          </>
        );
      case 'Rimless':
        return (
          <>
            <rect x="48" y="40" width="108" height="66" rx="14" fill={fillLens} fillOpacity={lensOpacity} stroke="rgba(180,190,205,0.45)" strokeWidth="2" />
            <rect x="204" y="40" width="108" height="66" rx="14" fill={fillLens} fillOpacity={lensOpacity} stroke="rgba(180,190,205,0.45)" strokeWidth="2" />
            <path d="M156 58 Q180 50 204 58" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" />
            <circle cx="156" cy="58" r="3" fill={strokeColor} />
            <circle cx="204" cy="58" r="3" fill={strokeColor} />
            <line x1="34" y1="56" x2="50" y2="56" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" />
            <line x1="310" y1="56" x2="326" y2="56" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" />
          </>
        );
      default:
        // Rectangle
        return (
          <>
            <rect
              x="44"
              y="38"
              width="112"
              height="68"
              rx="16"
              fill={fillLens}
              fillOpacity={lensOpacity}
              stroke={strokeColor}
              strokeWidth={11}
            />
            <rect
              x="204"
              y="38"
              width="112"
              height="68"
              rx="16"
              fill={fillLens}
              fillOpacity={lensOpacity}
              stroke={strokeColor}
              strokeWidth={11}
            />
            <path d="M156 52 Q180 42 204 52" stroke={strokeColor} strokeWidth="10" strokeLinecap="round" />
          </>
        );
    }
  };

  return (
    <svg viewBox="0 0 360 140" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="lensSheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isSunglass ? '0.26' : '0.45'} />
          <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
        </linearGradient>
      </defs>
      {/* Subtle temple tips */}
      <path d="M18 48 H44 M316 48 H342" stroke={strokeColor} strokeWidth={isThin ? 4 : 9} strokeLinecap="round" />
      {renderShapePaths()}
      {/* Subtle optical specular reflections */}
      <path d="M62 52 L92 46 L76 92 L58 88 Z" fill="url(#lensSheen)" />
      <path d="M222 52 L252 46 L236 92 L218 88 Z" fill="url(#lensSheen)" />
      {/* Gold rivet accents */}
      {!isThin && (
        <>
          <circle cx="48" cy="48" r="2.2" fill="#C8A97E" />
          <circle cx="312" cy="48" r="2.2" fill="#C8A97E" />
        </>
      )}
    </svg>
  );
};
