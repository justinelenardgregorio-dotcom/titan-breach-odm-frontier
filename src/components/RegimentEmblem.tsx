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
    // Wings of Freedom (Scout Regiment)
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path
          d="M10 10 H54 V36 C54 49 32 58 32 58 C32 58 10 49 10 36 Z"
          fill="#111827"
          stroke="#64748b"
          strokeWidth="2.5"
        />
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
        <path
          d="M22 44 C26 35 30 28 24 20 M42 44 C38 35 34 28 40 20"
          fill="none"
          stroke="#d97706"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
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

  // Military Police Brigade (Golden Unicorn)
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M10 10 H54 V36 C54 49 32 58 32 58 C32 58 10 49 10 36 Z"
        fill="#064e3b"
        stroke="#fcd34d"
        strokeWidth="2.3"
      />
      <path
        d="M36 13 L25 22 L28 28 L22 39 L34 45 L42 36 L41 25 Z"
        fill="#f8fafc"
        stroke="#fbbf24"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M36 13 L45 7 L38 18 Z" fill="#fbbf24" />
      <circle cx="34" cy="21" r="1.6" fill="#064e3b" />
    </svg>
  );
};
