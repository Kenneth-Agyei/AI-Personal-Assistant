'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface ApprovalItem {
  id: string;
  toolName: string;
  argsCanonicalSha256: string;
  argsSummary: string;
  policyReason: string;
  status: 'pending' | 'approved' | 'rejected' | 'consumed' | 'expired';
  expiresAt: number;
  createdAt: number;
}

interface AuditItem {
  id: string;
  action: string;
  resourceType: string;
  status: 'allowed' | 'denied' | 'pending' | 'executed' | 'failed';
  metadataJson: string;
  createdAt: number;
}

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [events, setEvents] = useState<AuditItem[]>([]);
  const [snapshotTime, setSnapshotTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const [aRes, eRes] = await Promise.all([
      fetch('/api/approvals', { cache: 'no-store' }),
      fetch('/api/audit?limit=40', { cache: 'no-store' }),
    ]);
    if (!aRes.ok || !eRes.ok) throw new Error('Failed to load approvals and audit log');
    const [aData, eData] = await Promise.all([aRes.json(), eRes.json()]);
    setApprovals(aData.approvals ?? []);
    setEvents(eData.events ?? []);
    setSnapshotTime(Date.now());
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load security log');
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const [aRes, eRes] = await Promise.all([
          fetch('/api/approvals', { cache: 'no-store' }),
          fetch('/api/audit?limit=40', { cache: 'no-store' }),
        ]);
        if (!aRes.ok || !eRes.ok) throw new Error('Failed to load approvals and audit log');
        const [aData, eData] = await Promise.all([aRes.json(), eRes.json()]);
        if (!active) return;
        setApprovals(aData.approvals ?? []);
        setEvents(eData.events ?? []);
        setSnapshotTime(Date.now());
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load security log');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function decide(id: string, decision: 'approved' | 'rejected') {
    setError(null);
    const res = await fetch(`/api/approvals/${id}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    });
    if (!res.ok) {
      const d = (await res.json()) as { error?: string };
      setError(d.error ?? 'Failed to record decision');
    }
    loadData();
  }

  return (
    <AppShell
      title="Approvals & Audit Log"
      subtitle="Session-bound Tier-2 confirmations (5-minute TTL, canonical SHA-256) and immutable audit trail"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Session Approvals</h2>
            <Button size="sm" variant="secondary" onClick={loadData}>
              Refresh
            </Button>
          </div>
          {loading ? (
            <p className="text-sm text-slate-500">Loading approvals...</p>
          ) : approvals.length === 0 ? (
            <EmptyState
              title="No Tier-2 approval requests in this session"
              description="When Kenny AI proposes a state-changing action, it will appear here and inline in chat."
            />
          ) : (
            <ul className="space-y-3">
              {approvals.map((a) => {
                const isExpired =
                  a.status === 'pending' && snapshotTime > 0 && a.expiresAt <= snapshotTime;
                return (
                  <li key={a.id} className="rounded-xl border border-slate-200 p-4 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">{a.toolName}</span>
                          <Badge
                            tone={
                              a.status === 'consumed'
                                ? 'success'
                                : a.status === 'rejected' || isExpired
                                  ? 'danger'
                                  : 'warning'
                            }
                          >
                            {isExpired ? 'expired' : a.status}
                          </Badge>
                        </div>
                        <p className="text-slate-800">{a.argsSummary}</p>
                        <p className="text-xs text-slate-500">Policy: {a.policyReason}</p>
                        <p className="font-mono text-[11px] text-slate-400">
                          SHA-256: {a.argsCanonicalSha256.slice(0, 16)}… · Expires{' '}
                          {new Date(a.expiresAt).toLocaleTimeString()}
                        </p>
                      </div>

                      {a.status === 'pending' && !isExpired ? (
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => decide(a.id, 'approved')}>
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => decide(a.id, 'rejected')}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Audit Trail</h2>
          {events.length === 0 ? (
            <EmptyState
              title="No audit events yet"
              description="Security and tool actions are logged here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Time</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Resource</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Metadata</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.map((ev) => (
                    <tr key={ev.id}>
                      <td className="whitespace-nowrap py-2 pr-4 text-slate-500">
                        {new Date(ev.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2 pr-4 font-mono text-slate-800">{ev.action}</td>
                      <td className="py-2 pr-4 text-slate-600">{ev.resourceType}</td>
                      <td className="py-2 pr-4">
                        <Badge
                          tone={
                            ev.status === 'executed' || ev.status === 'allowed'
                              ? 'success'
                              : ev.status === 'denied' || ev.status === 'failed'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {ev.status}
                        </Badge>
                      </td>
                      <td className="max-w-xs truncate font-mono text-[11px] text-slate-500">
                        {ev.metadataJson}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
