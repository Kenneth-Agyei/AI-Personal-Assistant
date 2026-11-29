'use client';

import { Code2, FileText, Folder, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface Repository {
  id: string;
  name: string;
  localPath: string;
  defaultBranch: string;
  notes: string | null;
}

interface InspectionResult {
  repo: Repository;
  entries: Array<{ name: string; type: 'file' | 'directory' }>;
}

export default function DeveloperPage() {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [inspection, setInspection] = useState<InspectionResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [localPath, setLocalPath] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('main');

  async function refresh() {
    const res = await fetch('/api/developer', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load repositories');
    const data = await res.json();
    setRepos(data.repositories ?? []);
  }

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch('/api/developer', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load repositories');
        const data = await res.json();
        if (active) setRepos(data.repositories ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load repositories');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function registerRepo(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/developer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, localPath, defaultBranch }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? 'Failed to register local repository');
      return;
    }
    setName('');
    setLocalPath('');
    await refresh();
  }

  async function inspectRepo(id: string) {
    setError(null);
    const res = await fetch(`/api/developer?inspectId=${encodeURIComponent(id)}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? 'Failed to inspect repository');
      return;
    }
    const data = await res.json();
    setInspection(data.inspection ?? null);
  }

  async function removeRepo(id: string) {
    await fetch(`/api/developer?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (inspection?.repo.id === id) setInspection(null);
    await refresh();
  }

  return (
    <AppShell
      title="Developer Workspace"
      subtitle="Register local repositories and run bounded read-only directory inspections"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}

        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Code2 className="h-4 w-4 text-indigo-600" /> Register Local Repository
          </h2>
          <form onSubmit={registerRepo} className="grid gap-3 sm:grid-cols-5">
            <input
              id="repo-name"
              name="repoName"
              aria-label="Project name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Project name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              id="repo-local-path"
              name="localPath"
              aria-label="Local repository path"
              required
              value={localPath}
              onChange={(e) => setLocalPath(e.target.value)}
              placeholder="/absolute/path/to/repo"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            />
            <input
              id="repo-default-branch"
              name="defaultBranch"
              aria-label="Default branch"
              value={defaultBranch}
              onChange={(e) => setDefaultBranch(e.target.value)}
              placeholder="Branch (main)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <Button type="submit">Register</Button>
          </form>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">
              Registered Repositories ({loading ? '—' : repos.length})
            </h2>
            {repos.length === 0 ? (
              <EmptyState
                title="No repositories registered"
                description="Register an existing local directory path above for bounded read-only inspection."
              />
            ) : (
              <ul className="space-y-2">
                {repos.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{r.name}</span>
                        <Badge tone="neutral">{r.defaultBranch}</Badge>
                      </div>
                      <p className="truncate font-mono text-xs text-slate-500">{r.localPath}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => inspectRepo(r.id)}>
                        Inspect
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => removeRepo(r.id)}>
                        <Trash2 className="h-4 w-4 text-slate-500" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">
              Read-Only Entry Inspection
            </h2>
            {!inspection ? (
              <EmptyState
                title="Select a repository"
                description="Click Inspect to list up to 60 top-level files and directories (excluding .git, node_modules, .next)."
              />
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-medium text-slate-600">
                  Showing top-level entries for <strong>{inspection.repo.name}</strong>
                </p>
                <ul className="grid gap-1.5 sm:grid-cols-2">
                  {inspection.entries.map((entry) => (
                    <li
                      key={entry.name}
                      className="flex items-center gap-2 rounded border border-slate-200 px-2.5 py-1.5 text-xs"
                    >
                      {entry.type === 'directory' ? (
                        <Folder className="h-3.5 w-3.5 text-indigo-600" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 text-slate-500" />
                      )}
                      <span className="truncate font-mono">{entry.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
