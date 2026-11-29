'use client';

import { CheckCircle2, Plus, Target, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface Milestone {
  id: string;
  missionId: string;
  title: string;
  status: 'pending' | 'in_progress' | 'completed';
}

interface Mission {
  id: string;
  title: string;
  outcome: string;
  status: string;
  progress: number;
  milestones: Milestone[];
}

export default function MissionsPage() {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [outcome, setOutcome] = useState('');
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  async function refresh() {
    const res = await fetch('/api/missions', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load missions');
    const data = await res.json();
    setMissions(data.missions ?? []);
  }

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch('/api/missions', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load missions');
        const data = await res.json();
        if (active) setMissions(data.missions ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load missions');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function createMission(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/missions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, outcome }),
    });
    if (!res.ok) {
      setError('Failed to create mission');
      return;
    }
    setTitle('');
    setOutcome('');
    await refresh();
  }

  async function addMilestone(missionId: string) {
    const text = (milestoneInputs[missionId] ?? '').trim();
    if (!text) return;
    await fetch(`/api/missions/${missionId}/milestones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: text }),
    });
    setMilestoneInputs((prev) => ({ ...prev, [missionId]: '' }));
    await refresh();
  }

  async function setMilestoneStatus(
    missionId: string,
    milestoneId: string,
    status: 'pending' | 'in_progress' | 'completed',
  ) {
    await fetch(`/api/missions/${missionId}/milestones`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ milestoneId, status }),
    });
    await refresh();
  }

  async function deleteMission(id: string) {
    await fetch(`/api/missions/${id}`, { method: 'DELETE' });
    await refresh();
  }

  return (
    <AppShell
      title="Missions & Milestones"
      subtitle="Convert high-level outcomes into tracked milestones with automatic progress updates"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}

        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Target className="h-4 w-4 text-indigo-600" /> New Outcome Mission
          </h2>
          <form onSubmit={createMission} className="space-y-3">
            <input
              id="mission-title"
              name="title"
              aria-label="Mission title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mission title (e.g. Ship Personal OS v1)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              id="mission-outcome"
              name="outcome"
              aria-label="Desired outcome and verification criteria"
              required
              rows={2}
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              placeholder="Desired outcome & verification criteria..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <Button type="submit">
              <Plus className="h-4 w-4" /> Create Mission
            </Button>
          </form>
        </Card>

        {loading ? (
          <Card>
            <p className="text-sm text-slate-500">Loading missions...</p>
          </Card>
        ) : missions.length === 0 ? (
          <EmptyState
            title="No missions yet"
            description="Create a mission above and break it down into verifiable milestones."
          />
        ) : (
          <div className="space-y-4">
            {missions.map((m) => (
              <Card key={m.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">{m.title}</h3>
                      <Badge tone={m.status === 'completed' ? 'success' : 'primary'}>
                        {Math.round(m.progress * 100)}%
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{m.outcome}</p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => deleteMission(m.id)}>
                    <Trash2 className="h-4 w-4 text-slate-500" />
                  </Button>
                </div>

                <div className="mt-4 space-y-2">
                  {m.milestones.map((ms) => (
                    <div
                      key={ms.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    >
                      <span
                        className={ms.status === 'completed' ? 'line-through text-slate-400' : ''}
                      >
                        {ms.title}
                      </span>
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          variant={ms.status === 'completed' ? 'primary' : 'secondary'}
                          onClick={() =>
                            setMilestoneStatus(
                              m.id,
                              ms.id,
                              ms.status === 'completed' ? 'pending' : 'completed',
                            )
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {ms.status === 'completed' ? 'Completed' : 'Mark Done'}
                        </Button>
                      </div>
                    </div>
                  ))}
                  <div className="flex gap-2 pt-2">
                    <input
                      id={`milestone-input-${m.id}`}
                      name={`milestone-${m.id}`}
                      aria-label={`Add milestone for ${m.title}`}
                      value={milestoneInputs[m.id] ?? ''}
                      onChange={(e) =>
                        setMilestoneInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                      }
                      placeholder="Add milestone..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <Button size="sm" variant="secondary" onClick={() => addMilestone(m.id)}>
                      Add Step
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
