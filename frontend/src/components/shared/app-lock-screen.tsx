'use client';

import { Delete, Lock, ScanFace } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { UniLinkLogo } from '@/components/shared/unilink-logo';
import { AppLockConfig, markAppUnlocked, verifyAppPin } from '@/lib/app-lock';
import { verifyLocalFaceId } from '@/lib/passkey';

interface AppLockScreenProps {
  userId: string;
  userName: string;
  config: AppLockConfig;
  onUnlock: () => void;
  onSignOut: () => void;
}

export function AppLockScreen({
  userId,
  userName,
  config,
  onUnlock,
  onSignOut,
}: AppLockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [verifyingFace, setVerifyingFace] = useState(false);
  const autoTriedRef = useRef(false);

  const handleFaceUnlock = async () => {
    if (!config.faceIdEnabled || verifyingFace) return;
    setError('');
    setVerifyingFace(true);
    try {
      const ok = await verifyLocalFaceId(config.credentialId);
      if (ok) {
        markAppUnlocked(userId);
        onUnlock();
      }
    } catch (err: any) {
      setError(
        err?.name === 'NotAllowedError'
          ? 'Face ID cancelled. Enter your 4-digit App PIN.'
          : err?.message || 'Face ID failed. Enter your 4-digit App PIN.',
      );
    } finally {
      setVerifyingFace(false);
    }
  };

  // Auto-trigger native Face ID once when the lock screen opens (just like WhatsApp)
  useEffect(() => {
    if (config.faceIdEnabled && !autoTriedRef.current) {
      autoTriedRef.current = true;
      const timer = setTimeout(() => {
        handleFaceUnlock();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [config.faceIdEnabled]);

  const handleDigit = async (digit: string) => {
    if (pin.length >= 4) return;
    setError('');
    const next = pin + digit;
    setPin(next);

    if (next.length === 4) {
      const ok = await verifyAppPin(userId, next);
      if (ok) {
        markAppUnlocked(userId);
        onUnlock();
      } else {
        setError('Incorrect App PIN. Try again.');
        setTimeout(() => setPin(''), 300);
      }
    }
  };

  const handleBackspace = () => {
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center px-6 py-8 select-none">
      <div className="w-full max-w-xs flex flex-col items-center text-center">
        <div className="mb-4 flex flex-col items-center">
          <UniLinkLogo size={54} />
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F6F4FF] text-[#6C5CE7] text-[11px] font-bold">
            <Lock className="w-3.5 h-3.5" /> App Locked
          </div>
        </div>

        <h1 className="text-xl font-extrabold text-[#171525]">Welcome back, {userName.split(' ')[0]}</h1>
        <p className="text-xs text-[#65607C] mt-1">
          {config.pinHash
            ? 'Enter your 4-digit UniConnect PIN'
            : 'Use Face ID / Touch ID to unlock UniConnect'}
        </p>

        {/* 4-dot PIN indicator */}
        {config.pinHash && (
          <div className="flex items-center justify-center gap-4 my-6">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full border-2 transition-all ${
                  pin.length > idx
                    ? 'bg-[#6C5CE7] border-[#6C5CE7] scale-110'
                    : 'bg-white border-[#6C5CE7]/35'
                }`}
              />
            ))}
          </div>
        )}

        {error && (
          <p className="text-xs font-bold text-rose-600 bg-rose-50 px-3.5 py-2 rounded-2xl mb-4">
            {error}
          </p>
        )}

        {/* Touch-friendly numeric keypad */}
        {config.pinHash && (
          <div className="grid grid-cols-3 gap-3.5 w-full max-w-[260px] mb-5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-14 rounded-full bg-[#F6F4FF] text-[#171525] text-xl font-extrabold hover:bg-[#ECE8FF] active:bg-[#6C5CE7] active:text-white transition"
              >
                {d}
              </button>
            ))}

            {config.faceIdEnabled ? (
              <button
                type="button"
                onClick={handleFaceUnlock}
                disabled={verifyingFace}
                aria-label="Unlock with Face ID"
                className="h-14 rounded-full bg-[#ECE8FF] text-[#6C5CE7] flex items-center justify-center hover:bg-[#6C5CE7] hover:text-white transition"
              >
                <ScanFace className="w-6 h-6" />
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-14 rounded-full bg-[#F6F4FF] text-[#171525] text-xl font-extrabold hover:bg-[#ECE8FF] active:bg-[#6C5CE7] active:text-white transition"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Delete digit"
              className="h-14 rounded-full bg-white border border-[#6C5CE7]/15 text-[#65607C] flex items-center justify-center hover:bg-[#F6F4FF] hover:text-[#171525] transition"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>
        )}

        {config.faceIdEnabled && (
          <button
            type="button"
            disabled={verifyingFace}
            onClick={handleFaceUnlock}
            className="w-full py-3.5 rounded-full bg-[#6C5CE7] text-white font-bold text-sm hover:bg-[#5848D6] transition inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <ScanFace className="w-5 h-5" />
            {verifyingFace ? 'Scanning Face ID...' : 'Unlock with Face ID / Touch ID'}
          </button>
        )}

        <button
          type="button"
          onClick={onSignOut}
          className="mt-5 text-xs font-semibold text-[#65607C] hover:text-[#6C5CE7]"
        >
          Forgot PIN? Sign out &amp; log in with password
        </button>
      </div>
    </div>
  );
}
