'use client';

import { BookMarked, Check, GraduationCap, RotateCcw } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface StudyPlan {
  id: string;
  title: string;
  topic: string;
  progress: number;
}

interface Flashcard {
  id: string;
  planId: string | null;
  front: string;
  back: string;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number;
}

export default function LearningPage() {
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [dueFlashcards, setDueFlashcards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const [planTitle, setPlanTitle] = useState('');
  const [planTopic, setPlanTopic] = useState('');
  const [cardPlanId, setCardPlanId] = useState('');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');

  async function refresh() {
    const res = await fetch('/api/learning', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load learning workspace');
    const data = await res.json();
    setPlans(data.plans ?? []);
    setFlashcards(data.flashcards ?? []);
    setDueFlashcards(data.dueFlashcards ?? []);
  }

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch('/api/learning', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load learning workspace');
        const data = await res.json();
        if (!active) return;
        setPlans(data.plans ?? []);
        setFlashcards(data.flashcards ?? []);
        setDueFlashcards(data.dueFlashcards ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load learning');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function createPlan(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/learning', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'plan', title: planTitle, topic: planTopic }),
    });
    if (!res.ok) {
      setError('Failed to create study plan');
      return;
    }
    setPlanTitle('');
    setPlanTopic('');
    await refresh();
  }

  async function createCard(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/learning', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'flashcard',
        planId: cardPlanId || null,
        front,
        back,
      }),
    });
    if (!res.ok) {
      setError('Failed to create flashcard');
      return;
    }
    setFront('');
    setBack('');
    await refresh();
  }

  async function reviewCard(cardId: string, remembered: boolean) {
    await fetch(`/api/learning/flashcards/${cardId}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ remembered }),
    });
    await refresh();
  }

  return (
    <AppShell
      title="Learning & Spaced Repetition"
      subtitle="Manage study plans and review flashcards with SM-2-inspired scheduling"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}

        <Alert tone="info">
          Study practice content is user-created or AI-assisted and is not represented as official
          exam material.
        </Alert>

        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
            <GraduationCap className="h-4 w-4 text-indigo-600" /> Due for Review (
            {loading ? '—' : dueFlashcards.length})
          </h2>
          {dueFlashcards.length === 0 ? (
            <EmptyState
              title="All caught up"
              description="No flashcards are currently due. Add new cards below to build your deck."
            />
          ) : (
            <div className="space-y-3">
              {dueFlashcards.map((card) => {
                const shown = Boolean(revealedIds[card.id]);
                return (
                  <div key={card.id} className="rounded-lg border border-slate-200 p-4 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="primary">Streak: {card.repetitions}</Badge>
                      <Badge tone="neutral">Interval: {card.intervalDays}d</Badge>
                    </div>
                    <p className="mt-2 font-semibold text-slate-900">{card.front}</p>
                    {shown ? (
                      <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                        <p className="text-slate-700">{card.back}</p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => reviewCard(card.id, false)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Reset (1d)
                          </Button>
                          <Button size="sm" onClick={() => reviewCard(card.id, true)}>
                            <Check className="h-3.5 w-3.5" /> Remembered
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setRevealedIds((prev) => ({ ...prev, [card.id]: true }))}
                        >
                          Show Answer
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
              <BookMarked className="h-4 w-4 text-indigo-600" /> New Study Plan
            </h2>
            <form onSubmit={createPlan} className="space-y-3">
              <input
                id="study-plan-title"
                name="planTitle"
                aria-label="Study plan title"
                required
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                placeholder="Study plan title"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                id="study-plan-topic"
                name="planTopic"
                aria-label="Study plan topic"
                required
                value={planTopic}
                onChange={(e) => setPlanTopic(e.target.value)}
                placeholder="Topic / focus area"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <Button type="submit">Create Study Plan</Button>
            </form>
            {plans.length > 0 ? (
              <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm">
                {plans.map((p) => (
                  <li key={p.id} className="flex items-center justify-between">
                    <span className="font-medium text-slate-900">{p.title}</span>
                    <Badge tone="neutral">{p.topic}</Badge>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">
              Add Flashcard ({loading ? '—' : flashcards.length} total)
            </h2>
            <form onSubmit={createCard} className="space-y-3">
              <select
                id="flashcard-plan"
                name="planId"
                aria-label="Associated study plan"
                value={cardPlanId}
                onChange={(e) => setCardPlanId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">General deck (optional study plan)</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <input
                id="flashcard-front"
                name="front"
                aria-label="Flashcard question prompt"
                required
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder="Question / front prompt"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                id="flashcard-back"
                name="back"
                aria-label="Flashcard answer explanation"
                required
                rows={3}
                value={back}
                onChange={(e) => setBack(e.target.value)}
                placeholder="Answer / explanation"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <Button type="submit">Save Flashcard</Button>
            </form>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
