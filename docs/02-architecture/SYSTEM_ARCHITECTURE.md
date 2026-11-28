# System Architecture

## High-Level Flow
User -> Client -> API/BFF -> Assistant Orchestrator -> Context/Memory -> Planner -> Tool Gateway -> Security Policy -> Tool -> Verification -> Audit -> User.

## Major Components
- Web client
- Mobile client
- API/BFF
- Authentication service
- Assistant orchestrator
- AI gateway
- Conversation service
- Memory service
- Knowledge graph service
- Planning/mission service
- Tool registry
- Permission/policy engine
- Confirmation service
- Automation scheduler
- Notification service
- Integration adapters
- File service
- Search/research service
- Analytics service
- Audit service

## Architectural Requirements
- Clear module boundaries.
- Typed contracts.
- Dependency inversion for providers.
- Idempotent actions where possible.
- Background jobs for long-running work.
- Centralized authorization.
- Observability throughout.
- No integration may bypass policy enforcement.

## Deployment
Prefer a modular monolith initially, with clear internal boundaries. Extract services only when operationally justified.
