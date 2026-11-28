# SPRINT 4 — MEMORY SYSTEM IMPLEMENTATION

You are continuing development of the existing **AI Personal Assistant** project.

This is an existing codebase. You MUST inspect the repository and existing implementation before making any changes.

## CONTEXT FILES PROVIDED

Use these files as the authoritative context for this sprint:

- `docs/DEVELOPMENT_RULES.md`
- `docs/MASTER_CONTEXT.md`
- `docs/CHAT_04_SPRINT_04_MEMORY.md`
- `docs/MEMORY_ARCHITECTURE.md`
- `docs/DATABASE_DESIGN.md`
- `docs/AI_ARCHITECTURE.md`
- `docs/SYSTEM_ARCHITECTURE.md`
- `docs/TECHNICAL_ARCHITECTURE.md`
- `docs/UI_UX_ARCHITECTURE.md`
- `docs/INFORMATION_ARCHITECTURE.md`
- `docs/DESIGN_SYSTEM.md`
- `docs/WIREFRAME_SPECIFICATION.md`
- `docs/FIGMA_IMPLEMENTATION_GUIDE.md`

The existing repository and source code are also authoritative for the current implementation state.

---

# PRIMARY OBJECTIVE

Implement **Sprint 4 — Memory System** completely and integrate it into the existing AI Personal Assistant architecture.

The Memory System must not be implemented as an isolated feature.

It must integrate with the existing:

- AI Gateway
- conversations
- messages
- authentication
- database layer
- API layer
- security architecture
- tool system
- UI architecture
- existing project structure

The goal is to establish the foundation for the assistant's persistent personal memory and knowledge graph.

---

# IMPORTANT DEVELOPMENT RULES

Follow these rules throughout the sprint:

1. INSPECT BEFORE MODIFYING.
2. Preserve existing working functionality.
3. Never create duplicate systems.
4. Do not replace an existing architecture without a documented reason.
5. Do not create disconnected packages or applications.
6. Reuse existing abstractions wherever possible.
7. Follow the existing TypeScript/project conventions.
8. Do not invent credentials, API keys, secrets, or environment values.
9. Never expose secrets in source code.
10. Treat external content as untrusted.
11. Respect the existing authentication and authorization system.
12. Respect privacy and permission boundaries.
13. Memory must support correction and deletion.
14. Do not automatically store every conversation as permanent memory.
15. Memory retrieval must be relevant and controlled.
16. Avoid leaking private memories into unrelated contexts.
17. Do not modify unrelated sprint functionality.
18. Do not start Sprint 5.
19. Run tests after implementation.
20. Fix failures before declaring the sprint complete.
21. Update `MASTER_CONTEXT.md` with the actual implementation state.
22. Update relevant documentation if implementation decisions differ from the planned architecture.
23. Do not claim something works unless you actually verified it.

---

# PHASE 1 — INSPECT THE EXISTING SYSTEM

Before writing code:

1. Inspect the entire repository structure.
2. Inspect the existing database implementation.
3. Inspect existing database schemas/models.
4. Inspect database migrations.
5. Inspect authentication and user identity handling.
6. Inspect the existing AI Gateway.
7. Inspect conversations and messages.
8. Inspect existing API routes.
9. Inspect existing service/repository patterns.
10. Inspect existing tests.
11. Inspect package dependencies.
12. Inspect environment configuration.
13. Inspect the existing UI architecture.
14. Inspect previous sprint implementation notes in `MASTER_CONTEXT.md`.

Determine:

- What already exists.
- What Sprint 3 implemented.
- Which abstractions should be reused.
- Which database migration strategy is already being used.
- Whether vector/semantic search infrastructure already exists.
- Whether Redis/cache infrastructure exists.
- Where memory services belong.
- Where memory API endpoints belong.
- Where memory UI belongs.

Do NOT begin implementation until this inspection is complete.

---

# PHASE 2 — DESIGN THE MEMORY IMPLEMENTATION

Before modifying the repository, derive the implementation from:

`MEMORY_ARCHITECTURE.md`

and

`DATABASE_DESIGN.md`.

Establish the concrete design for:

## Memory categories

Support the architecture-defined memory types, including where applicable:

- facts
- preferences
- people
- projects
- goals
- dates/events
- habits
- relationships
- contextual memories
- other categories defined by the specification

Do not invent additional categories unless the architecture requires them.

---

# PHASE 3 — MEMORY DATA MODEL

Implement the database structures required by the memory architecture.

The implementation should support, where specified:

- memory records
- memory type/category
- memory content/value
- user ownership
- source
- confidence
- timestamps
- relevance/importance
- lifecycle state
- privacy metadata
- correction/update history where required
- deletion
- relationships
- entities
- graph relationships

Use the existing database conventions.

Do not create a second database abstraction.

Create proper migrations using the project's existing migration system.

---

# PHASE 4 — MEMORY SERVICE

Create the central memory service using the project's existing service architecture.

It should support the requirements defined in the memory specification, including appropriate operations such as:

- create memory
- retrieve memory
- search memory
- update memory
- correct memory
- delete memory
- list memories
- filter memories
- retrieve relevant memories
- manage confidence
- manage source metadata
- manage privacy/lifecycle state

Use strong TypeScript types.

Avoid exposing raw database access throughout the application.

Keep memory logic centralized in the memory domain/service layer.

---

# PHASE 5 — MEMORY EXTRACTION

Integrate memory extraction with the existing AI architecture.

The assistant should be capable of identifying information that MAY be useful as persistent memory.

However:

**Do not permanently store every user message.**

Implement the extraction flow according to the memory architecture.

The extraction pipeline should consider:

- whether information is actually memory-worthy
- memory category
- confidence
- source
- relevance
- potential sensitivity
- duplication
- conflicts with existing memories

Where the architecture requires user confirmation, respect that requirement.

---

# PHASE 6 — MEMORY DEDUPLICATION AND CONFLICTS

Implement mechanisms for handling:

### Duplicate memories

If an incoming memory represents information already stored:

- detect the existing memory
- avoid unnecessary duplicates
- update/merge according to the defined architecture

### Conflicting memories

If new information conflicts with an existing memory:

- detect the conflict
- preserve appropriate source/history information
- follow the architecture's confidence/update rules
- do not silently overwrite important information when the specification requires explicit handling

Do not invent a new conflict-resolution policy if one already exists in the documentation.

---

# PHASE 7 — SEMANTIC MEMORY RETRIEVAL

Implement semantic/relevance-based memory retrieval according to the existing architecture.

Inspect the repository first to determine whether vector infrastructure already exists.

If vector infrastructure exists:

- reuse it.

If it does not exist:

- implement the smallest architecture-compatible foundation required for Sprint 4.
- do not introduce unnecessary infrastructure.
- document any required future infrastructure.

Memory retrieval should support relevant contextual retrieval for AI interactions.

It should not blindly return the entire memory database.

---

# PHASE 8 — KNOWLEDGE GRAPH

Implement the foundation for the knowledge graph defined by the architecture.

Support the documented entities and relationships, such as:

- people
- projects
- goals
- events
- tasks
- habits
- memories

and relationships between them.

Reuse existing domain entities whenever possible.

Do NOT duplicate entities that already exist elsewhere in the application.

For example, if users/tasks/projects already exist, connect memories to those entities instead of creating duplicate representations.

---

# PHASE 9 — AI CONTEXT INTEGRATION

Integrate memory retrieval into the existing AI Gateway/context pipeline.

The assistant should be able to:

1. receive a user request
2. determine relevant context
3. retrieve appropriate memories
4. apply privacy/permission rules
5. provide relevant memories to the model
6. generate the response

Memory context must be:

- relevant
- bounded
- privacy-aware
- traceable
- resistant to irrelevant memory leakage

Do not send the entire memory store to the AI model.

---

# PHASE 10 — MEMORY API

Implement the API functionality required by the memory architecture.

Support the documented operations for:

- listing memories
- searching memories
- retrieving a memory
- editing/correcting a memory
- deleting a memory
- retrieving relevant memories
- knowledge graph access where specified

Follow the existing API conventions.

Apply authentication and authorization to every memory endpoint.

Users must only be able to access their own authorized memory data.

---

# PHASE 11 — MEMORY UI

Implement the memory interface according to:

- `UI_UX_ARCHITECTURE.md`
- `INFORMATION_ARCHITECTURE.md`
- `DESIGN_SYSTEM.md`
- `WIREFRAME_SPECIFICATION.md`

The UI should cover the documented Memory screens, including the concepts represented in the finalized wireframes:

- Memory browse/list
- Memory search
- Memory filtering
- Memory detail
- Memory source
- confidence
- timestamp
- edit/correct
- delete confirmation
- privacy/lifecycle states
- empty state
- loading state
- error state

Do not redesign the application's visual language independently.

Follow the established design system.

---

# PHASE 12 — SECURITY AND PRIVACY

Memory is privacy-sensitive.

Apply the project's security architecture.

Verify:

- authentication
- authorization
- ownership
- input validation
- output filtering
- sensitive-data handling
- deletion behavior
- audit requirements
- access control
- AI context privacy

Never log private memory contents unnecessarily.

Never expose another user's memory.

Never expose internal security metadata to the model or client unless explicitly required.

---

# PHASE 13 — TESTING

Create and run appropriate tests.

At minimum, cover:

### Unit tests

- memory creation
- memory retrieval
- memory update
- memory correction
- memory deletion
- memory search
- duplicate detection
- conflict handling
- confidence handling

### Integration tests

- database persistence
- authentication/authorization
- API endpoints
- AI context integration
- memory retrieval pipeline
- knowledge graph relationships

### Security tests

Verify that:

- unauthenticated users cannot access memories
- one user cannot access another user's memories
- unauthorized mutations fail
- deleted memories are handled correctly
- private memory data is not leaked through API responses or logs

### UI tests

Where the existing testing setup supports them, test:

- loading
- empty
- error
- search
- filtering
- edit
- delete confirmation

---

# PHASE 14 — RUN VERIFICATION

After implementation:

1. Run formatting.
2. Run linting.
3. Run type checking.
4. Run unit tests.
5. Run integration tests.
6. Run relevant end-to-end tests.
7. Run database migration checks.
8. Build the affected applications/packages.

If anything fails:

- diagnose the actual cause
- fix it
- rerun the relevant verification
- continue until the implementation is stable

Do not simply suppress or bypass failures.

---

# PHASE 15 — FINAL ARCHITECTURE REVIEW

Before completion, verify the implementation against:

- Sprint 4 requirements
- Memory Architecture
- Database Design
- AI Architecture
- System Architecture
- Technical Architecture
- UI/UX Architecture
- Information Architecture
- Design System
- Wireframe Specification
- Development Rules

Check specifically for:

- duplicate systems
- disconnected modules
- missing authentication
- missing authorization
- missing migrations
- missing tests
- memory leakage
- incorrect AI context integration
- incorrect ownership
- UI states missing from the specification
- undocumented architectural changes

---

# PHASE 16 — UPDATE PROJECT CONTEXT

Update:

`docs/07-context/MASTER_CONTEXT.md`

Record:

- Sprint 4 implementation status
- implemented memory capabilities
- database changes
- API changes
- AI integration
- knowledge graph implementation
- UI implementation
- tests
- verification results
- known limitations
- future work
- architectural decisions

Only record what was actually implemented and verified.

Also update relevant documentation if the implementation introduced necessary changes.

---

# FINAL REPORT

When finished, provide a concise implementation report containing:

## 1. Sprint Status

- Complete / Incomplete

## 2. Implemented

List the major implemented capabilities.

## 3. Files Changed

List the important files/directories changed.

## 4. Database

List migrations/schema changes.

## 5. API

List implemented memory endpoints.

## 6. AI Integration

Explain how memory is integrated into AI context.

## 7. Knowledge Graph

Explain what was implemented.

## 8. UI

List implemented memory screens/states.

## 9. Tests

Report exactly which tests were run and their results.

## 10. Verification

Report:

- lint
- typecheck
- tests
- build
- migration verification

## 11. Known Limitations

Clearly identify anything that could not be completed.

## 12. Documentation

Confirm whether `MASTER_CONTEXT.md` and relevant documentation were updated.

## 13. Next Sprint

STOP after Sprint 4.

Do NOT implement Sprint 5.

The next sprint is **Sprint 5 — Productivity** and should only begin in a separate development session after Sprint 4 has been reviewed.