import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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

export const conversations = sqliteTable(
  'conversations',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull().default('New Chat'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_conversations_user_updated').on(table.userId, table.updatedAt)],
);

export const messages = sqliteTable(
  'messages',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['system', 'user', 'assistant', 'tool'] }).notNull(),
    content: text('content').notNull(),
    toolCallsJson: text('tool_calls_json'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_messages_conversation_created').on(table.conversationId, table.createdAt)],
);

export const modelConfigs = sqliteTable('model_configs', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull().default('openai'),
  model: text('model').notNull().default('gpt-4o-mini'),
  temperature: real('temperature').notNull().default(0.7),
  maxTokens: integer('max_tokens').notNull().default(2048),
  updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
});

export const memories = sqliteTable(
  'memories',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    category: text('category', {
      enum: [
        'fact',
        'preference',
        'person',
        'project',
        'goal',
        'event',
        'habit',
        'decision',
        'context',
      ],
    })
      .notNull()
      .default('fact'),
    content: text('content').notNull(),
    source: text('source').notNull().default('user_input'),
    confidence: real('confidence').notNull().default(1.0),
    relevance: real('relevance').notNull().default(0.5),
    lifecycleState: text('lifecycle_state', { enum: ['active', 'archived', 'conflicted'] })
      .notNull()
      .default('active'),
    privacyLevel: text('privacy_level', { enum: ['private', 'standard', 'sensitive'] })
      .notNull()
      .default('standard'),
    metadataJson: text('metadata_json').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_memories_user_state').on(table.userId, table.lifecycleState),
    index('idx_memories_user_category').on(table.userId, table.category),
  ],
);

export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    priority: text('priority', { enum: ['low', 'medium', 'high', 'urgent'] })
      .notNull()
      .default('medium'),
    status: text('status', { enum: ['pending', 'in_progress', 'completed', 'cancelled'] })
      .notNull()
      .default('pending'),
    deadline: integer('deadline', { mode: 'number' }),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_tasks_user_status').on(table.userId, table.status)],
);

export const goals = sqliteTable(
  'goals',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    targetDate: integer('target_date', { mode: 'number' }),
    status: text('status', { enum: ['active', 'completed', 'archived'] })
      .notNull()
      .default('active'),
    progress: real('progress').notNull().default(0),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_goals_user_status').on(table.userId, table.status)],
);

export const habits = sqliteTable(
  'habits',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    frequency: text('frequency', { enum: ['daily', 'weekly', 'monthly'] })
      .notNull()
      .default('daily'),
    streak: integer('streak').notNull().default(0),
    lastCompletedAt: integer('last_completed_at', { mode: 'number' }),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_habits_user').on(table.userId)],
);

export const calendarConnections = sqliteTable(
  'calendar_connections',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull().default('google'),
    accountEmail: text('account_email'),
    accessTokenEncrypted: text('access_token_encrypted'),
    refreshTokenEncrypted: text('refresh_token_encrypted'),
    status: text('status').notNull().default('connected'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_calendar_connections_user').on(table.userId)],
);

export const calendarEvents = sqliteTable(
  'calendar_events',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    connectionId: text('connection_id').references(() => calendarConnections.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    description: text('description'),
    startTime: integer('start_time', { mode: 'number' }).notNull(),
    endTime: integer('end_time', { mode: 'number' }).notNull(),
    timezone: text('timezone').notNull().default('UTC'),
    location: text('location'),
    status: text('status', { enum: ['confirmed', 'tentative', 'cancelled'] })
      .notNull()
      .default('confirmed'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_calendar_events_user_start').on(table.userId, table.startTime)],
);

export const reminders = sqliteTable(
  'reminders',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    reminderTime: integer('reminder_time', { mode: 'number' }).notNull(),
    completed: integer('completed', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_reminders_user_time').on(table.userId, table.reminderTime)],
);

export const files = sqliteTable(
  'files',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    originalName: text('original_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storagePath: text('storage_path').notNull(),
    sha256: text('sha256').notNull(),
    extractionStatus: text('extraction_status', {
      enum: ['extracted', 'unsupported_binary', 'failed'],
    }).notNull(),
    summary: text('summary'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_files_user_created').on(table.userId, table.createdAt)],
);

export const documentChunks = sqliteTable(
  'document_chunks',
  {
    id: text('id').primaryKey(),
    fileId: text('file_id')
      .notNull()
      .references(() => files.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    chunkIndex: integer('chunk_index').notNull(),
    content: text('content').notNull(),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_document_chunks_file').on(table.fileId, table.chunkIndex),
    index('idx_document_chunks_user').on(table.userId),
  ],
);

export const researchSessions = sqliteTable(
  'research_sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    question: text('question').notNull(),
    status: text('status', { enum: ['draft', 'active', 'completed'] })
      .notNull()
      .default('active'),
    reportMarkdown: text('report_markdown'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_research_sessions_user_updated').on(table.userId, table.updatedAt)],
);

export const researchSources = sqliteTable(
  'research_sources',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => researchSessions.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    sourceType: text('source_type', { enum: ['url', 'file', 'note'] }).notNull(),
    url: text('url'),
    fileId: text('file_id').references(() => files.id, { onDelete: 'set null' }),
    excerpt: text('excerpt').notNull(),
    reliability: text('reliability', { enum: ['primary', 'secondary', 'unverified'] })
      .notNull()
      .default('secondary'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_research_sources_session').on(table.sessionId)],
);

export const notifications = sqliteTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    priority: text('priority', { enum: ['critical', 'important', 'normal', 'low'] })
      .notNull()
      .default('normal'),
    channel: text('channel', { enum: ['in_app', 'email', 'push'] })
      .notNull()
      .default('in_app'),
    readAt: integer('read_at', { mode: 'number' }),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_notifications_user_created').on(table.userId, table.createdAt)],
);

export const people = sqliteTable(
  'people',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    relationship: text('relationship').notNull().default('contact'),
    email: text('email'),
    phone: text('phone'),
    birthday: text('birthday'),
    notes: text('notes'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_people_user_name').on(table.userId, table.name)],
);

export const messageDrafts = sqliteTable(
  'message_drafts',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    personId: text('person_id').references(() => people.id, { onDelete: 'set null' }),
    channel: text('channel', { enum: ['email', 'whatsapp'] }).notNull(),
    recipient: text('recipient').notNull(),
    subject: text('subject'),
    body: text('body').notNull(),
    status: text('status', { enum: ['draft', 'approved_to_send', 'sent'] })
      .notNull()
      .default('draft'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_message_drafts_user').on(table.userId, table.createdAt)],
);

export const missions = sqliteTable(
  'missions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    outcome: text('outcome').notNull(),
    status: text('status', { enum: ['active', 'completed', 'blocked', 'archived'] })
      .notNull()
      .default('active'),
    progress: real('progress').notNull().default(0),
    targetDate: integer('target_date', { mode: 'number' }),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_missions_user_status').on(table.userId, table.status)],
);

export const missionMilestones = sqliteTable(
  'mission_milestones',
  {
    id: text('id').primaryKey(),
    missionId: text('mission_id')
      .notNull()
      .references(() => missions.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    status: text('status', { enum: ['pending', 'in_progress', 'completed'] })
      .notNull()
      .default('pending'),
    orderIndex: integer('order_index').notNull().default(0),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_mission_milestones_mission').on(table.missionId, table.orderIndex)],
);

export const automations = sqliteTable(
  'automations',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    triggerType: text('trigger_type', {
      enum: ['manual', 'schedule', 'task_overdue', 'birthday', 'calendar_conflict'],
    }).notNull(),
    conditionSummary: text('condition_summary').notNull(),
    actionTool: text('action_tool').notNull(),
    actionArgsJson: text('action_args_json').notNull().default('{}'),
    requiresApproval: integer('requires_approval', { mode: 'boolean' }).notNull().default(true),
    enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_automations_user').on(table.userId)],
);

export const automationRuns = sqliteTable(
  'automation_runs',
  {
    id: text('id').primaryKey(),
    automationId: text('automation_id')
      .notNull()
      .references(() => automations.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mode: text('mode', { enum: ['dry_run', 'live'] }).notNull(),
    status: text('status', {
      enum: ['simulated', 'approval_required', 'executed', 'failed'],
    }).notNull(),
    summary: text('summary').notNull(),
    approvalId: text('approval_id'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_automation_runs_automation').on(table.automationId, table.createdAt)],
);

export const agentRuns = sqliteTable(
  'agent_runs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    agentKey: text('agent_key').notNull(),
    goal: text('goal').notNull(),
    status: text('status', { enum: ['completed', 'approval_required', 'failed'] }).notNull(),
    outputSummary: text('output_summary').notNull(),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_agent_runs_user').on(table.userId, table.createdAt)],
);

export const studyPlans = sqliteTable(
  'study_plans',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    topic: text('topic').notNull(),
    targetDate: integer('target_date', { mode: 'number' }),
    progress: real('progress').notNull().default(0),
    weakTopicsJson: text('weak_topics_json').notNull().default('[]'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_study_plans_user').on(table.userId)],
);

export const flashcards = sqliteTable(
  'flashcards',
  {
    id: text('id').primaryKey(),
    planId: text('plan_id').references(() => studyPlans.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    front: text('front').notNull(),
    back: text('back').notNull(),
    intervalDays: integer('interval_days').notNull().default(1),
    repetitions: integer('repetitions').notNull().default(0),
    nextReviewAt: integer('next_review_at', { mode: 'number' }).notNull(),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_flashcards_user_review').on(table.userId, table.nextReviewAt)],
);

export const repositories = sqliteTable(
  'repositories',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    localPath: text('local_path').notNull(),
    defaultBranch: text('default_branch').notNull().default('main'),
    notes: text('notes'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_repositories_user').on(table.userId)],
);

export const financeTransactions = sqliteTable(
  'finance_transactions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['expense', 'income'] }).notNull(),
    category: text('category').notNull(),
    amountCents: integer('amount_cents').notNull(),
    currency: text('currency').notNull().default('USD'),
    description: text('description').notNull(),
    occurredAt: integer('occurred_at', { mode: 'number' }).notNull(),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_finance_tx_user_occurred').on(table.userId, table.occurredAt)],
);

export const financeBudgets = sqliteTable(
  'finance_budgets',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    category: text('category').notNull(),
    limitCents: integer('limit_cents').notNull(),
    period: text('period', { enum: ['weekly', 'monthly'] })
      .notNull()
      .default('monthly'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_finance_budgets_user').on(table.userId)],
);

export const financeBills = sqliteTable(
  'finance_bills',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    amountCents: integer('amount_cents').notNull(),
    dueDate: integer('due_date', { mode: 'number' }).notNull(),
    paid: integer('paid', { mode: 'boolean' }).notNull().default(false),
    recurring: text('recurring', { enum: ['none', 'monthly', 'yearly'] })
      .notNull()
      .default('monthly'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_finance_bills_user_due').on(table.userId, table.dueDate)],
);

export const financeSavingsGoals = sqliteTable(
  'finance_savings_goals',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    targetCents: integer('target_cents').notNull(),
    currentCents: integer('current_cents').notNull().default(0),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_finance_savings_user').on(table.userId)],
);

export const semanticVectors = sqliteTable(
  'semantic_vectors',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sourceType: text('source_type', { enum: ['memory', 'document_chunk'] }).notNull(),
    sourceId: text('source_id').notNull(),
    dimensions: integer('dimensions').notNull(),
    vectorJson: text('vector_json').notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_semantic_vectors_user_type').on(table.userId, table.sourceType),
    index('idx_semantic_vectors_source').on(table.sourceType, table.sourceId),
  ],
);
