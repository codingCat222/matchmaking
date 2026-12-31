'use client';

import { ChevronLeft, Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { saveAuthSession, StoredUser } from '@/lib/auth';

interface University {
  id: string;
  name: string;
  shortName: string;
  academicLevels: { id: string; levelNumber: number; label: string }[];
  faculties: {
    id: string;
    name: string;
    departments: { id: string; name: string; code: string }[];
  }[];
}

export default function RegisterPage() {
  const router = useRouter();
  const [universities, setUniversities] = useState<University[]>([]);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    gender: 'FEMALE',
    dateOfBirth: '2005-05-15',
    universityId: '',
    facultyId: '',
    departmentId: '',
    academicLevelId: '',
    matricNumber: '',
    relationshipIntention: 'BOTH',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    apiRequest<University[]>('/universities', { skipAuth: true })
      .then((data) => {
        setUniversities(data);
        if (data[0]) {
          const uni = data[0];
          const fac = uni.faculties[0];
          const dept = fac?.departments[0];
          const lvl = uni.academicLevels[0];
          setForm((prev) => ({
            ...prev,
            universityId: uni.id,
            facultyId: fac?.id ?? '',
            departmentId: dept?.id ?? '',
            academicLevelId: lvl?.id ?? '',
          }));
        }
      })
      .catch(() => {});
  }, []);

  const selectedUni = universities.find((u) => u.id === form.universityId);
  const selectedFac = selectedUni?.faculties.find((f) => f.id === form.facultyId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        accessToken: string;
        refreshToken: string;
        user: StoredUser;
        autoMatch?: any;
      }>('/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(form),
      });
      saveAuthSession(res.accessToken, res.refreshToken, res.user);
      if (typeof window !== 'undefined') {
        if (res.autoMatch) {
          localStorage.setItem('unilink_welcome_match_data', JSON.stringify(res.autoMatch));
        } else {
          localStorage.setItem('unilink_show_welcome_match', 'true');
        }
      }
      router.push('/home');
    } catch (err: any) {
      setError(err?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-xl bg-white/95 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl shadow-[#6C5CE7]/15 border border-white">
        <Link
          href="/"
          aria-label="Go back"
          className="w-10 h-10 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/15 flex items-center justify-center text-[#171525] hover:bg-[#ECE8FF] hover:text-[#6C5CE7] mb-4 transition"
        >
          <ChevronLeft className="w-5 h-5" />
        </Link>
        <h1 className="text-2xl font-extrabold text-[#171525]">Create your UniLink profile</h1>
        <p className="text-xs text-[#65607C] mt-1">
          Use your <span className="font-bold text-[#6C5CE7]">@students.uniosun.edu.ng</span> email
          for instant student verification.
        </p>

        {error && (
          <div className="mt-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#65607C] mb-1">Full Name</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full px-4 py-3 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm"
              placeholder="e.g. Boluwatife Adebayo"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#65607C] mb-1">Email Address</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-4 py-3 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm"
              placeholder="you@students.uniosun.edu.ng"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#65607C] mb-1">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-4 py-3 pr-11 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm"
                placeholder="Min. 8 characters"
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

          <div>
            <label className="block text-xs font-bold text-[#65607C] mb-1">Gender</label>
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="w-full px-4 py-3 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm"
            >
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="NON_BINARY">Non-binary</option>
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#65607C] mb-1">Date of Birth</label>
            <input
              type="date"
              required
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              className="w-full px-4 py-3 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#65607C] mb-1">Faculty</label>
            <select
              value={form.facultyId}
              onChange={(e) => {
                const nextFac = selectedUni?.faculties.find((f) => f.id === e.target.value);
                setForm({
                  ...form,
                  facultyId: e.target.value,
                  departmentId: nextFac?.departments[0]?.id ?? '',
                });
              }}
              className="w-full px-4 py-3 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm"
            >
              {selectedUni?.faculties.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#65607C] mb-1">Department</label>
            <select
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              className="w-full px-4 py-3 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm"
            >
              {selectedFac?.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#65607C] mb-1">Academic Level</label>
            <select
              value={form.academicLevelId}
              onChange={(e) => setForm({ ...form, academicLevelId: e.target.value })}
              className="w-full px-4 py-3 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm"
            >
              {selectedUni?.academicLevels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#65607C] mb-1">
              Looking For (Matchmaking)
            </label>
            <select
              value={form.relationshipIntention}
              onChange={(e) => setForm({ ...form, relationshipIntention: e.target.value })}
              className="w-full px-4 py-3 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm"
            >
              <option value="BOTH">Both Friendship &amp; Dating</option>
              <option value="FRIENDSHIP">Make Friends Only</option>
              <option value="DATING">Search Partners (Dating)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#65607C] mb-1">
              UNIOSUN Matriculation Number <span className="text-[#6C5CE7]">*</span>
            </label>
            <input
              required
              minLength={4}
              value={form.matricNumber}
              onChange={(e) => setForm({ ...form, matricNumber: e.target.value })}
              className="w-full px-4 py-3 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/15 text-sm"
              placeholder="e.g. UNI/2025/SEN/0001"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-2 mt-2 py-3.5 rounded-full bg-[#6C5CE7] text-white font-bold text-sm hover:bg-[#5848D6] transition"
          >
            {loading ? 'Creating account...' : 'Create Student Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#65607C]">
          Already have an account?{' '}
          <Link href="/login" className="font-bold text-[#6C5CE7] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
