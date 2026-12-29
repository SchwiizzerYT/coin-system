import { APP_CONFIG } from "@/config/app";

interface LogoProps {
  compact?: boolean;
  className?: string;
}

export function Logo({ compact = false, className = "" }: LogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="38"
        height="38"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label={APP_CONFIG.name}
        className="shrink-0"
      >
        <defs>
          <linearGradient id="ec-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2563EB" />
            <stop offset="1" stopColor="#1D4ED8" />
          </linearGradient>
          <linearGradient id="ec-coin" x1="11" y1="9" x2="29" y2="31" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FDE047" />
            <stop offset="1" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="12" fill="url(#ec-bg)" />
        <circle cx="20" cy="20" r="11" fill="url(#ec-coin)" />
        <circle cx="20" cy="20" r="8.2" stroke="#FEF9C3" strokeWidth="1.4" strokeOpacity="0.85" />
        <path
          d="M15.6 15.8L20 13.5L24.4 15.8L20 18.1L15.6 15.8Z"
          fill="#92400E"
        />
        <path
          d="M17.2 17.5V22.2C17.2 23.2 18.45 24 20 24C21.55 24 22.8 23.2 22.8 22.2V17.5"
          stroke="#92400E"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="24.9" cy="19.6" r="1" fill="#92400E" />
      </svg>
      {!compact && (
        <div className="flex flex-col leading-tight">
          <span className="text-[19px] font-bold tracking-tight text-slate-900">
            {APP_CONFIG.name}
          </span>
          <span className="text-[11px] font-medium text-slate-400">
            Coin platformasi
          </span>
        </div>
      )}
    </div>
  );
}
