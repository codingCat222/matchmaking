'use client';

import { Camera, Check, Fingerprint, KeyRound, Lock, ScanFace, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FaceScanModal } from '@/components/shared/face-scan-modal';
import { apiRequest } from '@/lib/api-client';
import {
  AppLockConfig,
  getAppLockConfig,
  hashAppPin,
  lockAppNow,
  markAppUnlocked,
  saveAppLockConfig,
} from '@/lib/app-lock';
import { registerFaceIdPasskey } from '@/lib/passkey';

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [bio, setBio] = useState('');
  const [idealPartner, setIdealPartner] = useState('');
  const [intention, setIntention] = useState('BOTH');
  const [saved, setSaved] = useState(false);
  const [showFaceScan, setShowFaceScan] = useState(false);

  // WhatsApp-style App Lock state
  const [lockConfig, setLockConfig] = useState<AppLockConfig>({
    enabled: false,
    pinHash: null,
    faceIdEnabled: false,
    credentialId: null,
  });
  const [showPinForm, setShowPinForm] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [securityMsg, setSecurityMsg] = useState('');
  const [securityErr, setSecurityErr] = useState('');
  const [enablingFaceId, setEnablingFaceId] = useState(false);

  const loadProfile = () => {
    apiRequest<any>('/profiles/me')
      .then((p) => {
        setProfile(p);
        setBio(p.bio ?? '');
        setIdealPartner(p.idealPartner ?? '');
        setIntention(p.relationshipIntention ?? 'BOTH');
        if (p?.user?.id) {
          setLockConfig(getAppLockConfig(p.user.id));
        }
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

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.user?.id) return;
    setSecurityErr('');
    setSecurityMsg('');

    if (!/^\d{4}$/.test(newPin)) {
      setSecurityErr('Please enter a 4-digit numeric PIN (e.g. 2468).');
      return;
    }
    if (newPin !== confirmPin) {
      setSecurityErr('PINs do not match.');
      return;
    }

    const pinHash = await hashAppPin(newPin);
    const updated: AppLockConfig = {
      ...lockConfig,
      enabled: true,
      pinHash,
    };
    saveAppLockConfig(profile.user.id, updated);
    markAppUnlocked(profile.user.id);
    setLockConfig(updated);
    setNewPin('');
    setConfirmPin('');
    setShowPinForm(false);
    setSecurityMsg('App Lock PIN saved! UniConnect will ask for your PIN or Face ID when opened.');
  };

  const handleEnableFaceId = async () => {
    if (!profile?.user?.id) return;
    setEnablingFaceId(true);
    setSecurityErr('');
    setSecurityMsg('');
    try {
      const res = await registerFaceIdPasskey();
      const updated: AppLockConfig = {
        ...lockConfig,
        enabled: true,
        faceIdEnabled: true,
        credentialId: res.credentialId,
      };
      saveAppLockConfig(profile.user.id, updated);
      markAppUnlocked(profile.user.id);
      setLockConfig(updated);
      setSecurityMsg('Face ID / Touch ID App Lock enabled on this device!');
    } catch (err: any) {
      setSecurityErr(err?.message || 'Could not enable Face ID on this device. You can still use a 4-digit App PIN.');
    } finally {
      setEnablingFaceId(false);
    }
  };

  const handleToggleAppLock = () => {
    if (!profile?.user?.id) return;
    setSecurityErr('');
    setSecurityMsg('');

    if (lockConfig.enabled) {
      const updated: AppLockConfig = { ...lockConfig, enabled: false };
      saveAppLockConfig(profile.user.id, updated);
      setLockConfig(updated);
      setSecurityMsg('App Lock turned off.');
      return;
    }

    // Turning ON: if PIN or Face ID already configured, enable immediately; otherwise open PIN setup
    if (lockConfig.pinHash || lockConfig.faceIdEnabled) {
      const updated: AppLockConfig = { ...lockConfig, enabled: true };
      saveAppLockConfig(profile.user.id, updated);
      markAppUnlocked(profile.user.id);
      setLockConfig(updated);
      setSecurityMsg('App Lock turned on!');
    } else {
      setShowPinForm(true);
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

      {/* WhatsApp-Style App Lock, Face ID & Verification Card */}
      <div className="bg-white rounded-[32px] p-6 shadow-sm border border-[#6C5CE7]/15 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#171525] flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#6C5CE7]" /> App Lock &amp; Verification
            </h2>
            <p className="text-xs text-[#65607C] mt-1">
              Just like WhatsApp: optionally lock UniConnect with a 4-digit App PIN and Face ID /
              Touch ID on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleAppLock}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition shrink-0 ${
              lockConfig.enabled
                ? 'bg-[#6C5CE7] text-white'
                : 'bg-[#F6F4FF] text-[#65607C] border border-[#6C5CE7]/20'
            }`}
          >
            {lockConfig.enabled ? 'App Lock: ON' : 'App Lock: OFF'}
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSecurityErr('');
              setShowPinForm((v) => !v);
            }}
            className="py-3 px-4 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/25 text-[#171525] font-bold text-xs hover:bg-[#ECE8FF] transition inline-flex items-center justify-center gap-2"
          >
            <KeyRound className="w-4 h-4 text-[#6C5CE7]" />
            {lockConfig.pinHash ? 'Change App PIN' : 'Set App PIN'}
          </button>

          <button
            type="button"
            disabled={enablingFaceId}
            onClick={handleEnableFaceId}
            className="py-3 px-4 rounded-full bg-[#6C5CE7] text-white font-bold text-xs hover:bg-[#5848D6] transition inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Fingerprint className="w-4 h-4" />
            {enablingFaceId
              ? 'Setting up...'
              : lockConfig.faceIdEnabled
                ? 'Face ID Active'
                : 'Add Face ID'}
          </button>

          <button
            type="button"
            onClick={() => setShowFaceScan(true)}
            className="py-3 px-4 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/25 text-[#6C5CE7] font-bold text-xs hover:bg-[#ECE8FF] transition inline-flex items-center justify-center gap-2"
          >
            <Camera className="w-4 h-4" />
            Live Face Verify
          </button>
        </div>

        {showPinForm && (
          <form
            onSubmit={handleSavePin}
            className="rounded-2xl bg-[#F6F4FF] p-4 space-y-3 border border-[#6C5CE7]/15"
          >
            <p className="text-xs font-extrabold text-[#171525]">
              Create 4-Digit App Passcode
            </p>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4-digit PIN"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#6C5CE7]/20 text-base sm:text-sm font-bold tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Confirm PIN"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#6C5CE7]/20 text-base sm:text-sm font-bold tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#6C5CE7] text-white text-xs font-bold hover:bg-[#5848D6]"
              >
                Save App PIN
              </button>
              <button
                type="button"
                onClick={() => setShowPinForm(false)}
                className="px-4 py-2 rounded-full bg-white text-[#65607C] text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {lockConfig.enabled && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F6F4FF] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <ScanFace className="w-4 h-4 text-[#6C5CE7] shrink-0" />
              <p className="text-xs font-semibold text-[#171525] truncate">
                Protected with{' '}
                {[
                  lockConfig.pinHash ? '4-digit PIN' : null,
                  lockConfig.faceIdEnabled ? 'Face ID / Touch ID' : null,
                ]
                  .filter(Boolean)
                  .join(' + ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => lockAppNow(profile.user.id)}
              className="px-3.5 py-1.5 rounded-full bg-white border border-[#6C5CE7]/25 text-[#6C5CE7] text-xs font-bold hover:bg-[#ECE8FF] shrink-0"
            >
              Lock Now
            </button>
          </div>
        )}

        {securityErr && (
          <p className="text-xs font-bold text-rose-600 bg-rose-50 px-4 py-2.5 rounded-2xl">
            {securityErr}
          </p>
        )}
        {securityMsg && (
          <p className="text-xs font-bold text-[#6C5CE7] bg-[#F6F4FF] px-4 py-2.5 rounded-2xl">
            {securityMsg}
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
            setSecurityMsg('Face verified and profile photo uploaded to Cloudinary!');
          }}
        />
      )}
    </div>
  );
}
