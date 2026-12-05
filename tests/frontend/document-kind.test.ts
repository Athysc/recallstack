import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_EXTRA_DOCUMENT_EXTENSIONS, configureDocumentListing, documentKind, documentListingFromPreferences, ensureDocumentExtension,
  formatDocumentExtensions, isEditableDocumentName, isListedDocumentName, parseDocumentExtensions, previewFenceLanguage, stripDocumentExtension,
} from "../../src/features/editor/document-kind.ts";
import { listNoteFiles } from "../../src/services/filesystem.ts";
import { indexMarkdownDirectory } from "../../src/features/search/search.ts";
import { normalizeMarkdownFilename } from "../../src/features/notes/new-file.ts";
import { RecallStackSQL } from "../../src/features/editor/sql-dialect.ts";
import { RecallStackPowerShell } from "../../src/features/editor/powershell-language.ts";
import { classHighlighter, highlightTree } from "@lezer/highlight";

test("document kind follows the file extension", () => {
  assert.equal(documentKind("a.sql"), "sql");
  assert.equal(documentKind("A.SQL"), "sql");
  assert.equal(documentKind("a.md"), "markdown");
  assert.equal(isEditableDocumentName("q.sql"), true);
  assert.equal(isEditableDocumentName("q.txt"), false);
});

test("extension helpers keep sql files as sql", () => {
  assert.equal(stripDocumentExtension("report.sql"), "report");
  assert.equal(stripDocumentExtension("note.md"), "note");
  assert.equal(ensureDocumentExtension("report", "folder/report.sql"), "report.sql");
  assert.equal(ensureDocumentExtension("report"), "report.md");
  assert.equal(ensureDocumentExtension("x.sql", "y.md"), "x.sql");
  assert.equal(normalizeMarkdownFilename("migration.SQL"), "migration.sql");
  assert.equal(normalizeMarkdownFilename("note"), "note.md");
});

test("combined dialect covers MSSQL, MySQL and SQLite keywords", () => {
  const keywords = new Set((RecallStackSQL.spec.keywords ?? "").split(/\s+/));
  for (const word of ["nolock", "auto_increment", "autoincrement", "pragma"]) assert.ok(keywords.has(word) || (RecallStackSQL.spec.builtin ?? "").includes(word), word);
});

test("PowerShell scripts, modules and manifests are editable documents", () => {
  for (const name of ["a.ps1", "A.PS1", "m.psm1", "m.psd1"]) {
    assert.equal(documentKind(name), "powershell", name);
    assert.equal(isEditableDocumentName(name), true, name);
  }
  assert.equal(isEditableDocumentName("a.ps1.txt"), false);
  assert.equal(stripDocumentExtension("deploy.ps1"), "deploy");
  assert.equal(ensureDocumentExtension("deploy", "folder/old.psm1"), "deploy.psm1");
  assert.equal(ensureDocumentExtension("deploy.ps1", "x.sql"), "deploy.ps1");
  assert.equal(normalizeMarkdownFilename("Run.PS1"), "Run.ps1");
  assert.equal(normalizeMarkdownFilename("Run.Psm1"), "Run.psm1");
});

test("PowerShell grammar highlights 5.1 and 7 syntax", () => {
  const tokens = (code: string): string[] => {
    const out: string[] = [];
    highlightTree(RecallStackPowerShell.parser.parse(code), classHighlighter, (from, to, cls) => out.push(`${code.slice(from, to)}:${cls}`));
    return out;
  };
  const joined = (code: string) => tokens(code).join(" ");
  assert.match(joined("foreach ($i in 1..3) { }"), /foreach:tok-keyword/);
  assert.match(joined("a && b"), /&&:tok-operator/);
  assert.match(joined("$x ?? 1"), /\?\?:tok-operator/);
  assert.match(joined("$x ??= 1"), /\?\?=:tok-operator/);
  assert.match(joined("$a?.Name"), /\?\.:tok-operator/);
  assert.match(joined("clean { }"), /clean:tok-keyword/);
});

const resetListing = () => configureDocumentListing({ showNonMarkdown: true, extensions: [...DEFAULT_EXTRA_DOCUMENT_EXTENSIONS] });

test("older settings without listing keys load as ON with the default extensions", () => {
  assert.deepEqual(documentListingFromPreferences(null, null), { showNonMarkdown: true, extensions: [...DEFAULT_EXTRA_DOCUMENT_EXTENSIONS] });
  assert.equal(documentListingFromPreferences("off", null).showNonMarkdown, false);
  assert.equal(documentListingFromPreferences("on", "").extensions.length, 0);
  assert.deepEqual([...DEFAULT_EXTRA_DOCUMENT_EXTENSIONS].sort(), [
    "bash", "cfg", "conf", "config", "fish", "ini", "json", "ps1", "psd1", "psm1", "sh", "sql", "toml", "yaml", "yml",
  ]);
});

test("extension lists are parsed, cleaned and round-trip through the settings text", () => {
  assert.deepEqual(parseDocumentExtensions(" .JSON, *.yaml;sh  md, json, a/b, -x, c++, toolongextension1"), ["json", "yaml", "sh", "c++"]);
  assert.equal(parseDocumentExtensions(Array.from({ length: 80 }, (_, index) => `e${index}`).join(",")).length, 64);
  assert.deepEqual(parseDocumentExtensions(formatDocumentExtensions(DEFAULT_EXTRA_DOCUMENT_EXTENSIONS)), [...DEFAULT_EXTRA_DOCUMENT_EXTENSIONS]);
});

test("listing shows markdown plus extras when on and markdown only when off", () => {
  resetListing();
  for (const name of ["a.md", "q.sql", "c.json", "s.ps1", "m.psm1", "m.psd1", "c.yaml", "c.yml", "x.conf", "x.cfg", "x.ini", "x.toml", "web.config", "run.sh", "run.bash", "f.fish"]) {
    assert.equal(isListedDocumentName(name), true, name);
  }
  assert.equal(isListedDocumentName("notes.txt"), false);
  assert.equal(isListedDocumentName("image.png"), false);

  configureDocumentListing({ showNonMarkdown: false, extensions: [...DEFAULT_EXTRA_DOCUMENT_EXTENSIONS] });
  assert.equal(isListedDocumentName("a.md"), true);
  assert.equal(isListedDocumentName("q.sql"), false);
  assert.equal(isListedDocumentName("c.json"), false);
  // Hidden types still open with their highlighting.
  assert.equal(isEditableDocumentName("q.sql"), true);
  assert.equal(documentKind("q.sql"), "sql");
  assert.equal(documentKind("s.ps1"), "powershell");

  configureDocumentListing({ showNonMarkdown: true, extensions: ["txt"] });
  assert.equal(isListedDocumentName("notes.txt"), true);
  assert.equal(isListedDocumentName("q.sql"), false);
  assert.equal(isEditableDocumentName("notes.txt"), true);
  assert.equal(stripDocumentExtension("notes.txt"), "notes");
  resetListing();
});

test("non-markdown text documents preview with a matching highlight.js language", () => {
  resetListing();
  assert.equal(documentKind("c.json"), "code");
  assert.equal(previewFenceLanguage("c.json"), "json");
  assert.equal(previewFenceLanguage("c.yml"), "yaml");
  assert.equal(previewFenceLanguage("run.fish"), "bash");
  assert.equal(previewFenceLanguage("x.toml"), "ini");
  assert.equal(previewFenceLanguage("web.config"), "xml");
  assert.equal(previewFenceLanguage("q.sql"), "sql");
  assert.equal(previewFenceLanguage("a.md"), "");
  assert.equal(stripDocumentExtension("settings.json"), "settings");
});

function fakeDirectory(names: string[], children: Record<string, ReturnType<typeof fakeDirectory>> = {}) {
  const files = names.map(name => ({ kind: "file", name, async getFile() { return { lastModified: 1, async text() { return name; } }; } }));
  const dirs = Object.entries(children).map(([name, dir]) => ({ ...dir, name }));
  return { kind: "directory", name: "", async *values() { yield* files; yield* dirs; } };
}

test("file listing and the search index follow the listing setting", async () => {
  const dir = fakeDirectory(["a.md", "q.sql", "c.json", "pic.png"], { sub: fakeDirectory(["s.sh", "b.md"]) });
  (globalThis as { window?: unknown }).window ??= {};
  resetListing();
  assert.deepEqual((await listNoteFiles(dir as never)).map(file => file.name).sort(), ["a.md", "c.json", "q.sql"]);
  assert.deepEqual((await indexMarkdownDirectory(dir as never)).map(entry => entry.notesRelPath).sort(), ["a.md", "c.json", "q.sql", "sub/b.md", "sub/s.sh"]);
  configureDocumentListing({ showNonMarkdown: false, extensions: [...DEFAULT_EXTRA_DOCUMENT_EXTENSIONS] });
  assert.deepEqual((await listNoteFiles(dir as never)).map(file => file.name), ["a.md"]);
  assert.deepEqual((await indexMarkdownDirectory(dir as never)).map(entry => entry.notesRelPath).sort(), ["a.md", "sub/b.md"]);
  resetListing();
});
