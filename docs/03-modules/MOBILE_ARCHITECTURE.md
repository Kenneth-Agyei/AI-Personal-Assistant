# Mobile & Multi-Device Architecture

## Clients
Responsive web plus Android/mobile client.

## Shared Backend
Authentication, data, AI, integrations, notifications and synchronization remain server-backed where appropriate.

## Sync
Local cache -> change queue -> server -> conflict resolution -> acknowledgement.

## Offline
Support notes, tasks, cached conversations and other low-risk features where feasible. Never assume an offline client has authority for high-risk actions.
