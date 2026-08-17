import React from 'react';

interface VelhaBetLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const VelhaBetLogo: React.FC<VelhaBetLogoProps> = ({
  className = '',
  size = 'md',
}) => {
  const heightClass = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-12 sm:h-14' : 'h-8 sm:h-9';

  return (
    <div className={`inline-flex items-center select-none ${className}`}>
      <svg
        viewBox="0 0 380 90"
        className={`${heightClass} w-auto`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id="neon-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* --- TIC TAC TOE GRID (LEFT) --- */}
        <g transform="translate(10, 8)">
          {/* Vertical grid lines */}
          <line x1="25" y1="4" x2="25" y2="70" stroke="#00E5BE" strokeWidth="2" strokeOpacity="0.9" />
          <line x1="49" y1="4" x2="49" y2="70" stroke="#00E5BE" strokeWidth="2" strokeOpacity="0.9" />

          {/* Horizontal grid lines */}
          <line x1="4" y1="25" x2="70" y2="25" stroke="#00E5BE" strokeWidth="2" strokeOpacity="0.9" />
          <line x1="4" y1="49" x2="70" y2="49" stroke="#00E5BE" strokeWidth="2" strokeOpacity="0.9" />

          {/* Row 1: O (x=13), X (x=37), O (x=61) */}
          <circle cx="13" cy="13" r="6.5" stroke="#00E5BE" strokeWidth="2" fill="none" />
          {/* X (row 1, col 2) */}
          <line x1="32.5" y1="8.5" x2="41.5" y2="17.5" stroke="#00E5BE" strokeWidth="2" strokeLinecap="round" />
          <line x1="41.5" y1="8.5" x2="32.5" y2="17.5" stroke="#00E5BE" strokeWidth="2" strokeLinecap="round" />
          {/* O (row 1, col 3) */}
          <circle cx="61" cy="13" r="6.5" stroke="#00E5BE" strokeWidth="2.2" fill="none" filter="url(#neon-glow)" />

          {/* Row 2: X (x=13), O (x=37), X (x=61) */}
          <line x1="8.5" y1="32.5" x2="17.5" y2="41.5" stroke="#00E5BE" strokeWidth="2" strokeLinecap="round" />
          <line x1="17.5" y1="32.5" x2="8.5" y2="41.5" stroke="#00E5BE" strokeWidth="2" strokeLinecap="round" />
          {/* O (row 2, col 2) */}
          <circle cx="37" cy="37" r="6.5" stroke="#00E5BE" strokeWidth="2.2" fill="none" filter="url(#neon-glow)" />
          {/* X (row 2, col 3) */}
          <line x1="56.5" y1="32.5" x2="65.5" y2="41.5" stroke="#00E5BE" strokeWidth="2" strokeLinecap="round" />
          <line x1="65.5" y1="32.5" x2="56.5" y2="41.5" stroke="#00E5BE" strokeWidth="2" strokeLinecap="round" />

          {/* Row 3: O (x=13), X (x=37), O (x=61) */}
          {/* O (row 3, col 1) */}
          <circle cx="13" cy="61" r="6.5" stroke="#00E5BE" strokeWidth="2.2" fill="none" filter="url(#neon-glow)" />
          {/* X (row 3, col 2) */}
          <line x1="32.5" y1="56.5" x2="41.5" y2="65.5" stroke="#00E5BE" strokeWidth="2" strokeLinecap="round" />
          <line x1="41.5" y1="56.5" x2="32.5" y2="65.5" stroke="#00E5BE" strokeWidth="2" strokeLinecap="round" />
          {/* O (row 3, col 3) */}
          <circle cx="61" cy="61" r="6.5" stroke="#00E5BE" strokeWidth="2" fill="none" />

          {/* Glowing Win Diagonal Strike through the 3 'O's */}
          <line
            x1="5"
            y1="69"
            x2="69"
            y2="5"
            stroke="#00E5BE"
            strokeWidth="3.5"
            strokeLinecap="round"
            filter="url(#neon-glow)"
          />
        </g>

        {/* --- TEXT: VELHA BET (RIGHT) --- */}
        <text
          x="105"
          y="56"
          fill="#FFFFFF"
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Montserrat', 'Inter', sans-serif"
          fontWeight="900"
          fontStyle="italic"
          fontSize="48"
          letterSpacing="1px"
        >
          VELHA
        </text>
        <text
          x="272"
          y="56"
          fill="#00E5BE"
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Montserrat', 'Inter', sans-serif"
          fontWeight="900"
          fontStyle="italic"
          fontSize="48"
          letterSpacing="1px"
        >
          BET
        </text>
      </svg>
    </div>
  );
};
