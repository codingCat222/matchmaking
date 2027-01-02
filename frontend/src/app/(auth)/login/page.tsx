'use client';

import { ChevronLeft, Eye, EyeOff, ScanFace } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { UniLinkLogo } from '@/components/shared/unilink-logo';
import { apiRequest } from '@/lib/api-client';
import { saveAuthSession, StoredUser } from '@/lib/auth';
import { markAppUnlocked } from '@/lib/app-lock';
import { loginWithFaceIdPasskey } from '@/lib/passkey';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [faceLoading, setFaceLoading] = useState(false);

  const handleFaceIdLogin = async () => {
    setError('');
    setFaceLoading(true);
    try {
      const res = await loginWithFaceIdPasskey(email);
      saveAuthSession(res.accessToken, res.refreshToken, res.user);
      markAppUnlocked(res.user.id);
      router.push(res.user.role === 'SUPER_ADMIN' || res.user.role === 'ADMIN' ? '/admin' : '/home');
    } catch (err: any) {
      setError(
        err?.message ||
          'Face ID login failed. Sign in with password first, then enable Face ID in your Profile.',
      );
    } finally {
      setFaceLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        accessToken: string;
        refreshToken: string;
        user: StoredUser;
      }>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email, password }),
      });
      saveAuthSession(res.accessToken, res.refreshToken, res.user);
      markAppUnlocked(res.user.id);
      router.push(res.user.role === 'SUPER_ADMIN' || res.user.role === 'ADMIN' ? '/admin' : '/home');
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white/95 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl shadow-[#6C5CE7]/15 border border-white">
        <Link
          href="/"
          aria-label="Go back"
          className="w-10 h-10 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/15 flex items-center justify-center text-[#171525] hover:bg-[#ECE8FF] hover:text-[#6C5CE7] mb-5 transition"
        >
          <ChevronLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-3 mb-6">
          <UniLinkLogo size={44} />
          <div>
            <h1 className="text-2xl font-extrabold text-[#171525]">Welcome back</h1>
            <p className="text-xs text-[#65607C]">Sign in to UniConnect · UNIOSUN</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#65607C] mb-1.5">
              University Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
              placeholder="name@students.uniosun.edu.ng"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#65607C] mb-1.5">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 pr-11 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#65607C] hover:text-[#6C5CE7]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-full bg-[#6C5CE7] text-white font-bold text-sm hover:bg-[#5848D6] transition disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>

          <button
            type="button"
            disabled={faceLoading}
            onClick={handleFaceIdLogin}
            className="w-full py-3.5 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/25 text-[#6C5CE7] font-bold text-sm hover:bg-[#ECE8FF] transition inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <ScanFace className="w-5 h-5" />
            {faceLoading ? 'Scanning Face ID...' : 'Sign in with Face ID / Touch ID'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#65607C]">
          New to UniLink?{' '}
          <Link href="/register" className="font-bold text-[#6C5CE7] hover:underline">
            Create your student account
          </Link>
        </p>
      </div>
    </div>
  );
}
