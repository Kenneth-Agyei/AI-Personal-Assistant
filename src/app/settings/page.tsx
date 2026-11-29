'use client';

import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card } from '@/components/ui/primitives';

interface ModelOption {
  provider: 'openai' | 'anthropic' | 'google' | 'ollama';
  model: string;
  label: string;
}

interface ConsentRow {
  provider: 'openai' | 'anthropic' | 'google' | 'ollama';
  consented: boolean;
  localOnly?: boolean;
  disclosureVersion: string;
}

export default function SettingsPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [models, setModels] = useState<ModelOption[]>([]);
  const [provider, setProvider] = useState<'openai' | 'anthropic' | 'google' | 'ollama'>('openai');
  const [model, setModel] = useState('gpt-4o-mini');
  const [temperature, setTemperature] = useState(0.7);
  const [consents, setConsents] = useState<ConsentRow[]>([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePhrase, setDeletePhrase] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      const [meRes, mRes, cfgRes, cRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch('/api/models', { cache: 'no-store' }),
        fetch('/api/models/config', { cache: 'no-store' }),
        fetch('/api/consent', { cache: 'no-store' }),
      ]);
      if (meRes.ok) {
        const me = (await meRes.json()) as { user: { name: string | null } };
        setName(me.user.name ?? '');
      }
      if (mRes.ok) {
        const m = (await mRes.json()) as { models: ModelOption[] };
        setModels(m.models ?? []);
      }
      if (cfgRes.ok) {
        const cfg = (await cfgRes.json()) as {
          config: {
            provider: 'openai' | 'anthropic' | 'google' | 'ollama';
            model: string;
            temperature: number;
          };
        };
        setProvider(cfg.config.provider);
        setModel(cfg.config.model);
        setTemperature(cfg.config.temperature);
      }
      if (cRes.ok) {
        const c = (await cRes.json()) as { consents: ConsentRow[] };
        setConsents(c.consents ?? []);
      }
    } catch {
      setError('Failed to load settings');
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      await loadSettings();
      if (!active) return;
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadSettings]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const res = await fetch('/api/auth/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim() || null }),
    });
    if (res.ok) setStatusMsg('Profile saved.');
    else setError('Failed to save profile.');
  }

  async function saveModelConfig(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const res = await fetch('/api/models/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, model, temperature, maxTokens: 2048 }),
    });
    if (res.ok) setStatusMsg('AI model preferences saved.');
    else setError('Failed to save model configuration.');
  }

  async function toggleConsent(targetProvider: ConsentRow['provider'], consented: boolean) {
    setError(null);
    const res = await fetch('/api/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: targetProvider, action: consented ? 'revoke' : 'grant' }),
    });
    if (res.ok) loadSettings();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const res = await fetch('/api/auth/password', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const d = (await res.json()) as { error?: string };
    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg('Password updated and other sessions revoked.');
    } else {
      setError(d.error ?? 'Failed to update password.');
    }
  }

  async function exportData() {
    const res = await fetch('/api/privacy/export');
    if (!res.ok) return;
    const blob = new Blob([await res.text()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kenny-ai-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importSnapshotFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setStatusMsg(null);
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      const res = await fetch('/api/privacy/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memories: Array.isArray(parsed.memories) ? parsed.memories : [],
          tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
          people: Array.isArray(parsed.people) ? parsed.people : [],
          flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : [],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Snapshot import failed');
        return;
      }
      const s = data.summary ?? {};
      setStatusMsg(
        `Snapshot synced: +${s.importedMemories ?? 0} memories, +${s.importedTasks ?? 0} tasks, +${s.importedPeople ?? 0} people, +${s.importedFlashcards ?? 0} flashcards.`,
      );
    } catch {
      setError('Invalid JSON export file');
    } finally {
      e.target.value = '';
    }
  }

  async function deleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (deletePhrase !== 'DELETE MY ACCOUNT') return;
    const res = await fetch('/api/privacy/account', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmPhrase: deletePhrase }),
    });
    if (res.ok) {
      router.replace('/login');
    }
  }

  return (
    <AppShell
      title="Settings & Privacy Center"
      subtitle="Account profile, AI model defaults, hosted egress consent, and data portability"
    >
      <div className="space-y-6">
        {statusMsg ? <Alert tone="success">{statusMsg}</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Profile</h2>
            <form onSubmit={saveProfile} className="space-y-3">
              <div>
                <label htmlFor="profile-name" className="block text-sm font-medium text-slate-800">
                  Display Name
                </label>
                <input
                  id="profile-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <Button type="submit">Save Profile</Button>
            </form>
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">AI Preferences</h2>
            <form onSubmit={saveModelConfig} className="space-y-3">
              <div>
                <label htmlFor="ai-model" className="block text-sm font-medium text-slate-800">
                  Model
                </label>
                <select
                  id="ai-model"
                  name="model"
                  value={`${provider}::${model}`}
                  onChange={(e) => {
                    const [p, m] = e.target.value.split('::');
                    setProvider(p as 'openai' | 'anthropic' | 'google' | 'ollama');
                    setModel(m);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {models.map((m) => (
                    <option key={`${m.provider}::${m.model}`} value={`${m.provider}::${m.model}`}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="ai-temperature"
                  className="block text-sm font-medium text-slate-800"
                >
                  Temperature ({temperature})
                </label>
                <input
                  id="ai-temperature"
                  name="temperature"
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.1}
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  className="mt-1 w-full"
                />
              </div>
              <Button type="submit">Save AI Config</Button>
            </form>
          </Card>
        </div>

        <Card>
          <h2 className="mb-2 text-base font-semibold text-slate-900">
            Hosted AI Provider Prompt-Egress Consent
          </h2>
          <p className="mb-4 text-xs text-slate-600">
            Persistent data stays locally in SQLite. Sending chat messages to hosted providers
            transmits your prompt and up to 5 non-sensitive relevant memories to that provider.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {consents.map((c) => (
              <div
                key={c.provider}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {c.provider === 'openai'
                      ? 'OpenAI'
                      : c.provider === 'anthropic'
                        ? 'Anthropic'
                        : c.provider === 'google'
                          ? 'Google'
                          : 'Ollama'}
                  </p>
                  <Badge tone={c.consented ? 'success' : 'neutral'}>
                    {c.localOnly
                      ? 'Local Only (No Egress)'
                      : c.consented
                        ? 'Consented'
                        : 'Not consented'}
                  </Badge>
                </div>
                {c.localOnly ? null : (
                  <Button
                    size="sm"
                    variant={c.consented ? 'secondary' : 'primary'}
                    onClick={() => toggleConsent(c.provider, c.consented)}
                  >
                    {c.consented ? 'Revoke' : 'Grant'}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Change Password</h2>
            <form onSubmit={changePassword} className="space-y-3">
              <input
                id="current-password"
                name="currentPassword"
                aria-label="Current password"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                id="new-password"
                name="newPassword"
                aria-label="New password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <Button type="submit" variant="secondary">
                Update Password
              </Button>
            </form>
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Data Export & Erasure</h2>
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs text-slate-600">
                  Download a complete JSON copy of your local SQLite profile, conversations,
                  memories, tasks, calendar events, and audit logs.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="secondary" onClick={exportData}>
                    Export My Data (JSON)
                  </Button>
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                    Sync / Import JSON Snapshot
                    <input
                      id="sync-snapshot-file"
                      name="snapshotFile"
                      type="file"
                      accept=".json,application/json"
                      onChange={importSnapshotFile}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <form onSubmit={deleteAccount} className="border-t border-slate-200 pt-4">
                <label
                  htmlFor="delete-account-confirm"
                  className="mb-2 block text-xs font-medium text-red-700"
                >
                  Permanently delete your account and all stored data. Type{' '}
                  <code>DELETE MY ACCOUNT</code> to confirm:
                </label>
                <div className="flex gap-2">
                  <input
                    id="delete-account-confirm"
                    name="confirmPhrase"
                    type="text"
                    value={deletePhrase}
                    onChange={(e) => setDeletePhrase(e.target.value)}
                    placeholder="DELETE MY ACCOUNT"
                    className="flex-1 rounded-lg border border-red-300 px-3 py-2 text-sm"
                  />
                  <Button
                    type="submit"
                    variant="danger"
                    disabled={deletePhrase !== 'DELETE MY ACCOUNT'}
                  >
                    Delete
                  </Button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
