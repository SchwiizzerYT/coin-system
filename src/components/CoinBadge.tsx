import { Coins } from "lucide-react";

interface CoinBadgeProps {
  amount: number;
  size?: "sm" | "md" | "lg";
  prefix?: string;
  muted?: boolean;
  className?: string;
}

export function CoinBadge({
  amount,
  size = "md",
  prefix = "",
  muted = false,
  className = "",
}: CoinBadgeProps) {
  const sizeStyles = {
    sm: "px-2 py-0.5 text-xs gap-1",
    md: "px-2.5 py-1 text-sm gap-1.5",
    lg: "px-3.5 py-1.5 text-base gap-1.5",
  };

  const iconSizes = {
    sm: 12,
    md: 14,
    lg: 17,
  };

  if (muted) {
    return (
      <span
        className={`inline-flex items-center rounded-full font-semibold tabular-nums bg-slate-100 text-slate-400 line-through ${sizeStyles[size]} ${className}`}
      >
        <Coins size={iconSizes[size]} className="shrink-0" />
        {prefix}
        {amount.toLocaleString("ru-RU")}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full font-bold tabular-nums bg-amber-100/90 text-amber-800 border border-amber-200/70 ${sizeStyles[size]} ${className}`}
    >
      <Coins size={iconSizes[size]} className="shrink-0 text-amber-500" />
      {prefix}
      {amount.toLocaleString("ru-RU")}
    </span>
  );
}
