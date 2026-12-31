'use client';

import { BookOpen, ChevronLeft, Heart, ShieldCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';

interface OverviewStats {
  totalStudents: number;
  verifiedStudents: number;
  activeStudents: number;
  totalMatches: number;
  totalMessages: number;
  uploadedMaterials: number;
  pendingMaterials: number;
  pendingReports: number;
  activeStudyGroups: number;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [ov, st] = await Promise.all([
        apiRequest<OverviewStats>('/admin/overview'),
        apiRequest<any[]>('/admin/students'),
      ]);
      setStats(ov);
      setStudents(st ?? []);
    } catch (err: any) {
      setError(err?.message || 'Admin access required. Sign in with admin@uniosun.edu.ng');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const verifyStudent = async (id: string) => {
    await apiRequest(`/admin/students/${id}/verify`, { method: 'PATCH' });
    load();
  };

  return (
    <div className="min-h-screen max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171525]">
            UniLink Admin Dashboard
          </h1>
          <p className="text-sm text-[#65607C]">
            Platform oversight, student verification &amp; UNIOSUN academic management
          </p>
        </div>
        <Link
          href="/home"
          aria-label="Go back"
          className="w-10 h-10 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/15 flex items-center justify-center text-[#171525] hover:bg-[#ECE8FF] hover:text-[#6C5CE7] transition"
        >
          <ChevronLeft className="w-5 h-5" />
        </Link>
      </div>

      {error ? (
        <div className="bg-white rounded-[28px] p-8 text-center space-y-3">
          <p className="text-sm font-bold text-rose-600">{error}</p>
          <Link
            href="/login"
            className="inline-block px-5 py-2.5 rounded-full bg-[#13111C] text-white text-xs font-bold"
          >
            Sign in as Admin
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Students', value: stats?.totalStudents ?? 0, icon: Users },
              { label: 'Verified Students', value: stats?.verifiedStudents ?? 0, icon: ShieldCheck },
              { label: 'Active Matches', value: stats?.totalMatches ?? 0, icon: Heart },
              { label: 'Academic Materials', value: stats?.uploadedMaterials ?? 0, icon: BookOpen },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="bg-white/95 rounded-[24px] p-5 shadow-sm border border-white"
                >
                  <Icon className="w-5 h-5 text-[#6C5CE7] mb-2" />
                  <p className="text-2xl font-extrabold text-[#171525]">{card.value}</p>
                  <p className="text-xs font-semibold text-[#65607C] mt-0.5">{card.label}</p>
                </div>
              );
            })}
          </div>

          <div className="bg-white/95 rounded-[28px] p-6 shadow-sm border border-white overflow-x-auto">
            <h2 className="text-lg font-extrabold text-[#171525] mb-4">Registered Students</h2>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#ECE8FF] text-xs uppercase text-[#65607C]">
                  <th className="py-3 pr-4">Name</th>
                  <th className="py-3 pr-4">Email</th>
                  <th className="py-3 pr-4">Department</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4FF]">
                {students.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 pr-4 font-bold text-[#171525]">{s.fullName}</td>
                    <td className="py-3 pr-4 text-xs text-[#65607C]">{s.email}</td>
                    <td className="py-3 pr-4 text-xs text-[#65607C]">
                      {s.profile?.department?.name ?? '—'} ({s.profile?.academicLevel?.levelNumber ?? '—'}L)
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          s.isStudentVerified
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {s.isStudentVerified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td className="py-3">
                      {!s.isStudentVerified && (
                        <button
                          onClick={() => verifyStudent(s.id)}
                          className="px-3 py-1.5 rounded-full bg-[#6C5CE7] text-white text-xs font-bold"
                        >
                          Verify
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
