'use client';

import {
  Bell,
  BookOpen,
  ChevronLeft,
  Compass,
  Heart,
  Home,
  Layers,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Shield,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ActiveCallSession, VideoCallModal } from '@/components/chat/video-call-modal';
import { AppLockScreen } from '@/components/shared/app-lock-screen';
import {
  getStoredLocation,
  StoredLocation,
  syncLocationToBackend,
} from '@/components/shared/location-gate';
import { UniLinkLogo } from '@/components/shared/unilink-logo';
import { apiRequest } from '@/lib/api-client';
import {
  AppLockConfig,
  getAppLockConfig,
  isAppUnlockedForSession,
  lockAppNow,
} from '@/lib/app-lock';
import { clearAuthSession, getStoredUser, StoredUser } from '@/lib/auth';
import { getChatSocket } from '@/lib/socket';
import {
  isSoundMuted,
  playMatchSound,
  playMessageSound,
  playNotificationSound,
  setSoundMuted,
} from '@/lib/sounds';
import { cn } from '@/lib/utils';

const desktopNav = [
  { href: '/home', label: 'Home', icon: Home },
  { href: '/discover', label: 'Discover', icon: Compass },
  { href: '/matchmaking', label: 'Match', icon: Layers },
  { href: '/matches', label: 'My Matches', icon: Heart },
  { href: '/messages', label: 'Messages', icon: MessageCircle },
  { href: '/library', label: 'Library', icon: BookOpen },
  { href: '/communities', label: 'Communities', icon: Users },
  { href: '/profile', label: 'Profile', icon: User },
];

const mobilePillNav = [
  { href: '/home', label: 'Home', icon: Home },
  { href: '/discover', label: 'Discover', icon: Compass },
  { href: '/matchmaking', label: 'Match', icon: Layers },
  { href: '/messages', label: 'Messages', icon: MessageCircle },
  { href: '/library', label: 'Library', icon: BookOpen },
];

export function StudentShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<StoredUser | null>(null);
  const [muted, setMuted] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toast, setToast] = useState<{
    id: string;
    type: string;
    title: string;
    body: string;
    data?: any;
  } | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('Detecting location...');
  const [menuOpen, setMenuOpen] = useState(false);
  const [incomingCall, setIncomingCall] = useState<ActiveCallSession | null>(null);
  const [hideBottomNav, setHideBottomNav] = useState(false);
  const [appLockConfig, setAppLockConfig] = useState<AppLockConfig | null>(null);
  const [isAppLocked, setIsAppLocked] = useState(false);
  const lastSeenNotifId = useRef<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const stored = getStoredUser();
    if (!stored) {
      router.replace('/login');
      return;
    }
    setUser(stored);
    setMuted(isSoundMuted());

    const cfg = getAppLockConfig(stored.id);
    setAppLockConfig(cfg);
    if (cfg.enabled && (cfg.pinHash || cfg.faceIdEnabled) && !isAppUnlockedForSession(stored.id)) {
      setIsAppLocked(true);
    }

    const onLockUpdated = (e: Event) => {
      const next = (e as CustomEvent<AppLockConfig>).detail;
      if (next) setAppLockConfig(next);
    };
    const onLockNow = () => {
      const latest = getAppLockConfig(stored.id);
      setAppLockConfig(latest);
      if (latest.enabled && (latest.pinHash || latest.faceIdEnabled)) {
        setIsAppLocked(true);
      }
    };
    window.addEventListener('uniconnect-app-lock-updated', onLockUpdated);
    window.addEventListener('uniconnect-lock-app', onLockNow);

    const loc = getStoredLocation();
    if (loc) {
      setLocationLabel(loc.locationLabel);
      syncLocationToBackend(loc);
    }

    const onLocUpdate = (e: Event) => {
      const detail = (e as CustomEvent<StoredLocation>).detail;
      if (detail?.locationLabel) {
        setLocationLabel(detail.locationLabel);
      }
    };
    window.addEventListener('unilink-location-updated', onLocUpdate);
    return () => {
      window.removeEventListener('unilink-location-updated', onLocUpdate);
      window.removeEventListener('uniconnect-app-lock-updated', onLockUpdated);
      window.removeEventListener('uniconnect-lock-app', onLockNow);
    };
  }, [router]);

  // Close profile dropdown on outside click or route change
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  // Register user on Socket.IO globally so incoming calls ring on ANY page
  useEffect(() => {
    if (!user) return;
    const socket = getChatSocket();
    const register = () => socket.emit('register_user', { userId: user.id });
    register();
    socket.on('connect', register);

    const onIncomingCall = (data: {
      conversationId: string;
      fromUserId: string;
      callerName: string;
      callerAvatar?: string | null;
      callType: 'video' | 'audio';
      offer: RTCSessionDescriptionInit;
    }) => {
      if (data.fromUserId === user.id) return;
      setIncomingCall({
        conversationId: data.conversationId,
        direction: 'incoming',
        callType: data.callType,
        peerUserId: data.fromUserId,
        peerName: data.callerName,
        peerAvatar: data.callerAvatar,
        myUserId: user.id,
        myName: user.fullName,
        myAvatar: user.profile?.avatarUrl,
        incomingOffer: data.offer,
      });
    };

    socket.on('incoming_call', onIncomingCall);
    return () => {
      socket.off('connect', register);
      socket.off('incoming_call', onIncomingCall);
    };
  }, [user]);

  // Hide mobile floating bottom nav when inside a full-screen mobile chat thread
  useEffect(() => {
    const onChatToggle = (e: Event) => {
      setHideBottomNav(Boolean((e as CustomEvent<boolean>).detail));
    };
    window.addEventListener('unilink-mobile-chat-open', onChatToggle);
    return () => window.removeEventListener('unilink-mobile-chat-open', onChatToggle);
  }, []);

  useEffect(() => {
    setHideBottomNav(false);
  }, [pathname]);

  // Poll for live in-app notifications & play sound when a new one arrives
  useEffect(() => {
    if (!user) return;
    let active = true;

    const checkNotifications = async () => {
      try {
        const list = await apiRequest<
          { id: string; type: string; title: string; body: string; data?: any; isRead: boolean }[]
        >('/notifications');
        if (!active || !Array.isArray(list)) return;

        const unread = list.filter((n) => !n.isRead);
        setUnreadCount(unread.length);

        const newest = list[0];
        if (!newest) return;

        if (lastSeenNotifId.current === null) {
          lastSeenNotifId.current = newest.id;
          return;
        }

        if (newest.id !== lastSeenNotifId.current) {
          lastSeenNotifId.current = newest.id;
          if (newest.type === 'NEW_MATCH') playMatchSound();
          else if (newest.type === 'NEW_MESSAGE') playMessageSound();
          else playNotificationSound();

          setToast({
            id: newest.id,
            type: newest.type,
            title: newest.title,
            body: newest.body,
            data: newest.data,
          });
          setTimeout(() => {
            if (active) setToast(null);
          }, 5500);
        }
      } catch {
        // ignore transient polling errors
      }
    };

    checkNotifications();
    const interval = setInterval(checkNotifications, 40000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [user]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) {
      playNotificationSound();
    }
  };

  const handleLogout = () => {
    setMenuOpen(false);
    clearAuthSession();
    router.push('/login');
  };

  const userInitial = (user?.fullName?.[0] ?? 'U').toUpperCase();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row overflow-x-hidden bg-white">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#6C5CE7]/10 px-5 py-6 justify-between z-30">
        <div>
          <Link href="/home" className="flex items-center gap-3 px-2 mb-8">
            <UniLinkLogo size={40} />
            <div>
              <span className="text-xl font-extrabold tracking-tight text-[#171525]">
                Uni<span className="text-[#6C5CE7]">Connect</span>
              </span>
              <p className="text-[11px] font-medium text-[#65607C] -mt-0.5">Meet • Learn • Belong</p>
            </div>
          </Link>

          <nav className="space-y-1.5">
            {desktopNav.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all',
                    active
                      ? 'bg-[#13111C] text-white shadow-sm'
                      : 'text-[#65607C] hover:bg-[#ECE8FF]/70 hover:text-[#171525]',
                  )}
                >
                  <Icon className={cn('w-5 h-5', active ? 'text-[#C4B5FD]' : '')} />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {(user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
              <Link
                href="/admin"
                className={cn(
                  'flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all mt-4 border border-[#6C5CE7]/20',
                  pathname.startsWith('/admin')
                    ? 'bg-[#6C5CE7] text-white'
                    : 'text-[#6C5CE7] hover:bg-[#ECE8FF]',
                )}
              >
                <Shield className="w-5 h-5" />
                <span>Admin Dashboard</span>
              </Link>
            )}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#6C5CE7]/10">
          {user && (
            <div className="flex items-center justify-between gap-2 px-2 py-2">
              <Link href="/profile" className="flex items-center gap-3 min-w-0">
                {user.profile?.avatarUrl ? (
                  <img
                    src={user.profile.avatarUrl}
                    alt={user.fullName}
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-[#6C5CE7]/30"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#ECE8FF] text-[#6C5CE7] font-extrabold text-sm flex items-center justify-center shrink-0">
                    {userInitial}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#171525] truncate">{user.fullName}</p>
                  <p className="text-xs text-[#65607C] truncate">
                    {user.profile?.academicLevel?.levelNumber ?? 100}L ·{' '}
                    {user.profile?.department?.code ?? 'UNIOSUN'}
                  </p>
                </div>
              </Link>
              <button
                onClick={handleLogout}
                title="Log out"
                className="p-2 rounded-xl text-[#65607C] hover:bg-rose-50 hover:text-rose-600 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-68 flex flex-col min-h-screen min-w-0">
        {/* Clean Minimal Top Bar: Left Back/Logo | Center Location Pill | Right Profile Avatar Dropdown */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 py-3.5 bg-white/95 border-b border-[#6C5CE7]/10 backdrop-blur-md">
          <div className="flex items-center shrink-0">
            {pathname !== '/home' ? (
              <button
                type="button"
                onClick={() => router.back()}
                aria-label="Go back"
                className="w-10 h-10 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/15 flex items-center justify-center text-[#171525] hover:bg-[#ECE8FF] hover:text-[#6C5CE7] transition"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : (
              <Link href="/home" className="lg:hidden flex items-center">
                <UniLinkLogo size={36} />
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('unilink-request-location'))}
            title="Tap to refresh your live location"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white shadow-sm border border-[#6C5CE7]/15 text-xs sm:text-sm font-semibold text-[#171525] hover:border-[#6C5CE7] transition max-w-[200px] sm:max-w-xs min-w-0"
          >
            <MapPin className="w-4 h-4 text-[#6C5CE7] shrink-0" />
            <span className="truncate">{locationLabel}</span>
          </button>

          {/* Profile Avatar + Dropdown Menu */}
          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Open account menu"
              className="relative flex items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
            >
              {user?.profile?.avatarUrl ? (
                <img
                  src={user.profile.avatarUrl}
                  alt={user.fullName}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-[#ECE8FF]"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#6C5CE7] text-white font-extrabold text-sm flex items-center justify-center ring-2 ring-[#ECE8FF]">
                  {userInitial}
                </div>
              )}
              {unreadCount > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#6C5CE7] text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : (
                <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" />
              )}
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2.5 w-60 rounded-3xl bg-white border border-[#6C5CE7]/20 shadow-2xl py-2 z-50">
                {user && (
                  <div className="px-4 py-3 border-b border-[#F2EFFC]">
                    <p className="text-sm font-extrabold text-[#171525] truncate">{user.fullName}</p>
                    <p className="text-xs text-[#65607C] truncate">
                      {user.profile?.academicLevel?.levelNumber ?? 100}L ·{' '}
                      {user.profile?.department?.name ?? 'UNIOSUN'}
                    </p>
                  </div>
                )}

                <div className="py-1">
                  <Link
                    href="/profile"
                    className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-[#171525] hover:bg-[#F6F4FF]"
                  >
                    <User className="w-4 h-4 text-[#6C5CE7]" /> My Profile
                  </Link>
                  <Link
                    href="/notifications"
                    className="flex items-center justify-between px-4 py-2.5 text-xs font-bold text-[#171525] hover:bg-[#F6F4FF]"
                  >
                    <span className="flex items-center gap-3">
                      <Bell className="w-4 h-4 text-[#6C5CE7]" /> Notifications
                    </span>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#6C5CE7] text-white text-[10px] font-extrabold">
                        {unreadCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/matches"
                    className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-[#171525] hover:bg-[#F6F4FF]"
                  >
                    <Heart className="w-4 h-4 text-[#6C5CE7]" /> My Matches
                  </Link>
                  <Link
                    href="/communities"
                    className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-[#171525] hover:bg-[#F6F4FF]"
                  >
                    <Users className="w-4 h-4 text-[#6C5CE7]" /> Communities &amp; Study Groups
                  </Link>
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-bold text-[#171525] hover:bg-[#F6F4FF]"
                  >
                    <span className="flex items-center gap-3">
                      {muted ? (
                        <VolumeX className="w-4 h-4 text-[#65607C]" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-[#6C5CE7]" />
                      )}
                      Sound Effects
                    </span>
                    <span className="text-[11px] font-extrabold text-[#6C5CE7]">
                      {muted ? 'Off' : 'On'}
                    </span>
                  </button>
                  {appLockConfig?.enabled && user && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        lockAppNow(user.id);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-[#171525] hover:bg-[#F6F4FF]"
                    >
                      <Lock className="w-4 h-4 text-[#6C5CE7]" /> Lock App Now
                    </button>
                  )}
                  {(user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
                    <Link
                      href="/admin"
                      className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-[#6C5CE7] hover:bg-[#F6F4FF]"
                    >
                      <Shield className="w-4 h-4" /> Admin Dashboard
                    </Link>
                  )}
                </div>

                <div className="border-t border-[#F2EFFC] pt-1">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="w-4 h-4" /> Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 pb-28 lg:pb-10 pt-3 max-w-6xl w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Live Clickable In-App Notification Toast */}
      {toast && (
        <div
          onClick={() => {
            const target = toast.data?.conversationId
              ? `/messages?conversationId=${toast.data.conversationId}`
              : toast.data?.requesterId
                ? `/students/${toast.data.requesterId}`
                : '/notifications';
            apiRequest(`/notifications/${toast.id}/read`, { method: 'PATCH' }).catch(() => {});
            setToast(null);
            router.push(target);
          }}
          className="fixed top-20 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-[#6C5CE7]/25 shadow-xl p-4 flex items-start gap-3 cursor-pointer hover:border-[#6C5CE7] transition"
        >
          <div className="w-9 h-9 rounded-full bg-[#ECE8FF] text-[#6C5CE7] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-[#171525] truncate">{toast.title}</p>
            <p className="text-xs text-[#65607C] mt-0.5 line-clamp-2">{toast.body}</p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setToast(null);
            }}
            className="text-[#65607C] hover:text-[#171525]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Global Incoming Call Overlay (works from ANY page!) */}
      {incomingCall && (
        <VideoCallModal
          session={incomingCall}
          onClose={() => setIncomingCall(null)}
        />
      )}

      {/* WhatsApp-style App Lock Overlay */}
      {isAppLocked && user && appLockConfig && (
        <AppLockScreen
          userId={user.id}
          userName={user.fullName}
          config={appLockConfig}
          onUnlock={() => setIsAppLocked(false)}
          onSignOut={() => {
            setIsAppLocked(false);
            handleLogout();
          }}
        />
      )}

      {/* Floating Dark Pill Bottom Nav (hidden inside active mobile chat thread) */}
      {!hideBottomNav && (
        <nav className="lg:hidden fixed bottom-4 inset-x-4 z-40 max-w-md mx-auto">
          <div className="bg-[#13111C] rounded-full p-2 shadow-2xl shadow-[#13111C]/30 flex items-center justify-between">
            {mobilePillNav.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center justify-center w-12 h-12 rounded-full transition-all',
                    active
                      ? 'bg-white text-[#13111C] shadow-md scale-105'
                      : 'text-white/75 hover:text-white',
                  )}
                  aria-label={item.label}
                >
                  <Icon className="w-5 h-5" />
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
