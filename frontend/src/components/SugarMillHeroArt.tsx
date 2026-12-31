import React from 'react';

export const SugarMillHeroArt: React.FC<{ className?: string }> = ({ className = 'w-full h-44' }) => (
  <svg viewBox="0 0 640 220" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="skyGrad" x1="0" y1="0" x2="640" y2="220" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0F172A" />
        <stop offset="100%" stopColor="#134E4A" />
      </linearGradient>
      <linearGradient id="accentGlow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
      </linearGradient>
    </defs>
    <rect width="640" height="220" rx="12" fill="url(#skyGrad)" />
    {/* Subtle technical grid */}
    <path d="M0 55H640M0 110H640M0 165H640M160 0V220M320 0V220M480 0V220" stroke="#334155" strokeOpacity="0.28" strokeWidth="1" />
    {/* Horizon glow */}
    <rect x="0" y="130" width="640" height="90" fill="url(#accentGlow)" />
    {/* Co-Gen Chimneys */}
    <rect x="115" y="48" width="18" height="122" rx="2" fill="#1E293B" stroke="#475569" />
    <rect x="145" y="64" width="16" height="106" rx="2" fill="#1E293B" stroke="#475569" />
    <path d="M124 44C124 34 134 30 142 24" stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
    <path d="M153 60C153 50 163 46 171 40" stroke="#94A3B8" strokeOpacity="0.35" strokeWidth="2.5" strokeLinecap="round" />
    {/* Main Sugar Mill & Boiling House */}
    <path d="M175 170V108L235 92V170H175Z" fill="#0F766E" fillOpacity="0.85" stroke="#2DD4BF" strokeOpacity="0.5" />
    <path d="M235 170V84L335 84V170H235Z" fill="#1E293B" stroke="#475569" />
    <rect x="250" y="102" width="22" height="14" rx="1" fill="#14B8A6" fillOpacity="0.4" />
    <rect x="282" y="102" width="22" height="14" rx="1" fill="#14B8A6" fillOpacity="0.4" />
    <rect x="250" y="126" width="22" height="14" rx="1" fill="#F59E0B" fillOpacity="0.5" />
    <rect x="282" y="126" width="22" height="14" rx="1" fill="#14B8A6" fillOpacity="0.4" />
    {/* Distillery Storage Silos & Ethanol Tanks */}
    <rect x="365" y="104" width="44" height="66" rx="6" fill="#0F172A" stroke="#38BDF8" strokeOpacity="0.45" />
    <rect x="420" y="104" width="44" height="66" rx="6" fill="#0F172A" stroke="#38BDF8" strokeOpacity="0.45" />
    <path d="M365 124H409M420 124H464" stroke="#38BDF8" strokeOpacity="0.35" />
    {/* Godown & Weighbridge */}
    <path d="M485 170V122L540 108L595 122V170H485Z" fill="#1E293B" stroke="#64748B" />
    {/* Ground & Cane Field Wave */}
    <path d="M0 170H640V220H0V170Z" fill="#020617" fillOpacity="0.6" />
    <path d="M0 185C90 176 180 194 270 185C360 176 450 192 540 183C580 179 615 182 640 185V220H0V185Z" fill="#0F766E" fillOpacity="0.35" />
  </svg>
);
