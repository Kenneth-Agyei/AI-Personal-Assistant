import { randomUUID } from 'crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { providerConsents } from '@/db/schema';
import { recordAuditEvent } from './audit';

export const PROMPT_EGRESS_DISCLOSURE_VERSION = '2026-11-v1';

/**
 * Records explicit user consent for sending prompts/context to a hosted AI provider.
 */
export function grantProviderConsent(
  db: AssistantDatabase,
  userId: string,
  provider: string,
  disclosureVersion = PROMPT_EGRESS_DISCLOSURE_VERSION,
) {
  const id = randomUUID();
  const now = Date.now();
  db.insert(providerConsents)
    .values({
      id,
      userId,
      provider,
      disclosureVersion,
      consentedAt: now,
    })
    .run();

  recordAuditEvent(db, {
    userId,
    action: 'provider_consent.grant',
    resourceType: 'provider_consent',
    resourceId: id,
    status: 'allowed',
    metadata: { provider, disclosureVersion },
  });

  return { id, provider, disclosureVersion, consentedAt: now };
}

/**
 * Checks whether the user has an active (non-revoked) prompt-egress consent for a provider.
 */
export function hasActiveProviderConsent(
  db: AssistantDatabase,
  userId: string,
  provider: string,
): boolean {
  const row = db
    .select({ id: providerConsents.id })
    .from(providerConsents)
    .where(
      and(
        eq(providerConsents.userId, userId),
        eq(providerConsents.provider, provider),
        isNull(providerConsents.revokedAt),
      ),
    )
    .orderBy(desc(providerConsents.consentedAt))
    .get();
  return Boolean(row);
}

/**
 * Revokes all active prompt-egress consents for a provider.
 */
export function revokeProviderConsent(
  db: AssistantDatabase,
  userId: string,
  provider: string,
): number {
  const res = db
    .update(providerConsents)
    .set({ revokedAt: Date.now() })
    .where(
      and(
        eq(providerConsents.userId, userId),
        eq(providerConsents.provider, provider),
        isNull(providerConsents.revokedAt),
      ),
    )
    .run();

  if (res.changes > 0) {
    recordAuditEvent(db, {
      userId,
      action: 'provider_consent.revoke',
      resourceType: 'provider_consent',
      status: 'allowed',
      metadata: { provider },
    });
  }
  return res.changes;
}
