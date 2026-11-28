'use client';

import { Bell, Check, Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  priority: 'critical' | 'important' | 'normal' | 'low';
  readAt: number | null;
  createdAt: number;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const res = await fetch('/api/notifications', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { notifications: NotificationRow[] };
      setItems(data.notifications ?? []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch('/api/notifications', { cache: 'no-store' });
        if (res.ok && active) {
          const data = (await res.json()) as { notifications: NotificationRow[] };
          setItems(data.notifications ?? []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function markRead(id: string) {
    await fetch(`/api/notifications/${id}`, { method: 'PATCH' });
    reload();
  }

  async function markAllRead() {
    await fetch('/api/notifications', { method: 'PATCH' });
    reload();
  }

  async function remove(id: string) {
    await fetch(`/api/notifications/${id}`, { method: 'DELETE' });
    reload();
  }

  return (
    <AppShell title="Notifications" subtitle="In-app alerts, reminders, and system status updates">
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Bell className="h-4 w-4 text-indigo-600" />
            Notification Center
          </h2>
          {items.some((i) => !i.readAt) ? (
            <Button size="sm" variant="secondary" onClick={markAllRead}>
              Mark all read
            </Button>
          ) : null}
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Loading notifications...</p>
        ) : items.length === 0 ? (
          <EmptyState title="All caught up" description="No notifications right now." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((n) => (
              <li
                key={n.id}
                className={`flex items-start justify-between gap-3 py-3 text-sm ${
                  n.readAt ? 'opacity-65' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900">{n.title}</span>
                    <Badge
                      tone={
                        n.priority === 'critical'
                          ? 'danger'
                          : n.priority === 'important'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {n.priority}
                    </Badge>
                    {!n.readAt ? <Badge tone="primary">unread</Badge> : null}
                  </div>
                  <p className="text-slate-600">{n.body}</p>
                  <p className="text-xs text-slate-400">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-1">
                  {!n.readAt ? (
                    <Button size="sm" variant="ghost" onClick={() => markRead(n.id)}>
                      <Check className="h-4 w-4" />
                    </Button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={`Delete ${n.title}`}
                    onClick={() => remove(n.id)}
                    className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AppShell>
  );
}
