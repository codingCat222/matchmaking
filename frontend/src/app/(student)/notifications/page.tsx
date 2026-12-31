'use client';

import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);

  useEffect(() => {
    apiRequest<NotificationItem[]>('/notifications')
      .then((res) => setItems(res ?? []))
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171525]">Notifications</h1>
      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="bg-white/95 rounded-[28px] p-10 text-center space-y-2">
            <Bell className="w-8 h-8 text-[#6C5CE7] mx-auto" />
            <p className="font-bold text-[#171525]">You&apos;re all caught up</p>
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className="bg-white/95 rounded-2xl p-4 shadow-sm border border-white flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-sm font-extrabold text-[#171525]">{n.title}</p>
                <p className="text-xs text-[#65607C] mt-0.5">{n.body}</p>
              </div>
              {!n.isRead && <span className="w-2.5 h-2.5 rounded-full bg-[#6C5CE7] mt-1.5" />}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
