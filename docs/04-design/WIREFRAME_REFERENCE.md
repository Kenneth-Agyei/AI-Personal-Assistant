# WIREFRAME REFERENCE

**Project:** AI Personal Assistant  
**Purpose:** Bridge the technical design documentation and the finalized visual wireframes.

---

## 1. PURPOSE

This document defines how the AI Personal Assistant project should use its visual wireframes during implementation.

The project has two complementary design sources:

1. **Technical/design documentation** — defines requirements, behavior, architecture, interaction rules, and implementation constraints.
2. **Visual wireframes** — define the intended visual structure, layout, hierarchy, screen composition, and responsive presentation.

Neither source replaces the other.

The implementation must use both.

---

# 2. VISUAL SOURCE

The finalized visual wireframes are maintained in Canva.

**Canva Design:**  
AI Personal Assistant — Low-Fidelity Wireframes

**Design URL:**  
https://www.canva.com/design/DAHVWYZzX-Q

The Canva design contains the project's finalized wireframe specification and visual references across desktop and mobile experiences.

---

# 3. SOURCE-OF-TRUTH HIERARCHY

When implementing the application, use the following hierarchy:

### Level 1 — Security and system constraints

Security, privacy, authorization, authentication, and safety requirements take precedence over visual design.

Relevant documentation includes:

- `SECURITY_ARCHITECTURE.md`
- `PERMISSIONS.md`
- `DEVELOPMENT_RULES.md`

### Level 2 — Product and technical requirements

Functional requirements and architecture are defined by the project's product and technical documentation.

These include:

- PRD
- Product Features
- System Architecture
- Technical Architecture
- Database Design
- AI Architecture
- Memory Architecture
- Agent Architecture
- Tool System
- Automation Engine
- and other applicable specifications

### Level 3 — UI/UX design documentation

The following documents define the intended user experience:

- `UI_UX_ARCHITECTURE.md`
- `INFORMATION_ARCHITECTURE.md`
- `DESIGN_SYSTEM.md`
- `WIREFRAME_SPECIFICATION.md`
- `FIGMA_IMPLEMENTATION_GUIDE.md`

### Level 4 — Visual wireframes

The Canva wireframes provide the visual reference for:

- screen composition
- layout
- hierarchy
- placement
- navigation
- component grouping
- responsive structure
- interaction states
- visual relationships between elements

### Level 5 — Existing implementation

Existing working code should be preserved unless the current sprint explicitly requires modification.

---

# 4. IMPORTANT RULE

The coding agent MUST NOT treat the Canva wireframes as merely inspirational.

When a relevant wireframe exists, it should be treated as the intended visual reference.

However, the coding agent must also follow the technical requirements documented in the repository.

The goal is:

**Technical requirements + documented UX requirements + visual wireframe = implementation**

---

# 5. CONFLICT HANDLING

If a conflict is discovered:

### Case A — Wireframe and technical documentation agree

Implement directly.

### Case B — Wireframe contains a visual detail that is not specified technically

Use the wireframe as the visual reference while preserving the existing architecture.

### Case C — Technical documentation requires behavior not visibly represented in the wireframe

Implement the required behavior.

Do not remove required functionality simply because it is not visible in the wireframe.

### Case D — Wireframe conflicts with security/privacy requirements

Security and privacy requirements take precedence.

### Case E — Wireframe conflicts with existing architecture

Inspect the architecture and determine whether the sprint actually requires architectural modification.

Do not replace existing architecture merely to reproduce a visual design.

### Case F — Ambiguous design detail

Do not invent a major product behavior.

Use the documented UX/technical requirements first and make the smallest reasonable visual implementation.

Document significant assumptions.

---

# 6. VISUAL IMPLEMENTATION PRINCIPLES

When implementing a wireframed screen:

- Preserve the intended information hierarchy.
- Preserve the primary action.
- Preserve the major navigation structure.
- Preserve important grouping of information.
- Preserve documented states.
- Preserve responsive behavior.
- Use the established design system.
- Reuse existing components.
- Avoid unnecessary visual invention.
- Do not introduce unrelated branding.
- Do not introduce presentation/deck navigation into the actual application.
- Do not copy explanatory presentation text into production UI unless it is explicitly part of the product experience.

---

# 7. RESPONSIVE DESIGN

The wireframes represent both desktop and mobile experiences.

The implementation must respect the responsive rules defined by:

`FIGMA_IMPLEMENTATION_GUIDE.md`

and the design documentation.

The mobile baseline is:

**375px**

Important mobile principles include:

- safe-area handling
- minimum touch targets
- persistent mobile navigation where specified
- compact headers
- stacked content
- context-aware assistant access
- mobile-appropriate interaction patterns

Do not simply scale desktop layouts down to mobile.

---

# 8. SCREEN COVERAGE

The wireframe system covers the following major areas:

### Foundations

- typography
- spacing
- colors
- surfaces
- components
- states

### Application Shell

- global navigation
- header
- assistant access
- notifications
- user/account access

### Command Center

- Today overview
- priority tasks
- calendar
- reminders
- AI suggestions
- notifications
- quick actions
- assistant composer

### AI Assistant

- empty state
- active conversation
- streaming response
- tool execution
- citations
- memory/context indicators
- approval requests
- action results
- history
- voice and attachment controls

### Productivity

- Tasks
- Task detail
- Calendar
- Reminders
- Projects
- Goals
- Habits

### Memory

- Memory browse
- Memory search
- Memory filters
- Memory detail
- Memory editing/correction
- Memory deletion
- confidence/source/timestamp information
- privacy/lifecycle states

### Missions

- Mission dashboard
- Mission detail
- milestones
- tasks
- progress
- execution status

### Automations

- automation list
- automation builder
- automation history
- trigger/condition/action flow
- approval states
- execution states

### Agents

- agent directory
- agent detail
- agent execution
- execution status
- results

### Files and Research

- file library
- file search
- file preview
- research workspace
- sources
- evidence
- reports

### Learning

- learning dashboard
- lessons
- quizzes/review
- progress
- learning states

### Developer

- code workspace
- tests
- Git operations
- errors
- development tasks

### Finance

- finance dashboard
- transactions
- transaction detail
- budgets
- savings goals
- bills/subscriptions
- sensitive-action confirmation

### Settings

- profile
- AI settings
- privacy
- integrations
- notifications
- data export
- data deletion

### Mobile

Mobile equivalents cover the documented core and extended application experiences.

---

# 9. STATE COVERAGE

Implement the states documented by the wireframes and design system.

Where applicable, screens should support:

- default
- loading
- empty
- error
- success
- disabled
- selected
- focused
- approval required
- confirmation required
- action in progress
- action completed
- action failed
- permission denied
- offline
- synchronization conflict
- privacy-sensitive state

Do not implement only the happy path.

---

# 10. SPRINT-SPECIFIC USAGE

Do NOT provide every wireframe to the coding agent for every sprint.

Instead, use the wireframe pages relevant to the current sprint.

Example:

### Sprint 4 — Memory

Primary visual reference:

- Memory browse/list
- Memory search
- Memory detail
- Memory edit/correction
- Memory deletion/confirmation
- Memory privacy states
- relevant mobile Memory screens

### Sprint 5 — Productivity

Primary visual reference:

- Tasks
- Task detail
- Calendar
- Reminders
- Projects
- Goals
- Habits
- relevant mobile screens

Continue this principle for subsequent sprints.

---

# 11. MEMORY SPRINT VISUAL REQUIREMENTS

For Sprint 4 specifically, the implementation should visually align with the finalized Memory wireframes.

The Memory experience should provide the concepts shown in the wireframes, including:

- searchable memory collection
- memory categories/types
- filtering
- memory detail
- memory content/value
- source
- confidence
- timestamp
- edit/correct
- deletion
- confirmation
- privacy/lifecycle information
- loading state
- empty state
- error state

The implementation must remain consistent with the Memory Architecture and database model.

---

# 12. COMPONENT REUSE

Before creating a new UI component, inspect the existing component system.

Prefer:

**existing component → existing variant → extend existing component → create new component only when necessary**

Do not create duplicate buttons, inputs, dialogs, cards, navigation elements, or state components.

Follow:

`DESIGN_SYSTEM.md`

---

# 13. ACCESSIBILITY

Visual fidelity must not compromise accessibility.

Follow the documented accessibility requirements.

Pay particular attention to:

- keyboard navigation
- focus states
- semantic structure
- accessible labels
- sufficient contrast
- touch target size
- screen-reader compatibility
- error messaging
- confirmation messaging

---

# 14. PRODUCTION UI VS PRESENTATION CONTENT

The Canva design may contain explanatory labels because it is also a design specification.

The coding agent must distinguish between:

**design documentation content**

and

**actual application UI content.**

Do not copy items such as:

- "Developer Handoff"
- "Presented by"
- presentation navigation
- explanatory design notes
- specification annotations

into the production application unless explicitly required by the product specification.

---

# 15. VISUAL VERIFICATION

After implementing a UI sprint:

1. Run the application.
2. Inspect the implemented screens.
3. Compare them against the relevant wireframes.
4. Check layout and hierarchy.
5. Check navigation.
6. Check responsive behavior.
7. Check states.
8. Check accessibility.
9. Check that no unrelated UI was introduced.
10. Correct significant discrepancies.

The visual comparison is part of implementation verification.

---

# 16. DESIGN CHANGE POLICY

If a visual change is required during implementation:

- determine whether it is local or architectural
- avoid unnecessary redesign
- preserve consistency with the design system
- document significant deviations
- update the relevant design documentation when appropriate

Do not silently establish a new design language inside a single sprint.

---

# 17. FINAL PRINCIPLE

The AI Personal Assistant should feel like **one coherent product**, not a collection of independently generated screens.

Every new screen must therefore fit into:

- the existing application shell
- the information architecture
- the design system
- the interaction model
- the responsive strategy
- the security model
- the existing component system
- the overall Personal AI Operating System experience

The wireframes provide the visual direction.

The documentation provides the requirements.

The existing code provides the implementation context.

The coding agent must reconcile all three carefully before modifying the application.