# Agent Architecture

## Agents
Research, Calendar, Productivity, Communication, Learning, Developer, Files, Finance and custom agents.

## Orchestration
The main assistant selects an agent or tool based on intent. Agents have narrow responsibilities and explicit tool permissions.

## Agent Contract
Each agent must declare:
- capabilities
- required permissions
- input schema
- output schema
- tools
- confirmation requirements
- timeout/retry behavior

## Guardrails
No agent can grant itself permissions. Agents cannot claim an action succeeded without a verified tool result.
