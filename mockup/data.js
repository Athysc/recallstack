// Mock workspace data for the RecallStack UI re-imagining.
// Nothing here touches disk — it is all in-memory sample content.
(function () {
  const DAY = 86400000;
  const now = Date.now();
  const ago = (days, hours = 0) => now - days * DAY - hours * 3600000;
  const dateKey = d => {
    const x = new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  };
  const inDays = n => dateKey(now + n * DAY);

  const workspaces = [
    { id: "work", name: "Work", kind: "data", color: "accent" },
    { id: "personal", name: "Personal", kind: "data", color: "green" },
    { id: "research", name: "Research Vault", kind: "extra", color: "peach" },
    { id: "sys", name: "sys", kind: "system", color: "blue" },
  ];

  const notes = [
    // ── Work ──────────────────────────────────────────────────────────────
    {
      ws: "work", folder: ["Projects", "RecallStack"], title: "UI re-imagining brief", modified: ago(0, 1), tags: ["design", "ux"],
      content: `# UI re-imagining brief

The current UI grew feature by feature. This pass asks: **what would RecallStack look like if it were designed today?**

## Goals
- One obvious place for navigation — a sidebar, not two rows of folder buttons
- Fewer always-visible icons; actions live where they're needed
- Tasks as a board you can *drag*, not a modal list
- Keyboard first: everything reachable from \`Ctrl+K\`

## Principles
1. Files stay canonical — the UI is a lens over plain Markdown
2. Calm by default, powerful on demand
3. Never lose context: tabs survive every view and workspace switch

> Related: [[Tab strip behaviour]], [[Keyboard map]]

## Open questions
- [x] Should Working be a folder or a board lane?
- [ ] Do we keep the Outputs icon in the top bar?
- [ ] Inspector open by default on wide screens?
`,
    },
    {
      ws: "work", folder: ["Projects", "RecallStack"], title: "Tab strip behaviour", modified: ago(1, 3), tags: ["tabs"],
      content: `# Tab strip behaviour

- **Click** a file → opens in the single *preview* tab (italic)
- **Ctrl+click** or double-click → opens a *pinned* tab
- Today's journal is always first and can't be closed
- Pinned tabs from other workspaces stay, shown with a dot

Edge cases are covered in [[UI re-imagining brief]].

\`\`\`ts
function claimTabSlot(pinned: boolean) {
  if (!pinned) return reuseDynamicTab();
  return pushPinnedTab();
}
\`\`\`
`,
    },
    {
      ws: "work", folder: ["Projects", "RecallStack"], title: "Keyboard map", modified: ago(3), tags: ["keyboard"],
      content: `# Keyboard map

| Action | Keys |
|---|---|
| Command palette | Ctrl+K |
| Today | Ctrl+J |
| Tasks | Ctrl+T |

- \`I\` edit · \`Esc\` read
- \`Ctrl+\\\\\` toggle sidebar
`,
    },
    {
      ws: "work", folder: ["Projects", "Atlas API"], title: "Rate limiting design", modified: ago(2, 5), tags: ["api", "design"],
      content: `# Rate limiting design

Token bucket per API key, refilled every second.

## Limits
- Free: **60** req/min
- Pro: **600** req/min

## Notes
Burst handling should degrade gracefully — return \`429\` with a \`Retry-After\` header.

See also [[Postgres connection pooling]].
`,
    },
    {
      ws: "work", folder: ["Projects", "Atlas API"], title: "Release checklist", modified: ago(6), tags: ["release"],
      content: `# Release checklist

- [x] Bump version
- [x] Changelog
- [ ] Smoke test staging
- [ ] Tag + publish
`,
    },
    {
      ws: "work", folder: ["Meetings"], title: "Weekly sync — platform", modified: ago(0, 4), tags: ["meeting"],
      content: `# Weekly sync — platform

**Attendees:** platform team

## Decisions
- Move nightly build to 02:00
- Adopt the new [[Release checklist]]

## Actions
- [ ] Draft migration plan
- [ ] Review rate limiting PR
`,
    },
    {
      ws: "work", folder: ["Meetings"], title: "Design review — onboarding", modified: ago(8), tags: ["meeting", "design"],
      content: `# Design review — onboarding

Feedback: the first-run screen asks for too much up front. Start with *one* folder.
`,
    },
    {
      ws: "work", folder: ["Reference", "SQL"], title: "Window functions", modified: ago(14), tags: ["sql"],
      content: `# Window functions

\`\`\`sql
SELECT name, salary,
       RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS r
FROM employees;
\`\`\`

- \`ROW_NUMBER\` — unique sequence
- \`RANK\` — gaps after ties
- \`DENSE_RANK\` — no gaps
`,
    },
    {
      ws: "work", folder: ["Reference", "SQL"], title: "Postgres connection pooling", modified: ago(20), tags: ["sql", "postgres"],
      content: `# Postgres connection pooling

Use **PgBouncer** in transaction mode for short-lived API requests.
`,
    },
    {
      ws: "work", folder: ["Reference", "Rust"], title: "Error handling patterns", modified: ago(11), tags: ["rust"],
      content: `# Error handling patterns

- \`thiserror\` for libraries
- \`anyhow\` for binaries

\`\`\`rust
fn load(path: &Path) -> Result<String, String> {
    fs::read_to_string(path).map_err(|e| e.to_string())
}
\`\`\`
`,
    },
    {
      ws: "work", folder: ["Ideas"], title: "Quick capture from anywhere", modified: ago(4), tags: ["idea"],
      content: `# Quick capture from anywhere

A global hotkey that drops a line into today's journal without opening the app.
`,
    },
    {
      ws: "work", folder: ["Ideas"], title: "Old brainstorm", modified: ago(90), tags: ["idea"], archived: true,
      content: `# Old brainstorm

Archived ideas live here.
`,
    },
    // ── Personal ──────────────────────────────────────────────────────────
    {
      ws: "personal", folder: ["Home"], title: "Kitchen renovation", modified: ago(5), tags: ["home"],
      content: `# Kitchen renovation

- [ ] Get three quotes
- [ ] Pick countertop
`,
    },
    {
      ws: "personal", folder: ["Reading"], title: "Books 2026", modified: ago(9), tags: ["reading"],
      content: `# Books 2026

1. *The Pragmatic Programmer*
2. *Designing Data-Intensive Applications*
3. *A Philosophy of Software Design*
`,
    },
    {
      ws: "personal", folder: ["Health"], title: "Running plan", modified: ago(2), tags: ["health"],
      content: `# Running plan

Three easy runs, one long run per week.
`,
    },
    // ── Extra Data Folder ─────────────────────────────────────────────────
    {
      ws: "research", folder: ["Papers"], title: "Local-first software", modified: ago(30), tags: ["paper"],
      content: `# Local-first software

Seven ideals: fast, multi-device, offline, collaboration, longevity, privacy, user control.
`,
    },
    {
      ws: "research", folder: ["Notes"], title: "CRDT reading list", modified: ago(18), tags: [],
      content: `# CRDT reading list

- Automerge
- Yjs
`,
    },
    // ── sys ───────────────────────────────────────────────────────────────
    {
      ws: "sys", folder: ["ai-team"], title: "team-charter", modified: ago(7), tags: [],
      content: `# Team charter

Shared operating principles for the assistant team.
`,
    },
    {
      ws: "sys", folder: ["openbrain"], title: "README", modified: ago(12), tags: [],
      content: `# OpenBrain

Durable memory records live here as Markdown + YAML.
`,
    },
  ];

  const tasks = [
    { title: "Prototype sidebar navigation", status: "working", priority: "high", due: inDays(1), start: inDays(-2), modified: ago(0, 2) },
    { title: "Write tab-strip tests", status: "working", priority: "normal", due: inDays(3), start: inDays(-1), modified: ago(0, 6) },
    { title: "Review rate limiting PR", status: "todo", priority: "high", due: inDays(0), modified: ago(1) },
    { title: "Draft migration plan", status: "todo", priority: "normal", due: inDays(5), modified: ago(1, 4) },
    { title: "Update onboarding copy", status: "todo", priority: "low", due: inDays(12), modified: ago(3) },
    { title: "Benchmark search index", status: "todo", priority: "normal", modified: ago(6) },
    { title: "Vendor reply on SSO", status: "waiting", priority: "normal", due: inDays(2), modified: ago(2) },
    { title: "Release 0.9 notes", status: "qa", priority: "high", due: inDays(1), modified: ago(0, 9) },
    { title: "Theme contrast fixes", status: "qa", priority: "low", modified: ago(4) },
    { title: "AppImage packaging", status: "deployment", priority: "normal", due: inDays(-1), modified: ago(1, 2) },
    { title: "Fix pinned tab close bug", status: "deployed", priority: "high", completed: inDays(0), modified: ago(0, 1) },
    { title: "Reveal file in file manager", status: "deployed", priority: "normal", completed: inDays(-1), modified: ago(1) },
    { title: "Retire legacy importer", status: "todo", priority: "low", archived: true, modified: ago(40) },
  ].map(t => ({
    ...t,
    content: `# ${t.title}

## Context
Short description of the task.

## Checklist
- [ ] First step
- [ ] Second step
`,
  }));

  const journals = [0, 1, 2, 4, 7, 9, 15].map(offset => {
    const key = inDays(-offset);
    return {
      date: key,
      modified: ago(offset),
      content: offset === 0
        ? `# ${key}

## Focus
- [ ] Ship sidebar prototype
- [ ] Review rate limiting PR

## Log
- 09:10 Standup — blockers cleared
- 11:30 Paired on [[Tab strip behaviour]]

## Notes
Keep the UI calm; the content is the hero.
`
        : `# ${key}

## Log
- Worked through the backlog
- Notes in [[Weekly sync — platform]]
`,
    };
  });

  const outputs = [
    { folder: "reports", files: [
      { name: "weekly-status.md", modified: ago(1), content: "# Weekly status\n\nAll green. Two items in QA.\n" },
      { name: "velocity.csv", modified: ago(1) },
      { name: "architecture.pdf", modified: ago(10) },
    ] },
    { folder: "exports", files: [
      { name: "meeting-notes-export.md", modified: ago(3), content: "# Meeting notes export\n\nCombined notes from the last month.\n" },
    ] },
    { folder: "drafts", files: [] },
  ];

  window.MOCK = { workspaces, notes, tasks, journals, outputs, dateKey, inDays };
})();
