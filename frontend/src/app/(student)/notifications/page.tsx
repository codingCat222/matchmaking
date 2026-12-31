'use client';

import { Bell, CheckCheck, ChevronRight, Heart, MessageCircle, UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { cn } from '@/lib/utils';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  data?: {
    conversationId?: string;
    requesterId?: string;
    matchId?: string;
    postId?: string;
  } | null;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<NotificationItem[]>('/notifications')
      .then((res) => setItems(res ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleOpenNotification = async (n: NotificationItem) => {
    if (!n.isRead) {
      setItems((prev) => prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item)));
      apiRequest(`/notifications/${n.id}/read`, { method: 'PATCH' }).catch(() => {});
    }

    if (n.data?.conversationId) {
      router.push(`/messages?conversationId=${n.data.conversationId}`);
    } else if (n.type === 'NEW_MESSAGE') {
      router.push('/messages');
    } else if (n.type === 'NEW_MATCH') {
      router.push('/matches');
    } else if (n.data?.requesterId) {
      router.push(`/students/${n.data.requesterId}`);
    } else if (n.type === 'CONNECTION_REQUEST' || n.type === 'CONNECTION_ACCEPTED') {
      router.push('/discover');
    } else {
      router.push('/home');
    }
  };

  const markAllRead = async () => {
    const unread = items.filter((i) => !i.isRead);
    setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
    await Promise.all(
      unread.map((u) => apiRequest(`/notifications/${u.id}/read`, { method: 'PATCH' }).catch(() => {})),
    );
  };

  const getIcon = (type: string) => {
    if (type === 'NEW_MATCH') return Heart;
    if (type === 'NEW_MESSAGE' || type === 'NEW_COMMENT') return MessageCircle;
    if (type === 'CONNECTION_REQUEST' || type === 'CONNECTION_ACCEPTED') return UserPlus;
    return Bell;
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171525]">Notifications</h1>
        {items.some((i) => !i.isRead) && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F6F4FF] text-[#6C5CE7] text-xs font-bold hover:bg-[#ECE8FF]"
          >
            <CheckCheck className="w-3.5 h-3.5" /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-[#F6F4FF] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-[#6C5CE7]/15 p-10 text-center space-y-2">
          <Bell className="w-8 h-8 text-[#6C5CE7] mx-auto" />
          <p className="font-bold text-[#171525]">You&apos;re all caught up</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const Icon = getIcon(n.type);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => handleOpenNotification(n)}
                className={cn(
                  'w-full text-left rounded-2xl p-4 border flex items-center gap-3.5 transition',
                  n.isRead
                    ? 'bg-white border-[#6C5CE7]/10 hover:border-[#6C5CE7]/30'
                    : 'bg-[#F6F4FF] border-[#6C5CE7]/30 hover:bg-[#ECE8FF]',
                )}
              >
                <div className="w-10 h-10 rounded-full bg-[#ECE8FF] text-[#6C5CE7] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-[#171525] truncate">{n.title}</p>
                  <p className="text-xs text-[#65607C] mt-0.5 line-clamp-2">{n.body}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!n.isRead && <span className="w-2.5 h-2.5 rounded-full bg-[#6C5CE7]" />}
                  <ChevronRight className="w-4 h-4 text-[#65607C]" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
