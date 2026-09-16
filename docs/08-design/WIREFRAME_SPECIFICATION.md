# Wireframe Specification

## FOUNDATION

### Desktop Grid
- Purpose: Establish consistent layout boundaries
- Primary user goal: Predictable content placement
- Major sections: Sidebar, header, content area, footer/context
- Important actions: Resize, collapse sidebar
- Important states: Default, collapsed, mobile transition
- Relationships: All desktop views

### Mobile Grid
- Purpose: Mobile layout structure
- Primary user goal: Thumb-friendly interaction
- Major sections: Header, content, bottom nav
- Important actions: Navigation, tap targets
- Important states: Portrait, landscape
- Relationships: All mobile views

### App Shell
- Purpose: Stable application frame
- Primary user goal: Consistent navigation and branding
- Major sections: Navigation, content outlet, notifications, AI trigger
- Important actions: Navigate, open AI, notifications
- Important states: Loading, authenticated, guest
- Relationships: Every screen

### Navigation
- Purpose: Primary and secondary navigation
- Primary user goal: Find features quickly
- Major sections: Nav items, badges, search
- Important actions: Navigate, search, collapse
- Important states: Active, disabled, unread
- Relationships: All areas

### Responsive Shell
- Purpose: Adaptive layout across breakpoints
- Primary user goal: Usable on all devices
- Major sections: Adaptive nav, fluid content
- Important actions: Resize, orientation change
- Important states: Breakpoint transitions
- Relationships: All views

### Typography
- Purpose: Establish visual hierarchy
- Primary user goal: Readable, consistent text
- Major sections: Headings, body, mono, captions
- Important actions: Scale, weight changes
- Important states: Default, emphasized, muted
- Relationships: All screens

### Spacing
- Purpose: Consistent visual rhythm
- Primary user goal: Balanced layouts
- Major sections: Padding, margins, gaps
- Important actions: Adjust for components
- Important states: Compact, comfortable, spacious
- Relationships: All screens

### Colors & Tokens
- Purpose: Consistent visual language
- Primary user goal: Recognizable brand and semantic colors
- Major sections: Primary, secondary, semantic, neutral
- Important actions: Apply tokens to components
- Important states: Light, dark (if supported)
- Relationships: All screens

### Buttons
- Purpose: Interactive actions
- Primary user goal: Trigger actions confidently
- Major sections: Primary, secondary, tertiary, destructive
- Important actions: Click, tap, hover, focus
- Important states: Default, hover, pressed, disabled, loading
- Relationships: All interactive screens

### Inputs
- Purpose: Data entry
- Primary user goal: Enter information accurately
- Major sections: Text fields, selects, toggles, sliders
- Important actions: Type, select, toggle
- Important states: Default, focused, filled, error, disabled
- Relationships: Forms, settings, search

### Cards
- Purpose: Group and display content
- Primary user goal: Consume information efficiently
- Major sections: Header, body, actions, metadata
- Important actions: Click, expand, dismiss
- Important states: Default, selected, hover, loading
- Relationships: Lists, dashboards, AI responses

### Dialogs
- Purpose: Focused interactions
- Primary user goal: Confirm or configure without leaving context
- Major sections: Header, content, actions
- Important actions: Confirm, cancel, close
- Important states: Default, error, loading, destructive warning
- Relationships: All screens requiring confirmation

### Notifications
- Purpose: Alert and inform
- Primary user goal: Stay informed without interruption
- Major sections: List, preferences, channels
- Important actions: Mark read, dismiss, configure
- Important states: Unread, read, archived
- Relationships: Settings, all areas

### Reusable Components
- Purpose: Consistent UI building blocks
- Primary user goal: Rapid, consistent screen assembly
- Major sections: Icons, avatars, tags, dividers, tooltips
- Important actions: Apply, customize
- Important states: Default, interactive, disabled
- Relationships: All screens

## CORE

### Command Center
- Purpose: Dashboard overview
- Primary user goal: See status and act quickly
- Major sections: Stats, recent activity, quick actions, suggestions
- Important actions: Navigate to features, dismiss suggestions
- Important states: Empty, loaded, error
- Relationships: All areas
- Sub-sections:
  - Current/Now view: today's date, weather, brief summary
  - Next Actions: upcoming tasks and deadlines
  - Today's Tasks: prioritized task list
  - Calendar preview: today's events
  - Priorities: flagged items and urgent items
  - AI Suggestions: proactive recommendations
  - Notifications: recent alerts
  - Quick Actions: frequently used commands
  - Assistant Entry Point: floating or prominent AI trigger

### AI Assistant / Chat
- Purpose: Primary AI interaction
- Primary user goal: Communicate with AI naturally
- Major sections: Message list, input, structured UI panels
- Important actions: Send message, regenerate, copy, feedback
- Important states: Streaming, loading, error, empty
- Relationships: All AI-surfaced features
- Sub-sections:
  - Conversation List/History: past conversations, search, new chat
  - Chat Interface: message bubbles, input area, attachments
  - Streaming Response: partial text display, typing indicators
  - Tool/Action Status: tool call visibility, execution status
  - Structured AI Cards: task cards, event cards, mission cards, research cards, memory cards, approval cards, file cards, automation cards
  - Confirmation UI: approve/reject/simulate for AI-proposed actions
  - Errors: error messages with retry
  - Retry: regenerate or re-execute failed actions
  - Undo/Rollback: revert AI-proposed actions

## PRODUCTIVITY

### Tasks
- Purpose: Manage tasks
- Primary user goal: Track to-dos
- Major sections: List, filters, priorities, deadlines
- Important actions: Create, complete, filter, sort
- Important states: Empty, completed, overdue
- Relationships: Missions, calendar, goals, projects, habits, reminders

### Task Details
- Purpose: View/edit task
- Primary user goal: Manage single task
- Major sections: Fields, subtasks, comments, history
- Important actions: Edit, complete, delete, link
- Important states: Editing, viewing
- Relationships: Tasks list, missions, calendar

### Calendar
- Purpose: View schedule
- Primary user goal: Manage time
- Major sections: Day/week/month views, events
- Important actions: Create event, navigate, filter
- Important states: Empty, conflict, selected
- Relationships: Tasks, events, reminders

### Event Details
- Purpose: View/edit event
- Primary user goal: Manage calendar entry
- Major sections: Details, attendees, reminders
- Important actions: Edit, delete, invite
- Important states: Editing, conflict warning
- Relationships: Calendar

### Reminders
- Purpose: Manage reminders
- Primary user goal: Stay on top of time-based triggers
- Major sections: List, filters, schedule, snooze
- Important actions: Create, snooze, dismiss, edit
- Important states: Active, snoozed, dismissed, overdue
- Relationships: Calendar, tasks, notifications

### People/Contacts
- Purpose: Manage contacts/people
- Primary user goal: Track relationships
- Major sections: List, details, interactions
- Important actions: Add, edit, link memories
- Important states: Empty, linked
- Relationships: Memory, messages, projects

### Projects
- Purpose: Track projects
- Primary user goal: Monitor progress
- Major sections: List, details, tasks, files
- Important actions: Create, update, archive
- Important states: Active, completed
- Relationships: Tasks, missions, files, goals

### Goals
- Purpose: Define objectives
- Primary user goal: Set direction
- Major sections: Goal list, progress, milestones
- Important actions: Create, update, complete
- Important states: Active, completed
- Relationships: Missions, tasks, projects

### Habits
- Purpose: Track habits
- Primary user goal: Build consistent routines
- Major sections: Habit list, frequency, streaks
- Important actions: Create, mark complete, edit, delete
- Important states: Active, streak, broken
- Relationships: Tasks, goals, progress

## PERSONAL CONTEXT

### Memory
- Purpose: Review stored memories
- Primary user goal: Understand context
- Major sections: List, search, filters, confidence
- Important actions: Search, filter, view details, delete
- Important states: Empty, sensitive
- Relationships: AI Assistant, people, projects, goals

### Memory Details
- Purpose: Inspect single memory
- Primary user goal: Verify accuracy
- Major sections: Content, source, confidence, sensitivity
- Important actions: Edit, delete, dismiss
- Important states: Verified, unverified
- Relationships: Memory list

### People
- Purpose: Manage contacts/people
- Primary user goal: Track relationships
- Major sections: List, details, interactions
- Important actions: Add, edit, link memories
- Important states: Empty, linked
- Relationships: Memory, messages

### Projects
- Purpose: Track projects
- Primary user goal: Monitor progress
- Major sections: List, details, tasks, files
- Important actions: Create, update, archive
- Important states: Active, completed
- Relationships: Tasks, missions, files

### Goals
- Purpose: Define objectives
- Primary user goal: Set direction
- Major sections: Goal list, progress, milestones
- Important actions: Create, update, complete
- Important states: Active, completed
- Relationships: Missions, tasks

## EXECUTION

### Missions
- Purpose: Track outcomes
- Primary user goal: Complete missions
- Major sections: List, milestones, progress, dependencies
- Important actions: Create, update status, decompose
- Important states: Active, completed, blocked
- Relationships: Tasks, automations

### Mission Details
- Purpose: Inspect mission
- Primary user goal: Track progress
- Major sections: Milestones, tasks, history
- Important actions: Update, link tasks, complete
- Important states: In progress, completed
- Relationships: Missions list, tasks

### Automations
- Purpose: Manage automations
- Primary user goal: Automate workflows
- Major sections: List, triggers, conditions, actions
- Important actions: Create, toggle, edit, delete
- Important states: Active, paused, error
- Relationships: Automation builder, history

### Automation Builder
- Purpose: Create automation
- Primary user goal: Define workflow
- Major sections: Trigger, conditions, actions, test
- Important actions: Add step, test, save, enable
- Important states: Draft, testing, active
- Relationships: Automations list

### Automation Execution History
- Purpose: Review runs
- Primary user goal: Debug automations
- Major sections: Runs, status, logs, errors
- Important actions: Retry, view log, cancel
- Important states: Success, failed, pending
- Relationships: Automations

## AI SYSTEM

### Agents
- Purpose: Manage AI agents
- Primary user goal: Delegate tasks
- Major sections: Agent list, capabilities, status
- Important actions: Create, configure, run, monitor
- Important states: Active, idle, error
- Relationships: Agent details, activity

### Agent Details
- Purpose: Inspect agent
- Primary user goal: Understand agent
- Major sections: Config, history, permissions
- Important actions: Edit, delete, run
- Important states: Configured, active
- Relationships: Agents list

### Agent Activity
- Purpose: Monitor agent actions
- Primary user goal: Verify behavior
- Major sections: Log, status, results
- Important actions: Filter, retry, approve
- Important states: Running, completed, failed
- Relationships: Agents, approvals

### Approvals
- Purpose: Review approvals
- Primary user goal: Confirm consequential actions
- Major sections: Queue, context, options
- Important actions: Approve, reject, simulate
- Important states: Pending, approved, rejected
- Relationships: Agent activity, automations

## KNOWLEDGE

### Files
- Purpose: Manage files
- Primary user goal: Upload and organize
- Major sections: List, upload, folders
- Important actions: Upload, delete, search
- Important states: Empty, processing
- Relationships: File viewer, research

### File Viewer
- Purpose: Inspect file content
- Primary user goal: Read/analyze file
- Major sections: Content, metadata, analysis
- Important actions: Download, share, analyze
- Important states: Loading, error
- Relationships: Files list

### Research
- Purpose: Conduct research
- Primary user goal: Gather information
- Major sections: Sessions, sources, reports
- Important actions: Start research, save sources, generate report
- Important states: Searching, compiling
- Relationships: Research results, reports

### Research Results
- Purpose: View findings
- Primary user goal: Evaluate information
- Major sections: Summary, sources, citations
- Important actions: Save, cite, refine
- Important states: Partial, complete
- Relationships: Research, reports

### Research Report
- Purpose: Review report
- Primary user goal: Use findings
- Major sections: Report content, references, actions
- Important actions: Export, share, regenerate
- Important states: Draft, final
- Relationships: Research

## LEARNING

### Learning Dashboard
- Purpose: Overview of learning
- Primary user goal: Track progress
- Major sections: Stats, active plans, recommendations
- Important actions: Start study, view plans
- Important states: Empty, active
- Relationships: Learning plan, study session

### Learning Plan
- Purpose: Follow a plan
- Primary user goal: Complete curriculum
- Major sections: Modules, progress, quizzes
- Important actions: Start module, take quiz
- Important states: In progress, completed
- Relationships: Study session, quiz

### Study Session
- Purpose: Active learning
- Primary user goal: Learn material
- Major sections: Content, exercises, notes
- Important actions: Next, hint, mark complete
- Important states: Active, paused
- Relationships: Learning plan

### Quiz
- Purpose: Test knowledge
- Primary user goal: Verify understanding
- Major sections: Questions, answers, feedback
- Important actions: Answer, submit, review
- Important states: In progress, graded
- Relationships: Learning plan

### Progress
- Purpose: Review achievements
- Primary user goal: See growth
- Major sections: Stats, streaks, certificates
- Important actions: Share, continue
- Important states: Completed, in progress
- Relationships: Learning dashboard

## DEVELOPER

### Developer Dashboard
- Purpose: Overview of dev activity
- Primary user goal: Monitor projects
- Major sections: Repos, recent activity, alerts
- Important actions: Refresh, link repo
- Important states: Empty, syncing
- Relationships: Project details, code assistant

### Project Details
- Purpose: Inspect project
- Primary user goal: Understand codebase
- Major sections: Structure, recent changes, tests
- Important actions: Explore, search code
- Important states: Loading, error
- Relationships: Developer dashboard

### Code Assistant
- Purpose: Get code help
- Primary user goal: Understand/modify code
- Major sections: Query, explanation, suggestions
- Important actions: Ask, apply suggestion, copy
- Important states: Streaming, error
- Relationships: Project details

### Git/Test Activity
- Purpose: Review VCS and tests
- Primary user goal: Verify changes
- Major sections: Commits, test results, coverage
- Important actions: View diff, rerun tests
- Important states: Passing, failing
- Relationships: Developer dashboard

### Developer Activity
- Purpose: Review developer actions
- Primary user goal: Track productivity
- Major sections: Activity log, contributions, reviews
- Important actions: Filter, refresh
- Important states: Active, idle
- Relationships: Developer dashboard

## FINANCE

### Finance Dashboard
- Purpose: Financial overview
- Primary user goal: Understand finances
- Major sections: Summary, recent transactions, alerts
- Important actions: View details, add transaction
- Important states: Empty, loaded
- Relationships: Expenses, budgets, bills

### Expenses
- Purpose: Track spending
- Primary user goal: Monitor expenses
- Major sections: List, categories, filters
- Important actions: Add, edit, categorize
- Important states: Empty, categorized
- Relationships: Finance dashboard, budgets

### Budgets
- Purpose: Set limits
- Primary user goal: Control spending
- Major sections: Budget list, progress, alerts
- Important actions: Create, adjust, view details
- Important states: Under, over, at limit
- Relationships: Expenses, finance dashboard

### Bills
- Purpose: Manage bills
- Primary user goal: Pay on time
- Major sections: Upcoming, paid, overdue
- Important actions: Mark paid, snooze, add
- Important states: Pending, paid, overdue
- Relationships: Finance dashboard

### Reports
- Purpose: Analyze finances
- Primary user goal: Gain insights
- Major sections: Charts, summaries, exports
- Important actions: Generate, export, filter
- Important states: Generating, complete
- Relationships: Finance dashboard

### Savings Goals
- Purpose: Track savings targets
- Primary user goal: Build financial reserves
- Major sections: Goal list, progress, contributions
- Important actions: Create, contribute, update
- Important states: Active, completed, behind
- Relationships: Finance dashboard, budgets

### Transaction/Action Confirmation
- Purpose: Confirm financial actions
- Primary user goal: Verify transactions before execution
- Major sections: Details, amount, recipient, confirmation
- Important actions: Confirm, cancel
- Important states: Pending confirmation, confirmed, cancelled
- Relationships: Expenses, bills, budgets

## SYSTEM

### Notifications
- Purpose: Review alerts
- Primary user goal: Stay informed
- Major sections: List, read/unread, preferences
- Important actions: Mark read, configure, dismiss
- Important states: Unread, read
- Relationships: Settings

### Profile
- Purpose: Manage account
- Primary user goal: Update personal info
- Major sections: Details, avatar, password
- Important actions: Save, change password
- Important states: Editing, saved
- Relationships: Settings

### AI Preferences
- Purpose: Configure AI behavior
- Primary user goal: Customize AI
- Major sections: Provider, model, temperature, defaults
- Important actions: Save, test
- Important states: Saved, error
- Relationships: Settings

### Integrations
- Purpose: Manage connections
- Primary user goal: Connect services
- Major sections: List, status, auth
- Important actions: Connect, disconnect, test
- Important states: Connected, error
- Relationships: Settings

### Permissions
- Purpose: Control access
- Primary user goal: Manage security
- Major sections: Current permissions, requests
- Important actions: Grant, revoke, review
- Important states: Active, pending
- Relationships: Privacy & Security

### Privacy & Security
- Purpose: Manage privacy
- Primary user goal: Control data
- Major sections: Data controls, audit log, retention
- Important actions: Export, delete, review logs
- Important states: Active, pending deletion
- Relationships: Settings

### Data Export
- Purpose: Export user data
- Primary user goal: Obtain data copy
- Major sections: Available data, format options
- Important actions: Request export, download
- Important states: Processing, ready
- Relationships: Privacy & Security

### Data Export/Delete
- Purpose: Full data management
- Primary user goal: Control all personal data
- Major sections: Export, delete, schedule, confirmation
- Important actions: Export, request deletion, confirm
- Important states: Processing, ready, pending deletion
- Relationships: Privacy & Security

### Connected Services
- Purpose: Manage third-party connections
- Primary user goal: View and manage linked services
- Major sections: Service list, status, auth, permissions
- Important actions: Connect, disconnect, re-authenticate
- Important states: Connected, error, expired
- Relationships: Integrations, Settings

### Settings
- Purpose: Application configuration
- Primary user goal: Customize app behavior
- Major sections: Profile, AI preferences, integrations, permissions, privacy
- Important actions: Save, reset, test
- Important states: Saved, error
- Relationships: All areas

## USER FLOWS

### Flow 1: AI Assistant → Confirmation → Execution → Verification
- User sends message to AI Assistant
- AI proposes an action (e.g., create task, send email)
- UI presents confirmation dialog with action details
- User approves or rejects
- On approval, action executes with status indicator
- Verification summary displayed post-execution
- Audit trail recorded and visible

### Flow 2: Mission → Milestones → Tasks → Execution → Progress
- User views Mission list
- Selects a mission to see milestones
- Milestones contain linked tasks
- User completes tasks and updates milestones
- Progress tracked visually
- Mission status updates automatically

### Flow 3: Automation → Trigger → Conditions → AI Decision → Approval → Action → Verification → Audit
- User creates automation with trigger, conditions, and actions
- Trigger fires based on conditions
- AI evaluates and makes a decision
- If consequential, approval required
- User approves/rejects
- Action executes
- Verification confirms success
- Audit log records entire chain

### Flow 4: Memory → Search → View → Edit/Delete/Privacy
- User searches memories
- Selects a memory to view details
- Can edit content, delete, or adjust privacy
- Sensitivity classification visible
- Source and confidence displayed
- Privacy controls per memory

### Flow 5: Research → Sources → Results → Report → Save/Export
- User starts a research session
- Adds sources and searches
- Reviews results with citations
- Generates a report
- Saves or exports the report
- Sources remain linked

### Flow 6: Learning → Plan → Study Session → Quiz → Progress
- User selects a learning plan
- Enters a study session
- Takes quizzes within the session
- Progress tracked and updated
- Achievements and streaks recorded

### Flow 7: Agent → Permissions → Activity → Approval/Intervention
- User views agent list and selects an agent
- Reviews permissions and configuration
- Monitors agent activity
- Intervenes when approval needed
- Activity log available for audit

### Flow 8: Files → Upload → Analysis → AI Interaction
- User uploads a file
- System processes and analyzes
- AI interacts with file content
- Results displayed in structured cards
- User can download, share, or further analyze

### Flow 9: Calendar → Event → Conflict/Availability → Confirmation
- User views calendar
- Creates or edits an event
- System checks for conflicts and availability
- Conflict warning displayed if applicable
- User confirms or adjusts
- Event saved with status

### Flow 10: Settings → Integrations → Permissions/Privacy
- User navigates to Settings
- Selects Integrations to manage connected services
- Reviews permissions for each service
- Adjusts privacy settings
- Saves configuration
- Connected services status updated
