'use client';

import {
  BookOpen,
  Building2,
  Check,
  CheckCheck,
  GraduationCap,
  MessageCircle,
  Phone,
  PhoneMissed,
  PhoneOutgoing,
  Send,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ActiveCallSession, VideoCallModal } from '@/components/chat/video-call-modal';
import { apiRequest } from '@/lib/api-client';
import { getStoredUser } from '@/lib/auth';
import { getChatSocket } from '@/lib/socket';
import { playMessageSound } from '@/lib/sounds';
import { cn } from '@/lib/utils';

interface Conversation {
  id: string;
  type: string;
  participants: {
    user: {
      id: string;
      fullName: string;
      isOnline: boolean;
      profile?: { avatarUrl?: string | null };
    };
  }[];
  messages: { content: string | null; createdAt: string }[];
}

interface ChatMessage {
  id: string;
  content: string | null;
  senderId: string;
  createdAt: string;
  pending?: boolean;
  sender: { id: string; fullName: string };
}

interface PeerProfileDetail {
  id: string;
  fullName: string;
  isStudentVerified: boolean;
  isOnline: boolean;
  profile?: {
    dateOfBirth?: string;
    avatarUrl?: string | null;
    bio?: string | null;
    idealPartner?: string | null;
    skills?: string[];
    university?: { name: string; shortName: string };
    faculty?: { name: string };
    department?: { name: string };
    academicLevel?: { label: string };
  };
  userInterests?: { interest: { name: string } }[];
}

const CALL_PREFIX = '__UNILINK_CALL__:';

function parseCallMessage(content: string | null) {
  if (!content || !content.startsWith(CALL_PREFIX)) return null;
  const parts = content.slice(CALL_PREFIX.length).split('|');
  return {
    callType: (parts[0] === 'audio' ? 'audio' : 'video') as 'video' | 'audio',
    label: parts[1] ?? 'Call',
    outcome: parts[2] ?? 'started',
  };
}

function formatCallDuration(total: number) {
  const mins = String(Math.floor(total / 60)).padStart(2, '0');
  const secs = String(total % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function formatPreviewText(content: string | null | undefined) {
  const parsed = parseCallMessage(content ?? null);
  if (parsed) {
    return `${parsed.callType === 'video' ? 'Video call' : 'Voice call'} · ${parsed.label}`;
  }
  return content ?? 'Say hello!';
}

export default function MessagesPage() {
  const me = getStoredUser();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [callSession, setCallSession] = useState<ActiveCallSession | null>(null);
  const [profilePopup, setProfilePopup] = useState<PeerProfileDetail | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeId]);

  useEffect(() => {
    const requestedId =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('conversationId')
        : null;

    apiRequest<Conversation[]>('/chat/conversations')
      .then((list) => {
        setConversations(list ?? []);
        if (requestedId && list?.some((c) => c.id === requestedId)) {
          setActiveId(requestedId);
        } else if (list?.[0]) {
          setActiveId(list[0].id);
        }
      })
      .catch(() => {});
  }, []);

  // Join active conversation room & listen for real-time messages + incoming video/voice calls
  useEffect(() => {
    if (!activeId) return;
    apiRequest<ChatMessage[]>(`/chat/conversations/${activeId}/messages`)
      .then((msgs) => setMessages(msgs ?? []))
      .catch(() => {});

    const socket = getChatSocket();
    socket.emit('join_conversation', { conversationId: activeId });

    const onNewMessage = (msg: ChatMessage) => {
      if (msg.senderId !== me?.id) {
        playMessageSound();
      }
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        // Replace matching optimistic pending message if from self
        const pendingIdx = prev.findIndex(
          (m) => m.pending && m.senderId === msg.senderId && m.content === msg.content,
        );
        if (pendingIdx !== -1) {
          const copy = [...prev];
          copy[pendingIdx] = msg;
          return copy;
        }
        return [...prev, msg];
      });
    };

    const onIncomingCall = (data: {
      conversationId: string;
      fromUserId: string;
      callerName: string;
      callerAvatar?: string | null;
      callType: 'video' | 'audio';
      offer: RTCSessionDescriptionInit;
    }) => {
      if (!me || data.fromUserId === me.id) return;
      setCallSession({
        conversationId: data.conversationId,
        direction: 'incoming',
        callType: data.callType,
        peerName: data.callerName,
        peerAvatar: data.callerAvatar,
        myUserId: me.id,
        myName: me.fullName,
        myAvatar: me.profile?.avatarUrl,
        incomingOffer: data.offer,
      });
    };

    socket.on('new_message', onNewMessage);
    socket.on('incoming_call', onIncomingCall);
    return () => {
      socket.off('new_message', onNewMessage);
      socket.off('incoming_call', onIncomingCall);
    };
  }, [activeId, me?.id]);

  const activeConversation = conversations.find((c) => c.id === activeId);
  const activePeer =
    activeConversation?.participants.find((p) => p.user.id !== me?.id)?.user ??
    activeConversation?.participants[0]?.user;

  const sendMessageInstant = async (content: string) => {
    if (!activeId || !me) return;
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const optimistic: ChatMessage = {
      id: tempId,
      content,
      senderId: me.id,
      createdAt: new Date().toISOString(),
      pending: true,
      sender: { id: me.id, fullName: me.fullName },
    };

    // Instant 0ms optimistic render
    setMessages((prev) => [...prev, optimistic]);
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeId
          ? { ...c, messages: [{ content, createdAt: optimistic.createdAt }] }
          : c,
      ),
    );
    playMessageSound();

    try {
      const created = await apiRequest<ChatMessage>(`/chat/conversations/${activeId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      setMessages((prev) => {
        const alreadyReplaced = prev.some((m) => m.id === created.id);
        if (alreadyReplaced) return prev.filter((m) => m.id !== tempId);
        return prev.map((m) => (m.id === tempId ? created : m));
      });
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const content = text.trim();
    setText('');
    await sendMessageInstant(content);
  };

  const startCall = (callType: 'video' | 'audio') => {
    if (!activeId || !activePeer || !me) return;
    setProfilePopup(null);
    // Log a clear call-started sign right inside the chat timeline!
    sendMessageInstant(
      `${CALL_PREFIX}${callType}|Started ${callType === 'video' ? 'video' : 'voice'} call|started`,
    );
    setCallSession({
      conversationId: activeId,
      direction: 'outgoing',
      callType,
      peerName: activePeer.fullName,
      peerAvatar: activePeer.profile?.avatarUrl,
      myUserId: me.id,
      myName: me.fullName,
      myAvatar: me.profile?.avatarUrl,
    });
  };

  const handleCallClose = (summary?: {
    callType: 'video' | 'audio';
    durationSeconds: number;
    outcome: 'completed' | 'missed' | 'cancelled';
  }) => {
    setCallSession(null);
    if (!summary || !activeId || !me) return;
    const label =
      summary.outcome === 'completed'
        ? `Ended · ${formatCallDuration(summary.durationSeconds)}`
        : summary.outcome === 'missed'
          ? 'Missed / Declined'
          : 'No answer / Cancelled';
    sendMessageInstant(`${CALL_PREFIX}${summary.callType}|${label}|${summary.outcome}`);
  };

  const openWhatsAppProfilePopup = async (userId: string) => {
    setLoadingProfile(true);
    try {
      const detail = await apiRequest<PeerProfileDetail>(`/users/${userId}`);
      setProfilePopup(detail);
    } catch {
      // ignore
    } finally {
      setLoadingProfile(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171525]">Messages</h1>

      <div className="grid lg:grid-cols-3 gap-4 min-h-[560px]">
        {/* Conversations List */}
        <div className="bg-white rounded-[28px] p-4 shadow-sm border border-[#6C5CE7]/15 space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#65607C] px-2 pb-1">
            Conversations
          </p>
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#65607C]">
              Match or connect with a student to unlock private messaging and video calls.
            </div>
          ) : (
            conversations.map((c) => {
              const other =
                c.participants.find((p) => p.user.id !== me?.id)?.user ?? c.participants[0]?.user;
              const active = c.id === activeId;
              return (
                <button
                  key={c.id}
                  onClick={() => setActiveId(c.id)}
                  className={cn(
                    'w-full flex items-center gap-3 p-3 rounded-2xl text-left transition',
                    active ? 'bg-[#ECE8FF]' : 'hover:bg-[#F6F4FF]',
                  )}
                >
                  <img
                    src={
                      other?.profile?.avatarUrl ||
                      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80'
                    }
                    alt={other?.fullName ?? 'Student'}
                    className="w-11 h-11 rounded-full object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#171525] truncate">
                      {other?.fullName ?? 'Conversation'}
                    </p>
                    <p className="text-xs text-[#65607C] truncate">
                      {formatPreviewText(c.messages[0]?.content)}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Active Thread */}
        <div className="lg:col-span-2 bg-white rounded-[28px] p-5 shadow-sm border border-[#6C5CE7]/15 flex flex-col justify-between">
          {!activeId ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-[#65607C] gap-2">
              <MessageCircle className="w-10 h-10 text-[#6C5CE7]/40" />
              <p className="text-sm font-bold text-[#171525]">Select a conversation</p>
            </div>
          ) : (
            <>
              {/* Chat Header — clicking profile opens WhatsApp-style Profile Popup */}
              {activePeer && (
                <div className="pb-3 mb-3 border-b border-[#ECE8FF] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => openWhatsAppProfilePopup(activePeer.id)}
                    className="flex items-center gap-3 min-w-0 group text-left"
                  >
                    <div className="relative shrink-0">
                      <img
                        src={
                          activePeer.profile?.avatarUrl ||
                          'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80'
                        }
                        alt={activePeer.fullName}
                        className="w-10 h-10 rounded-full object-cover ring-2 ring-[#ECE8FF] group-hover:ring-[#6C5CE7] transition"
                      />
                      {activePeer.isOnline && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#171525] group-hover:text-[#6C5CE7] truncate">
                        {activePeer.fullName}
                      </p>
                      <p className="text-[11px] font-semibold text-[#65607C]">
                        {loadingProfile ? 'Loading profile...' : 'Tap to view profile'}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startCall('audio')}
                      title="Voice Call"
                      aria-label="Start voice call"
                      className="w-10 h-10 rounded-full bg-[#F6F4FF] text-[#6C5CE7] hover:bg-[#ECE8FF] flex items-center justify-center transition"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startCall('video')}
                      title="Video Call"
                      aria-label="Start video call"
                      className="w-10 h-10 rounded-full bg-[#6C5CE7] text-white hover:bg-[#5848D6] flex items-center justify-center transition"
                    >
                      <Video className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Messages & Call Log Bubbles */}
              <div className="flex-1 space-y-3 overflow-y-auto max-h-[390px] pr-1">
                {messages.length === 0 ? (
                  <p className="text-center text-xs text-[#65607C] py-12">
                    No messages yet. Start the conversation or tap the video icon to call!
                  </p>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderId === me?.id;
                    const callInfo = parseCallMessage(m.content);

                    if (callInfo) {
                      const isMissed =
                        callInfo.outcome === 'missed' || callInfo.outcome === 'cancelled';
                      return (
                        <div
                          key={m.id}
                          className={cn('flex', isMine ? 'justify-end' : 'justify-start')}
                        >
                          <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#F6F4FF] border border-[#6C5CE7]/20 text-xs">
                            <div
                              className={cn(
                                'w-8 h-8 rounded-full flex items-center justify-center',
                                isMissed
                                  ? 'bg-rose-100 text-rose-600'
                                  : 'bg-[#6C5CE7] text-white',
                              )}
                            >
                              {isMissed ? (
                                <PhoneMissed className="w-4 h-4" />
                              ) : callInfo.callType === 'video' ? (
                                <Video className="w-4 h-4" />
                              ) : (
                                <PhoneOutgoing className="w-4 h-4" />
                              )}
                            </div>
                            <div>
                              <p className="font-extrabold text-[#171525]">
                                {callInfo.callType === 'video' ? 'Video Call' : 'Voice Call'}
                              </p>
                              <p className="text-[11px] font-semibold text-[#65607C]">
                                {isMine ? 'You · ' : `${m.sender.fullName.split(' ')[0]} · `}
                                {callInfo.label}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={m.id}
                        className={cn('flex', isMine ? 'justify-end' : 'justify-start')}
                      >
                        <div
                          className={cn(
                            'max-w-[75%] px-4 py-2.5 rounded-2xl text-sm flex items-end gap-2',
                            isMine
                              ? 'bg-[#6C5CE7] text-white rounded-br-sm'
                              : 'bg-[#F3F0FF] text-[#171525] rounded-bl-sm',
                          )}
                        >
                          <span>{m.content}</span>
                          {isMine && (
                            <span className="shrink-0 opacity-80">
                              {m.pending ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCheck className="w-3.5 h-3.5" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={handleSend} className="mt-4 flex items-center gap-2.5">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 bg-[#F6F4FF] rounded-full px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
                />
                <button
                  type="submit"
                  className="w-11 h-11 rounded-full bg-[#6C5CE7] text-white flex items-center justify-center hover:bg-[#5848D6]"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* WhatsApp-Style Student Profile Popup Modal */}
      {profilePopup && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setProfilePopup(null)}
        >
          <div
            className="relative w-full max-w-md rounded-[32px] bg-white border border-[#6C5CE7]/20 overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setProfilePopup(null)}
              aria-label="Close profile"
              className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white text-[#171525] flex items-center justify-center shadow-md"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="relative h-64 bg-[#F6F4FF]">
              <img
                src={
                  profilePopup.profile?.avatarUrl ||
                  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=600&auto=format&fit=crop&q=80'
                }
                alt={profilePopup.fullName}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 bg-black/55 text-white">
                <h2 className="text-xl font-extrabold flex items-center gap-1.5">
                  {profilePopup.fullName}
                  {profilePopup.isStudentVerified && (
                    <ShieldCheck className="w-4 h-4 text-[#C4B5FD]" />
                  )}
                </h2>
                <p className="text-xs text-white/90 mt-0.5">
                  {profilePopup.profile?.academicLevel?.label ?? 'Student'} ·{' '}
                  {profilePopup.profile?.department?.name ?? 'UNIOSUN'}
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Quick Call Actions like WhatsApp */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => startCall('audio')}
                  className="py-2.5 rounded-full bg-[#F6F4FF] text-[#6C5CE7] text-xs font-bold hover:bg-[#ECE8FF] inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-4 h-4" /> Voice Call
                </button>
                <button
                  type="button"
                  onClick={() => startCall('video')}
                  className="py-2.5 rounded-full bg-[#6C5CE7] text-white text-xs font-bold hover:bg-[#5848D6] inline-flex items-center justify-center gap-1.5"
                >
                  <Video className="w-4 h-4" /> Video Call
                </button>
              </div>

              {/* Academic Info */}
              <div className="grid grid-cols-2 gap-2.5 text-left">
                <div className="rounded-2xl bg-[#F6F4FF] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#65607C] flex items-center gap-1">
                    <GraduationCap className="w-3.5 h-3.5 text-[#6C5CE7]" /> Department
                  </p>
                  <p className="text-xs font-extrabold text-[#171525] mt-0.5">
                    {profilePopup.profile?.department?.name ?? '—'}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F6F4FF] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#65607C] flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#6C5CE7]" /> Faculty
                  </p>
                  <p className="text-xs font-extrabold text-[#171525] mt-0.5">
                    {profilePopup.profile?.faculty?.name ?? '—'}
                  </p>
                </div>
                <div className="col-span-2 rounded-2xl bg-[#F6F4FF] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#65607C] flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-[#6C5CE7]" /> Level &amp; University
                  </p>
                  <p className="text-xs font-extrabold text-[#171525] mt-0.5">
                    {profilePopup.profile?.academicLevel?.label ?? '—'} ·{' '}
                    {profilePopup.profile?.university?.name ?? 'Osun State University'}
                  </p>
                </div>
              </div>

              {profilePopup.profile?.bio && (
                <div>
                  <p className="text-xs font-extrabold text-[#171525]">About</p>
                  <p className="text-xs text-[#65607C] mt-1 leading-relaxed">
                    {profilePopup.profile.bio}
                  </p>
                </div>
              )}

              {profilePopup.userInterests && profilePopup.userInterests.length > 0 && (
                <div>
                  <p className="text-xs font-extrabold text-[#171525] mb-1.5">Interests</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profilePopup.userInterests.map((ui) => (
                      <span
                        key={ui.interest.name}
                        className="px-3 py-1 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-[11px] font-bold"
                      >
                        {ui.interest.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {profilePopup.profile?.skills && profilePopup.profile.skills.length > 0 && (
                <div>
                  <p className="text-xs font-extrabold text-[#171525] mb-1.5">Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profilePopup.profile.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-3 py-1 rounded-full bg-[#F6F4FF] text-[#171525] text-[11px] font-semibold"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <Link
                href={`/students/${profilePopup.id}`}
                onClick={() => setProfilePopup(null)}
                className="block text-center w-full py-2.5 rounded-full border border-[#6C5CE7]/25 text-xs font-bold text-[#6C5CE7] hover:bg-[#F6F4FF] transition"
              >
                Open Full Profile Page
              </Link>
            </div>
          </div>
        </div>
      )}

      {callSession && (
        <VideoCallModal session={callSession} onClose={handleCallClose} />
      )}
    </div>
  );
}
