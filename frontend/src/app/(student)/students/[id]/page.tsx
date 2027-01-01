'use client';

import {
  BookOpen,
  Building2,
  Check,
  GraduationCap,
  Heart,
  MessageCircle,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { getStoredUser } from '@/lib/auth';

interface PublicStudent {
  id: string;
  fullName: string;
  isStudentVerified: boolean;
  isOnline: boolean;
  profile?: {
    gender: string;
    dateOfBirth: string;
    avatarUrl?: string | null;
    bio?: string | null;
    idealPartner?: string | null;
    skills: string[];
    hobbies: string[];
    relationshipIntention: string;
    university?: { name: string; shortName: string };
    faculty?: { name: string; code: string };
    department?: { name: string; code: string };
    academicLevel?: { levelNumber: number; label: string };
  };
  userInterests?: { interest: { id: string; name: string } }[];
}

function getAge(dob?: string) {
  if (!dob) return null;
  const d = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age -= 1;
  return age;
}

export default function StudentPublicProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const studentId = params?.id;
  const me = getStoredUser();

  const [student, setStudent] = useState<PublicStudent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [liked, setLiked] = useState(false);
  const [openingChat, setOpeningChat] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!studentId) return;
    setLoading(true);
    apiRequest<PublicStudent>(`/users/${studentId}`)
      .then((data) => setStudent(data))
      .catch((err: any) => setError(err?.message || 'Unable to load student profile'))
      .finally(() => setLoading(false));
  }, [studentId]);

  const handleConnect = async () => {
    if (!student || connected) return;
    setConnected(true);
    setStatusMsg('Connection request sent!');
    try {
      await apiRequest(`/connections/${student.id}`, { method: 'POST' });
    } catch (err: any) {
      setConnected(false);
      setStatusMsg(err?.message || 'Could not send connection request');
    }
  };

  const handleLike = async () => {
    if (!student || liked) return;
    setLiked(true);
    try {
      const res = await apiRequest<{ isMutualMatch: boolean }>('/matchmaking/swipe', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: student.id, action: 'LIKE' }),
      });
      setStatusMsg(res.isMutualMatch ? "It's a Match! Check your Messages." : 'Liked!');
    } catch (err: any) {
      setLiked(false);
      setStatusMsg(err?.message || 'Could not like student');
    }
  };

  const handleMessage = async () => {
    if (!student || openingChat) return;

    // Instant 0ms jump if conversation with this student is already cached
    if (typeof window !== 'undefined' && me?.id) {
      try {
        const cachedRaw = localStorage.getItem(`unilink_cache_convs_${me.id}`);
        if (cachedRaw) {
          const cachedList = JSON.parse(cachedRaw) as {
            id: string;
            participants?: { user: { id: string } }[];
          }[];
          const existing = cachedList.find((c) =>
            c.participants?.some((p) => p.user.id === student.id),
          );
          if (existing) {
            router.push(`/messages?conversationId=${existing.id}`);
            return;
          }
        }
      } catch {
        // ignore cache parse errors
      }
    }

    setOpeningChat(true);
    try {
      const conv = await apiRequest<{ id: string }>(`/chat/direct/${student.id}`, {
        method: 'POST',
      });
      router.push(`/messages?conversationId=${conv.id}`);
    } catch (err: any) {
      setStatusMsg(err?.message || 'Could not open chat — tap Message to retry.');
    } finally {
      setOpeningChat(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="h-72 rounded-[32px] bg-[#F6F4FF] animate-pulse" />
        <div className="h-44 rounded-[32px] bg-[#F6F4FF] animate-pulse" />
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-[28px] border border-[#6C5CE7]/15 p-8 text-center">
        <p className="font-bold text-[#171525]">{error || 'Student not found'}</p>
      </div>
    );
  }

  const age = getAge(student.profile?.dateOfBirth);
  const interests = student.userInterests?.map((ui) => ui.interest.name) ?? [];
  const isOwnProfile = me?.id === student.id;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Hero Profile Card */}
      <div className="bg-white rounded-[32px] border border-[#6C5CE7]/15 overflow-hidden shadow-sm">
        <div className="relative h-72 sm:h-80 bg-[#F6F4FF]">
          <img
            src={
              student.profile?.avatarUrl ||
              'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=700&auto=format&fit=crop&q=80'
            }
            alt={student.fullName}
            className="w-full h-full object-cover"
          />
          <div className="absolute top-4 right-4 flex items-center gap-2">
            {student.isOnline && (
              <span className="px-3 py-1 rounded-full bg-emerald-500 text-white text-xs font-bold">
                Online
              </span>
            )}
            {student.isStudentVerified && (
              <span className="px-3 py-1 rounded-full bg-white text-[#6C5CE7] text-xs font-bold inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified Student
              </span>
            )}
          </div>
          <div className="absolute inset-x-0 bottom-0 p-6 bg-black/55 text-white">
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {student.fullName}
              {age ? `, ${age}` : ''}
            </h1>
            <p className="text-sm text-white/90 mt-1">
              {student.profile?.academicLevel?.label ?? 'Student'} ·{' '}
              {student.profile?.department?.name ?? 'UNIOSUN'}
            </p>
          </div>
        </div>

        {/* Academic Info Strip */}
        <div className="p-6 space-y-5">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#F6F4FF] p-3.5">
              <p className="text-[11px] font-bold uppercase text-[#65607C] flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-[#6C5CE7]" /> Department
              </p>
              <p className="text-sm font-extrabold text-[#171525] mt-1">
                {student.profile?.department?.name ?? '—'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F6F4FF] p-3.5">
              <p className="text-[11px] font-bold uppercase text-[#65607C] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#6C5CE7]" /> Faculty
              </p>
              <p className="text-sm font-extrabold text-[#171525] mt-1">
                {student.profile?.faculty?.name ?? '—'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F6F4FF] p-3.5">
              <p className="text-[11px] font-bold uppercase text-[#65607C] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#6C5CE7]" /> Level &amp; Campus
              </p>
              <p className="text-sm font-extrabold text-[#171525] mt-1">
                {student.profile?.academicLevel?.label ?? '—'} ·{' '}
                {student.profile?.university?.shortName ?? 'UNIOSUN'}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          {!isOwnProfile && (
            <div className="grid grid-cols-3 gap-2.5">
              <button
                onClick={handleMessage}
                disabled={openingChat}
                className="py-3 px-4 rounded-full bg-[#6C5CE7] text-white text-xs sm:text-sm font-bold hover:bg-[#5848D6] transition inline-flex items-center justify-center gap-1.5 disabled:opacity-70"
              >
                <MessageCircle className="w-4 h-4" />
                {openingChat ? 'Opening...' : 'Message'}
              </button>
              <button
                onClick={handleConnect}
                disabled={connected}
                className="py-3 px-4 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/25 text-[#6C5CE7] text-xs sm:text-sm font-bold hover:bg-[#ECE8FF] transition inline-flex items-center justify-center gap-1.5 disabled:opacity-70"
              >
                {connected ? (
                  <>
                    <Check className="w-4 h-4" /> Connected
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" /> Connect
                  </>
                )}
              </button>
              <button
                onClick={handleLike}
                disabled={liked}
                className="py-3 px-4 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/25 text-[#6C5CE7] text-xs sm:text-sm font-bold hover:bg-[#ECE8FF] transition inline-flex items-center justify-center gap-1.5 disabled:opacity-70"
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-[#6C5CE7]' : ''}`} />
                {liked ? 'Liked' : 'Like'}
              </button>
            </div>
          )}

          {statusMsg && (
            <p className="text-xs font-bold text-[#6C5CE7] bg-[#F6F4FF] px-4 py-2.5 rounded-2xl">
              {statusMsg}
            </p>
          )}

          {/* Bio & Ideal Partner */}
          {student.profile?.bio && (
            <div>
              <h2 className="text-sm font-extrabold text-[#171525]">About</h2>
              <p className="text-sm text-[#65607C] mt-1 leading-relaxed">{student.profile.bio}</p>
            </div>
          )}

          {student.profile?.idealPartner && (
            <div>
              <h2 className="text-sm font-extrabold text-[#171525] flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-[#6C5CE7]" /> Looking For
              </h2>
              <p className="text-sm text-[#65607C] mt-1 leading-relaxed">
                {student.profile.idealPartner}
              </p>
            </div>
          )}

          {/* Interests */}
          {interests.length > 0 && (
            <div>
              <h2 className="text-sm font-extrabold text-[#171525] mb-2">Interests</h2>
              <div className="flex flex-wrap gap-2">
                {interests.map((tag) => (
                  <span
                    key={tag}
                    className="px-3.5 py-1.5 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-bold"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Skills */}
          {student.profile?.skills && student.profile.skills.length > 0 && (
            <div>
              <h2 className="text-sm font-extrabold text-[#171525] mb-2">Skills</h2>
              <div className="flex flex-wrap gap-2">
                {student.profile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="px-3.5 py-1.5 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/15 text-[#171525] text-xs font-semibold"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
