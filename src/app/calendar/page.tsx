'use client';

import { Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface CalendarEvent {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
  location: string | null;
  status: string;
}

interface Reminder {
  id: string;
  title: string;
  reminderTime: number;
  completed: boolean;
}

export default function CalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [title, setTitle] = useState('');
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');
  const [location, setLocation] = useState('');
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);
  const [remTitle, setRemTitle] = useState('');
  const [remTime, setRemTime] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [googleConnectedEmail, setGoogleConnectedEmail] = useState<string | null>(null);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const fetchCalendar = useCallback(async () => {
    const [eRes, rRes, gRes] = await Promise.all([
      fetch('/api/calendar/events', { cache: 'no-store' }),
      fetch('/api/calendar/reminders', { cache: 'no-store' }),
      fetch('/api/integrations/google-calendar', { cache: 'no-store' }),
    ]);
    if (!eRes.ok || !rRes.ok) throw new Error('Failed to load calendar');
    const [eData, rData] = await Promise.all([eRes.json(), rRes.json()]);
    setEvents(eData.events ?? []);
    setReminders(rData.reminders ?? []);
    if (gRes.ok) {
      const gData = (await gRes.json()) as {
        configured: boolean;
        connection: { accountEmail: string | null } | null;
      };
      setGoogleConfigured(gData.configured);
      setGoogleConnected(Boolean(gData.connection));
      setGoogleConnectedEmail(gData.connection?.accountEmail ?? null);
    }
  }, []);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchCalendar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load calendar');
    } finally {
      setLoading(false);
    }
  }, [fetchCalendar]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const [eRes, rRes, gRes] = await Promise.all([
          fetch('/api/calendar/events', { cache: 'no-store' }),
          fetch('/api/calendar/reminders', { cache: 'no-store' }),
          fetch('/api/integrations/google-calendar', { cache: 'no-store' }),
        ]);
        if (!eRes.ok || !rRes.ok) throw new Error('Failed to load calendar');
        const [eData, rData] = await Promise.all([eRes.json(), rRes.json()]);
        if (!active) return;
        setEvents(eData.events ?? []);
        setReminders(rData.reminders ?? []);
        if (gRes.ok) {
          const gData = (await gRes.json()) as {
            configured: boolean;
            connection: { accountEmail: string | null } | null;
          };
          setGoogleConfigured(gData.configured);
          setGoogleConnected(Boolean(gData.connection));
          setGoogleConnectedEmail(gData.connection?.accountEmail ?? null);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load calendar');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function syncGoogle() {
    setError(null);
    setSyncMessage(null);
    const res = await fetch('/api/integrations/google-calendar/sync', { method: 'POST' });
    const data = (await res.json()) as { imported?: number; error?: string };
    if (!res.ok) {
      setError(data.error ?? 'Google Calendar sync failed');
      return;
    }
    setSyncMessage(`Imported ${data.imported ?? 0} event(s) from Google Calendar.`);
    loadCalendar();
  }

  async function disconnectGoogle() {
    await fetch('/api/integrations/google-calendar', { method: 'DELETE' });
    setGoogleConnected(false);
    setGoogleConnectedEmail(null);
  }

  async function checkConflicts() {
    setConflictWarning(null);
    if (!startLocal || !endLocal) return;
    const start = Date.parse(startLocal);
    const end = Date.parse(endLocal);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;

    const res = await fetch(`/api/calendar/events/conflict?start=${start}&end=${end}`);
    if (res.ok) {
      const data = (await res.json()) as { conflicts: CalendarEvent[] };
      if (data.conflicts.length > 0) {
        setConflictWarning(
          `Conflicts with ${data.conflicts.map((c) => `"${c.title}"`).join(', ')}`,
        );
      }
    }
  }

  async function addEvent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const startTime = Date.parse(startLocal);
    const endTime = Date.parse(endLocal);
    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) {
      setError('End time must be after start time.');
      return;
    }

    const res = await fetch('/api/calendar/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title.trim(),
        startTime,
        endTime,
        location: location.trim() || null,
      }),
    });
    if (!res.ok) {
      const d = (await res.json()) as { error?: string };
      setError(d.error ?? 'Failed to create event');
      return;
    }
    const data = (await res.json()) as { conflicts?: CalendarEvent[] };
    if (data.conflicts && data.conflicts.length > 0) {
      setConflictWarning(
        `Saved with ${data.conflicts.length} scheduling conflict(s): ${data.conflicts.map((c) => c.title).join(', ')}`,
      );
    } else {
      setConflictWarning(null);
    }
    setTitle('');
    setLocation('');
    loadCalendar();
  }

  async function deleteEvent(id: string) {
    const res = await fetch(`/api/calendar/events/${id}`, { method: 'DELETE' });
    if (res.ok) loadCalendar();
  }

  async function addReminder(e: React.FormEvent) {
    e.preventDefault();
    const reminderTime = Date.parse(remTime);
    if (!remTitle.trim() || !Number.isFinite(reminderTime)) return;
    const res = await fetch('/api/calendar/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: remTitle.trim(), reminderTime }),
    });
    if (res.ok) {
      setRemTitle('');
      setRemTime('');
      loadCalendar();
    }
  }

  async function toggleReminder(rem: Reminder) {
    const res = await fetch(`/api/calendar/reminders/${rem.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !rem.completed }),
    });
    if (res.ok) loadCalendar();
  }

  return (
    <AppShell
      title="Calendar & Reminders"
      subtitle="Local-first schedule, overlap conflict detection, and reminders"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {syncMessage ? <Alert tone="success">{syncMessage}</Alert> : null}
        {conflictWarning ? <Alert tone="warning">{conflictWarning}</Alert> : null}

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Google Calendar Integration</h2>
              <p className="text-xs text-slate-500">
                {googleConnected
                  ? `Connected${googleConnectedEmail ? ` (${googleConnectedEmail})` : ''} — tokens encrypted at rest with AES-256-GCM.`
                  : googleConfigured
                    ? 'OAuth credentials detected. Connect to sync upcoming events locally.'
                    : 'Set GOOGLE_CALENDAR_CLIENT_ID and GOOGLE_CALENDAR_CLIENT_SECRET in .env.local to enable.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {googleConnected ? (
                <>
                  <Button size="sm" onClick={syncGoogle}>
                    Sync Events
                  </Button>
                  <Button size="sm" variant="secondary" onClick={disconnectGoogle}>
                    Disconnect
                  </Button>
                </>
              ) : googleConfigured ? (
                <a
                  href="/api/integrations/google-calendar/connect"
                  className="inline-flex min-h-[36px] items-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Connect Google Calendar
                </a>
              ) : null}
            </div>
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Schedule Event</h2>
            <form onSubmit={addEvent} className="space-y-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Event title"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600">Start</label>
                  <input
                    type="datetime-local"
                    required
                    value={startLocal}
                    onChange={(e) => setStartLocal(e.target.value)}
                    onBlur={checkConflicts}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">End</label>
                  <input
                    type="datetime-local"
                    required
                    value={endLocal}
                    onChange={(e) => setEndLocal(e.target.value)}
                    onBlur={checkConflicts}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Location (optional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex gap-2">
                <Button type="submit">Add Event</Button>
                <Button type="button" variant="secondary" onClick={checkConflicts}>
                  Check Conflicts
                </Button>
              </div>
            </form>

            <div className="mt-6">
              <h3 className="mb-2 text-sm font-semibold text-slate-800">Upcoming Events</h3>
              {loading ? (
                <p className="text-sm text-slate-500">Loading events...</p>
              ) : events.length === 0 ? (
                <EmptyState title="No events scheduled" description="Create an event above." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {events.map((ev) => (
                    <li key={ev.id} className="flex items-start justify-between gap-2 py-3 text-sm">
                      <div>
                        <p className="font-medium text-slate-900">{ev.title}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(ev.startTime).toLocaleString()} —{' '}
                          {new Date(ev.endTime).toLocaleTimeString()}
                        </p>
                        {ev.location ? (
                          <p className="text-xs text-slate-500">{ev.location}</p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${ev.title}`}
                        onClick={() => deleteEvent(ev.id)}
                        className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Reminders</h2>
            <form onSubmit={addReminder} className="mb-4 space-y-3">
              <input
                type="text"
                required
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="Remind me to..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="datetime-local"
                  required
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <Button type="submit" variant="secondary">
                  Add Reminder
                </Button>
              </div>
            </form>

            {reminders.length === 0 ? (
              <EmptyState title="No reminders" description="Add time-based reminders above." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {reminders.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <label className="flex cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={r.completed}
                        onChange={() => toggleReminder(r)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <span
                        className={r.completed ? 'text-slate-400 line-through' : 'text-slate-800'}
                      >
                        {r.title}
                      </span>
                    </label>
                    <Badge tone={r.completed ? 'success' : 'info'}>
                      {new Date(r.reminderTime).toLocaleDateString()}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
