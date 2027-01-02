'use client';

import { Camera, Check, Fingerprint, ScanFace, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FaceScanModal } from '@/components/shared/face-scan-modal';
import { apiRequest } from '@/lib/api-client';
import { registerFaceIdPasskey } from '@/lib/passkey';

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [bio, setBio] = useState('');
  const [idealPartner, setIdealPartner] = useState('');
  const [intention, setIntention] = useState('BOTH');
  const [saved, setSaved] = useState(false);
  const [showFaceScan, setShowFaceScan] = useState(false);
  const [passkeyMsg, setPasskeyMsg] = useState('');
  const [enablingPasskey, setEnablingPasskey] = useState(false);

  const loadProfile = () => {
    apiRequest<any>('/profiles/me')
      .then((p) => {
        setProfile(p);
        setBio(p.bio ?? '');
        setIdealPartner(p.idealPartner ?? '');
        setIntention(p.relationshipIntention ?? 'BOTH');
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadProfile();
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

  const handleEnableFaceId = async () => {
    setEnablingPasskey(true);
    setPasskeyMsg('');
    try {
      const res = await registerFaceIdPasskey();
      setPasskeyMsg(res.message);
    } catch (err: any) {
      setPasskeyMsg(err?.message || 'Could not enable Face ID on this device.');
    } finally {
      setEnablingPasskey(false);
    }
  };

  if (!profile) {
    return <div className="h-72 rounded-[28px] bg-[#F6F4FF] animate-pulse" />;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Profile Hero Card */}
      <div className="bg-white rounded-[32px] p-6 shadow-sm border border-[#6C5CE7]/15 flex flex-col sm:flex-row items-center gap-5">
        <div className="relative">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.user.fullName}
              className="w-24 h-24 rounded-full object-cover ring-4 ring-[#ECE8FF]"
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-[#6C5CE7] text-white font-extrabold text-3xl flex items-center justify-center ring-4 ring-[#ECE8FF]">
              {(profile.user.fullName?.[0] ?? 'U').toUpperCase()}
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowFaceScan(true)}
            title="Scan face & update photo"
            className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#6C5CE7] text-white flex items-center justify-center ring-2 ring-white hover:bg-[#5848D6]"
          >
            <Camera className="w-4 h-4" />
          </button>
        </div>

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

      {/* Face ID & Live Selfie Verification Card */}
      <div className="bg-white rounded-[32px] p-6 shadow-sm border border-[#6C5CE7]/15 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#171525] flex items-center gap-2">
            <ScanFace className="w-5 h-5 text-[#6C5CE7]" /> Face ID &amp; Verification
          </h2>
          <p className="text-xs text-[#65607C] mt-1">
            Enable 1-tap Face ID / Touch ID sign-in and verify your real student photo via live
            camera scan.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={enablingPasskey}
            onClick={handleEnableFaceId}
            className="py-3 px-4 rounded-full bg-[#6C5CE7] text-white font-bold text-xs sm:text-sm hover:bg-[#5848D6] transition inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Fingerprint className="w-4 h-4" />
            {enablingPasskey ? 'Activating Face ID...' : 'Enable Face ID / Touch ID'}
          </button>

          <button
            type="button"
            onClick={() => setShowFaceScan(true)}
            className="py-3 px-4 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/25 text-[#6C5CE7] font-bold text-xs sm:text-sm hover:bg-[#ECE8FF] transition inline-flex items-center justify-center gap-2"
          >
            <Camera className="w-4 h-4" />
            Live Face Scan &amp; Photo
          </button>
        </div>

        {passkeyMsg && (
          <p className="text-xs font-bold text-[#6C5CE7] bg-[#F6F4FF] px-4 py-2.5 rounded-2xl">
            {passkeyMsg}
          </p>
        )}
      </div>

      {/* Edit Bio & Matchmaking Preferences */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-[32px] p-6 shadow-sm border border-[#6C5CE7]/15 space-y-4"
      >
        <h2 className="text-lg font-extrabold text-[#171525]">Edit Profile &amp; Preferences</h2>

        <div>
          <label className="block text-xs font-bold text-[#65607C] mb-1.5">About Me</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-2xl bg-[#F6F4FF] p-3.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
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
            className="w-full rounded-2xl bg-[#F6F4FF] p-3.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#65607C] mb-1.5">
            Matchmaking Intention
          </label>
          <select
            value={intention}
            onChange={(e) => setIntention(e.target.value)}
            className="w-full rounded-2xl bg-[#F6F4FF] p-3.5 text-base sm:text-sm"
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

      {showFaceScan && (
        <FaceScanModal
          onClose={() => setShowFaceScan(false)}
          onVerified={(avatarUrl) => {
            setProfile((prev: any) =>
              prev
                ? {
                    ...prev,
                    avatarUrl,
                    user: { ...prev.user, isStudentVerified: true },
                  }
                : prev,
            );
            setPasskeyMsg('Face verified and profile photo uploaded to Cloudinary!');
          }}
        />
      )}
    </div>
  );
}
