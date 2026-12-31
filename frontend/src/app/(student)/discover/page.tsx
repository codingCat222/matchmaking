'use client';

import { Check, Search, ShieldCheck, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { cn } from '@/lib/utils';

interface StudentCard {
  userId: string;
  fullName: string;
  age: number | null;
  avatarUrl: string | null;
  bio: string | null;
  departmentName: string;
  departmentCode: string;
  facultyName: string;
  academicLevel: number;
  intention: string;
  isOnline: boolean;
  isVerified: boolean;
  interests: string[];
  skills: string[];
}

const LEVELS = [
  { label: 'All Levels', value: '' },
  { label: '100L', value: '100' },
  { label: '200L', value: '200' },
  { label: '300L', value: '300' },
  { label: '400L', value: '400' },
  { label: '500L', value: '500' },
];

const INTEREST_CHIPS = [
  'Music',
  'Tech & Coding',
  'Photography',
  'Football',
  'Books',
  'Gaming',
  'Afrobeats',
  'AI & Robotics',
];

export default function DiscoverPage() {
  const [students, setStudents] = useState<StudentCard[]>([]);
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const [interest, setInterest] = useState('');
  const [requestedIds, setRequestedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (level) params.set('levelNumber', level);
    if (interest) params.set('interest', interest);

    setLoading(true);
    apiRequest<{ items: StudentCard[] }>(`/discovery/students?${params.toString()}`)
      .then((res) => setStudents(res.items ?? []))
      .catch(() => setStudents([]))
      .finally(() => setLoading(false));
  }, [query, level, interest]);

  const handleConnect = async (targetUserId: string) => {
    await apiRequest(`/connections/${targetUserId}`, { method: 'POST' });
    setRequestedIds((prev) => ({ ...prev, [targetUserId]: true }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171525]">Discover</h1>
          <p className="text-sm text-[#65607C]">
            Find coursemates, seniors &amp; juniors across every UNIOSUN faculty and level.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#65607C] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, department..."
            className="w-full pl-10 pr-4 py-3 rounded-full bg-white shadow-sm border border-[#6C5CE7]/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
          />
        </div>
      </div>

      {/* Academic Level Filter Pills (SRS 5: Cross-level flexibility 100L-500L) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {LEVELS.map((lvl) => (
          <button
            key={lvl.label}
            onClick={() => setLevel(lvl.value)}
            className={cn(
              'px-4 py-2 rounded-full text-xs font-bold shrink-0 transition',
              level === lvl.value
                ? 'bg-[#13111C] text-white shadow-md'
                : 'bg-white text-[#65607C] hover:bg-[#ECE8FF] hover:text-[#171525]',
            )}
          >
            {lvl.label}
          </button>
        ))}
      </div>

      {/* Interest Chips (Reference 2 aesthetic) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#65607C]">
            Filter by Interest
          </p>
          {interest && (
            <button
              onClick={() => setInterest('')}
              className="text-xs font-bold text-[#6C5CE7] hover:underline"
            >
              Clear interest
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {INTEREST_CHIPS.map((chip) => {
            const active = interest === chip;
            return (
              <button
                key={chip}
                onClick={() => setInterest(active ? '' : chip)}
                className={cn(
                  'px-4 py-2 rounded-full text-xs font-bold transition border shrink-0 whitespace-nowrap',
                  active
                    ? 'bg-[#6C5CE7] text-white border-[#6C5CE7] shadow-md shadow-[#6C5CE7]/25'
                    : 'bg-white text-[#171525] border-[#6C5CE7]/15 hover:border-[#6C5CE7]',
                )}
              >
                {chip}
              </button>
            );
          })}
        </div>
      </div>

      {/* Student Portrait Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-[28px] bg-white/70 animate-pulse" />
          ))}
        </div>
      ) : students.length === 0 ? (
        <div className="bg-white/90 rounded-[28px] p-10 text-center">
          <p className="text-base font-bold text-[#171525]">No students match those filters</p>
          <p className="text-xs text-[#65607C] mt-1">
            Try clearing your level or interest filter to explore all UNIOSUN students.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {students.map((s) => (
            <div
              key={s.userId}
              className="bg-white rounded-[28px] overflow-hidden shadow-sm border border-white hover:shadow-xl hover:shadow-[#6C5CE7]/10 transition flex flex-col"
            >
              <Link href={`/students/${s.userId}`} className="relative h-60 block group">
                <img
                  src={
                    s.avatarUrl ||
                    'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600&auto=format&fit=crop&q=80'
                  }
                  alt={s.fullName}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-full bg-[#13111C]/75 backdrop-blur-md text-white text-[11px] font-bold">
                    {s.academicLevel}L · {s.departmentCode}
                  </span>
                </div>
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  {s.isOnline && (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/90 text-white text-[11px] font-bold">
                      Online
                    </span>
                  )}
                  {s.isVerified && (
                    <span className="px-2 py-1 rounded-full bg-white/90 text-[#6C5CE7] text-[11px] font-bold flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <div className="absolute inset-x-0 bottom-0 p-4 bg-black/55 text-white">
                  <h2 className="text-lg font-extrabold">
                    {s.fullName}, {s.age ?? 20}
                  </h2>
                  <p className="text-xs text-white/85">{s.departmentName}</p>
                </div>
              </Link>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-2.5">
                  {s.bio && <p className="text-xs text-[#65607C] line-clamp-2">{s.bio}</p>}
                  <div className="flex flex-wrap gap-1.5">
                    {s.interests.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 rounded-full bg-[#F3F0FF] text-[#6C5CE7] text-[11px] font-semibold"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => handleConnect(s.userId)}
                  disabled={requestedIds[s.userId]}
                  className={cn(
                    'w-full py-2.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition',
                    requestedIds[s.userId]
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-[#13111C] text-white hover:bg-[#6C5CE7]',
                  )}
                >
                  {requestedIds[s.userId] ? (
                    <>
                      <Check className="w-4 h-4" /> Connection Sent
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" /> Connect
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
