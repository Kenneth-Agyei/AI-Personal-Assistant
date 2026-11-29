'use client';

import { CheckCircle2, DollarSign, PiggyBank, Receipt } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface FinanceOverview {
  totalExpenseCents: number;
  totalIncomeCents: number;
  netCents: number;
  unpaidBillsCount: number;
  transactions: Array<{
    id: string;
    kind: 'expense' | 'income';
    category: string;
    amountCents: number;
    description: string;
  }>;
  budgets: Array<{
    id: string;
    category: string;
    limitCents: number;
    spentCents: number;
    period: string;
  }>;
  bills: Array<{
    id: string;
    name: string;
    amountCents: number;
    dueDate: number;
    paid: boolean;
  }>;
  savingsGoals: Array<{
    id: string;
    name: string;
    targetCents: number;
    currentCents: number;
  }>;
}

function formatUsd(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export default function FinancePage() {
  const [overview, setOverview] = useState<FinanceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [category, setCategory] = useState('Groceries');
  const [amountUsd, setAmountUsd] = useState('');
  const [description, setDescription] = useState('');

  const [budgetCategory, setBudgetCategory] = useState('');
  const [budgetLimitUsd, setBudgetLimitUsd] = useState('');

  const [billName, setBillName] = useState('');
  const [billAmountUsd, setBillAmountUsd] = useState('');
  const [billDueDate, setBillDueDate] = useState('');

  const [goalName, setGoalName] = useState('');
  const [goalTargetUsd, setGoalTargetUsd] = useState('');
  const [receiptText, setReceiptText] = useState('');

  async function parseReceipt(e: React.FormEvent) {
    e.preventDefault();
    if (!receiptText.trim()) return;
    setError(null);
    const res = await fetch('/api/finance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'parse_receipt', receiptText }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.preview) {
      setError(data.error ?? 'Unable to parse receipt text');
      return;
    }
    setKind('expense');
    setCategory(data.preview.suggestedCategory ?? 'General');
    if (data.preview.amountCents) {
      setAmountUsd((data.preview.amountCents / 100).toFixed(2));
    }
    setDescription(data.preview.description ?? 'Receipt entry');
  }

  async function refresh() {
    const res = await fetch('/api/finance', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load finance overview');
    setOverview(await res.json());
  }

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch('/api/finance', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load finance overview');
        const data = await res.json();
        if (active) setOverview(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load finance data');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  async function postAction(payload: Record<string, unknown>) {
    setError(null);
    const res = await fetch('/api/finance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? 'Action failed');
      return false;
    }
    await refresh();
    return true;
  }

  async function addTransaction(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = Math.round(Number(amountUsd) * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      setError('Enter a valid positive amount');
      return;
    }
    const ok = await postAction({
      action: 'transaction',
      kind,
      category,
      amountCents,
      description,
    });
    if (ok) {
      setAmountUsd('');
      setDescription('');
    }
  }

  async function addBudget(e: React.FormEvent) {
    e.preventDefault();
    const limitCents = Math.round(Number(budgetLimitUsd) * 100);
    if (!Number.isFinite(limitCents) || limitCents <= 0) return;
    const ok = await postAction({ action: 'budget', category: budgetCategory, limitCents });
    if (ok) {
      setBudgetCategory('');
      setBudgetLimitUsd('');
    }
  }

  async function addBill(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = Math.round(Number(billAmountUsd) * 100);
    const dueMs = billDueDate ? new Date(billDueDate).getTime() : Date.now() + 7 * 86400000;
    if (!Number.isFinite(amountCents) || amountCents <= 0 || !Number.isFinite(dueMs)) return;
    const ok = await postAction({
      action: 'bill',
      name: billName,
      amountCents,
      dueDate: dueMs,
    });
    if (ok) {
      setBillName('');
      setBillAmountUsd('');
      setBillDueDate('');
    }
  }

  async function addGoal(e: React.FormEvent) {
    e.preventDefault();
    const targetCents = Math.round(Number(goalTargetUsd) * 100);
    if (!Number.isFinite(targetCents) || targetCents <= 0) return;
    const ok = await postAction({ action: 'savings_goal', name: goalName, targetCents });
    if (ok) {
      setGoalName('');
      setGoalTargetUsd('');
    }
  }

  return (
    <AppShell
      title="Finance Manager"
      subtitle="Track expenses, income, monthly budgets, bills, and savings goals locally"
    >
      <div className="space-y-6">
        {error ? <Alert tone="danger">{error}</Alert> : null}

        <Alert tone="info">
          Local ledger only: Kenny AI tracks balances, bills, and budgets for awareness and never
          initiates bank transfers or payments autonomously.
        </Alert>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card>
            <p className="text-xs font-medium text-slate-500">Income</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {loading || !overview ? '—' : formatUsd(overview.totalIncomeCents)}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium text-slate-500">Expenses</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {loading || !overview ? '—' : formatUsd(overview.totalExpenseCents)}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium text-slate-500">Net</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {loading || !overview ? '—' : formatUsd(overview.netCents)}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium text-slate-500">Unpaid Bills</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {loading || !overview ? '—' : overview.unpaidBillsCount}
            </p>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
              <DollarSign className="h-4 w-4 text-indigo-600" /> Log Transaction
            </h2>
            <form onSubmit={addTransaction} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  id="tx-kind"
                  name="kind"
                  aria-label="Transaction kind"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as 'expense' | 'income')}
                  className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
                <input
                  id="tx-category"
                  name="category"
                  aria-label="Transaction category"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Category"
                  className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  id="tx-amount"
                  name="amountUsd"
                  aria-label="Transaction amount in dollars"
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amountUsd}
                  onChange={(e) => setAmountUsd(e.target.value)}
                  placeholder="Amount ($)"
                  className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                id="tx-description"
                name="description"
                aria-label="Transaction description"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description"
                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <Button type="submit">Add Entry</Button>
            </form>
            <form onSubmit={parseReceipt} className="mt-4 space-y-2 border-t border-slate-100 pt-3">
              <label htmlFor="receipt-text" className="block text-xs font-medium text-slate-600">
                Receipt Text Extractor (pre-fills fields above for review)
              </label>
              <textarea
                id="receipt-text"
                name="receiptText"
                rows={2}
                value={receiptText}
                onChange={(e) => setReceiptText(e.target.value)}
                placeholder="Paste OCR / receipt text (e.g. Trader Market ... TOTAL $42.75)..."
                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                Extract Into Form
              </Button>
            </form>
          </Card>

          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
              <Receipt className="h-4 w-4 text-indigo-600" /> Track Bill or Budget
            </h2>
            <form onSubmit={addBudget} className="mb-4 flex flex-col gap-2 sm:flex-row">
              <input
                id="budget-category"
                name="budgetCategory"
                aria-label="Budget category"
                required
                value={budgetCategory}
                onChange={(e) => setBudgetCategory(e.target.value)}
                placeholder="Budget category"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                id="budget-limit"
                name="budgetLimitUsd"
                aria-label="Monthly budget limit in dollars"
                required
                type="number"
                step="0.01"
                value={budgetLimitUsd}
                onChange={(e) => setBudgetLimitUsd(e.target.value)}
                placeholder="Monthly limit ($)"
                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-36"
              />
              <Button type="submit" variant="secondary" className="shrink-0">
                Set Budget
              </Button>
            </form>

            <form onSubmit={addBill} className="grid gap-2 sm:grid-cols-3">
              <input
                id="bill-name"
                name="billName"
                aria-label="Bill name"
                required
                value={billName}
                onChange={(e) => setBillName(e.target.value)}
                placeholder="Bill name"
                className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                id="bill-amount"
                name="billAmountUsd"
                aria-label="Bill amount in dollars"
                required
                type="number"
                step="0.01"
                value={billAmountUsd}
                onChange={(e) => setBillAmountUsd(e.target.value)}
                placeholder="Amount ($)"
                className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                id="bill-due-date"
                name="billDueDate"
                aria-label="Bill due date"
                required
                type="date"
                value={billDueDate}
                onChange={(e) => setBillDueDate(e.target.value)}
                className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <Button type="submit" className="sm:col-span-3">
                Add Bill Reminder
              </Button>
            </form>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Bills &amp; Budgets</h2>
            {!overview || (overview.bills.length === 0 && overview.budgets.length === 0) ? (
              <EmptyState title="No bills or budgets" description="Add budgets or bills above." />
            ) : (
              <div className="space-y-3 text-sm">
                {overview.budgets.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <span className="font-medium text-slate-900">{b.category} Budget</span>
                    <Badge tone={b.spentCents > b.limitCents ? 'danger' : 'neutral'}>
                      {formatUsd(b.spentCents)} / {formatUsd(b.limitCents)}
                    </Badge>
                  </div>
                ))}
                {overview.bills.map((bill) => (
                  <div
                    key={bill.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{bill.name}</p>
                      <p className="text-xs text-slate-500">
                        {formatUsd(bill.amountCents)} · Due{' '}
                        {new Date(bill.dueDate).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={bill.paid ? 'secondary' : 'primary'}
                      onClick={() =>
                        postAction({ action: 'bill_paid', billId: bill.id, paid: !bill.paid })
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {bill.paid ? 'Paid' : 'Mark Paid'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
              <PiggyBank className="h-4 w-4 text-indigo-600" /> Savings Goals &amp; Ledger
            </h2>
            <form onSubmit={addGoal} className="mb-4 flex flex-col gap-2 sm:flex-row">
              <input
                id="savings-goal-name"
                name="goalName"
                aria-label="Savings goal name"
                required
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                placeholder="Savings goal"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                id="savings-goal-target"
                name="goalTargetUsd"
                aria-label="Savings target in dollars"
                required
                type="number"
                step="0.01"
                value={goalTargetUsd}
                onChange={(e) => setGoalTargetUsd(e.target.value)}
                placeholder="Target ($)"
                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-32"
              />
              <Button type="submit" variant="secondary" className="shrink-0">
                Add Goal
              </Button>
            </form>

            {overview && overview.savingsGoals.length > 0 ? (
              <div className="mb-4 space-y-2">
                {overview.savingsGoals.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{g.name}</p>
                      <p className="text-xs text-slate-500">
                        {formatUsd(g.currentCents)} / {formatUsd(g.targetCents)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        postAction({
                          action: 'savings_contribute',
                          goalId: g.id,
                          deltaCents: 2500,
                        })
                      }
                    >
                      +$25
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}

            {overview && overview.transactions.length > 0 ? (
              <ul className="space-y-1.5 text-xs">
                {overview.transactions.slice(0, 8).map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between border-b border-slate-100 py-1.5"
                  >
                    <span>
                      <Badge tone={t.kind === 'income' ? 'success' : 'neutral'}>{t.category}</Badge>{' '}
                      {t.description}
                    </span>
                    <span className="font-semibold">
                      {t.kind === 'income' ? '+' : '-'}
                      {formatUsd(t.amountCents)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No transactions yet" description="Log income or expenses above." />
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
