'use client';

import { Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface MemoryItem {
  id: string;
  category: string;
  content: string;
  source: string;
  confidence: number;
  lifecycleState: string;
  privacyLevel: 'standard' | 'private' | 'sensitive';
  createdAt: number;
}

export default function MemoryPage() {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [category, setCategory] = useState('fact');
  const [content, setContent] = useState('');
  const [privacyLevel, setPrivacyLevel] = useState<MemoryItem['privacyLevel']>('standard');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMemories = useCallback(async () => {
    const url = search.trim()
      ? `/api/memory/search?q=${encodeURIComponent(search.trim())}&includeSensitive=true&limit=30`
      : `/api/memory?limit=50${categoryFilter ? `&category=${encodeURIComponent(categoryFilter)}` : ''}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load memories');
    const data = (await res.json()) as { memories: MemoryItem[] };
    setMemories(data.memories ?? []);
  }, [search, categoryFilter]);

  const loadMemories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchMemories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load memories');
    } finally {
      setLoading(false);
    }
  }, [fetchMemories]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const url = search.trim()
          ? `/api/memory/search?q=${encodeURIComponent(search.trim())}&includeSensitive=true&limit=30`
          : `/api/memory?limit=50${categoryFilter ? `&category=${encodeURIComponent(categoryFilter)}` : ''}`;
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load memories');
        const data = (await res.json()) as { memories: MemoryItem[] };
        if (active) setMemories(data.memories ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load memories');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [search, categoryFilter]);

  async function addMemory(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!content.trim()) return;

    const res = await fetch('/api/memory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category,
        content: content.trim(),
        privacyLevel,
      }),
    });
    const data = (await res.json()) as {
      error?: string;
      existingId?: string;
      potentialConflictId?: string | null;
    };
    if (res.status === 409) {
      setError(`Duplicate memory detected (id: ${data.existingId}).`);
      return;
    }
    if (!res.ok) {
      setError(data.error ?? 'Failed to save memory');
      return;
    }
    if (data.potentialConflictId) {
      setNotice(
        `Saved memory. Note: a potentially related memory (${data.potentialConflictId}) exists in this category.`,
      );
    }
    setContent('');
    loadMemories();
  }

  async function saveCorrection(id: string) {
    if (!editContent.trim()) return;
    const res = await fetch(`/api/memory/${id}/correct`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: editContent.trim() }),
    });
    if (res.ok) {
      setEditingId(null);
      setEditContent('');
      loadMemories();
    }
  }

  async function deleteMemory(id: string) {
    if (!window.confirm('Permanently delete this memory?')) return;
    const res = await fetch(`/api/memory/${id}`, { method: 'DELETE' });
    if (res.ok) loadMemories();
  }

  return (
    <AppShell
      title="Memory"
      subtitle="Personal facts, preferences, privacy controls, and user corrections"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {notice ? <Alert tone="warning">{notice}</Alert> : null}

        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Add Memory</h2>
          <form onSubmit={addMemory} className="grid gap-3 sm:grid-cols-4">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Memory category"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {[
                'fact',
                'preference',
                'person',
                'project',
                'goal',
                'event',
                'habit',
                'decision',
                'context',
              ].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What should Kenny AI remember?"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            />
            <div className="flex gap-2">
              <select
                value={privacyLevel}
                onChange={(e) => setPrivacyLevel(e.target.value as MemoryItem['privacyLevel'])}
                aria-label="Privacy level"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
              >
                <option value="standard">Standard</option>
                <option value="private">Private</option>
                <option value="sensitive">Sensitive (never sent to AI)</option>
              </select>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </Card>

        <Card>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search memories via SQLite FTS5..."
              aria-label="Search memories"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All categories</option>
              {[
                'fact',
                'preference',
                'person',
                'project',
                'goal',
                'event',
                'habit',
                'decision',
              ].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500">Loading memories...</p>
          ) : memories.length === 0 ? (
            <EmptyState
              title="No matching memories"
              description="Add a personal preference or fact above, or clear your search filter."
            />
          ) : (
            <ul className="space-y-3">
              {memories.map((m) => (
                <li
                  key={m.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="primary">{m.category}</Badge>
                        <Badge
                          tone={
                            m.privacyLevel === 'sensitive'
                              ? 'danger'
                              : m.privacyLevel === 'private'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {m.privacyLevel}
                        </Badge>
                        <span className="text-xs text-slate-500">
                          Confidence {Math.round(m.confidence * 100)}% · Source: {m.source}
                        </span>
                      </div>

                      {editingId === m.id ? (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                          />
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => saveCorrection(m.id)}>
                              Save Correction
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-slate-900">{m.content}</p>
                      )}

                      <p className="text-xs text-slate-500">
                        {new Date(m.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setEditingId(m.id);
                          setEditContent(m.content);
                        }}
                      >
                        Correct
                      </Button>
                      <button
                        type="button"
                        aria-label="Delete memory"
                        onClick={() => deleteMemory(m.id)}
                        className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
