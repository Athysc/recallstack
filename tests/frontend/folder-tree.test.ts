import assert from "node:assert/strict";
import test from "node:test";
import { buildTreeRows, folderKey, parseExpanded, renderTreeRows } from "../../src/features/navigation/folder-tree.ts";

const icons = { chevron: "<c/>", folder: "<f/>", folderOpen: "<o/>", plus: "<p/>", more: "<m/>" };
const top = [{ name: "Ideas" }, { name: "Projects" }];

test("collapsed tree lists top folders with unknown children", () => {
  const rows = buildTreeRows({ top, children: new Map(), expanded: new Set(), activeKey: null });
  assert.deepEqual(rows.map(r => [r.key, r.depth, r.hasChildren, r.expanded]), [["Ideas", 0, null, false], ["Projects", 0, null, false]]);
});

test("expanded folder shows loaded children and marks the active one", () => {
  const rows = buildTreeRows({
    top,
    children: new Map([["Projects", [{ name: "Atlas" }, { name: "Recall" }]], ["Ideas", []]]),
    expanded: new Set(["Projects", "Ideas"]),
    activeKey: folderKey("Projects", "Recall"),
  });
  assert.deepEqual(rows.map(r => r.key), ["Ideas", "Projects", "Projects/Atlas", "Projects/Recall"]);
  assert.equal(rows[0].hasChildren, false);
  assert.equal(rows[0].expanded, false);
  assert.equal(rows.find(r => r.active)?.key, "Projects/Recall");
  assert.ok(!rows[1].containsActive);
});

test("collapsed ancestor of the active folder is flagged", () => {
  const rows = buildTreeRows({ top, children: new Map([["Projects", [{ name: "Atlas" }]]]), expanded: new Set(), activeKey: "Projects/Atlas" });
  assert.ok(rows[1].containsActive);
  assert.equal(rows.length, 2);
});

test("maxDepth 1 trees never expand", () => {
  const rows = buildTreeRows({ top, children: new Map(), expanded: new Set(["Ideas"]), activeKey: "Ideas", maxDepth: 1 });
  assert.ok(rows.every(row => row.hasChildren === false && !row.expanded));
});

test("three-level trees open by default and honour collapsed folders", () => {
  const children = new Map([
    ["deliverables", [{ name: "abc" }, { name: "def" }]],
    ["deliverables/def", [{ name: "xyz" }]],
    ["deliverables/def/xyz", [{ name: "too-deep" }]],
  ]);
  const model = { top: [{ name: "deliverables" }, { name: "reports" }], children, expanded: new Set<string>(), activeKey: "deliverables/def/xyz", maxDepth: 3, openByDefault: true };
  const rows = buildTreeRows(model);
  assert.deepEqual(rows.map(r => [r.key, r.depth]), [
    ["deliverables", 0], ["deliverables/abc", 1], ["deliverables/def", 1], ["deliverables/def/xyz", 2], ["reports", 0],
  ]);
  assert.equal(rows[3].hasChildren, false, "third level is a leaf");
  assert.ok(rows[3].active);
  const collapsed = buildTreeRows({ ...model, expanded: new Set(["deliverables/def"]) });
  assert.ok(collapsed.find(r => r.key === "deliverables/def")!.containsActive);
  assert.ok(!collapsed.some(r => r.key === "deliverables/def/xyz"));
});

test("rendering escapes names and exposes tree semantics", () => {
  const html = renderTreeRows(buildTreeRows({ top: [{ name: "<b>&" }], children: new Map(), expanded: new Set(), activeKey: "<b>&" }), icons, { canCreate: true });
  assert.match(html, /role="treeitem"/);
  assert.match(html, /data-key="&lt;b&gt;&amp;"/);
  assert.match(html, /aria-current="true"/);
  assert.match(html, /data-tree-act="new"/);
  assert.doesNotMatch(renderTreeRows([], icons, { canCreate: true }), /treeitem/);
  assert.doesNotMatch(renderTreeRows(buildTreeRows({ top, children: new Map(), expanded: new Set(), activeKey: null }), icons, { canCreate: false }), /data-tree-act="new"/);
});

test("parseExpanded tolerates bad input", () => {
  assert.deepEqual([...parseExpanded('["a","b",3]')], ["a", "b"]);
  assert.equal(parseExpanded("{").size, 0);
  assert.equal(parseExpanded(null).size, 0);
  assert.equal(parseExpanded('{"a":1}').size, 0);
});
