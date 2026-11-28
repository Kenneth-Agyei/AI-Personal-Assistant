'use client';

import { ArrowRight, Brain, Calendar, CheckCircle2, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface TaskItem {
  id: string;
  title: string;
  priority: string;
  status: string;
}

interface EventItem {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
}

interface ReminderItem {
  id: string;
  title: string;
  reminderTime: number;
  completed: boolean;
}

interface ApprovalItem {
  id: string;
  toolName: string;
  argsSummary: string;
  status: string;
  expiresAt: number;
}

interface DailyBriefing {
  generatedAt: number;
  workload: {
    pendingTasks: number;
    overdueTasks: number;
    highPriorityTasks: number;
    upcomingEvents48h: number;
    openReminders: number;
    activeMissions: number;
    dueFlashcards: number;
    unpaidBills: number;
  };
  suggestions: string[];
}

export default function CommandCenterPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [memoryCount, setMemoryCount] = useState(0);
  const [briefing, setBriefing] = useState<DailyBriefing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async () => {
    const [tRes, eRes, rRes, aRes, mRes, bRes] = await Promise.all([
      fetch('/api/productivity/tasks?status=pending', { cache: 'no-store' }),
      fetch('/api/calendar/events', { cache: 'no-store' }),
      fetch('/api/calendar/reminders?completed=false', { cache: 'no-store' }),
      fetch('/api/approvals', { cache: 'no-store' }),
      fetch('/api/memory?limit=100', { cache: 'no-store' }),
      fetch('/api/briefing', { cache: 'no-store' }),
    ]);

    if (!tRes.ok || !eRes.ok || !rRes.ok || !aRes.ok || !mRes.ok) {
      throw new Error('Failed to load dashboard overview');
    }

    const [tData, eData, rData, aData, mData, bData] = await Promise.all([
      tRes.json(),
      eRes.json(),
      rRes.json(),
      aRes.json(),
      mRes.json(),
      bRes.ok ? bRes.json() : Promise.resolve({ briefing: null }),
    ]);

    const now = Date.now();
    setTasks((tData.tasks ?? []).slice(0, 5));
    setEvents((eData.events ?? []).slice(0, 5));
    setReminders((rData.reminders ?? []).slice(0, 5));
    setApprovals(
      (aData.approvals ?? []).filter(
        (a: ApprovalItem) => a.status === 'pending' && a.expiresAt > now,
      ),
    );
    setMemoryCount((mData.memories ?? []).length);
    setBriefing(bData.briefing ?? null);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchDashboardData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [fetchDashboardData]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const [tRes, eRes, rRes, aRes, mRes, bRes] = await Promise.all([
          fetch('/api/productivity/tasks?status=pending', { cache: 'no-store' }),
          fetch('/api/calendar/events', { cache: 'no-store' }),
          fetch('/api/calendar/reminders?completed=false', { cache: 'no-store' }),
          fetch('/api/approvals', { cache: 'no-store' }),
          fetch('/api/memory?limit=100', { cache: 'no-store' }),
          fetch('/api/briefing', { cache: 'no-store' }),
        ]);
        if (!tRes.ok || !eRes.ok || !rRes.ok || !aRes.ok || !mRes.ok) {
          throw new Error('Failed to load dashboard overview');
        }
        const [tData, eData, rData, aData, mData, bData] = await Promise.all([
          tRes.json(),
          eRes.json(),
          rRes.json(),
          aRes.json(),
          mRes.json(),
          bRes.ok ? bRes.json() : Promise.resolve({ briefing: null }),
        ]);
        if (!active) return;
        const now = Date.now();
        setTasks((tData.tasks ?? []).slice(0, 5));
        setEvents((eData.events ?? []).slice(0, 5));
        setReminders((rData.reminders ?? []).slice(0, 5));
        setApprovals(
          (aData.approvals ?? []).filter(
            (a: ApprovalItem) => a.status === 'pending' && a.expiresAt > now,
          ),
        );
        setMemoryCount((mData.memories ?? []).length);
        setBriefing(bData.briefing ?? null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AppShell
      title="Command Center"
      subtitle="Today's priorities, schedule, pending approvals, and personal context"
    >
      <div className="space-y-6">
        {error ? (
          <Alert tone="danger">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="secondary" onClick={loadDashboard}>
                Retry
              </Button>
            </div>
          </Alert>
        ) : null}

        {approvals.length > 0 ? (
          <Alert tone="warning">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>
                  {approvals.length} Tier-2 action{approvals.length > 1 ? 's' : ''} awaiting your
                  explicit confirmation.
                </span>
              </div>
              <Link
                href="/approvals"
                className="font-semibold text-amber-900 underline hover:no-underline"
              >
                Review approvals
              </Link>
            </div>
          </Alert>
        ) : null}

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <Card>
            <p className="text-xs font-medium text-slate-500">Pending Tasks</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{loading ? '—' : tasks.length}</p>
          </Card>
          <Card>
            <p className="text-xs font-medium text-slate-500">Upcoming Events</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {loading ? '—' : events.length}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium text-slate-500">Active Reminders</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {loading ? '—' : reminders.length}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium text-slate-500">Saved Memories</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{loading ? '—' : memoryCount}</p>
          </Card>
        </div>

        {/* Proactive Daily Briefing */}
        {briefing ? (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">Proactive Daily Briefing</h2>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge tone={briefing.workload.overdueTasks > 0 ? 'danger' : 'neutral'}>
                  {briefing.workload.overdueTasks} overdue
                </Badge>
                <Badge tone="primary">{briefing.workload.activeMissions} active missions</Badge>
                <Badge tone="neutral">{briefing.workload.dueFlashcards} cards due</Badge>
                <Badge tone={briefing.workload.unpaidBills > 0 ? 'warning' : 'neutral'}>
                  {briefing.workload.unpaidBills} unpaid bills
                </Badge>
              </div>
            </div>
            {briefing.suggestions.length > 0 ? (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-700">
                {briefing.suggestions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Workload looks clear across tasks, bills, birthdays, and flashcards.
              </p>
            )}
          </Card>
        ) : null}

        {/* Quick Actions */}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Quick Actions</h2>
              <p className="text-xs text-slate-500">Jump straight into your primary workflows</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/assistant"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Open AI Assistant <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/tasks"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                Manage Tasks
              </Link>
              <Link
                href="/calendar"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                Schedule Event
              </Link>
              <Link
                href="/memory"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Brain className="h-3.5 w-3.5" /> Browse Memory
              </Link>
            </div>
          </div>
        </Card>

        {/* Two-column Workspace Overview */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                Priority Tasks
              </h2>
              <Link href="/tasks" className="text-xs font-medium text-indigo-600 hover:underline">
                View all
              </Link>
            </div>
            {loading ? (
              <p className="text-sm text-slate-500">Loading tasks...</p>
            ) : tasks.length === 0 ? (
              <EmptyState
                title="No pending tasks"
                description="Create a task in Productivity or ask Kenny AI to propose one."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <li key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="truncate font-medium text-slate-800">{t.title}</span>
                    <Badge
                      tone={
                        t.priority === 'urgent' || t.priority === 'high' ? 'warning' : 'neutral'
                      }
                    >
                      {t.priority}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Calendar className="h-4 w-4 text-indigo-600" />
                Schedule & Reminders
              </h2>
              <Link
                href="/calendar"
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                Open calendar
              </Link>
            </div>
            {loading ? (
              <p className="text-sm text-slate-500">Loading schedule...</p>
            ) : events.length === 0 && reminders.length === 0 ? (
              <EmptyState
                title="Schedule is clear"
                description="Add an event or reminder to track deadlines and conflicts."
              />
            ) : (
              <div className="space-y-3">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
                  >
                    <span className="truncate font-medium text-slate-800">{ev.title}</span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {new Date(ev.startTime).toLocaleString()}
                    </span>
                  </div>
                ))}
                {reminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="flex items-center justify-between rounded-lg border border-indigo-100 bg-indigo-50/50 px-3 py-2 text-sm"
                  >
                    <span className="truncate text-slate-800">Reminder: {rem.title}</span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {new Date(rem.reminderTime).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
