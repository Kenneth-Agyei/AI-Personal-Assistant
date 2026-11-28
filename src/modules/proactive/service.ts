import type { AssistantDatabase } from '@/db';
import { CalendarService } from '@/modules/calendar/service';
import { CommunicationService } from '@/modules/communication/service';
import { FinanceService } from '@/modules/finance/service';
import { LearningService } from '@/modules/learning/service';
import { MissionService } from '@/modules/missions/service';
import { NotificationService } from '@/modules/notifications/service';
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

  /**
   * Emits deduplicated in-app notifications for high-signal proactive items within a 12h cooldown.
   */
  dispatchBriefingNotifications(userId: string, now = Date.now()) {
    const briefing = this.getDailyBriefing(userId, now);
    const notif = new NotificationService(this.db);
    const recent = notif
      .listNotifications(userId, false, 30)
      .filter((n) => now - n.createdAt < 12 * 3600 * 1000);
    const recentTitles = new Set(recent.map((n) => n.title));

    const created: Array<{ id: string; title: string }> = [];
    const emit = (title: string, body: string, priority: 'important' | 'normal') => {
      if (recentTitles.has(title)) return;
      const item = notif.createNotification(userId, { title, body, priority, channel: 'in_app' });
      created.push({ id: item.id, title: item.title });
      recentTitles.add(title);
    };

    if (briefing.workload.overdueTasks > 0) {
      emit(
        'Overdue Tasks Warning',
        `You have ${briefing.workload.overdueTasks} overdue task(s) needing review.`,
        'important',
      );
    }
    if (briefing.workload.unpaidBills > 0) {
      emit(
        'Unpaid Bills Reminder',
        `${briefing.workload.unpaidBills} unpaid bill(s) tracked in Finance.`,
        'important',
      );
    }
    if (briefing.upcomingBirthdays.length > 0) {
      const next = briefing.upcomingBirthdays[0];
      emit(
        `Upcoming Birthday: ${next.name}`,
        `${next.name}'s birthday is in ${next.daysUntil} day(s). Draft a message in People.`,
        'normal',
      );
    }
    if (briefing.workload.dueFlashcards > 0) {
      emit(
        'Spaced Repetition Due',
        `${briefing.workload.dueFlashcards} flashcard(s) are ready for review in Learning.`,
        'normal',
      );
    }

    return { briefing, notificationsCreated: created.length, created };
  }
}
