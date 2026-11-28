# Tool System

## Tool Contract
name
description
version
input schema
output schema
permissions
confirmation policy
idempotency strategy
timeout
retry policy
audit metadata
execute()

## Categories
Calendar, email, messaging, contacts, web, files, Git/GitHub, tasks, notifications, finance, smart-home and custom tools.

## Tool Gateway
All tool execution passes through:
authentication -> authorization -> policy -> confirmation -> execution -> verification -> audit.

## Simulation
Every tool that can support it should implement a dry-run representation before execution.
