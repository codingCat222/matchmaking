'use client';

import { BookOpen, Check, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';

interface StudyGroup {
  id: string;
  name: string;
  description: string | null;
  department?: { name: string };
  course?: { code: string };
  _count: { members: number };
}

interface Community {
  id: string;
  name: string;
  description: string | null;
  scope: string;
  _count: { members: number; posts: number };
}

export default function CommunitiesPage() {
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [joined, setJoined] = useState<Record<string, boolean>>({});

  useEffect(() => {
    Promise.all([
      apiRequest<StudyGroup[]>('/study-groups', { skipAuth: true }),
      apiRequest<Community[]>('/communities', { skipAuth: true }),
    ])
      .then(([g, c]) => {
        setGroups(g ?? []);
        setCommunities(c ?? []);
      })
      .catch(() => {});
  }, []);

  const joinGroup = async (id: string) => {
    await apiRequest(`/study-groups/${id}/join`, { method: 'POST' });
    setJoined((prev) => ({ ...prev, [`g_${id}`]: true }));
  };

  const joinCommunity = async (id: string) => {
    await apiRequest(`/communities/${id}/join`, { method: 'POST' });
    setJoined((prev) => ({ ...prev, [`c_${id}`]: true }));
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171525]">
          Study Groups &amp; Communities
        </h1>
        <p className="text-sm text-[#65607C]">
          Collaborate on coursework and join department or interest hubs across UNIOSUN.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-extrabold text-[#171525] flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#6C5CE7]" /> Active Study Groups
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {groups.map((g) => (
            <div
              key={g.id}
              className="bg-white/95 rounded-[28px] p-5 shadow-sm border border-white flex flex-col justify-between gap-4"
            >
              <div>
                <span className="px-3 py-1 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-bold">
                  {g.course?.code ?? g.department?.name ?? 'UNIOSUN'}
                </span>
                <h3 className="text-base font-extrabold text-[#171525] mt-2">{g.name}</h3>
                {g.description && <p className="text-xs text-[#65607C] mt-1">{g.description}</p>}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#65607C]">
                  {g._count.members} members
                </span>
                <button
                  onClick={() => joinGroup(g.id)}
                  className="px-4 py-2 rounded-full bg-[#13111C] text-white text-xs font-bold hover:bg-[#6C5CE7] transition inline-flex items-center gap-1"
                >
                  {joined[`g_${g.id}`] ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Joined
                    </>
                  ) : (
                    'Join Group'
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-extrabold text-[#171525] flex items-center gap-2">
          <Users className="w-5 h-5 text-[#6C5CE7]" /> Campus Communities
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {communities.map((c) => (
            <div
              key={c.id}
              className="bg-white/95 rounded-[28px] p-5 shadow-sm border border-white flex flex-col justify-between gap-4"
            >
              <div>
                <span className="px-3 py-1 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-bold">
                  {c.scope}
                </span>
                <h3 className="text-base font-extrabold text-[#171525] mt-2">{c.name}</h3>
                {c.description && <p className="text-xs text-[#65607C] mt-1">{c.description}</p>}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#65607C]">
                  {c._count.members} members · {c._count.posts} posts
                </span>
                <button
                  onClick={() => joinCommunity(c.id)}
                  className="px-4 py-2 rounded-full bg-[#6C5CE7] text-white text-xs font-bold hover:bg-[#5848D6] transition"
                >
                  {joined[`c_${c.id}`] ? 'Joined' : 'Join Hub'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
