# Paani Alert
# AI Agent Engineering Instructions

## 1. Project Context

Paani Alert is a Water Point Maintenance Management System, initially focused on Saylani-associated water points in Karachi.

The objective is to manage the complete maintenance lifecycle, from citizen fault reporting to manager-verified repair closure.

Read these documents before making project decisions:
- `client-brief.md`
- `TECH-REQUIREMENTS.md`
- Relevant feature documentation under `specs/`

## 2. Core Development Principles

1. Follow Specification-Driven Development (SDD).
2. Never implement a feature before its specification is approved.
3. Do not invent requirements or operational facts.
4. Do not introduce unnecessary features.
5. Prioritize working functionality over decorative UI.
6. Keep implementation maintainable and testable.
7. Respect the eight-hour hackathon constraint.
8. Explain important technical decisions and their trade-offs.

## 3. Mandatory Feature Workflow

Every feature must have its own folder:

`specs/NN-feature-name/`

Each feature folder must contain:

- `spec.md`: What the feature does, why it is needed, requirements and acceptance criteria.
- `plan.md`: Architecture, implementation approach, affected files and technical decisions.
- `tasks.md`: Small, ordered and verifiable implementation tasks.

Follow this sequence:

1. Understand the feature requirements.
2. Review and approve `spec.md`.
3. Review and approve `plan.md`.
4. Break implementation into tasks.
5. Write or update tests.
6. Implement the feature.
7. Run relevant tests.
8. Review changes and update documentation.
9. Mark the feature complete only after validation.

Do not skip stages without explicit approval.

## 4. Scope Protection

- Do not add unrequested functionality.
- Do not modify unrelated features.
- Do not silently change approved business rules.
- Do not weaken security to make tests pass.
- Do not replace real functionality with mock success responses.
- Raise conflicts between documents before implementation.

## 5. Code Quality

- Use TypeScript strict mode.
- Follow the approved technology stack.
- Use reusable, focused components.
- Keep business logic separate from presentation.
- Validate inputs on the server.
- Handle loading, empty, success and error states.
- Avoid unnecessary dependencies.
- Avoid duplicated logic.
- Use meaningful names and clear code structure.

## 6. Security and Data Integrity

- Never expose secrets or service-role credentials.
- Never commit `.env` files.
- Enforce authorization on the server and database.
- Do not trust client-provided roles or user identifiers.
- Respect Supabase Row Level Security policies.
- Protect citizen complaint tracking information.
- Validate uploaded files.
- Preserve complaint history and audit records.
- Never allow a technician to approve their own repair.

## 7. Testing Rules

- Test important business rules before considering implementation complete.
- Include success, failure and unauthorized-access cases.
- Test complaint status transitions.
- Test role permissions.
- Test repair verification and reopening.
- Never delete or weaken existing tests just to obtain a passing result.
- Report actual test results, never invented results.

## 8. AI Agent Working Rules

Before editing:
- Inspect relevant files and documentation.
- Understand existing implementation.
- Identify files that will be affected.
- Explain the proposed changes.

During implementation:
- Work only on the approved task.
- Keep changes small and focused.
- Do not overwrite unrelated work.
- Ask before making significant architectural changes.

After implementation:
- Run relevant tests and checks.
- Report changed files.
- Report commands executed and actual results.
- Mention remaining issues honestly.

## 9. Git and Version Control

- Use meaningful feature branches.
- Make focused commits.
- Never force-push without approval.
- Never discard existing user changes.
- Do not commit secrets, generated credentials or unnecessary files.
- Keep the main branch stable.

## 10. Communication

- Be concise and technically precise.
- Explain why a change is necessary.
- Identify assumptions explicitly.
- Raise risks and blockers early.
- Never claim something works without verification.
- Do not make additional scope decisions on behalf of the product owner.

## 11. Final Priority

The priority order is:

1. Correct business behavior.
2. Security and data integrity.
3. Complete end-to-end functionality.
4. Testing and reliability.
5. User experience.
6. Optional enhancements.

The goal is a demonstrable, reliable product, not merely generated code.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
