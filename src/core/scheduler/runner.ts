import { getDatabase } from '@/db';
import { AutomationService } from '@/modules/automations/service';
import { ProactiveService } from '@/modules/proactive/service';

/**
 * Runs a proactive notification + scheduled automation tick for a single authenticated session.
 */
export async function runUserAutomationTick(userId: string, sessionId: string) {
  const { db, sqlite } = getDatabase();
  const autoSvc = new AutomationService(db, sqlite);
  const proactiveSvc = new ProactiveService(db);

  const tick = await autoSvc.evaluateScheduledTick(userId, sessionId);
  const proactive = proactiveSvc.dispatchBriefingNotifications(userId);

  return {
    evaluated: tick.evaluated,
    triggered: tick.triggered,
    results: tick.results,
    notificationsCreated: proactive.notificationsCreated,
  };
}
