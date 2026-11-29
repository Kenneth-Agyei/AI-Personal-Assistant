'use client';

import { Bot, Play } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface AgentContract {
  key: string;
  name: string;
  role: string;
  capabilities: string[];
  allowedReadTools: string[];
  requiresConfirmationForWrites: boolean;
}

interface AgentRun {
  id: string;
  agentKey: string;
  goal: string;
  status: string;
  outputSummary: string;
  createdAt: number;
}

export default function AgentsPage() {
  const [agents, setAgents] = useState<AgentContract[]>([]);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [agentKey, setAgentKey] = useState('productivity');
  const [goal, setGoal] = useState('');

  async function refresh() {
    const res = await fetch('/api/agents', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load specialist agents');
    const data = await res.json();
    setAgents(data.agents ?? []);
    setRuns(data.runs ?? []);
  }

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch('/api/agents', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load specialist agents');
        const data = await res.json();
        if (!active) return;
        setAgents(data.agents ?? []);
        setRuns(data.runs ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load agents');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function runAgent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentKey, goal }),
    });
    if (!res.ok) {
      setError('Failed to execute specialist agent');
      return;
    }
    setGoal('');
    await refresh();
  }

  return (
    <AppShell
      title="Specialized Agents"
      subtitle="Bounded, auditable specialist agents with least-privilege domain scopes"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}

        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Bot className="h-4 w-4 text-indigo-600" /> Dispatch Specialist Agent Briefing
          </h2>
          <form onSubmit={runAgent} className="flex flex-wrap gap-3">
            <select
              id="agent-selector"
              name="agentKey"
              aria-label="Specialist agent"
              value={agentKey}
              onChange={(e) => setAgentKey(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {agents.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.name}
                </option>
              ))}
            </select>
            <input
              id="agent-goal"
              name="goal"
              aria-label="Goal or query for specialist briefing"
              required
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Goal or query for specialist briefing..."
              className="min-w-[240px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <Button type="submit">
              <Play className="h-4 w-4" /> Run Briefing
            </Button>
          </form>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {agents.map((a) => (
            <Card key={a.key}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{a.name}</h3>
                <Badge tone="primary">{a.key}</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-600">{a.role}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {a.capabilities.map((c) => (
                  <Badge key={c} tone="neutral">
                    {c}
                  </Badge>
                ))}
              </div>
            </Card>
          ))}
        </div>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Recent Specialist Runs ({loading ? '—' : runs.length})
          </h2>
          {runs.length === 0 ? (
            <EmptyState
              title="No specialist runs yet"
              description="Dispatch an agent above to generate an audited domain summary."
            />
          ) : (
            <ul className="space-y-2">
              {runs.map((r) => (
                <li key={r.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="primary">{r.agentKey}</Badge>
                    <Badge tone="success">{r.status}</Badge>
                  </div>
                  <p className="mt-1 font-medium text-slate-900">{r.goal}</p>
                  <p className="mt-1 text-xs text-slate-600">{r.outputSummary}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
