// Extra sample files layered over tests/e2e/fixtures/workspace for the UI
// harness: [workspace-relative path, text, age in hours].
const pad = n => String(n).padStart(2, "0");
const day = (offset = 0) => { const d = new Date(Date.now() + offset * 86400000); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; };
const today = new Date();
const journal = (offset, body) => {
  const d = new Date(Date.now() + offset * 86400000);
  return [`Data/dailylogs/${d.getFullYear()}/${pad(d.getMonth() + 1)}/journal-${day(offset)}.md`, body, -offset * 24 + 1];
};
const task = (title, { s = "00000000", c = "00000000", due = "00000000", p = "normal", working = false } = {}, age = 5) =>
  [`Data/tasks/${working ? "working/" : ""}${title} -- s${s}_c${c}_due${due}_${p}.md`, `Priority: **${p[0].toUpperCase()}${p.slice(1)}**\nStart Date: \nCompleted Date: \nDue Date: \n\n---\n\n## Context\nShort description.\n\n- [ ] First step\n- [ ] Second step\n`, age];

export default [
  ["Data/personal/Projects/RecallStack/UI re-imagining brief.md", `# UI re-imagining brief

The current UI grew feature by feature. This pass asks: **what would RecallStack look like if it were designed today?**

## Goals
- One obvious place for navigation — a sidebar
- Tasks as a board you can *drag*
- Keyboard first: everything reachable from \`Ctrl+K\`

> Related: [[Tab strip behaviour]]

## Open questions
- [x] Should Working be a board lane?
- [ ] Inspector open by default?
`, 1],
  ["Data/personal/Projects/RecallStack/Tab strip behaviour.md", "# Tab strip behaviour\n\n- Click opens the preview tab\n- Ctrl+click keeps it open\n\nSee [[UI re-imagining brief]].\n", 20],
  ["Data/personal/Projects/Atlas API/Rate limiting design.md", "# Rate limiting design\n\nToken bucket per API key. #api #design\n\n## Limits\n- Free: **60** req/min\n- Pro: **600** req/min\n", 50],
  ["Data/personal/Meetings/Weekly sync.md", "# Weekly sync\n\n## Decisions\n- Move nightly build to 02:00\n\n## Actions\n- [ ] Draft migration plan\n", 4],
  ["Data/personal/Reference/SQL/Window functions.md", "# Window functions\n\n```sql\nSELECT RANK() OVER (PARTITION BY dept ORDER BY salary DESC) FROM employees;\n```\n", 300],
  ["Data/personal/Ideas/Quick capture.md", "# Quick capture\n\nA global hotkey that appends to today's journal.\n", 90],
  ["Data/work/Clients/Acme/Kickoff notes.md", "# Kickoff notes\n\nScope agreed for phase one.\n", 30],
  ["Data/work/Runbooks/Deploy.md", "# Deploy\n\n1. Tag\n2. Build\n3. Publish\n", 200],
  task("Prototype sidebar navigation", { s: day(-2), due: day(1), p: "high", working: true }, 2),
  task("Write tab-strip tests", { s: day(-1), due: day(3), working: true }, 6),
  task("Review rate limiting PR", { due: day(0), p: "high" }, 24),
  task("Draft migration plan", { due: day(5) }, 28),
  task("Update onboarding copy", { due: day(12), p: "low" }, 70),
  task("Vendor reply on SSO - (Waiting)", { due: day(2) }, 48),
  task("Release notes - (In QA Review)", { due: day(1), p: "high" }, 9),
  task("AppImage packaging - (Marked for Deployment)", { due: day(-1) }, 26),
  task(`Fix pinned tab close - (Deployed ${today.toISOString().slice(0, 10)})`, { p: "high" }, 1),
  task("Benchmark search index - (Backlog)", {}, 140),
  task("Old importer cleanup", { c: day(-3), p: "low" }, 80),
  task("Waiting on legal", { p: "onhold" }, 100),
  journal(0, `# Today\n\n## Focus\n- [ ] Ship sidebar prototype\n- [x] Review PR\n\n## Log\n- 09:10 Standup\n- 11:30 Paired on [[Tab strip behaviour]]\n`),
  journal(-1, "# Yesterday\n\n- Worked through the backlog\n"),
  journal(-4, "# Earlier\n\n- Planning\n"),
];
