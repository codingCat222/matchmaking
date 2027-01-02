'use client';

import {
  Briefcase,
  Flame,
  Heart,
  MapPin,
  MessageCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { getStoredUser } from '@/lib/auth';
import { playMatchSound } from '@/lib/sounds';
import { cn } from '@/lib/utils';

interface Recommendation {
  id: string;
  compatibilityScore: number;
  breakdown: {
    sharedInterests: number;
    connectionIntentions: number;
    ageCompatibility: number;
    academicLevel: number;
    departmentFaculty: number;
    otherPreferences: number;
    totalScore: number;
    sharedInterestNames: string[];
  };
  student: {
    userId: string;
    fullName: string;
    age: number;
    avatarUrl: string | null;
    bio: string | null;
    idealPartner: string | null;
    departmentName: string;
    facultyName: string;
    academicLevel: number;
    isOnline: boolean;
    isVerified: boolean;
    interests: string[];
  };
}

export default function MatchmakingPage() {
  const [mode, setMode] = useState<'BOTH' | 'FRIENDSHIP' | 'DATING'>('BOTH');
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mutualModal, setMutualModal] = useState<{
    student: Recommendation['student'];
    conversationId: string;
  } | null>(null);

  const me = getStoredUser();

  useEffect(() => {
    setLoading(true);
    apiRequest<Recommendation[]>(`/matchmaking/recommendations?mode=${mode}`)
      .then((data) => {
        setRecs(data ?? []);
        setIndex(0);
      })
      .catch(() => setRecs([]))
      .finally(() => setLoading(false));
  }, [mode]);

  const current = recs[index];

  const handleSwipe = async (action: 'LIKE' | 'PASS') => {
    if (!current) return;
    const target = current.student;
    setIndex((i) => i + 1);

    try {
      const res = await apiRequest<{
        isMutualMatch: boolean;
        conversationId?: string;
      }>('/matchmaking/swipe', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: target.userId, action }),
      });

      if (res.isMutualMatch) {
        playMatchSound();
        setMutualModal({
          student: target,
          conversationId: res.conversationId ?? '',
        });
      }
    } catch {
      // keep smooth UX
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      {/* Mode Switcher */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-extrabold text-[#171525]">
          Smart <span className="text-[#6C5CE7]">Matchmaking</span>
        </h1>
        <div className="inline-flex bg-white p-1 rounded-full shadow-sm border border-[#6C5CE7]/10">
          {(['BOTH', 'FRIENDSHIP', 'DATING'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-bold transition',
                mode === m ? 'bg-[#6C5CE7] text-white' : 'text-[#65607C]',
              )}
            >
              {m === 'BOTH' ? 'All' : m === 'FRIENDSHIP' ? 'Friends' : 'Dating'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-[540px] rounded-[34px] bg-white/75 animate-pulse" />
      ) : !current ? (
        <div className="bg-white rounded-[34px] p-10 text-center shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#ECE8FF] text-[#6C5CE7] mx-auto flex items-center justify-center">
            <Flame className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-[#171525]">You&apos;re all caught up!</h2>
          <p className="text-sm text-[#65607C]">
            Check your mutual matches or discover more UNIOSUN students across other faculties.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/matches"
              className="px-6 py-3 rounded-full bg-[#6C5CE7] text-white text-xs font-bold"
            >
              View My Matches
            </Link>
            <Link
              href="/discover"
              className="px-6 py-3 rounded-full bg-[#ECE8FF] text-[#171525] text-xs font-bold"
            >
              Explore Discover
            </Link>
          </div>
        </div>
      ) : (
        /* Match Profile Card inspired by Reference 1 + Reference 2 % badge */
        <div className="bg-white/95 rounded-[34px] p-4 sm:p-5 shadow-xl shadow-[#6C5CE7]/15 border border-white space-y-5">
          <div className="relative h-[400px] sm:h-[430px] rounded-[28px] overflow-hidden bg-[#ECE8FF] flex items-center justify-center">
            {current.student.avatarUrl ? (
              <img
                src={current.student.avatarUrl}
                alt={current.student.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-28 h-28 rounded-full bg-[#6C5CE7] text-white font-extrabold text-5xl flex items-center justify-center -mt-12">
                {(current.student.fullName?.[0] ?? 'U').toUpperCase()}
              </div>
            )}

            {/* Top Badges */}
            <div className="absolute top-4 left-4">
              <span className="px-3.5 py-1.5 rounded-full bg-[#6C5CE7] text-white text-xs font-extrabold shadow-md">
                {current.compatibilityScore}% Match
              </span>
            </div>
            <div className="absolute top-4 right-4 flex items-center gap-2">
              {current.student.isOnline && (
                <span className="px-3 py-1 rounded-full bg-black/45 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> Online
                </span>
              )}
              {current.student.isVerified && (
                <span className="px-3 py-1 rounded-full bg-white/85 backdrop-blur-md text-[#171525] text-xs font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#6C5CE7]" /> Verified
                </span>
              )}
            </div>

            {/* Bottom Gradient Profile Summary */}
            <div className="absolute inset-x-0 bottom-0 p-6 pb-10 bg-black/55 text-white">
              <h2 className="text-2xl sm:text-3xl font-extrabold">
                {current.student.fullName}, {current.student.age} y.o.
              </h2>
              <p className="text-xs sm:text-sm text-white/90 flex items-center gap-1.5 mt-1">
                <MapPin className="w-3.5 h-3.5" /> UNIOSUN · {current.student.academicLevel} Level
              </p>
              <p className="text-xs sm:text-sm text-white/85 flex items-center gap-1.5 mt-0.5">
                <Briefcase className="w-3.5 h-3.5" /> {current.student.departmentName}
              </p>
            </div>
          </div>

          {/* Floating Heart & Pass Buttons overlapping image bottom (Reference 1) */}
          <div className="flex items-center justify-center gap-5 -mt-12 relative z-10">
            <button
              onClick={() => handleSwipe('LIKE')}
              aria-label="Like"
              className="w-16 h-16 rounded-full bg-[#FF3B5C] text-white shadow-xl shadow-[#FF3B5C]/35 flex items-center justify-center hover:scale-110 active:scale-95 transition"
            >
              <Heart className="w-8 h-8 fill-white" />
            </button>
            <button
              onClick={() => handleSwipe('PASS')}
              aria-label="Pass"
              className="w-16 h-16 rounded-full bg-white text-[#171525] shadow-xl border border-[#ECE8FF] flex items-center justify-center hover:scale-110 active:scale-95 transition"
            >
              <X className="w-8 h-8" />
            </button>
          </div>

          {/* Similar Interests & Bio */}
          <div className="px-2 space-y-4">
            <div>
              <p className="text-xs font-bold text-[#65607C] mb-2">
                {current.breakdown.sharedInterestNames.length} similar interests:
              </p>
              <div className="flex flex-wrap gap-2">
                {current.student.interests.map((item) => {
                  const isShared = current.breakdown.sharedInterestNames.includes(item);
                  return (
                    <span
                      key={item}
                      className={cn(
                        'px-3.5 py-1.5 rounded-full text-xs font-bold',
                        isShared
                          ? 'bg-[#ECE8FF] text-[#6C5CE7] ring-1 ring-[#6C5CE7]/25'
                          : 'bg-[#F4F3F8] text-[#65607C]',
                      )}
                    >
                      {item}
                    </span>
                  );
                })}
              </div>
            </div>

            {current.student.bio && (
              <div>
                <h3 className="text-sm font-extrabold text-[#171525]">About me</h3>
                <p className="text-sm text-[#65607C] mt-1 leading-relaxed">{current.student.bio}</p>
              </div>
            )}

            {current.student.idealPartner && (
              <div>
                <h3 className="text-sm font-extrabold text-[#171525]">My ideal match</h3>
                <p className="text-sm text-[#65607C] mt-1 leading-relaxed">
                  {current.student.idealPartner}
                </p>
              </div>
            )}

            {/* Compatibility Breakdown Mini-Bars */}
            <div className="rounded-2xl bg-[#F6F4FF] p-4 grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-sm font-extrabold text-[#6C5CE7]">
                  {current.breakdown.sharedInterests}%
                </p>
                <p className="text-[11px] text-[#65607C]">Interests</p>
              </div>
              <div>
                <p className="text-sm font-extrabold text-[#6C5CE7]">
                  {current.breakdown.connectionIntentions}%
                </p>
                <p className="text-[11px] text-[#65607C]">Intentions</p>
              </div>
              <div>
                <p className="text-sm font-extrabold text-[#171525]">
                  {current.breakdown.academicLevel}%
                </p>
                <p className="text-[11px] text-[#65607C]">Campus Fit</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* "It's a Match!" Celebration Modal (Reference 1) */}
      {mutualModal && (
        <div className="fixed inset-0 z-50 bg-[#13111C]/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-[36px] bg-white border border-[#6C5CE7]/20 p-8 text-center shadow-2xl space-y-6">
            <h2 className="text-3xl font-extrabold text-[#171525]">
              It&apos;s a <span className="text-[#6C5CE7]">Match!</span>
            </h2>

            <div className="relative h-56 flex items-center justify-center">
              <img
                src={
                  me?.profile?.avatarUrl ||
                  'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=400&auto=format&fit=crop&q=80'
                }
                alt="You"
                className="w-36 h-44 rounded-3xl object-cover shadow-xl -rotate-8 -mr-6 border-4 border-white"
              />
              <img
                src={
                  mutualModal.student.avatarUrl ||
                  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&auto=format&fit=crop&q=80'
                }
                alt={mutualModal.student.fullName}
                className="w-36 h-44 rounded-3xl object-cover shadow-xl rotate-8 -ml-6 border-4 border-white"
              />
              <div className="absolute w-14 h-14 rounded-full bg-[#FF3B5C] text-white flex items-center justify-center shadow-xl shadow-[#FF3B5C]/40 ring-4 ring-white">
                <Heart className="w-7 h-7 fill-white" />
              </div>
            </div>

            <p className="text-sm text-[#65607C] leading-relaxed">
              You and <span className="font-bold text-[#171525]">{mutualModal.student.fullName}</span>{' '}
              liked each other! Say &ldquo;Hello&rdquo; or ask about their courses and hobbies.
            </p>

            <div className="space-y-3">
              <Link
                href={`/messages?conversationId=${mutualModal.conversationId}`}
                className="w-full py-3.5 rounded-full bg-[#6C5CE7] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#6C5CE7]/30 hover:bg-[#5848D6] transition"
              >
                <MessageCircle className="w-4 h-4" /> Start chat
              </Link>
              <button
                onClick={() => setMutualModal(null)}
                className="w-full py-2 text-sm font-bold text-[#171525] hover:text-[#6C5CE7]"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
