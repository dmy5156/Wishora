# Engineering Instructions

## Primary Objective
Deliver working, tested software.
Do not prioritize architecture over functionality.

## Mandatory Rules
- Inspect the existing repository before editing.
- Verify installed dependency versions.
- Never invent APIs, methods or package exports.
- Implement only the requested feature.
- Do not introduce unnecessary dependencies.
- Do not modify unrelated working functionality.
- Never hardcode secrets.
- Do not hide errors using TypeScript any,
  ts-ignore or empty catch blocks.

## Verification
After every implementation:
1. Install required dependencies.
2. Run TypeScript type checking.
3. Run lint checks.
4. Run automated tests.
5. Run the production build.
6. Start the application when supported.
7. Verify the affected user flow.
8. Fix discovered errors before finishing.

## Completion Criteria
- No unresolved compilation errors.
- No failing relevant tests.
- No broken imports.
- No placeholder implementations.
- Report actual command outputs.
- Clearly report any verification that could not run.
- Never claim success without evidence.

## Architecture
Keep the application simple.
Use a single Next.js application.
Do not add microservices, Redis, RabbitMQ,
or additional databases unless explicitly requested.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
