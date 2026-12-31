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
    <img
      src="/images/uniconnect-logo.jpg"
      alt="UniConnect logo"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={cn('shrink-0 rounded-2xl object-cover bg-black', className)}
    />
  );
}

export function UniLinkPreloader({
  message = 'Meet • Learn • Belong',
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
        <div className="w-28 h-28 rounded-full border-4 border-[#ECE8FF] border-t-[#6C5CE7] animate-spin" />
        <div className="absolute inset-0 flex items-center justify-center">
          <UniLinkLogo size={74} className="rounded-full animate-pulse" />
        </div>
      </div>

      <div className="mt-5 space-y-1">
        <p className="text-xl font-extrabold tracking-tight text-[#171525]">
          Uni<span className="text-[#6C5CE7]">Connect</span>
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
