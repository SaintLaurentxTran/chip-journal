import React from "react";

export function CatFaceIcon({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Left Ear */}
      <path
        d="M14 28L10 10L26 18"
        fill="#FFB5C2"
        stroke="#4A3B32"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right Ear */}
      <path
        d="M50 28L54 10L38 18"
        fill="#FFB5C2"
        stroke="#4A3B32"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Face */}
      <ellipse
        cx="32"
        cy="36"
        rx="22"
        ry="19"
        fill="#FFF3E6"
        stroke="#4A3B32"
        strokeWidth="3.2"
      />
      {/* Blush */}
      <ellipse cx="19" cy="39" rx="4" ry="2.5" fill="#FFB5C2" opacity="0.8" />
      <ellipse cx="45" cy="39" rx="4" ry="2.5" fill="#FFB5C2" opacity="0.8" />
      {/* Eyes */}
      <circle cx="24" cy="34" r="2.6" fill="#4A3B32" />
      <circle cx="40" cy="34" r="2.6" fill="#4A3B32" />
      <circle cx="25" cy="33" r="0.9" fill="#FFFFFF" />
      <circle cx="41" cy="33" r="0.9" fill="#FFFFFF" />
      {/* Nose & Mouth */}
      <path
        d="M30 38.5L32 40.5L34 38.5H30Z"
        fill="#FF8FA3"
        stroke="#4A3B32"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M27 42.5C28.5 44.5 31 44 32 41.5C33 44 35.5 44.5 37 42.5"
        stroke="#4A3B32"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Whiskers */}
      <path d="M8 35H16" stroke="#4A3B32" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M9 40H16" stroke="#4A3B32" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M48 35H56" stroke="#4A3B32" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M48 40H55" stroke="#4A3B32" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function PawPrintIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="7" cy="9.5" r="2.1" />
      <circle cx="11" cy="6.8" r="2.1" />
      <circle cx="15.5" cy="7.5" r="2.1" />
      <circle cx="18.2" cy="11.2" r="2" />
      <path d="M12.2 11.4c-2.6 0-5.2 2-5.2 4.6 0 1.8 1.5 3 3.2 3 1 0 1.5-.4 2-.4s1 .4 2 .4c1.7 0 3.2-1.2 3.2-3 0-2.6-2.6-4.6-5.2-4.6z" />
    </svg>
  );
}
