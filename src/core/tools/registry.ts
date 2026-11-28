import { tool, type ToolSet } from 'ai';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { approvals } from '@/db/schema';
import { CalendarService } from '@/modules/calendar/service';
import { CommunicationService } from '@/modules/communication/service';
import { FileService } from '@/modules/files/service';
import { FinanceService } from '@/modules/finance/service';
import { LearningService } from '@/modules/learning/service';
import { MemoryService } from '@/modules/memory/service';
import { MissionService } from '@/modules/missions/service';
import { ProductivityService } from '@/modules/productivity/service';
import { ResearchService } from '@/modules/research/service';
import {
  executeToolThroughGateway,
  type GatewayExecutionResult,
  type ToolContract,
  type ToolExecutionContext,
} from './gateway';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyToolContract = ToolContract<any, any>;

function defineTool<TInput extends z.ZodTypeAny, TOutput>(
  contract: ToolContract<TInput, TOutput>,
): ToolContract<TInput, TOutput> {
  return contract;
}

const memorySearchTool = defineTool({
  name: 'memory_search',
  description: 'Search the user’s non-sensitive saved memories using keywords (bounded read).',
  version: '1.0.0',
  riskTier: 'read',
  policyReason: 'Bounded local memory read',
  inputSchema: z.object({
    query: z.string().trim().min(1).max(200),
    limit: z.number().int().min(1).max(10).optional(),
  }),
  summarizeArgs: (input) => `Search memories for "${input.query}"`,
  execute: (ctx, input) => {
    const svc = new MemoryService(ctx.db, ctx.sqlite);
    return svc.searchMemories(ctx.userId, input.query, {
      limit: input.limit ?? 5,
      includeSensitive: false,
    });
  },
});

const tasksListTool = defineTool({
  name: 'tasks_list',
  description: 'List the user’s current tasks, optionally filtered by status.',
  version: '1.0.0',
  riskTier: 'read',
  policyReason: 'Bounded local task read',
  inputSchema: z.object({
    status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
  }),
  summarizeArgs: (input) => `List tasks${input.status ? ` (status: ${input.status})` : ''}`,
  execute: (ctx, input) => {
    const svc = new ProductivityService(ctx.db);
    return svc.listTasks(ctx.userId, input.status, 25);
  },
});

const calendarListEventsTool = defineTool({
  name: 'calendar_list_events',
  description: 'List local calendar events within an optional ISO date range.',
  version: '1.0.0',
  riskTier: 'read',
  policyReason: 'Bounded local calendar read',
  inputSchema: z.object({
    startIso: z.string().datetime().optional(),
    endIso: z.string().datetime().optional(),
  }),
  summarizeArgs: (input) =>
    `List calendar events (${input.startIso ?? 'any'} to ${input.endIso ?? 'any'})`,
  execute: (ctx, input) => {
    const svc = new CalendarService(ctx.db);
    return svc.listEvents(ctx.userId, {
      start: input.startIso ? Date.parse(input.startIso) : undefined,
      end: input.endIso ? Date.parse(input.endIso) : undefined,
      limit: 30,
    });
  },
});

const remindersListTool = defineTool({
  name: 'reminders_list',
  description: 'List the user’s local reminders.',
  version: '1.0.0',
  riskTier: 'read',
  policyReason: 'Bounded local reminder read',
  inputSchema: z.object({
    completed: z.boolean().optional(),
  }),
  summarizeArgs: () => 'List reminders',
  execute: (ctx, input) => {
    const svc = new CalendarService(ctx.db);
    return svc.listReminders(ctx.userId, input.completed);
  },
});

const memoryCreateTool = defineTool({
  name: 'memory_create',
  description: 'Save a durable personal memory or preference after user confirmation.',
  version: '1.0.0',
  riskTier: 'confirm',
  policyReason: 'Persisting long-term personal memory requires explicit confirmation',
  inputSchema: z.object({
    category: z.enum([
      'fact',
      'preference',
      'person',
      'project',
      'goal',
      'event',
      'habit',
      'decision',
      'context',
    ]),
    content: z.string().trim().min(1).max(1000),
  }),
  summarizeArgs: (input) => `Save ${input.category} memory: "${input.content.slice(0, 80)}"`,
  execute: (ctx, input) => {
    const svc = new MemoryService(ctx.db, ctx.sqlite);
    const created = svc.createMemory(ctx.userId, {
      category: input.category,
      content: input.content,
      source: 'assistant_tool',
    });
    return { id: created.id, content: created.content, category: created.category };
  },
  verify: (ctx, _input, output) => {
    const svc = new MemoryService(ctx.db, ctx.sqlite);
    return svc.getMemoryById(output.id, ctx.userId) !== null;
  },
});

const taskCreateTool = defineTool({
  name: 'task_create',
  description: 'Create a new task in the user’s productivity list (requires user confirmation).',
  version: '1.0.0',
  riskTier: 'confirm',
  policyReason: 'Creating tasks via AI requires explicit user confirmation',
  inputSchema: z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().max(2000).optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
    deadlineIso: z.string().datetime().optional(),
  }),
  summarizeArgs: (input) => `Create task "${input.title}" (${input.priority ?? 'medium'})`,
  execute: (ctx, input) => {
    const svc = new ProductivityService(ctx.db);
    const task = svc.createTask(ctx.userId, {
      title: input.title,
      description: input.description ?? null,
      priority: input.priority ?? 'medium',
      deadline: input.deadlineIso ? Date.parse(input.deadlineIso) : null,
    });
    return { id: task.id, title: task.title, status: task.status };
  },
  verify: (ctx, _input, output) => {
    const svc = new ProductivityService(ctx.db);
    return svc.getTaskById(output.id, ctx.userId) !== null;
  },
});

const calendarCreateEventTool = defineTool({
  name: 'calendar_create_event',
  description: 'Schedule a local calendar event (requires user confirmation).',
  version: '1.0.0',
  riskTier: 'confirm',
  policyReason: 'Modifying calendar schedule requires explicit user confirmation',
  inputSchema: z.object({
    title: z.string().trim().min(1).max(200),
    startIso: z.string().datetime(),
    endIso: z.string().datetime(),
    location: z.string().max(300).optional(),
  }),
  summarizeArgs: (input) => `Schedule "${input.title}" (${input.startIso} → ${input.endIso})`,
  execute: (ctx, input) => {
    const svc = new CalendarService(ctx.db);
    const startTime = Date.parse(input.startIso);
    const endTime = Date.parse(input.endIso);
    const conflicts = svc.checkConflicts(ctx.userId, startTime, endTime);
    const event = svc.createEvent(ctx.userId, {
      title: input.title,
      startTime,
      endTime,
      location: input.location ?? null,
    });
    return { id: event.id, title: event.title, conflicts: conflicts.length };
  },
  verify: (ctx, _input, output) => {
    const svc = new CalendarService(ctx.db);
    return svc.getEventById(output.id, ctx.userId) !== null;
  },
});

const externalWebFetchTool = defineTool({
  name: 'external_web_fetch',
  description: 'Fetch an external URL (currently blocked by default local-first policy).',
  version: '1.0.0',
  riskTier: 'blocked',
  policyReason: 'Unapproved external web fetches are blocked by security policy',
  inputSchema: z.object({ url: z.string().url() }),
  summarizeArgs: (input) => `Fetch URL ${input.url}`,
  execute: (): unknown => {
    throw new Error('Blocked tool should never execute');
  },
});

const filesSearchTool = defineTool({
  name: 'files_search',
  description: 'Search indexed text chunks inside the user’s uploaded files (bounded read).',
  version: '1.0.0',
  riskTier: 'read',
  policyReason: 'Bounded local file-chunk search',
  inputSchema: z.object({
    query: z.string().trim().min(1).max(200),
    limit: z.number().int().min(1).max(10).optional(),
  }),
  summarizeArgs: (input) => `Search uploaded files for "${input.query}"`,
  execute: (ctx, input) => {
    const svc = new FileService(ctx.db, ctx.sqlite);
    return svc.searchChunks(ctx.userId, input.query, input.limit ?? 5);
  },
});

const researchCreateSessionTool = defineTool({
  name: 'research_create_session',
  description: 'Create a structured research session (requires user confirmation).',
  version: '1.0.0',
  riskTier: 'confirm',
  policyReason: 'Creating persistent research sessions requires user confirmation',
  inputSchema: z.object({
    title: z.string().trim().min(1).max(200),
    question: z.string().trim().min(1).max(1000),
  }),
  summarizeArgs: (input) => `Create research session "${input.title}"`,
  execute: (ctx, input) => {
    const svc = new ResearchService(ctx.db);
    return svc.createSession(ctx.userId, input);
  },
  verify: (ctx, _input, output) => {
    return new ResearchService(ctx.db).getSessionWithSources(output.id, ctx.userId) !== null;
  },
});

const peopleBirthdaysTool = defineTool({
  name: 'people_birthdays',
  description: 'List contacts with upcoming birthdays within the specified number of days.',
  version: '1.0.0',
  riskTier: 'read',
  policyReason: 'Bounded local contact birthday lookup',
  inputSchema: z.object({
    daysAhead: z.number().int().min(1).max(365).optional(),
  }),
  summarizeArgs: (input) => `List birthdays in next ${input.daysAhead ?? 30} days`,
  execute: (ctx, input) => {
    const svc = new CommunicationService(ctx.db);
    return svc.getUpcomingBirthdays(ctx.userId, input.daysAhead ?? 30);
  },
});

const missionsListTool = defineTool({
  name: 'missions_list',
  description: 'List active and completed multi-step missions with milestones.',
  version: '1.0.0',
  riskTier: 'read',
  policyReason: 'Bounded local read of user missions',
  inputSchema: z.object({}),
  summarizeArgs: () => 'List user missions',
  execute: (ctx) => {
    const svc = new MissionService(ctx.db);
    return svc.listMissions(ctx.userId);
  },
});

const learningDueFlashcardsTool = defineTool({
  name: 'learning_due_flashcards',
  description: 'List flashcards currently due for spaced-repetition review.',
  version: '1.0.0',
  riskTier: 'read',
  policyReason: 'Bounded local read of due flashcards',
  inputSchema: z.object({}),
  summarizeArgs: () => 'List due flashcards',
  execute: (ctx) => {
    const svc = new LearningService(ctx.db);
    return svc.getDueFlashcards(ctx.userId);
  },
});

const financeOverviewTool = defineTool({
  name: 'finance_overview',
  description: 'Read local finance summary (totals, budgets, unpaid bills, savings goals).',
  version: '1.0.0',
  riskTier: 'read',
  policyReason: 'Bounded local read-only financial summary',
  inputSchema: z.object({}),
  summarizeArgs: () => 'Summarize local finance overview',
  execute: (ctx) => {
    const svc = new FinanceService(ctx.db);
    return svc.getOverview(ctx.userId);
  },
});

const messageCreateDraftTool = defineTool({
  name: 'message_create_draft',
  description:
    'Create an email or WhatsApp message draft without sending (requires user confirmation).',
  version: '1.0.0',
  riskTier: 'confirm',
  policyReason: 'Creating communication drafts requires user confirmation',
  inputSchema: z.object({
    personId: z.string().trim().min(1).optional(),
    channel: z.enum(['email', 'whatsapp']),
    recipient: z.string().trim().min(1).max(200),
    subject: z.string().trim().max(200).optional(),
    body: z.string().trim().min(1).max(4000),
  }),
  summarizeArgs: (input) => `Create ${input.channel} draft for ${input.recipient}`,
  execute: (ctx, input) => {
    const svc = new CommunicationService(ctx.db);
    return svc.createDraft(ctx.userId, input);
  },
  verify: (ctx, _input, output) => {
    return new CommunicationService(ctx.db).listDrafts(ctx.userId).some((d) => d.id === output.id);
  },
});

const missionCreateTool = defineTool({
  name: 'mission_create',
  description: 'Create a new outcome-driven mission (requires user confirmation).',
  version: '1.0.0',
  riskTier: 'confirm',
  policyReason: 'Creating persistent missions requires user confirmation',
  inputSchema: z.object({
    title: z.string().trim().min(1).max(200),
    outcome: z.string().trim().min(1).max(2000),
    targetDate: z.number().int().optional(),
  }),
  summarizeArgs: (input) => `Create mission "${input.title}"`,
  execute: (ctx, input) => {
    const svc = new MissionService(ctx.db);
    return svc.createMission(ctx.userId, input);
  },
  verify: (ctx, _input, output) => {
    return new MissionService(ctx.db).listMissions(ctx.userId).some((m) => m.id === output.id);
  },
});

const financeAddTransactionTool = defineTool({
  name: 'finance_add_transaction',
  description:
    'Log a personal expense or income entry in local records (requires user confirmation).',
  version: '1.0.0',
  riskTier: 'confirm',
  policyReason: 'Financial record mutations require user confirmation',
  inputSchema: z.object({
    kind: z.enum(['expense', 'income']),
    category: z.string().trim().min(1).max(100),
    amountCents: z.number().int().positive(),
    description: z.string().trim().min(1).max(300),
  }),
  summarizeArgs: (input) =>
    `Record ${input.kind} $${(input.amountCents / 100).toFixed(2)} (${input.category})`,
  execute: (ctx, input) => {
    const svc = new FinanceService(ctx.db);
    return svc.addTransaction(ctx.userId, input);
  },
  verify: (ctx, _input, output) => {
    return new FinanceService(ctx.db)
      .getOverview(ctx.userId)
      .transactions.some((t) => t.id === output.id);
  },
});

const messageSendDraftTool = defineTool({
  name: 'message_send_draft',
  description:
    'Dispatch an approved email or WhatsApp draft via configured connector (strictly requires explicit user confirmation).',
  version: '1.0.0',
  riskTier: 'confirm',
  policyReason: 'External communication dispatch requires explicit Tier-2 user confirmation',
  inputSchema: z.object({
    draftId: z.string().trim().min(1),
  }),
  summarizeArgs: (input) => `Send message draft ${input.draftId}`,
  execute: async (ctx, input) => {
    const svc = new CommunicationService(ctx.db);
    return svc.sendDraft(ctx.userId, input.draftId);
  },
  verify: (ctx, input) => {
    return new CommunicationService(ctx.db)
      .listDrafts(ctx.userId)
      .some((d) => d.id === input.draftId && d.status === 'sent');
  },
});

const CONTRACTS: AnyToolContract[] = [
  memorySearchTool,
  tasksListTool,
  calendarListEventsTool,
  remindersListTool,
  filesSearchTool,
  peopleBirthdaysTool,
  missionsListTool,
  learningDueFlashcardsTool,
  financeOverviewTool,
  memoryCreateTool,
  taskCreateTool,
  calendarCreateEventTool,
  researchCreateSessionTool,
  messageCreateDraftTool,
  messageSendDraftTool,
  missionCreateTool,
  financeAddTransactionTool,
  externalWebFetchTool,
];

export const TOOL_REGISTRY = new Map<string, AnyToolContract>(CONTRACTS.map((c) => [c.name, c]));

/**
 * Builds an AI SDK ToolSet routed strictly through the centralized Tool Gateway.
 */
export function buildAiSdkTools(ctx: ToolExecutionContext): ToolSet {
  const result: ToolSet = {};
  for (const contract of CONTRACTS) {
    if (contract.riskTier === 'blocked') continue;
    result[contract.name] = tool({
      description: contract.description,
      inputSchema: contract.inputSchema,
      execute: async (input) => {
        const res = await executeToolThroughGateway(ctx, contract, input);
        if (res.ok) {
          return {
            status: res.status,
            verified: res.verified,
            data: res.data,
            auditId: res.auditId,
          };
        }
        if (res.status === 'approval_required') {
          return {
            status: 'approval_required',
            approvalId: res.approval.id,
            toolName: res.approval.toolName,
            argsSummary: res.approval.argsSummary,
            policyReason: res.approval.policyReason,
            expiresAt: res.approval.expiresAt,
          };
        }
        return { status: res.status, code: res.code, message: res.message };
      },
    });
  }
  return result;
}

/**
 * Executes a Tier-2 tool after explicit approval using atomic single-use consumption.
 */
export async function executeApprovedTool(
  ctx: ToolExecutionContext,
  approvalId: string,
  rawArgs: unknown,
): Promise<GatewayExecutionResult> {
  const row = ctx.db.select().from(approvals).where(eq(approvals.id, approvalId)).get();
  if (!row) {
    return {
      ok: false,
      status: 'denied',
      code: 'NOT_FOUND',
      message: 'Approval request not found',
    };
  }
  const contract = TOOL_REGISTRY.get(row.toolName);
  if (!contract) {
    return {
      ok: false,
      status: 'failed',
      code: 'UNKNOWN_TOOL',
      message: `Tool '${row.toolName}' is not registered`,
    };
  }
  return executeToolThroughGateway(ctx, contract, rawArgs, { approvalId });
}
