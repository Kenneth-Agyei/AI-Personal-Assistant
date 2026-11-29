'use client';

import { Cake, Mail, MessageSquare, Send, ShieldAlert, Trash2, UserPlus } from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface Person {
  id: string;
  name: string;
  relationship: string;
  email: string | null;
  phone: string | null;
  birthday: string | null;
  notes: string | null;
  daysUntil?: number;
}

interface Draft {
  id: string;
  channel: 'email' | 'whatsapp';
  recipient: string;
  subject: string | null;
  body: string;
  status: string;
  createdAt: number;
}

export default function PeoplePage() {
  const [people, setPeople] = useState<Person[]>([]);
  const [upcomingBirthdays, setUpcomingBirthdays] = useState<Person[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('friend');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [birthday, setBirthday] = useState('');

  const [channel, setChannel] = useState<'email' | 'whatsapp'>('email');
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  async function refresh() {
    const [pRes, dRes] = await Promise.all([
      fetch('/api/people', { cache: 'no-store' }),
      fetch('/api/messages/drafts', { cache: 'no-store' }),
    ]);
    if (!pRes.ok || !dRes.ok) throw new Error('Failed to load people and drafts');
    const [pData, dData] = await Promise.all([pRes.json(), dRes.json()]);
    setPeople(pData.people ?? []);
    setUpcomingBirthdays(pData.upcomingBirthdays ?? []);
    setDrafts(dData.drafts ?? []);
  }

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const [pRes, dRes] = await Promise.all([
          fetch('/api/people', { cache: 'no-store' }),
          fetch('/api/messages/drafts', { cache: 'no-store' }),
        ]);
        if (!pRes.ok || !dRes.ok) throw new Error('Failed to load people and drafts');
        const [pData, dData] = await Promise.all([pRes.json(), dRes.json()]);
        if (!active) return;
        setPeople(pData.people ?? []);
        setUpcomingBirthdays(pData.upcomingBirthdays ?? []);
        setDrafts(dData.drafts ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load contacts');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function addPerson(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/people', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        relationship,
        email: email.trim() || null,
        phone: phone.trim() || null,
        birthday: birthday.trim() || null,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? 'Failed to add contact');
      return;
    }
    setName('');
    setEmail('');
    setPhone('');
    setBirthday('');
    await refresh();
  }

  async function draftBirthday(personId: string, preferredChannel: 'email' | 'whatsapp') {
    setError(null);
    const res = await fetch('/api/messages/drafts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'birthday', personId, channel: preferredChannel }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? 'Failed to draft birthday message');
      return;
    }
    await refresh();
  }

  async function createCustomDraft(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/messages/drafts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'custom',
        channel,
        recipient,
        subject: channel === 'email' && subject.trim() ? subject.trim() : null,
        body,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? 'Failed to save draft');
      return;
    }
    setRecipient('');
    setSubject('');
    setBody('');
    await refresh();
  }

  async function deletePerson(id: string) {
    await fetch(`/api/people/${id}`, { method: 'DELETE' });
    await refresh();
  }

  async function deleteDraft(id: string) {
    await fetch(`/api/messages/drafts/${id}`, { method: 'DELETE' });
    await refresh();
  }

  const [sendFeedback, setSendFeedback] = useState<string | null>(null);

  async function requestSendDraft(id: string) {
    setError(null);
    setSendFeedback(null);
    const res = await fetch(`/api/messages/drafts/${id}/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 202 && data.status === 'approval_required') {
      setSendFeedback(
        `Tier-2 send approval queued (${data.approval?.id}). Confirm it in Approvals to dispatch.`,
      );
      return;
    }
    if (!res.ok) {
      setError(data.error ?? 'Failed to request draft send');
      return;
    }
    await refresh();
  }

  return (
    <AppShell
      title="People & Communication Drafts"
      subtitle="Manage local contacts, upcoming birthdays, and Email / WhatsApp drafts (never sent automatically)"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {sendFeedback ? (
          <Alert tone="warning">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4" /> {sendFeedback}
              </span>
              <Link href="/approvals" className="font-semibold underline">
                Open Approvals
              </Link>
            </div>
          </Alert>
        ) : null}

        <Alert tone="info">
          Communication safety: drafts created here stay local in status <strong>draft</strong> so
          you can review and send manually. Kenny AI never sends Email or WhatsApp messages
          autonomously.
        </Alert>

        {upcomingBirthdays.length > 0 ? (
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
              <Cake className="h-4 w-4 text-indigo-600" />
              Upcoming Birthdays (30 Days)
            </h2>
            <div className="flex flex-wrap gap-3">
              {upcomingBirthdays.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{b.name}</p>
                    <p className="text-slate-600">
                      {b.birthday} ({b.daysUntil === 0 ? 'Today' : `in ${b.daysUntil}d`})
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => draftBirthday(b.id, 'email')}
                    >
                      Draft Email
                    </Button>
                    <Button size="sm" onClick={() => draftBirthday(b.id, 'whatsapp')}>
                      Draft WhatsApp
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
              <UserPlus className="h-4 w-4 text-indigo-600" /> Add Contact
            </h2>
            <form onSubmit={addPerson} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  id="person-name"
                  name="name"
                  aria-label="Contact full name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  id="person-relationship"
                  name="relationship"
                  aria-label="Relationship"
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder="Relationship (friend, colleague...)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  id="person-email"
                  name="email"
                  aria-label="Contact email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  id="person-phone"
                  name="phone"
                  aria-label="Contact phone or WhatsApp"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone / WhatsApp (optional)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                id="person-birthday"
                name="birthday"
                aria-label="Contact birthday"
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
                placeholder="Birthday YYYY-MM-DD or MM-DD (optional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <Button type="submit">Save Contact</Button>
            </form>
          </Card>

          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
              <MessageSquare className="h-4 w-4 text-indigo-600" /> Compose Message Draft
            </h2>
            <form onSubmit={createCustomDraft} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  id="draft-channel"
                  name="channel"
                  aria-label="Message channel"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as 'email' | 'whatsapp')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="email">Email Draft</option>
                  <option value="whatsapp">WhatsApp Draft</option>
                </select>
                <input
                  id="draft-recipient"
                  name="recipient"
                  aria-label="Draft recipient"
                  required
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="Recipient name, email, or phone"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {channel === 'email' ? (
                <input
                  id="draft-subject"
                  name="subject"
                  aria-label="Email subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              ) : null}
              <textarea
                id="draft-body"
                name="body"
                aria-label="Draft message body"
                required
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write draft message..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <Button type="submit">Save Draft</Button>
            </form>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">
              Contacts ({loading ? '—' : people.length})
            </h2>
            {people.length === 0 ? (
              <EmptyState
                title="No contacts yet"
                description="Add contacts to track birthdays and drafts."
              />
            ) : (
              <ul className="space-y-2">
                {people.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {p.name} <Badge tone="neutral">{p.relationship}</Badge>
                      </p>
                      <p className="text-xs text-slate-500">
                        {[p.email, p.phone, p.birthday ? `Bday: ${p.birthday}` : null]
                          .filter(Boolean)
                          .join(' · ') || 'No contact details'}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => deletePerson(p.id)}>
                      <Trash2 className="h-4 w-4 text-slate-500" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
              <Mail className="h-4 w-4 text-indigo-600" /> Saved Drafts (
              {loading ? '—' : drafts.length})
            </h2>
            {drafts.length === 0 ? (
              <EmptyState
                title="No drafts yet"
                description="Compose a draft or generate one from a birthday."
              />
            ) : (
              <ul className="space-y-2">
                {drafts.map((d) => (
                  <li key={d.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge tone="primary">{d.channel}</Badge>
                        <Badge tone={d.status === 'sent' ? 'success' : 'neutral'}>{d.status}</Badge>
                        <span className="font-medium text-slate-900">{d.recipient}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {d.status !== 'sent' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => requestSendDraft(d.id)}
                          >
                            <Send className="h-3.5 w-3.5" /> Send (Tier-2)
                          </Button>
                        ) : null}
                        <Button size="sm" variant="ghost" onClick={() => deleteDraft(d.id)}>
                          <Trash2 className="h-4 w-4 text-slate-500" />
                        </Button>
                      </div>
                    </div>
                    {d.subject ? (
                      <p className="mt-1 text-xs font-semibold text-slate-700">{d.subject}</p>
                    ) : null}
                    <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">{d.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
