'use client';

import { BookOpen, FileCheck, Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface ResearchSession {
  id: string;
  title: string;
  question: string;
  status: string;
  reportMarkdown: string | null;
  sources?: ResearchSource[];
}

interface ResearchSource {
  id: string;
  title: string;
  sourceType: 'url' | 'file' | 'note';
  url: string | null;
  excerpt: string;
  reliability: 'primary' | 'secondary' | 'unverified';
}

export default function ResearchPage() {
  const [sessions, setSessions] = useState<ResearchSession[]>([]);
  const [selected, setSelected] = useState<ResearchSession | null>(null);
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [srcTitle, setSrcTitle] = useState('');
  const [srcUrl, setSrcUrl] = useState('');
  const [srcExcerpt, setSrcExcerpt] = useState('');
  const [srcReliability, setSrcReliability] = useState<ResearchSource['reliability']>('primary');
  const [synthesisNotes, setSynthesisNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    const res = await fetch('/api/research', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { sessions: ResearchSession[] };
      setSessions(data.sessions ?? []);
    }
  }, []);

  const openSession = useCallback(async (id: string) => {
    const res = await fetch(`/api/research/${id}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { session: ResearchSession };
      setSelected(data.session);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function run() {
      const res = await fetch('/api/research', { cache: 'no-store' });
      if (res.ok && active) {
        const data = (await res.json()) as { sessions: ResearchSession[] };
        setSessions(data.sessions ?? []);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function createSession(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title.trim(), question: question.trim() }),
    });
    if (!res.ok) {
      setError('Failed to create research session');
      return;
    }
    const data = (await res.json()) as { session: ResearchSession };
    setTitle('');
    setQuestion('');
    await loadSessions();
    await openSession(data.session.id);
  }

  async function addSource(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    const res = await fetch(`/api/research/${selected.id}/sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: srcTitle.trim(),
        sourceType: srcUrl.trim() ? 'url' : 'note',
        url: srcUrl.trim() || null,
        excerpt: srcExcerpt.trim(),
        reliability: srcReliability,
      }),
    });
    if (!res.ok) {
      setError('Failed to add source (ensure URL is valid if provided)');
      return;
    }
    setSrcTitle('');
    setSrcUrl('');
    setSrcExcerpt('');
    await openSession(selected.id);
  }

  async function compileReport() {
    if (!selected) return;
    const res = await fetch(`/api/research/${selected.id}/compile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ synthesisNotes }),
    });
    if (res.ok) {
      const data = (await res.json()) as { session: ResearchSession };
      setSelected(data.session);
      await loadSessions();
    }
  }

  async function deleteSession(id: string) {
    const res = await fetch(`/api/research/${id}`, { method: 'DELETE' });
    if (res.ok) {
      if (selected?.id === id) setSelected(null);
      await loadSessions();
    }
  }

  return (
    <AppShell
      title="Research Workspace"
      subtitle="Structured research sessions, citation provenance, and grounded reports"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}

        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">New Research Session</h2>
          <form onSubmit={createSession} className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Topic title"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Research question..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <Button type="submit">Start Session</Button>
          </form>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <Card className="h-fit space-y-2">
            <h2 className="text-sm font-semibold text-slate-900">Sessions</h2>
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-500">No research sessions yet.</p>
            ) : (
              <ul className="space-y-1">
                {sessions.map((s) => (
                  <li key={s.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openSession(s.id)}
                      className={`min-h-[40px] flex-1 truncate rounded-lg px-3 py-1.5 text-left text-xs font-medium ${
                        selected?.id === s.id
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {s.title}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${s.title}`}
                      onClick={() => deleteSession(s.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            {!selected ? (
              <EmptyState
                title="Select or create a research session"
                description="Attach primary/secondary evidence and compile a citation-grounded report."
              />
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                      <BookOpen className="h-4 w-4 text-indigo-600" />
                      {selected.title}
                    </h2>
                    <p className="text-xs text-slate-600">{selected.question}</p>
                  </div>
                  <Badge tone={selected.status === 'completed' ? 'success' : 'info'}>
                    {selected.status}
                  </Badge>
                </div>

                <form
                  onSubmit={addSource}
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  <p className="text-xs font-semibold text-slate-700">Attach Source Evidence</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      required
                      value={srcTitle}
                      onChange={(e) => setSrcTitle(e.target.value)}
                      placeholder="Source title"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="url"
                      value={srcUrl}
                      onChange={(e) => setSrcUrl(e.target.value)}
                      placeholder="https://... (optional)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <select
                      value={srcReliability}
                      onChange={(e) =>
                        setSrcReliability(e.target.value as ResearchSource['reliability'])
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="primary">Primary source</option>
                      <option value="secondary">Secondary source</option>
                      <option value="unverified">Unverified</option>
                    </select>
                  </div>
                  <textarea
                    required
                    rows={2}
                    value={srcExcerpt}
                    onChange={(e) => setSrcExcerpt(e.target.value)}
                    placeholder="Verified excerpt or quote..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                  <Button type="submit" size="sm" variant="secondary">
                    Add Source
                  </Button>
                </form>

                {selected.sources && selected.sources.length > 0 ? (
                  <ul className="space-y-2">
                    {selected.sources.map((src) => (
                      <li key={src.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                        <div className="flex items-center gap-2">
                          <Badge tone={src.reliability === 'primary' ? 'success' : 'neutral'}>
                            {src.reliability}
                          </Badge>
                          <span className="font-semibold text-slate-900">{src.title}</span>
                          {src.url ? (
                            <span className="truncate text-indigo-600">{src.url}</span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-slate-700">{src.excerpt}</p>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="space-y-2 border-t border-slate-200 pt-4">
                  <textarea
                    rows={2}
                    value={synthesisNotes}
                    onChange={(e) => setSynthesisNotes(e.target.value)}
                    placeholder="Optional synthesis / inference notes (clearly separated from cited sources)..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <Button type="button" onClick={compileReport}>
                    <FileCheck className="h-4 w-4" /> Compile Cited Report
                  </Button>
                </div>

                {selected.reportMarkdown ? (
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800">
                    {selected.reportMarkdown}
                  </pre>
                ) : null}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
