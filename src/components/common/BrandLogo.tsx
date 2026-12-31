import React from 'react';

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = '', compact = false }) => {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width={compact ? '26' : '30'}
        height={compact ? '26' : '30'}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M11 15L14.5 9L20 14L25.5 9L29 15H11Z"
          fill="currentColor"
          className="text-[#8C6D46] dark:text-[#C8A97E]"
        />
        <circle cx="13" cy="24" r="6.5" stroke="currentColor" strokeWidth="2.1" />
        <circle cx="27" cy="24" r="6.5" stroke="currentColor" strokeWidth="2.1" />
        <path d="M19.5 23.2C20 22.4 20 22.4 20.5 23.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M6.5 22.5L3.5 21M33.5 22.5L36.5 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {!compact && (
        <span className="font-display text-[22px] font-semibold tracking-[0.04em] leading-none text-neutral-900 dark:text-neutral-50">
          Royal Optical
        </span>
      )}
    </span>
  );
};
