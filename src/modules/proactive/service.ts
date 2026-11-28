import type { AssistantDatabase } from '@/db';
import { CalendarService } from '@/modules/calendar/service';
import { CommunicationService } from '@/modules/communication/service';
import { FinanceService } from '@/modules/finance/service';
import { LearningService } from '@/modules/learning/service';
import { MissionService } from '@/modules/missions/service';
import { ProductivityService } from '@/modules/productivity/service';

/**
 * Generates proactive daily briefings, deadline warnings, and workload insights.
 */
export class ProactiveService {
  constructor(private readonly db: AssistantDatabase) {}

  getDailyBriefing(userId: string, now = Date.now()) {
    const prod = new ProductivityService(this.db);
    const cal = new CalendarService(this.db);
    const comm = new CommunicationService(this.db);
    const learn = new LearningService(this.db);
    const fin = new FinanceService(this.db);
    const mis = new MissionService(this.db);

    const pendingTasks = prod.listTasks(userId, 'pending', 50);
    const overdueTasks = pendingTasks.filter((t) => t.deadline !== null && t.deadline < now);
    const urgentTasks = pendingTasks.filter(
      (t) => t.priority === 'urgent' || t.priority === 'high',
    );

    const upcomingEvents = cal.listEvents(userId, {
      start: now - 60 * 60 * 1000,
      end: now + 48 * 60 * 60 * 1000,
      limit: 20,
    });
    const openReminders = cal.listReminders(userId, false);
    const upcomingBirthdays = comm.getUpcomingBirthdays(userId, 14, new Date(now));
    const dueFlashcards = learn.getDueFlashcards(userId, now);
    const finance = fin.getOverview(userId);
    const activeMissions = mis.listMissions(userId).filter((m) => m.status === 'active');

    const suggestions: string[] = [];
    if (overdueTasks.length > 0) {
      suggestions.push(`${overdueTasks.length} overdue task(s) need attention.`);
    }
    if (upcomingBirthdays.length > 0) {
      suggestions.push(
        `Upcoming birthday: ${upcomingBirthdays[0].name} in ${upcomingBirthdays[0].daysUntil} day(s) — draft a message in People.`,
      );
    }
    if (finance.unpaidBillsCount > 0) {
      suggestions.push(`${finance.unpaidBillsCount} unpaid bill(s) tracked in Finance.`);
    }
    if (dueFlashcards.length > 0) {
      suggestions.push(`${dueFlashcards.length} flashcard(s) ready for spaced-repetition review.`);
    }

    return {
      generatedAt: now,
      workload: {
        pendingTasks: pendingTasks.length,
        overdueTasks: overdueTasks.length,
        highPriorityTasks: urgentTasks.length,
        upcomingEvents48h: upcomingEvents.length,
        openReminders: openReminders.length,
        activeMissions: activeMissions.length,
        dueFlashcards: dueFlashcards.length,
        unpaidBills: finance.unpaidBillsCount,
      },
      upcomingBirthdays,
      suggestions,
    };
  }
}
