# Security Architecture

## Principles
Least privilege, defense in depth, secure defaults, zero trust between modules, explicit consent for sensitive actions.

## Controls
Authentication, authorization, encrypted secrets, secure sessions, CSRF protection where applicable, rate limiting, input validation, output validation, audit logging, secure headers, dependency scanning, secret scanning.

## AI Security
Treat external content as untrusted. Defend against prompt injection, tool manipulation, data exfiltration and indirect instructions.

## High-Risk Actions
Financial transactions, deleting data, sending consequential communications, changing security settings and unrestricted computer actions require explicit confirmation or stronger controls.
