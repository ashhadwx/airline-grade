export function HeroIllustration({ className = "" }: { className?: string }) {
  return (
    <div className={`relative w-full max-w-2xl mx-auto ${className}`} aria-hidden>
      <svg
        viewBox="0 0 480 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto drop-shadow-lg"
      >
        {/* Sky gradient */}
        <defs>
          <linearGradient id="hero-sky" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="hsl(199, 60%, 95%)" />
            <stop offset="100%" stopColor="hsl(199, 50%, 88%)" />
          </linearGradient>
          <linearGradient id="hero-plane" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="hsl(199, 89%, 42%)" />
            <stop offset="100%" stopColor="hsl(199, 89%, 52%)" />
          </linearGradient>
          <filter id="hero-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="8" floodOpacity="0.12" />
          </filter>
        </defs>
        {/* Sun */}
        <circle cx="400" cy="60" r="36" fill="hsl(43, 96%, 56%)" opacity="0.9" />
        <circle cx="400" cy="60" r="30" fill="hsl(45, 100%, 65%)" opacity="0.6" />
        {/* Clouds */}
        <ellipse cx="120" cy="80" rx="50" ry="22" fill="white" opacity="0.85" filter="url(#hero-shadow)" />
        <ellipse cx="340" cy="140" rx="45" ry="20" fill="white" opacity="0.8" filter="url(#hero-shadow)" />
        <ellipse cx="80" cy="200" rx="55" ry="24" fill="white" opacity="0.75" filter="url(#hero-shadow)" />
        {/* Airplane */}
        <g filter="url(#hero-shadow)" transform="translate(80, 120)">
          <path
            d="M0 24 L200 24 L220 32 L240 28 L260 32 L280 24 L260 20 L240 24 L220 20 Z"
            fill="url(#hero-plane)"
          />
          <path d="M120 24 L140 0 L160 24 Z" fill="hsl(199, 89%, 38%)" />
          <ellipse cx="60" cy="24" rx="18" ry="10" fill="hsl(199, 89%, 55%)" />
          <path d="M200 16 L220 8 L220 24 L200 32 Z" fill="hsl(199, 89%, 35%)" />
          <path d="M200 32 L220 40 L220 24 L200 16 Z" fill="hsl(199, 89%, 35%)" />
        </g>
        {/* Ground / horizon */}
        <path
          d="M0 260 Q120 250 240 255 T480 260 L480 280 L0 280 Z"
          fill="hsl(199, 30%, 92%)"
          opacity="0.9"
        />
      </svg>
    </div>
  );
}
