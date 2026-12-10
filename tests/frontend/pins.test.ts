import assert from "node:assert/strict";
import test from "node:test";
import {
  type DocRef, isPinned, moveRef, parseRefs, recordRecent, refFileName, remapRef, remapRefPrefix,
  removeRef, serializeRefs, togglePin, visibleRecent, clampRecentShown,
} from "../../src/features/pins/pins.ts";

const note = (path: string, workspace: string | null = "personal"): DocRef => ({ kind: "note", workspace, path });

test("togglePin adds at the end and removes when pinned", () => {
  let pins = togglePin([], note("a.md"));
  pins = togglePin(pins, note("b.md"));
  assert.deepEqual(pins.map(p => p.path), ["a.md", "b.md"]);
  assert.ok(isPinned(pins, note("a.md")));
  assert.ok(!isPinned(pins, note("a.md", "work")), "same path in another workspace is a different pin");
  pins = togglePin(pins, note("a.md"));
  assert.deepEqual(pins.map(p => p.path), ["b.md"]);
});

test("parseRefs tolerates junk and removes duplicates", () => {
  const raw = JSON.stringify([note("a.md"), { kind: "note", workspace: "x" }, "bad", note("a.md"), { kind: "outputs", workspace: null, path: "outputs/r/x.md" }, { kind: "weird", workspace: null, path: "p" }]);
  assert.deepEqual(parseRefs(raw), [note("a.md"), { kind: "outputs", workspace: null, path: "outputs/r/x.md" }]);
  assert.deepEqual(parseRefs("{"), []);
  assert.deepEqual(parseRefs(null), []);
  assert.deepEqual(parseRefs('{"a":1}'), []);
  assert.deepEqual(parseRefs(serializeRefs([note("x.md", null)])), [note("x.md", null)]);
});

test("remapRef follows a rename, keeps position, and changes kind", () => {
  const pins = [note("a.md"), { kind: "outputs", workspace: null, path: "outputs/r/o.md" } as DocRef, note("c.md")];
  assert.deepEqual(remapRef(pins, note("a.md"), note("Projects/a2.md")).map(p => p.path), ["Projects/a2.md", "outputs/r/o.md", "c.md"]);
  const moved = remapRef(pins, pins[1], note("Ideas/o.md"));
  assert.deepEqual(moved[1], note("Ideas/o.md"));
  assert.strictEqual(remapRef(pins, note("zzz.md"), note("y.md")).length, 3);
});

test("remapRef does not duplicate when the destination is already pinned", () => {
  const pins = [note("a.md"), note("b.md")];
  assert.deepEqual(remapRef(pins, note("b.md"), note("a.md")).map(p => p.path), ["a.md"]);
});

test("remapRefPrefix rewrites note pins under a renamed folder in one workspace", () => {
  const pins = [note("Projects/x.md"), note("Projects/y.md", "work"), note("Projectsx/z.md"), note("tasks/t.md", null)];
  const next = remapRefPrefix(pins, "personal", "Projects/", "Work Projects/");
  assert.deepEqual(next.map(p => p.path), ["Work Projects/x.md", "Projects/y.md", "Projectsx/z.md", "tasks/t.md"]);
});

test("moveRef reorders", () => {
  const pins = [note("a"), note("b"), note("c")];
  assert.deepEqual(moveRef(pins, 0, 2).map(p => p.path), ["b", "c", "a"]);
  assert.deepEqual(moveRef(pins, 2, 0).map(p => p.path), ["c", "a", "b"]);
  assert.deepEqual(moveRef(pins, 5, 0).map(p => p.path), ["a", "b", "c"]);
  assert.deepEqual(removeRef(pins, note("b")).map(p => p.path), ["a", "c"]);
});

test("recent list is most-recent-first, deduplicated, bounded, and filtered", () => {
  let recent: DocRef[] = [];
  for (const p of ["a", "b", "c", "a"]) recent = recordRecent(recent, note(p), 3);
  assert.deepEqual(recent.map(r => r.path), ["a", "c", "b"]);
  assert.deepEqual(visibleRecent(recent, [note("c")], note("a"), 5).map(r => r.path), ["b"]);
  assert.equal(refFileName(note("Projects/Plan.md")), "Plan.md");
  assert.equal(clampRecentShown(null), 5);
  assert.equal(clampRecentShown("abc"), 5);
  assert.equal(clampRecentShown("12"), 12);
  assert.equal(clampRecentShown(99), 20);
  assert.equal(clampRecentShown(-3), 0);
  assert.equal(refFileName({ kind: "external", workspace: null, path: "C:\\docs\\x.md" }), "x.md");
});
