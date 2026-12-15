import React from 'react';

interface GreenNestLogoMarkProps {
  className?: string;
  primaryColor?: string;
  accentColor?: string;
}

export const GreenNestLogoMark: React.FC<GreenNestLogoMarkProps> = ({
  className = 'w-6 h-6',
  primaryColor = 'currentColor',
  accentColor = '#C8A97E',
}) => {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Left Sprout Leaf */}
      <path
        d="M58 47C43 47 31 37 28 24C42 22 55 31 58 47Z"
        fill={primaryColor}
      />
      {/* Right Sprout Leaf */}
      <path
        d="M62 47C65 31 78 22 92 24C89 37 77 47 62 47Z"
        fill={primaryColor}
      />
      {/* Central Stem */}
      <path
        d="M60 44V66"
        stroke={primaryColor}
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Inner Nest Highlight Arc */}
      <path
        d="M36 69C46 80 74 80 84 69C76 86 44 86 36 69Z"
        fill={accentColor}
      />
      {/* Curved Nest Bowl / Smile Cradle */}
      <path
        d="M22 62C25 85 41 96 60 96C79 96 95 85 98 62C91 77 77 86 60 86C43 86 29 77 22 62Z"
        fill={primaryColor}
      />
    </svg>
  );
};

export function buildGreenNestSvgString(
  variant: 'cream' | 'forest' | 'laser',
): string {
  const bg =
    variant === 'cream'
      ? '#F5F2EB'
      : variant === 'forest'
        ? '#2D4739'
        : '#E3C79E';
  const primary =
    variant === 'cream'
      ? '#2D4739'
      : variant === 'forest'
        ? '#F5F2EB'
        : '#56381A';
  const accent =
    variant === 'cream'
      ? '#C8A97E'
      : variant === 'forest'
        ? '#C8A97E'
        : '#734E29';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <rect width="400" height="400" rx="48" fill="${bg}"/>
  <g transform="translate(80, 42) scale(2)">
    <path d="M58 47C43 47 31 37 28 24C42 22 55 31 58 47Z" fill="${primary}"/>
    <path d="M62 47C65 31 78 22 92 24C89 37 77 47 62 47Z" fill="${primary}"/>
    <path d="M60 44V66" stroke="${primary}" stroke-width="6" stroke-linecap="round"/>
    <path d="M36 69C46 80 74 80 84 69C76 86 44 86 36 69Z" fill="${accent}"/>
    <path d="M22 62C25 85 41 96 60 96C79 96 95 85 98 62C91 77 77 86 60 86C43 86 29 77 22 62Z" fill="${primary}"/>
  </g>
  <text x="200" y="332" text-anchor="middle" fill="${primary}" font-family="Georgia, serif" font-size="36" font-weight="700" letter-spacing="3">GREENNEST</text>
</svg>`;
}
