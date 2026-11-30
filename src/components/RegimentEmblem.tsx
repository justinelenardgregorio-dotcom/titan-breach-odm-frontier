import React from 'react';
import { RegimentId } from '../game/types';

interface RegimentEmblemProps {
  regiment: RegimentId;
  className?: string;
}

export const RegimentEmblem: React.FC<RegimentEmblemProps> = ({
  regiment,
  className = 'h-8 w-8',
}) => {
  if (regiment === 'survey') {
    // Wings of Freedom (Survey Corps / Scout Regiment)
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path
          d="M10 10 H54 V36 C54 49 32 58 32 58 C32 58 10 49 10 36 Z"
          fill="#111827"
          stroke="#64748b"
          strokeWidth="2.5"
        />
        {/* Left & Right Blue Wings */}
        <path
          d="M14 18 C22 22 27 30 30 43 C23 41 17 35 14 27 Z"
          fill="#2563eb"
          stroke="#93c5fd"
          strokeWidth="1.2"
        />
        <path
          d="M50 18 C42 22 37 30 34 43 C41 41 47 35 50 27 Z"
          fill="#2563eb"
          stroke="#93c5fd"
          strokeWidth="1.2"
        />
        {/* Overlapping White Inner Wings */}
        <path
          d="M17 15 C24 19 29 27 32 39 C26 37 20 31 17 23 Z"
          fill="#f8fafc"
        />
        <path
          d="M47 15 C40 19 35 27 32 39 C38 37 44 31 47 23 Z"
          fill="#f8fafc"
        />
        <path d="M32 14 L32 48" stroke="#cbd5e1" strokeWidth="1.6" />
      </svg>
    );
  }

  if (regiment === 'garrison') {
    // Twin Roses (Garrison Regiment)
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path
          d="M10 10 H54 V36 C54 49 32 58 32 58 C32 58 10 49 10 36 Z"
          fill="#450a0a"
          stroke="#fca5a5"
          strokeWidth="2.2"
        />
        {/* Thorny golden stems */}
        <path
          d="M22 44 C26 35 30 28 24 20 M42 44 C38 35 34 28 40 20"
          fill="none"
          stroke="#d97706"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Left & Right Crimson Roses */}
        <circle cx="23" cy="24" r="7.5" fill="#dc2626" stroke="#fecaca" strokeWidth="1.4" />
        <path
          d="M20 24 A3 3 0 1 1 26 24 A2 2 0 1 1 22 24"
          fill="none"
          stroke="#7f1d1d"
          strokeWidth="1.6"
        />
        <circle cx="41" cy="34" r="7.5" fill="#dc2626" stroke="#fecaca" strokeWidth="1.4" />
        <path
          d="M38 34 A3 3 0 1 1 44 34 A2 2 0 1 1 40 34"
          fill="none"
          stroke="#7f1d1d"
          strokeWidth="1.6"
        />
      </svg>
    );
  }

  // Golden Unicorn (Military Police Brigade)
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M10 10 H54 V36 C54 49 32 58 32 58 C32 58 10 49 10 36 Z"
        fill="#064e3b"
        stroke="#fbbf24"
        strokeWidth="2.4"
      />
      {/* Unicorn Horn */}
      <path d="M35 20 L48 11 L39 23 Z" fill="#fde68a" />
      {/* Unicorn Head & Flowing Mane */}
      <path
        d="M21 46 C21 35 24 25 32 21 L42 25 L40 32 L33 32 C34 38 37 42 39 46 Z"
        fill="#fbbf24"
        stroke="#fef3c7"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="36" cy="25" r="1.4" fill="#064e3b" />
    </svg>
  );
};
