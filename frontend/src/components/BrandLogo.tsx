import React from 'react';

interface BrandLogoProps {
  size?: number;
  variant?: 'dark' | 'light';
  className?: string;
}

/**
 * Bespoke SVG emblem for Coffee Estate AI:
 * A rounded botanical frame enclosing twin coffee cherries and a coffee leaf.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 36,
  variant = 'dark',
  className = '',
}) => {
  const isLight = variant === 'light';
  const bgFill = isLight ? '#1b4332' : '#1b4332';
  const borderStroke = isLight ? '#52b788' : '#0f271d';
  const leafFill = isLight ? '#6ee7b7' : '#52b788';
  const cherryMain = '#ef4444';
  const cherrySecondary = '#f59e0b';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="10"
        fill={bgFill}
        stroke={borderStroke}
        strokeWidth="1.5"
      />
      {/* Coffee leaf */}
      <path
        d="M11 21C11 14 16.5 9.5 23.5 9.5C22.5 16 17.5 20.5 11 21Z"
        fill={leafFill}
        fillOpacity="0.92"
      />
      <path
        d="M12 20C15 17 18.5 13.8 22 11"
        stroke="#0f271d"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      {/* Stem */}
      <path
        d="M21 15.5C22.2 18 23 20.2 23 22.5M21 15.5C19 18.5 17.8 20.5 17.2 22.5"
        stroke="#d4a373"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Twin coffee cherries */}
      <ellipse cx="16.5" cy="26.2" rx="5.2" ry="5.6" fill={cherrySecondary} />
      <path
        d="M16.5 21.8C15.9 24.4 17.1 27.6 16.5 30.6"
        stroke="#78350f"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <ellipse cx="24.5" cy="25.2" rx="5.5" ry="6" fill={cherryMain} />
      <path
        d="M24.5 20.5C23.8 23.4 25.2 26.8 24.5 30"
        stroke="#7f1d1d"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Crisp highlight */}
      <path
        d="M26.8 22.5C27.5 23.2 27.9 24.2 27.8 25.3"
        stroke="#fecaca"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
};
