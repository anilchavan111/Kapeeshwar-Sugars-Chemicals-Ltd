import React from 'react';

export const KsclLogo: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-label="KSCL Logo">
    <rect width="40" height="40" rx="6" fill="#0F766E" />
    <path d="M12 29V11H16.2V19.2L23.5 11H28.8L20.4 19.9L29.2 29H23.7L16.2 20.8V29H12Z" fill="white" />
    <rect x="10" y="32" width="20" height="2" rx="1" fill="#F59E0B" />
  </svg>
);
