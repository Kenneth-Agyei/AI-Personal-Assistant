'use client';

import { Play, ShieldAlert, Trash2, Workflow } from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface ToolOption {
  name: string;
  description: string;
  riskTier: string;
}

interface AutomationRun {
  id: string;
  mode: string;
  status: string;
  summary: string;
  approvalId: string | null;
  createdAt: number;
}

interface AutomationRule {
  id: string;
  name: string;
  triggerType: string;
  conditionSummary: string;
  actionTool: string;
  enabled: boolean;
  recentRuns: AutomationRun[];
}

export default function AutomationsPage() {
  const [automations, setAutomations] = useState<AutomationRule[]>([]);
  const [tools, setTools] = useState<ToolOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runFeedback, setRunFeedback] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [triggerType, setTriggerType] = useState('manual');
  const [conditionSummary, setConditionSummary] = useState('');
  const [actionTool, setActionTool] = useState('tasks_list');
  const [actionArgsText, setActionArgsText] = useState('{}');

  async function refresh() {
    const res = await fetch('/api/automations', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load automations');
    const data = await res.json();
    setAutomations(data.automations ?? []);
    setTools(data.availableTools ?? []);
  }

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch('/api/automations', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load automations');
        const data = await res.json();
        if (!active) return;
        setAutomations(data.automations ?? []);
        setTools(data.availableTools ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load automations');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function createRule(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    let parsedArgs: Record<string, unknown> = {};
    try {
      parsedArgs = JSON.parse(actionArgsText);
    } catch {
      setError('Action arguments must be valid JSON');
      return;
    }
    const res = await fetch('/api/automations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        triggerType,
        conditionSummary,
        actionTool,
        actionArgs: parsedArgs,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? 'Failed to create automation');
      return;
    }
    setName('');
    setConditionSummary('');
    setActionArgsText('{}');
    await refresh();
  }

  async function runRule(id: string, mode: 'dry_run' | 'live') {
    setError(null);
    setRunFeedback(null);
    const res = await fetch(`/api/automations/${id}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? 'Automation execution failed');
      return;
    }
    setRunFeedback(data.run?.summary ?? 'Automation finished');
    await refresh();
  }

  async function deleteRule(id: string) {
    await fetch(`/api/automations/${id}`, { method: 'DELETE' });
    await refresh();
  }

  async function runScheduledTick() {
    setError(null);
    setRunFeedback(null);
    const res = await fetch('/api/automations/tick', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? 'Scheduled tick failed');
      return;
    }
    setRunFeedback(
      `Evaluated ${data.evaluated ?? 0} scheduled/trigger rule(s), triggered ${data.triggered ?? 0}, created ${data.notificationsCreated ?? 0} proactive notification(s).`,
    );
    await refresh();
  }

  return (
    <AppShell
      title="Automation Engine"
      subtitle="Trigger → Condition → Tool Gateway (Dry-Run Simulation or Tier-2 Approval) → Audit"
    >
      <div className="space-y-6">
        <div className="flex justify-end">
          <Button size="sm" variant="secondary" onClick={runScheduledTick}>
            Run Proactive &amp; Schedule Tick
          </Button>
        </div>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {runFeedback ? (
          <Alert tone="info">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{runFeedback}</span>
              <Link href="/approvals" className="font-semibold underline">
                Open Approvals Queue
              </Link>
            </div>
          </Alert>
        ) : null}

        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Workflow className="h-4 w-4 text-indigo-600" /> Create Automation Rule
          </h2>
          <form onSubmit={createRule} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                id="automation-name"
                name="name"
                aria-label="Rule name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Rule name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                id="automation-trigger"
                name="triggerType"
                aria-label="Trigger type"
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="manual">Manual trigger</option>
                <option value="schedule">Schedule</option>
                <option value="task_overdue">Task overdue</option>
                <option value="birthday">Upcoming birthday</option>
                <option value="calendar_conflict">Calendar conflict</option>
              </select>
            </div>
            <input
              id="automation-condition"
              name="conditionSummary"
              aria-label="Trigger condition summary"
              required
              value={conditionSummary}
              onChange={(e) => setConditionSummary(e.target.value)}
              placeholder="Trigger condition summary"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                id="automation-tool"
                name="actionTool"
                aria-label="Action tool"
                value={actionTool}
                onChange={(e) => setActionTool(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {tools.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} ({t.riskTier})
                  </option>
                ))}
              </select>
              <input
                id="automation-args"
                name="actionArgsJson"
                aria-label="Action JSON arguments"
                value={actionArgsText}
                onChange={(e) => setActionArgsText(e.target.value)}
                placeholder='{"query":"weekly"}'
                className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <Button type="submit">Save Automation</Button>
          </form>
        </Card>

        {loading ? (
          <Card>
            <p className="text-sm text-slate-500">Loading automations...</p>
          </Card>
        ) : automations.length === 0 ? (
          <EmptyState
            title="No automations configured"
            description="Create a rule above and test it safely with Dry-Run before running live."
          />
        ) : (
          <div className="space-y-4">
            {automations.map((a) => (
              <Card key={a.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">{a.name}</h3>
                      <Badge tone="neutral">{a.triggerType}</Badge>
                      <Badge tone="primary">{a.actionTool}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{a.conditionSummary}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => runRule(a.id, 'dry_run')}>
                      Dry-Run
                    </Button>
                    <Button size="sm" onClick={() => runRule(a.id, 'live')}>
                      <Play className="h-3.5 w-3.5" /> Run Live
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteRule(a.id)}>
                      <Trash2 className="h-4 w-4 text-slate-500" />
                    </Button>
                  </div>
                </div>

                {a.recentRuns.length > 0 ? (
                  <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs">
                    {a.recentRuns.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-700">{r.summary}</span>
                        <div className="flex items-center gap-2">
                          <Badge
                            tone={
                              r.status === 'executed' || r.status === 'simulated'
                                ? 'success'
                                : r.status === 'approval_required'
                                  ? 'warning'
                                  : 'danger'
                            }
                          >
                            {r.mode} · {r.status}
                          </Badge>
                          {r.approvalId ? (
                            <Link
                              href="/approvals"
                              className="inline-flex items-center gap-1 text-amber-800 underline"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" /> Approve
                            </Link>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
