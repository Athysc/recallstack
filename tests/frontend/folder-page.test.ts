import assert from "node:assert/strict";
import test from "node:test";

import {
  type FolderPageModel, displayName, excerptFrom, folderCountLabel, nestedDirChips, relativeTime,
  renderFolderBody, renderFolderPage, visibleNotes,
} from "../../src/features/notes/folder-page.ts";

const icon = (name: string) => `<i:${name}>`;
const notes = [
  { name: "Beta.md", dir: "", mtime: 3000 },
  { name: "alpha.md", dir: "drafts", mtime: 1000, excerpt: "contains needle" },
  { name: "Gamma 10.md", dir: "drafts/old", mtime: 2000 },
  { name: "Gamma 9.md", dir: "refs", mtime: 4000 },
  { name: "query.sql", dir: "", mtime: 500 },
];

function model(over: Partial<FolderPageModel> = {}): FolderPageModel {
  return {
    workspace: "personal", crumbs: [{ label: "Projects", key: "Projects" }, { label: "Recall<Stack>", key: "Projects/Recall<Stack>" }],
    title: "Recall<Stack>", parentLabel: "Projects", notes, chips: nestedDirChips(notes), activeSub: "", filter: "",
    sort: "mtime", layout: "list", archived: false, canCreate: true, isPinned: n => n.name === "Beta.md", now: 10_000, ...over,
  };
}

test("visibleNotes sorts by mtime or natural A–Z and filters by title, dir, excerpt and sub-folder", () => {
  assert.deepEqual(visibleNotes(notes, "", "mtime").map(n => n.name), ["Gamma 9.md", "Beta.md", "Gamma 10.md", "alpha.md", "query.sql"]);
  assert.deepEqual(visibleNotes(notes, "", "alpha").map(n => n.name), ["alpha.md", "Beta.md", "Gamma 9.md", "Gamma 10.md", "query.sql"]);
  assert.deepEqual(visibleNotes(notes, "NEEDLE", "alpha").map(n => n.name), ["alpha.md"]);
  assert.deepEqual(visibleNotes(notes, "refs", "alpha").map(n => n.name), ["Gamma 9.md"]);
  assert.deepEqual(visibleNotes(notes, "", "alpha", "drafts").map(n => n.name), ["alpha.md", "Gamma 10.md"]);
  assert.equal(notes[0].name, "Beta.md", "input is not reordered");
});

test("nestedDirChips counts notes per top-level nested folder", () => {
  assert.deepEqual(nestedDirChips(notes), [
    { label: "drafts", kind: "sub", key: "drafts", count: 2 },
    { label: "refs", kind: "sub", key: "refs", count: 1 },
  ]);
});

test("displayName strips only .md and excerptFrom drops Markdown noise", () => {
  assert.equal(displayName("Note.md"), "Note");
  assert.equal(displayName("query.sql"), "query.sql");
  assert.equal(excerptFrom("---\ntags: x\n---\n# Title\n- [ ] Ship **it** see [docs](http://x)\n![img](a.png)"), "Ship it see docs");
  assert.equal(excerptFrom("# Task\nPriority: High\n**Start Date:** 2026-01-01\nCompleted Date:\n- Due Date: \n\nShort description."), "Short description.");
});

test("relativeTime is compact for recent changes", () => {
  const now = Date.UTC(2026, 11, 9, 12);
  assert.equal(relativeTime(now - 20_000, now), "just now");
  assert.equal(relativeTime(now - 5 * 60_000, now), "5m ago");
  assert.equal(relativeTime(now - 3 * 3_600_000, now), "3h ago");
  assert.equal(relativeTime(now - 2 * 86_400_000, now), "2d ago");
  assert.equal(relativeTime(0, now), "");
});

test("renderFolderPage escapes names and reflects state", () => {
  const m = model();
  const html = renderFolderPage(m, visibleNotes(notes, "", "mtime"), icon);
  assert.ok(html.includes("Recall&#60;Stack&#62;"));
  assert.ok(!html.includes("Recall<Stack>"));
  assert.equal((html.match(/class="fp-row"/g) || []).length, 5);
  assert.ok(html.includes('title="Unstar"'), "starred note shows unstar");
  assert.ok(html.includes('data-act="new"'));
  assert.ok(html.includes("drafts / old"), "nested path chip");
  const archived = renderFolderPage(model({ archived: true }), [], icon);
  assert.ok(!archived.includes('data-act="new"'), "no New while browsing archived");
  assert.ok(archived.includes("Nothing archived"));
});

test("renderFolderBody empty states and cards layout", () => {
  assert.ok(renderFolderBody(model({ filter: "zzz" }), [], icon).includes("No matches"));
  const empty = renderFolderBody(model({ notes: [] }), [], icon);
  assert.ok(empty.includes("New note in Recall&#60;Stack&#62;"));
  assert.ok(!renderFolderBody(model({ notes: [], canCreate: false }), [], icon).includes("data-act"));
  assert.ok(renderFolderBody(model({ layout: "cards" }), notes, icon).includes('class="fp-card"'));
});

test("folderCountLabel shows filtered counts", () => {
  assert.equal(folderCountLabel(model(), 5), "Projects · 5 notes");
  assert.equal(folderCountLabel(model(), 1), "Projects · 1 of 5 note");
  assert.equal(folderCountLabel(model({ archived: true }), 5), "Projects · 5 archived notes");
});

test("task lists group by section, rank by priority and show the move action", () => {
  const tasks = [
    { name: "b.md", dir: "", mtime: 5, title: "B low", section: 0, rank: 2, prio: "low", action: { kind: "working", label: "→ Working" } },
    { name: "a.md", dir: "", mtime: 1, title: "A high", section: 0, rank: 0, prio: "high", action: { kind: "working", label: "→ Working" } },
    { name: "c.md", dir: "", mtime: 9, title: "C done", section: 1, rank: 1, action: { kind: "archive", label: "Archive" } },
  ];
  const order = visibleNotes(tasks, "", "mtime").map(n => n.title);
  assert.deepEqual(order, ["A high", "B low", "C done"], "section, then priority, then mtime");
  const m = model({ notes: tasks, chips: [], noun: "task", sections: ["", "Completed"], noArchive: true, workspace: "", crumbs: [{ label: "Tasks", key: "@tasks" }] });
  const html = renderFolderPage(m, visibleNotes(tasks, "", "mtime"), icon);
  assert.ok(html.includes('data-prio="high"'));
  assert.ok(html.includes('data-act="row-move"') && html.includes("→ Working"));
  assert.ok(!html.includes('data-act="row-archive"'));
  assert.ok(!html.includes('data-act="archived"'), "noArchive hides the toggle");
  assert.ok(!html.includes('data-act="ws"'), "no workspace crumb for shared tasks");
  assert.equal((html.match(/class="fp-section"/g) || []).length, 1, "only titled sections get a header");
  assert.ok(html.includes("New task") && html.includes("Filter tasks…"));
  assert.ok(html.includes("3 tasks"));
});
