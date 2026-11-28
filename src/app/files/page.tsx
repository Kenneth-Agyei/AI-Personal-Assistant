'use client';

import { FileText, Search, Trash2, Upload } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface FileRow {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  extractionStatus: string;
  summary: string | null;
  createdAt: number;
}

interface SearchHit {
  chunkId: string;
  fileId: string;
  fileName: string;
  chunkIndex: number;
  content: string;
}

export default function FilesPage() {
  const [files, setFiles] = useState<FileRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reloadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/files', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load files');
      const data = (await res.json()) as { files: FileRow[] };
      setFiles(data.files ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load files');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch('/api/files', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load files');
        const data = (await res.json()) as { files: FileRow[] };
        if (active) setFiles(data.files ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load files');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/files', { method: 'POST', body: form });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Upload failed');
        return;
      }
      await reloadFiles();
    } catch {
      setError('Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setHits([]);
      return;
    }
    const res = await fetch(`/api/files/search?q=${encodeURIComponent(searchQuery.trim())}`);
    if (res.ok) {
      const data = (await res.json()) as { results: SearchHit[] };
      setHits(data.results ?? []);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this file and its indexed chunks?')) return;
    const res = await fetch(`/api/files/${id}`, { method: 'DELETE' });
    if (res.ok) reloadFiles();
  }

  return (
    <AppShell
      title="Files & Documents"
      subtitle="Local-first file library, text chunking, and SQLite FTS5 citation search"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Upload Document</h2>
              <p className="text-xs text-slate-500">
                Max 5 MB. Text formats (.txt, .md, .csv, .json, code) are automatically chunked and
                indexed for search.
              </p>
            </div>
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
              <Upload className="h-4 w-4" />
              <span>{uploading ? 'Uploading...' : 'Choose File'}</span>
              <input type="file" onChange={handleUpload} disabled={uploading} className="sr-only" />
            </label>
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Search Indexed Chunks</h2>
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search inside uploaded text documents..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <Button type="submit" variant="secondary">
              <Search className="h-4 w-4" /> Search
            </Button>
          </form>

          {hits.length > 0 ? (
            <ul className="mt-4 space-y-2">
              {hits.map((h) => (
                <li
                  key={h.chunkId}
                  className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-3 text-xs"
                >
                  <p className="font-semibold text-indigo-900">
                    {h.fileName} (chunk #{h.chunkIndex + 1})
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-700">{h.content}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Library</h2>
          {loading ? (
            <p className="text-sm text-slate-500">Loading files...</p>
          ) : files.length === 0 ? (
            <EmptyState
              title="No files uploaded yet"
              description="Upload notes, Markdown specs, or logs above to index them locally."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {files.map((f) => (
                <li key={f.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileText className="h-4 w-4 text-indigo-600" />
                      <span className="truncate font-medium text-slate-900">{f.originalName}</span>
                      <Badge tone={f.extractionStatus === 'extracted' ? 'success' : 'neutral'}>
                        {f.extractionStatus}
                      </Badge>
                      <span className="text-xs text-slate-500">
                        {(f.sizeBytes / 1024).toFixed(1)} KB
                      </span>
                    </div>
                    {f.summary ? (
                      <p className="line-clamp-2 text-xs text-slate-600">{f.summary}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${f.originalName}`}
                    onClick={() => handleDelete(f.id)}
                    className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
