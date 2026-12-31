'use client';

import { Check, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [bio, setBio] = useState('');
  const [idealPartner, setIdealPartner] = useState('');
  const [intention, setIntention] = useState('BOTH');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiRequest<any>('/profiles/me')
      .then((p) => {
        setProfile(p);
        setBio(p.bio ?? '');
        setIdealPartner(p.idealPartner ?? '');
        setIntention(p.relationshipIntention ?? 'BOTH');
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/profiles/me', {
      method: 'PATCH',
      body: JSON.stringify({
        bio,
        idealPartner,
        relationshipIntention: intention,
      }),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  if (!profile) {
    return <div className="h-72 rounded-[28px] bg-white/70 animate-pulse" />;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white/95 rounded-[32px] p-6 shadow-sm border border-white flex flex-col sm:flex-row items-center gap-5">
        <img
          src={
            profile.avatarUrl ||
            'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=300&auto=format&fit=crop&q=80'
          }
          alt={profile.user.fullName}
          className="w-24 h-24 rounded-full object-cover ring-4 ring-[#ECE8FF]"
        />
        <div className="text-center sm:text-left">
          <h1 className="text-2xl font-extrabold text-[#171525] flex items-center justify-center sm:justify-start gap-2">
            {profile.user.fullName}
            {profile.user.isStudentVerified && <ShieldCheck className="w-5 h-5 text-[#6C5CE7]" />}
          </h1>
          <p className="text-sm text-[#65607C] mt-0.5">
            {profile.academicLevel.label} · {profile.department.name}
          </p>
          <p className="text-xs text-[#6C5CE7] font-semibold mt-1">
            {profile.university.name} · {profile.faculty.name}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white/95 rounded-[32px] p-6 shadow-sm border border-white space-y-4"
      >
        <h2 className="text-lg font-extrabold text-[#171525]">Edit Profile &amp; Preferences</h2>

        <div>
          <label className="block text-xs font-bold text-[#65607C] mb-1.5">About Me</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-2xl bg-[#F6F4FF] p-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#65607C] mb-1.5">
            My Ideal Match / Study Partner
          </label>
          <textarea
            rows={2}
            value={idealPartner}
            onChange={(e) => setIdealPartner(e.target.value)}
            className="w-full rounded-2xl bg-[#F6F4FF] p-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#65607C] mb-1.5">
            Matchmaking Intention
          </label>
          <select
            value={intention}
            onChange={(e) => setIntention(e.target.value)}
            className="w-full rounded-2xl bg-[#F6F4FF] p-3.5 text-sm"
          >
            <option value="BOTH">Both Friendship &amp; Dating</option>
            <option value="FRIENDSHIP">Friendship Only</option>
            <option value="DATING">Dating Only</option>
          </select>
        </div>

        <button
          type="submit"
          className="px-6 py-3 rounded-full bg-[#6C5CE7] text-white font-bold text-sm hover:bg-[#5848D6] transition inline-flex items-center gap-2"
        >
          {saved ? (
            <>
              <Check className="w-4 h-4" /> Saved!
            </>
          ) : (
            'Save Changes'
          )}
        </button>
      </form>
    </div>
  );
}
