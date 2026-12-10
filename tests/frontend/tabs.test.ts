import assert from "node:assert/strict";
import test from "node:test";
import {
  activeTab,
  findTabByPath,
  isMissingFileError,
  relativeTab,
  rememberClosedTab,
  remapTabPaths,
  reorderTabs,
  syncTabFromDocument,
  tabsCarriedAcrossWorkspaceSwitch,
  type EditorTab,
} from "../../src/features/editor/tabs.ts";

function tab(id: number, path: string, outputs = false, external = false): EditorTab {
  return {
    id, path, title: path, isNew: false, dirty: false, isOutputsFile: outputs,
    outputsFileHandle: null, outputsDirHandle: null, returnToOutputs: false,
    isExternalFile: external, externalPath: external ? path : null, externalFileHandle: null, pinned: false,
    workspace: null,
  };
}

test("tab lookup, reorder, relative selection, and path remapping share one ordered model", () => {
  const tabs = [tab(1, "old/a.md"), tab(2, "old/b.md"), tab(3, "openbrain/outputs/c.md", true)];
  assert.equal(findTabByPath(tabs, "old/b.md")?.id, 2);
  assert.equal(activeTab(tabs, 1)?.path, "old/a.md");
  assert.equal(reorderTabs(tabs, 1, 2, true), true);
  assert.deepEqual(tabs.map(item => item.id), [2, 1, 3]);
  assert.equal(relativeTab(tabs, 1, 1)?.id, 3);
  remapTabPaths(tabs, "old/", "new/", path => path.split("/").at(-1)!);
  assert.deepEqual(tabs.map(item => item.path), ["new/b.md", "new/a.md", "openbrain/outputs/c.md"]);
});

test("document snapshots update dirty state and closed-history bounds", () => {
  const item = tab(1, "a.md");
  assert.equal(syncTabFromDocument(item, {
    path: "a.md", content: "changed", savedContent: "saved", isNew: false, isOutputsFile: false,
    outputsFileHandle: null, outputsDirHandle: null, returnToOutputs: false,
  }, path => path || "Untitled"), true);
  assert.equal(item.dirty, true);
  const history: Array<{ path: string; title: string }> = [];
  rememberClosedTab(history, item, 1);
  rememberClosedTab(history, tab(2, "b.md"), 1);
  assert.deepEqual(history.map(entry => entry.path), ["b.md"]);
});

test("only a genuinely missing file counts as a reason to drop its tab", () => {
  assert.equal(isMissingFileError(new DOMException("File not found: a.md", "NotFoundError")), true);
  assert.equal(isMissingFileError({ name: "NotFoundError", message: "Directory not found: Notes" }), true);
  assert.equal(isMissingFileError("No such file or directory (os error 2)"), true);
  assert.equal(isMissingFileError(new Error("The system cannot find the file specified. (os error 2)")), true);
  // Transient / unrelated failures must keep the tab open.
  assert.equal(isMissingFileError(null), false);
  assert.equal(isMissingFileError(new DOMException("denied", "NotAllowedError")), false);
  assert.equal(isMissingFileError(new TypeError("Cannot read properties of null (reading 'getDirectoryHandle')")), false);
  assert.equal(isMissingFileError(new Error("This external file is no longer available")), false);
  assert.equal(isMissingFileError("os error 20"), false);
});

test("every pinned tab, including Outputs and external ones, survives a workspace switch", () => {
  const dynamic = tab(1, "notes/scratch.md");
  const pinnedNote = { ...tab(2, "notes/a.md"), pinned: true, workspace: "work" };
  const pinnedOutputs = { ...tab(3, "outputs/report.md", true), pinned: true };
  const pinnedExternal = { ...tab(4, "/tmp/x.md", false, true), pinned: true };
  const carried = tabsCarriedAcrossWorkspaceSwitch([dynamic, pinnedNote, pinnedOutputs, pinnedExternal]);
  assert.deepEqual(carried.map(item => item.id), [2, 3, 4]);
});
