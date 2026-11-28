import { randomUUID } from 'crypto';
import { desc, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { auditEvents } from '@/db/schema';

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|apikey|api_key|authorization|cookie|credential/i;

/**
 * Recursively redacts sensitive fields before writing audit metadata.
 */
export function redactSensitiveMetadata(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveMetadata(item));
  }
  if (typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        output[key] = '[REDACTED]';
      } else {
        output[key] = redactSensitiveMetadata(val);
      }
    }
    return output;
  }
  return value;
}

export interface AuditInput {
  userId?: string | null;
  sessionId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  status: 'allowed' | 'denied' | 'pending' | 'executed' | 'failed';
  metadata?: Record<string, unknown>;
}

/**
 * Appends an immutable audit event to SQLite with sensitive fields redacted.
 */
export function recordAuditEvent(db: AssistantDatabase, input: AuditInput): string {
  const id = randomUUID();
  const safeMeta = input.metadata ? redactSensitiveMetadata(input.metadata) : {};
  db.insert(auditEvents)
    .values({
      id,
      userId: input.userId ?? null,
      sessionId: input.sessionId ?? null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      status: input.status,
      metadataJson: JSON.stringify(safeMeta),
      createdAt: Date.now(),
    })
    .run();
  return id;
}

/**
 * Lists recent audit events owned by the given user.
 */
export function listUserAuditEvents(db: AssistantDatabase, userId: string, limit = 50) {
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  return db
    .select()
    .from(auditEvents)
    .where(eq(auditEvents.userId, userId))
    .orderBy(desc(auditEvents.createdAt))
    .limit(safeLimit)
    .all();
}
