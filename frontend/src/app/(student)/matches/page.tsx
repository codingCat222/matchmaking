'use client';

import { Heart, MessageCircle, Users } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';

interface MatchesResponse {
  likesReceivedCount: number;
  connectionsCount: number;
  totalMatches: number;
  items: {
    matchId: string;
    compatibilityScore: number;
    conversationId: string | null;
    student: {
      userId: string;
      fullName: string;
      age: number | null;
      avatarUrl: string | null;
      departmentName: string;
      academicLevel: number;
      isOnline: boolean;
    };
  }[];
}

export default function MatchesPage() {
  const [data, setData] = useState<MatchesResponse | null>(null);

  useEffect(() => {
    apiRequest<MatchesResponse>('/matchmaking/matches')
      .then(setData)
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171525]">Matches</h1>

      {/* Likes & Connect Circles (Reference 2 aesthetic) */}
      <div className="flex items-center gap-6">
        <div className="flex flex-col items-center gap-2">
          <div className="w-16 h-16 rounded-full bg-[#6C5CE7] flex items-center justify-center text-white shadow-sm">
            <Heart className="w-7 h-7 fill-white" />
          </div>
          <p className="text-xs font-bold text-[#171525]">
            Likes <span className="text-[#6C5CE7]">{data?.likesReceivedCount ?? 0}</span>
          </p>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="w-16 h-16 rounded-full bg-[#ECE8FF] flex items-center justify-center text-[#6C5CE7] shadow-sm">
            <Users className="w-7 h-7" />
          </div>
          <p className="text-xs font-bold text-[#171525]">
            Connect <span className="text-[#6C5CE7]">{data?.connectionsCount ?? 0}</span>
          </p>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-extrabold text-[#171525] mb-4">
          Your Matches <span className="text-[#6C5CE7]">{data?.totalMatches ?? 0}</span>
        </h2>

        {!data || data.items.length === 0 ? (
          <div className="bg-white/90 rounded-[28px] p-10 text-center space-y-3">
            <p className="text-base font-bold text-[#171525]">No mutual matches yet</p>
            <p className="text-xs text-[#65607C]">
              Head to Matchmaking and like students you connect with — tip: Tunde Adeyemi already
              liked Adaeze in the demo seed!
            </p>
            <Link
              href="/matchmaking"
              className="inline-block mt-2 px-6 py-3 rounded-full bg-[#6C5CE7] text-white text-xs font-bold"
            >
              Go to Matchmaking
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {data.items.map((m) => (
              <Link
                key={m.matchId}
                href={`/messages?conversationId=${m.conversationId ?? ''}`}
                className="relative h-64 rounded-[28px] overflow-hidden border-2 border-[#6C5CE7]/30 shadow-md group"
              >
                <img
                  src={
                    m.student.avatarUrl ||
                    'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=500&auto=format&fit=crop&q=80'
                  }
                  alt={m.student.fullName}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <div className="absolute top-0 inset-x-0 flex justify-center">
                  <span className="px-4 py-1 rounded-b-2xl bg-[#6C5CE7] text-white text-[11px] font-extrabold shadow">
                    {m.compatibilityScore}% Match
                  </span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-3.5 bg-black/55 text-white">
                  <p className="text-sm font-extrabold flex items-center gap-1.5">
                    {m.student.fullName.split(' ')[0]}, {m.student.age ?? 20}
                    {m.student.isOnline && <span className="w-2 h-2 rounded-full bg-emerald-400" />}
                  </p>
                  <p className="text-[11px] text-white/80 truncate">
                    {m.student.academicLevel}L · {m.student.departmentName}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#C4B5FD]">
                    <MessageCircle className="w-3.5 h-3.5" /> Message
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
