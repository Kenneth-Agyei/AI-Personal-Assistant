# AI Architecture

## Pipeline
Input -> intent/context assembly -> policy pre-check -> model -> structured tool plan -> policy validation -> execution -> verification -> response.

## Requirements
- Structured tool calls.
- Schema validation.
- Model/provider abstraction.
- Token/context budgeting.
- Retrieval augmentation where appropriate.
- Prompt/version registry.
- Model fallback strategy.
- AI evaluation suite.

## Important
The model proposes actions; trusted application code authorizes and executes them. Never allow the model to directly bypass authorization.
