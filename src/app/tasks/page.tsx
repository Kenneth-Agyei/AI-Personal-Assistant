'use client';

import { Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
}

interface Goal {
  id: string;
  title: string;
  progress: number;
  status: 'active' | 'completed' | 'archived';
}

interface Habit {
  id: string;
  title: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  streak: number;
}

export default function ProductivityPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<Task['priority']>('medium');
  const [goalTitle, setGoalTitle] = useState('');
  const [habitTitle, setHabitTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    const taskUrl =
      filter === 'all' ? '/api/productivity/tasks' : `/api/productivity/tasks?status=${filter}`;
    const [tRes, gRes, hRes] = await Promise.all([
      fetch(taskUrl, { cache: 'no-store' }),
      fetch('/api/productivity/goals', { cache: 'no-store' }),
      fetch('/api/productivity/habits', { cache: 'no-store' }),
    ]);
    if (!tRes.ok || !gRes.ok || !hRes.ok) throw new Error('Failed to load productivity items');
    const [tData, gData, hData] = await Promise.all([tRes.json(), gRes.json(), hRes.json()]);
    setTasks(tData.tasks ?? []);
    setGoals(gData.goals ?? []);
    setHabits(hData.habits ?? []);
  }, [filter]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load productivity data');
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const taskUrl =
          filter === 'all' ? '/api/productivity/tasks' : `/api/productivity/tasks?status=${filter}`;
        const [tRes, gRes, hRes] = await Promise.all([
          fetch(taskUrl, { cache: 'no-store' }),
          fetch('/api/productivity/goals', { cache: 'no-store' }),
          fetch('/api/productivity/habits', { cache: 'no-store' }),
        ]);
        if (!tRes.ok || !gRes.ok || !hRes.ok) throw new Error('Failed to load productivity items');
        const [tData, gData, hData] = await Promise.all([tRes.json(), gRes.json(), hRes.json()]);
        if (!active) return;
        setTasks(tData.tasks ?? []);
        setGoals(gData.goals ?? []);
        setHabits(hData.habits ?? []);
      } catch (err) {
        if (active)
          setError(err instanceof Error ? err.message : 'Unable to load productivity data');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [filter]);

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const res = await fetch('/api/productivity/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: taskTitle.trim(), priority: taskPriority }),
    });
    if (res.ok) {
      setTaskTitle('');
      loadAll();
    }
  }

  async function toggleTask(task: Task) {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    const res = await fetch(`/api/productivity/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) loadAll();
  }

  async function deleteTask(id: string) {
    const res = await fetch(`/api/productivity/tasks/${id}`, { method: 'DELETE' });
    if (res.ok) loadAll();
  }

  async function addGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const res = await fetch('/api/productivity/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: goalTitle.trim() }),
    });
    if (res.ok) {
      setGoalTitle('');
      loadAll();
    }
  }

  async function advanceGoal(goal: Goal) {
    const nextProgress = Math.min(1, Math.round((goal.progress + 0.25) * 100) / 100);
    const res = await fetch(`/api/productivity/goals/${goal.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        progress: nextProgress,
        status: nextProgress >= 1 ? 'completed' : 'active',
      }),
    });
    if (res.ok) loadAll();
  }

  async function addHabit(e: React.FormEvent) {
    e.preventDefault();
    if (!habitTitle.trim()) return;
    const res = await fetch('/api/productivity/habits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: habitTitle.trim() }),
    });
    if (res.ok) {
      setHabitTitle('');
      loadAll();
    }
  }

  async function incrementHabit(habit: Habit) {
    const res = await fetch(`/api/productivity/habits/${habit.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ streak: habit.streak + 1, markCompleted: true }),
    });
    if (res.ok) loadAll();
  }

  return (
    <AppShell title="Productivity" subtitle="Manage tasks, long-term goals, and daily habits">
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}

        {/* Tasks */}
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Tasks</h2>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'pending', 'in_progress', 'completed'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-medium ${
                    filter === st
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={addTask} className="mb-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Add a task..."
              aria-label="New task title"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as Task['priority'])}
              aria-label="Task priority"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <Button type="submit">Add Task</Button>
          </form>

          {loading ? (
            <p className="text-sm text-slate-500">Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <EmptyState
              title="No tasks match this filter"
              description="Add a new task above to start tracking your work."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={task.status === 'completed'}
                      onChange={() => toggleTask(task)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span
                      className={`truncate ${
                        task.status === 'completed'
                          ? 'text-slate-400 line-through'
                          : 'font-medium text-slate-800'
                      }`}
                    >
                      {task.title}
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={
                        task.priority === 'urgent'
                          ? 'danger'
                          : task.priority === 'high'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {task.priority}
                    </Badge>
                    <button
                      type="button"
                      aria-label={`Delete ${task.title}`}
                      onClick={() => deleteTask(task.id)}
                      className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Goals & Habits */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Goals</h2>
            <form onSubmit={addGoal} className="mb-4 flex gap-2">
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="New goal..."
                aria-label="New goal title"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
              />
              <Button type="submit" variant="secondary">
                Add
              </Button>
            </form>
            {goals.length === 0 ? (
              <EmptyState title="No goals yet" description="Define an outcome to track progress." />
            ) : (
              <ul className="space-y-3">
                {goals.map((g) => (
                  <li key={g.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800">{g.title}</span>
                      <Button size="sm" variant="secondary" onClick={() => advanceGoal(g)}>
                        +25%
                      </Button>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-indigo-600 transition-all"
                        style={{ width: `${Math.round(g.progress * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {Math.round(g.progress * 100)}% ({g.status})
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Habits</h2>
            <form onSubmit={addHabit} className="mb-4 flex gap-2">
              <input
                type="text"
                value={habitTitle}
                onChange={(e) => setHabitTitle(e.target.value)}
                placeholder="New daily habit..."
                aria-label="New habit title"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
              />
              <Button type="submit" variant="secondary">
                Add
              </Button>
            </form>
            {habits.length === 0 ? (
              <EmptyState
                title="No habits yet"
                description="Track recurring routines and streaks."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {habits.map((h) => (
                  <li key={h.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-medium text-slate-800">{h.title}</p>
                      <p className="text-xs text-slate-500">
                        {h.frequency} · Streak: {h.streak}
                      </p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => incrementHabit(h)}>
                      Done today
                    </Button>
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
