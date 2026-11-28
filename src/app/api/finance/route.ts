import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { parseReceiptText } from '@/modules/finance/receipt';
import { FinanceService } from '@/modules/finance/service';

const financeActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('transaction'),
    kind: z.enum(['expense', 'income']),
    category: z.string().trim().min(1).max(100),
    amountCents: z.number().int().positive(),
    description: z.string().trim().min(1).max(300),
    occurredAt: z.number().int().optional(),
  }),
  z.object({
    action: z.literal('budget'),
    category: z.string().trim().min(1).max(100),
    limitCents: z.number().int().positive(),
    period: z.enum(['weekly', 'monthly']).optional(),
  }),
  z.object({
    action: z.literal('bill'),
    name: z.string().trim().min(1).max(160),
    amountCents: z.number().int().positive(),
    dueDate: z.number().int(),
    recurring: z.enum(['none', 'monthly', 'yearly']).optional(),
  }),
  z.object({
    action: z.literal('bill_paid'),
    billId: z.string().trim().min(1),
    paid: z.boolean(),
  }),
  z.object({
    action: z.literal('savings_goal'),
    name: z.string().trim().min(1).max(160),
    targetCents: z.number().int().positive(),
    currentCents: z.number().int().nonnegative().optional(),
  }),
  z.object({
    action: z.literal('savings_contribute'),
    goalId: z.string().trim().min(1),
    deltaCents: z.number().int(),
  }),
  z.object({
    action: z.literal('parse_receipt'),
    receiptText: z.string().trim().min(1).max(20000),
  }),
]);

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json(new FinanceService(db).getOverview(auth.user.id));
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, financeActionSchema);
  if (!parsed.ok) return parsed.response;

  const svc = new FinanceService(db);
  switch (parsed.data.action) {
    case 'transaction': {
      const transaction = svc.addTransaction(auth.user.id, parsed.data);
      return NextResponse.json({ transaction }, { status: 201 });
    }
    case 'budget': {
      const budget = svc.createBudget(auth.user.id, parsed.data);
      return NextResponse.json({ budget }, { status: 201 });
    }
    case 'bill': {
      const bill = svc.createBill(auth.user.id, parsed.data);
      return NextResponse.json({ bill }, { status: 201 });
    }
    case 'bill_paid': {
      const updated = svc.markBillPaid(auth.user.id, parsed.data.billId, parsed.data.paid);
      if (!updated) return jsonError('Bill not found', 'NOT_FOUND', 404);
      return NextResponse.json({ updated: true });
    }
    case 'savings_goal': {
      const goal = svc.createSavingsGoal(auth.user.id, parsed.data);
      return NextResponse.json({ goal }, { status: 201 });
    }
    case 'savings_contribute': {
      const goal = svc.contributeSavings(auth.user.id, parsed.data.goalId, parsed.data.deltaCents);
      if (!goal) return jsonError('Savings goal not found', 'NOT_FOUND', 404);
      return NextResponse.json({ goal });
    }
    case 'parse_receipt': {
      const preview = parseReceiptText(parsed.data.receiptText);
      return NextResponse.json({ preview });
    }
  }
}
