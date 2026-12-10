import assert from "node:assert/strict";
import test from "node:test";

import { nextDuplicateFilename, parseTaskFilename, taskDisplayTitle } from "../../src/features/tasks/filenames.ts";

test("regular duplicates use incrementing parenthesized numbers", async () => {
  const existing = new Set(["Note.md", "Note (2).md", "Note (3).md"]);
  assert.equal(nextDuplicateFilename("Note.md", existing), "Note (4).md");
  assert.equal(nextDuplicateFilename("Note (2).md", existing), "Note (4).md");
  assert.equal(nextDuplicateFilename("abc.md", ["abc.md"]), "abc (2).md");
});

test("duplicates always go one past the highest number, never filling gaps", () => {
  const existing = ["abc.md", "abc (3).md", "abc (7).md", "abc (9).txt", "abcd (12).md", "ABC (8).MD"];
  assert.equal(nextDuplicateFilename("abc.md", existing), "abc (9).md");
  assert.equal(nextDuplicateFilename("abc (3).md", existing), "abc (9).md");
  assert.equal(nextDuplicateFilename("abc.txt", existing), "abc (10).txt");
  assert.equal(nextDuplicateFilename("a.b (2).md", ["a.b.md", "a.b (2).md", "ab (5).md"]), "a.b (3).md");
});

test("task duplicates keep metadata valid but hide it from the displayed title", async () => {
  const original = "Ship release -- s20260801_c00000000_due20260815_high.md";
  const copy = nextDuplicateFilename(original, [original, "Ship release (4) -- s20260801_c00000000_due20260815_low.md"]);
  assert.equal(taskDisplayTitle(copy), "Ship release (5)");
  assert.deepEqual(parseTaskFilename(copy), {
    title: "Ship release (5)",
    startDate: "2026-08-01",
    completedDate: null,
    dueDate: "2026-08-15",
    priority: "high",
  });
});
