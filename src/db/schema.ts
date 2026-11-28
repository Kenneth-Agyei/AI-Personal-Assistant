import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name'),
  createdAt: integer('created_at', { mode: 'number' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
});

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: integer('expires_at', { mode: 'number' }).notNull(),
    revokedAt: integer('revoked_at', { mode: 'number' }),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_sessions_user_id').on(table.userId)],
);

export const approvals = sqliteTable(
  'approvals',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sessionId: text('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    toolName: text('tool_name').notNull(),
    argsCanonicalSha256: text('args_canonical_sha256').notNull(),
    argsSummary: text('args_summary').notNull(),
    policyReason: text('policy_reason').notNull(),
    status: text('status', {
      enum: ['pending', 'approved', 'rejected', 'consumed', 'expired'],
    })
      .notNull()
      .default('pending'),
    expiresAt: integer('expires_at', { mode: 'number' }).notNull(),
    decidedAt: integer('decided_at', { mode: 'number' }),
    consumedAt: integer('consumed_at', { mode: 'number' }),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_approvals_user_session_status').on(table.userId, table.sessionId, table.status),
    index('idx_approvals_expires_at').on(table.expiresAt),
  ],
);

export const auditEvents = sqliteTable(
  'audit_events',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    sessionId: text('session_id'),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    status: text('status', {
      enum: ['allowed', 'denied', 'pending', 'executed', 'failed'],
    }).notNull(),
    metadataJson: text('metadata_json').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_audit_events_user_created').on(table.userId, table.createdAt),
    index('idx_audit_events_action').on(table.action),
  ],
);

export const providerConsents = sqliteTable(
  'provider_consents',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    disclosureVersion: text('disclosure_version').notNull(),
    consentedAt: integer('consented_at', { mode: 'number' }).notNull(),
    revokedAt: integer('revoked_at', { mode: 'number' }),
  },
  (table) => [index('idx_provider_consents_user_provider').on(table.userId, table.provider)],
);
