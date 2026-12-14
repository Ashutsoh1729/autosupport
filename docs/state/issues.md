# Issues

Bugs and runtime problems you hit. Capture them here first; when one is ready to work on, turn it into a task in `todo.md` and tick it here so the two stay in sync.

Use this shape for a new entry:

`- [ ] **Short title** — what happened, where (page/command), error or symptom, steps to reproduce.`

## Open

- [ ] _(none yet)_

## Promoted to todo

- [x] Dashboard crashed with `relation "calls" does not exist` — migration `0007_calls-analytics` was generated but not applied; 0005/0006 were hand-written and missing from the migration tracker. Fixed by recording 0005/0006 and applying 0007 with `drizzle-kit migrate`.

## Resolved

_(Moved here once the linked todo is done and shipped → `done.md`.)_
