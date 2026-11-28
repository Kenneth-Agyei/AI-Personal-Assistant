import { randomUUID } from 'crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import {
  financeBills,
  financeBudgets,
  financeSavingsGoals,
  financeTransactions,
} from '@/db/schema';

export class FinanceService {
  constructor(private readonly db: AssistantDatabase) {}

  addTransaction(
    userId: string,
    input: {
      kind: 'expense' | 'income';
      category: string;
      amountCents: number;
      description: string;
      occurredAt?: number;
    },
  ) {
    if (input.amountCents <= 0) throw new Error('Amount must be positive');
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      kind: input.kind,
      category: input.category.trim(),
      amountCents: Math.round(input.amountCents),
      currency: 'USD',
      description: input.description.trim(),
      occurredAt: input.occurredAt ?? now,
      createdAt: now,
    };
    this.db.insert(financeTransactions).values(record).run();
    return record;
  }

  createBudget(
    userId: string,
    input: { category: string; limitCents: number; period?: 'weekly' | 'monthly' },
  ) {
    const record = {
      id: randomUUID(),
      userId,
      category: input.category.trim(),
      limitCents: Math.round(input.limitCents),
      period: input.period ?? ('monthly' as const),
      createdAt: Date.now(),
    };
    this.db.insert(financeBudgets).values(record).run();
    return record;
  }

  createBill(
    userId: string,
    input: {
      name: string;
      amountCents: number;
      dueDate: number;
      recurring?: 'none' | 'monthly' | 'yearly';
    },
  ) {
    const record = {
      id: randomUUID(),
      userId,
      name: input.name.trim(),
      amountCents: Math.round(input.amountCents),
      dueDate: input.dueDate,
      paid: false,
      recurring: input.recurring ?? ('monthly' as const),
      createdAt: Date.now(),
    };
    this.db.insert(financeBills).values(record).run();
    return record;
  }

  markBillPaid(userId: string, billId: string, paid: boolean) {
    const res = this.db
      .update(financeBills)
      .set({ paid })
      .where(and(eq(financeBills.id, billId), eq(financeBills.userId, userId)))
      .run();
    return res.changes > 0;
  }

  createSavingsGoal(
    userId: string,
    input: { name: string; targetCents: number; currentCents?: number },
  ) {
    const record = {
      id: randomUUID(),
      userId,
      name: input.name.trim(),
      targetCents: Math.round(input.targetCents),
      currentCents: Math.max(0, Math.round(input.currentCents ?? 0)),
      createdAt: Date.now(),
    };
    this.db.insert(financeSavingsGoals).values(record).run();
    return record;
  }

  contributeSavings(userId: string, goalId: string, deltaCents: number) {
    const goal = this.db
      .select()
      .from(financeSavingsGoals)
      .where(and(eq(financeSavingsGoals.id, goalId), eq(financeSavingsGoals.userId, userId)))
      .get();
    if (!goal) return null;

    const currentCents = Math.max(0, goal.currentCents + Math.round(deltaCents));
    this.db
      .update(financeSavingsGoals)
      .set({ currentCents })
      .where(eq(financeSavingsGoals.id, goalId))
      .run();
    return { ...goal, currentCents };
  }

  getOverview(userId: string) {
    const transactions = this.db
      .select()
      .from(financeTransactions)
      .where(eq(financeTransactions.userId, userId))
      .orderBy(desc(financeTransactions.occurredAt))
      .limit(50)
      .all();
    const budgets = this.db
      .select()
      .from(financeBudgets)
      .where(eq(financeBudgets.userId, userId))
      .all();
    const bills = this.db
      .select()
      .from(financeBills)
      .where(eq(financeBills.userId, userId))
      .orderBy(asc(financeBills.dueDate))
      .all();
    const savingsGoals = this.db
      .select()
      .from(financeSavingsGoals)
      .where(eq(financeSavingsGoals.userId, userId))
      .all();

    const totalExpenseCents = transactions
      .filter((t) => t.kind === 'expense')
      .reduce((acc, t) => acc + t.amountCents, 0);
    const totalIncomeCents = transactions
      .filter((t) => t.kind === 'income')
      .reduce((acc, t) => acc + t.amountCents, 0);

    const budgetProgress = budgets.map((b) => {
      const spentCents = transactions
        .filter(
          (t) => t.kind === 'expense' && t.category.toLowerCase() === b.category.toLowerCase(),
        )
        .reduce((acc, t) => acc + t.amountCents, 0);
      return { ...b, spentCents };
    });

    return {
      totalExpenseCents,
      totalIncomeCents,
      netCents: totalIncomeCents - totalExpenseCents,
      unpaidBillsCount: bills.filter((b) => !b.paid).length,
      transactions,
      budgets: budgetProgress,
      bills,
      savingsGoals,
    };
  }
}
