import type Database from 'better-sqlite3';
import { randomUUID } from 'crypto';
import { desc, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { agentRuns } from '@/db/schema';
import { recordAuditEvent } from '@/core/security/audit';
import { CalendarService } from '@/modules/calendar/service';
import { CommunicationService } from '@/modules/communication/service';
import { FileService } from '@/modules/files/service';
import { FinanceService } from '@/modules/finance/service';
import { LearningService } from '@/modules/learning/service';
import { MemoryService } from '@/modules/memory/service';
import { ProductivityService } from '@/modules/productivity/service';
import { ResearchService } from '@/modules/research/service';

export interface AgentContract {
  key: string;
  name: string;
  role: string;
  capabilities: string[];
  allowedReadTools: string[];
  requiresConfirmationForWrites: boolean;
}

export const AGENT_DIRECTORY: AgentContract[] = [
  {
    key: 'productivity',
    name: 'Productivity Agent',
    role: 'Tasks, goals, habits, and workload triage',
    capabilities: ['list_tasks', 'prioritize_deadlines', 'propose_task_creation'],
    allowedReadTools: ['tasks_list'],
    requiresConfirmationForWrites: true,
  },
  {
    key: 'calendar',
    name: 'Calendar Agent',
    role: 'Schedule analysis, conflict detection, and reminders',
    capabilities: ['list_events', 'detect_conflicts', 'list_reminders'],
    allowedReadTools: ['calendar_list_events', 'reminders_list'],
    requiresConfirmationForWrites: true,
  },
  {
    key: 'research',
    name: 'Research Agent',
    role: 'Session synthesis and citation-grounded summaries',
    capabilities: ['search_files', 'inspect_research_sessions'],
    allowedReadTools: ['files_search'],
    requiresConfirmationForWrites: true,
  },
  {
    key: 'communication',
    name: 'Communication Agent',
    role: 'Birthday checks and message drafting (never sends autonomously)',
    capabilities: ['check_birthdays', 'draft_messages'],
    allowedReadTools: [],
    requiresConfirmationForWrites: true,
  },
  {
    key: 'learning',
    name: 'Learning Agent',
    role: 'Study plans, due flashcard review, and weak-topic tracking',
    capabilities: ['check_due_flashcards', 'review_study_plans'],
    allowedReadTools: [],
    requiresConfirmationForWrites: true,
  },
  {
    key: 'developer',
    name: 'Developer Agent',
    role: 'Bounded read-only repository inspection and diagnostics',
    capabilities: ['inspect_registered_repos'],
    allowedReadTools: [],
    requiresConfirmationForWrites: true,
  },
  {
    key: 'files',
    name: 'File Agent',
    role: 'Indexed document retrieval with chunk citations',
    capabilities: ['search_document_chunks'],
    allowedReadTools: ['files_search'],
    requiresConfirmationForWrites: true,
  },
  {
    key: 'finance',
    name: 'Finance Agent',
    role: 'Budget/bill read-only summary (never executes transfers)',
    capabilities: ['summarize_budgets_and_bills'],
    allowedReadTools: [],
    requiresConfirmationForWrites: true,
  },
];

export class AgentOrchestratorService {
  constructor(
    private readonly db: AssistantDatabase,
    private readonly sqlite: Database.Database,
  ) {}

  listRuns(userId: string) {
    return this.db
      .select()
      .from(agentRuns)
      .where(eq(agentRuns.userId, userId))
      .orderBy(desc(agentRuns.createdAt))
      .limit(30)
      .all();
  }

  /**
   * Executes a narrow, read-bounded specialist agent briefing with zero silent side effects.
   */
  runAgent(userId: string, sessionId: string, agentKey: string, goal: string) {
    const contract = AGENT_DIRECTORY.find((a) => a.key === agentKey);
    if (!contract) {
      throw new Error(`Unknown agent: ${agentKey}`);
    }

    let outputSummary = '';
    switch (agentKey) {
      case 'productivity': {
        const tasks = new ProductivityService(this.db).listTasks(userId, 'pending', 10);
        outputSummary = `Found ${tasks.length} pending task(s): ${tasks.map((t) => t.title).join(', ') || 'none'}.`;
        break;
      }
      case 'calendar': {
        const cal = new CalendarService(this.db);
        const events = cal.listEvents(userId, { limit: 10 });
        const reminders = cal.listReminders(userId, false);
        outputSummary = `Found ${events.length} scheduled event(s) and ${reminders.length} open reminder(s).`;
        break;
      }
      case 'communication': {
        const bdays = new CommunicationService(this.db).getUpcomingBirthdays(userId, 30);
        outputSummary =
          bdays.length > 0
            ? `Upcoming birthdays in 30 days: ${bdays.map((b) => `${b.name} (${b.daysUntil}d)`).join(', ')}.`
            : 'No upcoming birthdays in the next 30 days.';
        break;
      }
      case 'research': {
        const sessions = new ResearchService(this.db).listSessions(userId);
        outputSummary = `${sessions.length} research session(s) on file.`;
        break;
      }
      case 'files': {
        const files = new FileService(this.db, this.sqlite).listFiles(userId);
        const hits = goal.trim()
          ? new FileService(this.db, this.sqlite).searchChunks(userId, goal, 3)
          : [];
        outputSummary = `${files.length} uploaded file(s); ${hits.length} indexed chunk match(es) for goal.`;
        break;
      }
      case 'learning': {
        const due = new LearningService(this.db).getDueFlashcards(userId);
        outputSummary = `${due.length} flashcard(s) due for spaced-repetition review.`;
        break;
      }
      case 'finance': {
        const summary = new FinanceService(this.db).getOverview(userId);
        outputSummary = `Expenses: $${(summary.totalExpenseCents / 100).toFixed(2)}, Income: $${(summary.totalIncomeCents / 100).toFixed(2)}, Unpaid bills: ${summary.unpaidBillsCount}.`;
        break;
      }
      default: {
        const memories = new MemoryService(this.db, this.sqlite).retrieveRelevantForContext(
          userId,
          goal,
          3,
        );
        outputSummary = `Context gathered from ${memories.length} non-sensitive memory item(s).`;
      }
    }

    const record = {
      id: randomUUID(),
      userId,
      agentKey,
      goal: goal.trim(),
      status: 'completed' as const,
      outputSummary,
      createdAt: Date.now(),
    };
    this.db.insert(agentRuns).values(record).run();

    recordAuditEvent(this.db, {
      userId,
      sessionId,
      action: `agent.run.${agentKey}`,
      resourceType: 'agent_run',
      resourceId: record.id,
      status: 'executed',
      metadata: { goal: record.goal },
    });

    return record;
  }
}
