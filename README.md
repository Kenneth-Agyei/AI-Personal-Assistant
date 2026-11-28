# AI Personal Assistant (Kenny AI)

A local-first, secure, modular Personal AI Operating System built with TypeScript, Next.js, SQLite (WAL mode), Drizzle ORM, and the Vercel AI SDK.

## Development Workflow

1. Read `docs/00-context/MASTER_CONTEXT.md` and `docs/00-context/DEVELOPMENT_RULES.md`.
2. Inspect existing source code before making changes.
3. Work incrementally: `INSPECT -> UNDERSTAND -> PLAN -> APPROVE -> IMPLEMENT -> REVIEW -> TEST -> VERIFY -> UPDATE CONTEXT`.
4. Run `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` before committing.
5. Update `docs/00-context/MASTER_CONTEXT.md` after meaningful state or architectural changes.

## Documentation

| Category | Path | Description |
|----------|------|-------------|
| Context | `docs/00-context/` | `MASTER_CONTEXT.md`, `DEVELOPMENT_RULES.md`, `ROADMAP.md` |
| Product | `docs/01-product/` | `PRD.md`, `PRODUCT_FEATURES.md` |
| Architecture | `docs/02-architecture/` | System, technical, database, AI, security, permissions, API, testing, DevOps |
| Modules | `docs/03-modules/` | Memory, agents, tools, automation, notifications, voice, files, research, learning, developer, missions, mobile |
| Design | `docs/04-design/` | UI/UX architecture, IA, design system, wireframes, Canva/Figma reference |
| Archive | `docs/archive/` | Historical Aider sprint prompt artifacts |

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production Next.js bundle |
| `npm run start` | Start production server |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run lint` | Run ESLint |
| `npm run format:check` | Check formatting with Prettier |
| `npm run test` | Run Vitest unit & integration suite |
| `npm run db:generate` | Generate Drizzle migrations |
| `npm run db:migrate` | Apply Drizzle migrations to `data/assistant.db` |
| `npm run db:backup` | Create and verify a local SQLite backup |
| `npm run validate:env` | Validate `.env` / `.env.local` configuration |

## License

Internal use only.
