"use client";

import { useId } from "react";

/** NEXORA identity mark — a machined aperture ring around an engraved N. */
export function NexoraMark({ className = "h-8 w-8" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="NEXORA">
      <defs>
        <linearGradient id={`g${id}`} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4D8DFF" />
          <stop offset="0.55" stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>

      {/* aperture ring, broken at the top-right for the orbit readout */}
      <path
        d="M35.4 9.6a20 20 0 1 1-22.8 0"
        fill="none"
        stroke={`url(#g${id})`}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* orbit trace */}
      <path
        d="M40.5 17.8a20 20 0 0 1-14.6 24"
        fill="none"
        stroke={`url(#g${id})`}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.55"
      />
      {/* engraved N */}
      <path
        d="M16.6 33.4V15.2h4.7l7.4 12.4V15.2h4.6v18.2h-4.7l-7.4-12.4v12.4z"
        fill={`url(#g${id})`}
      />
      <circle cx="40.4" cy="17.4" r="2.5" fill={`url(#g${id})`} />
    </svg>
  );
}
