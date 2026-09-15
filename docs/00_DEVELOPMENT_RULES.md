# AI Coding Agent Development Rules

You are implementing a production-grade AI Personal Assistant.

Before every sprint:
1. Read MASTER_CONTEXT.md and all sprint-relevant documents.
2. Inspect the entire existing implementation relevant to the sprint.
3. Identify existing patterns, dependencies, APIs and tests.
4. Do not create parallel/disconnected implementations.

During implementation:
- Preserve working code.
- Prefer small, composable changes.
- Validate inputs and outputs.
- Keep secrets out of source control and logs.
- Add tests for new behavior.
- Keep database migrations reversible where practical.
- Respect permission and confirmation policies.
- Never fake external integration success.

After implementation:
1. Run lint/typecheck/tests/build.
2. Fix all failures caused by your changes.
3. Verify requirements one by one.
4. Perform a security review.
5. Update documentation and MASTER_CONTEXT.md.
6. Summarize changed files, tests, known limitations and next steps.
7. Do not begin the next sprint until verification is complete.
