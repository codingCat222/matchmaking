'use client';

import {
  BookOpen,
  Building2,
  Check,
  CheckCheck,
  ChevronLeft,
  GraduationCap,
  MessageCircle,
  Phone,
  PhoneMissed,
  PhoneOutgoing,
  Search,
  Send,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActiveCallSession, VideoCallModal } from '@/components/chat/video-call-modal';
import { apiRequest } from '@/lib/api-client';
import { getStoredUser } from '@/lib/auth';
import { getChatSocket } from '@/lib/socket';
import { playMessageSound } from '@/lib/sounds';
import { cn } from '@/lib/utils';

interface Conversation {
  id: string;
  type: string;
  updatedAt?: string;
  participants: {
    user: {
      id: string;
      fullName: string;
      isOnline: boolean;
      profile?: { avatarUrl?: string | null };
    };
  }[];
  messages: { content: string | null; createdAt: string; senderId?: string }[];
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

function formatTime(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatPreviewText(content: string | null | undefined) {
  const parsed = parseCallMessage(content ?? null);
  if (parsed) {
    return `${parsed.callType === 'video' ? 'Video call' : 'Voice call'} · ${parsed.label}`;
  }
  return content ?? 'Say hello!';
}

function readCache<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export default function MessagesPage() {
  const me = getStoredUser();
  const convCacheKey = me?.id ? `unilink_cache_convs_${me.id}` : 'unilink_cache_convs';

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    return readCache<Conversation[]>(convCacheKey) ?? [];
  });
  const [loadingConvs, setLoadingConvs] = useState(() => {
    const cached = readCache<Conversation[]>(convCacheKey);
    return !cached || cached.length === 0;
  });
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'ALL' | 'MATCH' | 'CONNECTION'>('ALL');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState('');
  const [callSession, setCallSession] = useState<ActiveCallSession | null>(null);
  const [profilePopup, setProfilePopup] = useState<PeerProfileDetail | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('unilink-mobile-chat-open', { detail: mobileShowThread }));
    return () => {
      window.dispatchEvent(new CustomEvent('unilink-mobile-chat-open', { detail: false }));
    };
  }, [mobileShowThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });

    // Keep the left Chats sidebar preview always synced with the latest message in the active thread
    if (activeId && messages.length > 0) {
      const latest = messages[messages.length - 1];
      setConversations((prev) => {
        const current = prev.find((c) => c.id === activeId);
        if (!current) return prev;
        if (current.messages[0]?.content === latest.content && current.messages[0]?.createdAt === latest.createdAt) {
          return prev;
        }
        const next = prev.map((c) =>
          c.id === activeId
            ? {
                ...c,
                messages: [
                  {
                    content: latest.content,
                    createdAt: latest.createdAt,
                    senderId: latest.senderId,
                  },
                ],
              }
            : c,
        );
        writeCache(convCacheKey, next);
        return next;
      });
    }
  }, [messages, activeId, mobileShowThread, convCacheKey]);

  // Load conversations with instant local cache + background refresh
  useEffect(() => {
    const requestedId =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('conversationId')
        : null;

    if (requestedId) {
      setActiveId(requestedId);
      setMobileShowThread(true);
    } else if (conversations[0] && !activeId) {
      setActiveId(conversations[0].id);
    }

    apiRequest<Conversation[]>('/chat/conversations')
      .then((list) => {
        const safeList = list ?? [];
        setConversations(safeList);
        writeCache(convCacheKey, safeList);
        if (requestedId && safeList.some((c) => c.id === requestedId)) {
          setActiveId(requestedId);
          setMobileShowThread(true);
        } else if (!activeId && safeList[0]) {
          setActiveId(safeList[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingConvs(false));
  }, [convCacheKey]);

  // Load active thread messages from cache instantly, then sync live from API + Socket.IO
  useEffect(() => {
    if (!activeId) return;
    const msgCacheKey = `unilink_cache_msgs_${activeId}`;
    const cachedMsgs = readCache<ChatMessage[]>(msgCacheKey);
    if (cachedMsgs) {
      setMessages(cachedMsgs);
      setLoadingMsgs(false);
    } else {
      setMessages([]);
      setLoadingMsgs(true);
    }

    apiRequest<ChatMessage[]>(`/chat/conversations/${activeId}/messages`)
      .then((msgs) => {
        const safe = msgs ?? [];
        setMessages(safe);
        writeCache(msgCacheKey, safe);
      })
      .catch(() => {})
      .finally(() => setLoadingMsgs(false));

    const socket = getChatSocket();
    socket.emit('join_conversation', { conversationId: activeId });

    const onNewMessage = (msg: ChatMessage) => {
      if (msg.senderId !== me?.id) {
        playMessageSound();
      }
      setMessages((prev) => {
        let next: ChatMessage[];
        if (prev.some((m) => m.id === msg.id)) {
          next = prev;
        } else {
          const pendingIdx = prev.findIndex(
            (m) => m.pending && m.senderId === msg.senderId && m.content === msg.content,
          );
          if (pendingIdx !== -1) {
            next = [...prev];
            next[pendingIdx] = msg;
          } else {
            next = [...prev, msg];
          }
        }
        writeCache(msgCacheKey, next);
        return next;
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
        peerUserId: data.fromUserId,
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

  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      if (filterTab !== 'ALL' && c.type !== filterTab) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const other =
          c.participants.find((p) => p.user.id !== me?.id)?.user ?? c.participants[0]?.user;
        const nameMatch = (other?.fullName ?? '').toLowerCase().includes(q);
        const msgMatch = (c.messages[0]?.content ?? '').toLowerCase().includes(q);
        return nameMatch || msgMatch;
      }
      return true;
    });
  }, [conversations, filterTab, searchQuery, me?.id]);

  const activeConversation = conversations.find((c) => c.id === activeId);
  const activePeer =
    activeConversation?.participants.find((p) => p.user.id !== me?.id)?.user ??
    activeConversation?.participants[0]?.user;

  const sendMessageInstant = async (content: string) => {
    if (!activeId || !me) return;
    const msgCacheKey = `unilink_cache_msgs_${activeId}`;
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const optimistic: ChatMessage = {
      id: tempId,
      content,
      senderId: me.id,
      createdAt: new Date().toISOString(),
      pending: true,
      sender: { id: me.id, fullName: me.fullName },
    };

    setMessages((prev) => {
      const next = [...prev, optimistic];
      writeCache(msgCacheKey, next);
      return next;
    });
    setConversations((prev) => {
      const next = prev.map((c) =>
        c.id === activeId
          ? { ...c, messages: [{ content, createdAt: optimistic.createdAt, senderId: me.id }] }
          : c,
      );
      writeCache(convCacheKey, next);
      return next;
    });
    playMessageSound();

    try {
      const created = await apiRequest<ChatMessage>(`/chat/conversations/${activeId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      setMessages((prev) => {
        const alreadyReplaced = prev.some((m) => m.id === created.id);
        const next = alreadyReplaced
          ? prev.filter((m) => m.id !== tempId)
          : prev.map((m) => (m.id === tempId ? created : m));
        writeCache(msgCacheKey, next);
        return next;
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
    sendMessageInstant(
      `${CALL_PREFIX}${callType}|Started ${callType === 'video' ? 'video' : 'voice'} call|started`,
    );
    setCallSession({
      conversationId: activeId,
      direction: 'outgoing',
      callType,
      peerUserId: activePeer.id,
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

  const selectConversation = (id: string) => {
    setActiveId(id);
    setMobileShowThread(true);
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      <div className="grid lg:grid-cols-12 gap-4 min-h-[72vh]">
        {/* LEFT PANE: WhatsApp-style Chats List */}
        <section
          className={cn(
            'lg:col-span-4 bg-white lg:rounded-[28px] lg:border lg:border-[#6C5CE7]/15 lg:p-4 flex flex-col min-w-0 w-full',
            mobileShowThread ? 'hidden lg:flex' : 'flex',
          )}
        >
          <div className="space-y-3 pb-3">
            <div className="flex items-center justify-between">
              <h1 className="text-3xl font-extrabold tracking-tight text-[#171525]">Chats</h1>
              <Link
                href="/discover"
                className="w-9 h-9 rounded-full bg-[#6C5CE7] text-white flex items-center justify-center text-lg font-bold hover:bg-[#5848D6]"
                title="Start new chat"
              >
                +
              </Link>
            </div>

            {/* 16px text-base prevents iOS Safari auto-zoom */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#65607C] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats..."
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#F6F4FF] text-base sm:text-sm text-[#171525] placeholder:text-[#65607C] focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]/40"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {[
                { id: 'ALL' as const, label: 'All' },
                { id: 'MATCH' as const, label: 'Matches' },
                { id: 'CONNECTION' as const, label: 'Connections' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilterTab(t.id)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition',
                    filterTab === t.id
                      ? 'bg-[#6C5CE7] text-white'
                      : 'bg-[#F6F4FF] text-[#65607C] hover:bg-[#ECE8FF]',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Conversation Rows (with skeleton while initial load runs) */}
          <div className="flex-1 divide-y divide-[#F2EFFC] overflow-y-auto min-w-0">
            {loadingConvs ? (
              <div className="space-y-3 py-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3 py-2">
                    <div className="w-12 h-12 rounded-full bg-[#F6F4FF] animate-pulse shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-32 rounded bg-[#F6F4FF] animate-pulse" />
                      <div className="h-3 w-48 rounded bg-[#F6F4FF] animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#65607C] space-y-2">
                <MessageCircle className="w-8 h-8 text-[#6C5CE7]/40 mx-auto" />
                <p>No chats yet. Match or connect with a student to start chatting!</p>
              </div>
            ) : (
              filteredConversations.map((c) => {
                const other =
                  c.participants.find((p) => p.user.id !== me?.id)?.user ?? c.participants[0]?.user;
                const active = c.id === activeId;
                const lastMsg = c.messages[0];
                const initial = (other?.fullName?.[0] ?? 'S').toUpperCase();

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectConversation(c.id)}
                    className={cn(
                      'w-full flex items-center gap-3 py-3.5 px-2 text-left transition rounded-2xl min-w-0',
                      active ? 'lg:bg-[#ECE8FF]' : 'hover:bg-[#F6F4FF]',
                    )}
                  >
                    <div className="relative shrink-0">
                      {other?.profile?.avatarUrl ? (
                        <img
                          src={other.profile.avatarUrl}
                          alt={other.fullName}
                          className="w-12 h-12 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-[#ECE8FF] text-[#6C5CE7] font-extrabold text-base flex items-center justify-center">
                          {initial}
                        </div>
                      )}
                      {other?.isOnline && (
                        <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[15px] font-extrabold text-[#171525] truncate">
                          {other?.fullName ?? 'Student'}
                        </p>
                        <span className="text-[11px] font-semibold text-[#65607C] shrink-0">
                          {formatTime(lastMsg?.createdAt ?? c.updatedAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[#65607C] truncate mt-0.5 flex items-center gap-1">
                        <CheckCheck className="w-3.5 h-3.5 text-[#6C5CE7] shrink-0" />
                        <span className="truncate">{formatPreviewText(lastMsg?.content)}</span>
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* RIGHT PANE: Rock-Solid Full-Viewport Mobile Chat (fixed inset-0 h-[100dvh], zero shifting/clipping!) */}
        <section
          className={cn(
            'lg:col-span-8 bg-white lg:rounded-[28px] lg:border lg:border-[#6C5CE7]/15 flex flex-col justify-between overflow-hidden min-w-0',
            mobileShowThread
              ? 'fixed inset-0 z-50 h-[100dvh] w-full max-w-[100vw] flex lg:static lg:z-auto lg:h-[76vh]'
              : 'hidden lg:flex lg:h-[76vh]',
          )}
        >
          {!activeId ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-[#65607C] gap-2 p-6">
              <MessageCircle className="w-10 h-10 text-[#6C5CE7]/40" />
              <p className="text-sm font-bold text-[#171525]">Select a chat to start messaging</p>
            </div>
          ) : (
            <>
              {/* Fixed Chat Header with iOS safe-area top padding */}
              <div className="px-3 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 border-b border-[#ECE8FF] flex items-center justify-between gap-2 bg-white shrink-0 w-full">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setMobileShowThread(false)}
                    aria-label="Back to chats"
                    className="lg:hidden w-9 h-9 rounded-full bg-[#F6F4FF] text-[#171525] flex items-center justify-center shrink-0"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => activePeer && openWhatsAppProfilePopup(activePeer.id)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 group text-left"
                  >
                    <div className="relative shrink-0">
                      {activePeer?.profile?.avatarUrl ? (
                        <img
                          src={activePeer.profile.avatarUrl}
                          alt={activePeer.fullName}
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-[#ECE8FF]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#ECE8FF] text-[#6C5CE7] font-extrabold text-sm flex items-center justify-center">
                          {(activePeer?.fullName?.[0] ?? 'S').toUpperCase()}
                        </div>
                      )}
                      {activePeer?.isOnline && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-[#171525] group-hover:text-[#6C5CE7] truncate">
                        {activePeer?.fullName ?? 'Student'}
                      </p>
                      <p className="text-[11px] font-semibold text-[#65607C] truncate">
                        {loadingProfile ? 'Loading profile...' : 'Tap for profile info'}
                      </p>
                    </div>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => startCall('audio')}
                    title="Voice Call"
                    aria-label="Start voice call"
                    className="w-9 h-9 rounded-full bg-[#F6F4FF] text-[#6C5CE7] hover:bg-[#ECE8FF] flex items-center justify-center transition shrink-0"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startCall('video')}
                    title="Video Call"
                    aria-label="Start video call"
                    className="w-9 h-9 rounded-full bg-[#6C5CE7] text-white hover:bg-[#5848D6] flex items-center justify-center transition shrink-0"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Messages Area */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden px-3.5 sm:px-5 py-4 space-y-2.5 bg-[#FAF9FF] w-full">
                {loadingMsgs && messages.length === 0 ? (
                  <div className="space-y-3 py-6">
                    <div className="h-10 w-48 rounded-2xl bg-[#ECE8FF] animate-pulse" />
                    <div className="h-10 w-56 rounded-2xl bg-[#ECE8FF] animate-pulse ml-auto" />
                  </div>
                ) : messages.length === 0 ? (
                  <p className="text-center text-xs text-[#65607C] py-12 px-4">
                    No messages yet. Say hello or tap the call icon above!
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
                          <button
                            type="button"
                            onClick={() => startCall(callInfo.callType)}
                            className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white border border-[#6C5CE7]/20 hover:border-[#6C5CE7] text-xs max-w-[85%] text-left transition"
                          >
                            <div
                              className={cn(
                                'w-8 h-8 rounded-full flex items-center justify-center shrink-0',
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
                            <div className="min-w-0">
                              <p className="font-extrabold text-[#171525]">
                                {isMissed
                                  ? `Missed ${callInfo.callType} call`
                                  : callInfo.callType === 'video'
                                    ? 'Video call'
                                    : 'Voice call'}
                              </p>
                              <p className="text-[11px] font-semibold text-[#65607C] break-words">
                                {isMissed ? 'Tap to call back' : callInfo.label} ·{' '}
                                {formatTime(m.createdAt)}
                              </p>
                            </div>
                          </button>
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
                            'max-w-[80%] px-3.5 py-2.5 rounded-2xl text-sm break-words',
                            isMine
                              ? 'bg-[#6C5CE7] text-white rounded-br-sm'
                              : 'bg-white border border-[#6C5CE7]/15 text-[#171525] rounded-bl-sm',
                          )}
                        >
                          <p className="whitespace-pre-wrap break-words leading-relaxed">
                            {m.content}
                          </p>
                          <div
                            className={cn(
                              'flex items-center justify-end gap-1 mt-1 text-[10px]',
                              isMine ? 'text-white/75' : 'text-[#65607C]',
                            )}
                          >
                            <span>{formatTime(m.createdAt)}</span>
                            {isMine &&
                              (m.pending ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <CheckCheck className="w-3 h-3" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Fixed Bottom Message Composer — 16px text-base prevents iOS Safari zoom! */}
              <form
                onSubmit={handleSend}
                className="px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#ECE8FF] bg-white flex items-center gap-2 shrink-0 w-full"
              >
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Message..."
                  className="flex-1 min-w-0 bg-[#F6F4FF] rounded-full px-4 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="w-10 h-10 rounded-full bg-[#6C5CE7] text-white flex items-center justify-center shrink-0 hover:bg-[#5848D6]"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* WhatsApp-Style Student Profile Popup Modal */}
      {profilePopup && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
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

            <div className="relative h-60 bg-[#ECE8FF] flex items-center justify-center">
              {profilePopup.profile?.avatarUrl ? (
                <img
                  src={profilePopup.profile.avatarUrl}
                  alt={profilePopup.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-[#6C5CE7] text-white font-extrabold text-4xl flex items-center justify-center">
                  {(profilePopup.fullName?.[0] ?? 'S').toUpperCase()}
                </div>
              )}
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
