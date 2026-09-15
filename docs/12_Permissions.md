# Permission & Confirmation Model

## Permission Levels
READ, CREATE, UPDATE, DELETE, SEND, EXECUTE.

## Autonomy
AUTO: permitted without confirmation.
CONFIRM: user confirmation required.
BLOCKED: unavailable.

## Example
Calendar read=auto, create=auto, delete=confirm.
Email read=auto, draft=auto, send=confirm.
WhatsApp draft=auto, send=confirm.

## Approval
Approval requests have unique IDs, expiration, action preview, target, parameters summary, policy reason and audit trail.

## Conflict Resolution
If approvals arrive through multiple channels, use one canonical approval state and deterministic precedence configured by product policy. Once a final state is committed, later contradictory approvals cannot silently reverse it.
