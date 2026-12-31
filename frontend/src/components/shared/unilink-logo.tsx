'use client';

import { cn } from '@/lib/utils';

export function UniLinkLogo({
  size = 40,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-label="UniLink logo"
    >
      {/* Solid purple rounded emblem */}
      <rect width="64" height="64" rx="18" fill="#6C5CE7" />
      {/* Interlocking U-link mark symbolizing campus connection & matchmaking */}
      <path
        d="M20 19V34C20 40.6274 25.3726 46 32 46C38.6274 46 44 40.6274 44 34V19"
        stroke="#FFFFFF"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      {/* Connection bridge node at top */}
      <circle cx="20" cy="19" r="3.5" fill="#ECE8FF" />
      <circle cx="44" cy="19" r="3.5" fill="#ECE8FF" />
      {/* Small campus spark / heart-dot inside the U */}
      <path
        d="M32 23.5L33.9 27.6L38 29.5L33.9 31.4L32 35.5L30.1 31.4L26 29.5L30.1 27.6L32 23.5Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function UniLinkPreloader({
  message = 'Loading UniLink...',
  fullScreen = false,
}: {
  message?: string;
  fullScreen?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center bg-white text-center px-6',
        fullScreen ? 'fixed inset-0 z-50' : 'min-h-[60vh] rounded-[32px] py-16',
      )}
    >
      <div className="relative flex items-center justify-center">
        {/* Crisp solid purple spinner ring */}
        <div className="w-24 h-24 rounded-full border-4 border-[#ECE8FF] border-t-[#6C5CE7] animate-spin" />
        <div className="absolute inset-0 flex items-center justify-center">
          <UniLinkLogo size={54} className="animate-pulse" />
        </div>
      </div>

      <div className="mt-5 space-y-1">
        <p className="text-lg font-extrabold tracking-tight text-[#171525]">
          Uni<span className="text-[#6C5CE7]">Link</span>
        </p>
        <p className="text-xs font-semibold text-[#65607C]">{message}</p>
      </div>

      <div className="mt-4 flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-[#6C5CE7] animate-bounce [animation-delay:-0.3s]" />
        <span className="w-2 h-2 rounded-full bg-[#6C5CE7]/70 animate-bounce [animation-delay:-0.15s]" />
        <span className="w-2 h-2 rounded-full bg-[#6C5CE7]/40 animate-bounce" />
      </div>
    </div>
  );
}
