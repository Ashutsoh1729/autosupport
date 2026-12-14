<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Communication

- Answer very short until the user asks for more detail.

## Database migrations

- Always create migrations with `npx drizzle-kit generate` from `src/lib/db/schema.ts`, and apply them with `npx drizzle-kit migrate`.
- Never hand-write migration SQL files, and never hand-edit `drizzle/meta/*` snapshots or `_journal.json`. Keep the migration tracker in sync so `migrate` never replays already-applied migrations.
- If custom SQL is genuinely needed, generate an empty migration with `drizzle-kit generate --custom` (still through drizzle) rather than creating a file by hand.
## UI conventions

- Use a shadcn `Dialog` (`src/components/ui/dialog.tsx`) for simple input operations — roughly 1–4 short fields (create, rename, etc.). Put the input(s) inside the dialog with Cancel/Save actions; avoid bare inline inputs for these.
- For row actions, use a shadcn `DropdownMenu` (3-dot `MoreVerticalIcon`) trigger; keep any input in a dialog opened from that menu, not inline in the row.
