# Database Design

## Core Entities
User, Profile, Session, Conversation, Message, Memory, MemorySource, Person, Relationship, Project, Decision, Task, Goal, Habit, CalendarConnection, CalendarEvent, Reminder, Contact, MessageDraft, Notification, ApprovalRequest, Tool, ToolPermission, Automation, AutomationRun, Mission, MissionMilestone, File, DocumentChunk, ResearchSession, ResearchSource, StudyPlan, Quiz, Flashcard, Repository, Integration, AuditEvent.

## Rules
- Every user-owned record has ownership/tenant boundaries.
- Use UUIDs or another stable non-guessable identifier.
- Store timestamps in UTC and retain timezone context where scheduling requires it.
- Use soft deletion where recovery/audit requires it.
- Encrypt sensitive integration credentials.
- Never store raw access tokens in ordinary logs.
- Add indexes based on real query patterns.
- Use migrations and transactional integrity.

## Memory
Store memory content, type, source, confidence, status, created/updated timestamps, sensitivity classification and optional embedding reference.
