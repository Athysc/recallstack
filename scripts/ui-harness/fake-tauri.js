// UI harness: an in-memory stand-in for the Tauri backend.
// Injected before the app boots (dev-only; never bundled). It serves the
// workspace snapshot in window.__HARNESS_FS__ through the same command names
// the Rust side exposes, closely enough to render and click through the UI.
(() => {
  "use strict";
  const seed = window.__HARNESS_FS__ || { files: {}, dirs: [], external: {} };
  const ROOT = "/harness/workspace";
  const OUTPUTS = "/harness/outputs";
  const files = new Map(Object.entries(seed.files));     // workspace-relative path -> { text, mtime }
  const dirs = new Set(seed.dirs);                       // workspace-relative directory paths
  const ext = new Map(Object.entries(seed.external));    // absolute path -> { text, mtime }
  const extDirs = new Set(seed.externalDirs || []);
  let tick = Date.now();
  const log = window.__HARNESS_LOG__ = [];

  const norm = p => String(p || "").replace(/\\/g, "/").replace(/\/{2,}/g, "/").replace(/^\/+|\/+$/g, "");
  const normAbs = p => "/" + norm(p);
  const base = p => p.split("/").filter(Boolean).at(-1) || "";
  const parent = p => p.split("/").slice(0, -1).join("/");
  const notFound = p => { throw `No such file or directory (os error 2): ${p}`; };
  const version = f => String(f.mtime);

  function addDirs(map, path, abs) {
    let p = abs ? parent(path) : parent(path);
    while (p && p !== "/") { map.add(p); p = parent(p); }
  }
  for (const p of files.keys()) addDirs(dirs, p, false);
  for (const p of ext.keys()) addDirs(extDirs, p, true);
  extDirs.add(OUTPUTS);

  const entry = (path, isDir, f) => ({ name: base(path), path, isDir, size: f ? f.text.length : 0, modifiedAt: f ? f.mtime : tick, version: f ? version(f) : "" });
  function list(fileMap, dirSet, path, abs) {
    const prefix = path ? path + "/" : (abs ? "/" : "");
    const out = [];
    for (const d of dirSet) if (d.startsWith(prefix) && d !== path && !d.slice(prefix.length).includes("/")) out.push(entry(d, true));
    for (const [p, f] of fileMap) if (p.startsWith(prefix) && !p.slice(prefix.length).includes("/")) out.push(entry(p, false, f));
    return out;
  }
  function write(fileMap, dirSet, path, text, abs) {
    fileMap.set(path, { text: String(text), mtime: ++tick });
    addDirs(dirSet, path, abs);
  }
  function rename(fileMap, dirSet, from, to) {
    if (fileMap.has(from)) { fileMap.set(to, { ...fileMap.get(from), mtime: ++tick }); fileMap.delete(from); addDirs(dirSet, to); return; }
    if (!dirSet.has(from)) notFound(from);
    for (const [p, f] of [...fileMap]) if (p.startsWith(from + "/")) { fileMap.delete(p); fileMap.set(to + p.slice(from.length), f); }
    for (const d of [...dirSet]) if (d === from || d.startsWith(from + "/")) { dirSet.delete(d); dirSet.add(to + d.slice(from.length)); }
    addDirs(dirSet, to + "/x");
  }
  function remove(fileMap, dirSet, path) {
    fileMap.delete(path);
    for (const p of [...fileMap.keys()]) if (p.startsWith(path + "/")) fileMap.delete(p);
    for (const d of [...dirSet]) if (d === path || d.startsWith(path + "/")) dirSet.delete(d);
  }
  const dataNotes = () => [...files].filter(([p]) => p.startsWith("Data/") && /\.md$/i.test(p)).map(([p, f]) => ({ rel: p.slice(5), f }));
  const titleOf = (name, text) => (text.match(/^#\s+(.+)$/m)?.[1] || name.replace(/\.md$/i, "")).trim();
  const tagsOf = text => [...new Set([...text.matchAll(/(?:^|\s)#([a-z][\w-]*)/gi)].map(m => m[1].toLowerCase()))];

  const commands = {
    set_note_filter: () => null,
    set_workspace: () => ({ id: "harness", path: ROOT, name: "workspace", hasDataDirectory: true, noteCount: dataNotes().length }),
    recent_workspaces: () => [{ path: ROOT, name: "workspace" }],
    remove_recent_workspace: () => null,
    fs_list: ({ path }) => list(files, dirs, norm(path), false),
    fs_stat: ({ path }) => { const p = norm(path); return files.has(p) ? entry(p, false, files.get(p)) : (dirs.has(p) || p === "") ? entry(p, true) : null; },
    fs_read_text: ({ path }) => files.get(norm(path))?.text ?? notFound(path),
    fs_read_text_versioned: ({ path }) => { const f = files.get(norm(path)) || notFound(path); return { text: f.text, version: version(f) }; },
    fs_read: ({ path }) => Array.from(new TextEncoder().encode(files.get(norm(path))?.text ?? notFound(path))),
    fs_write_text: ({ path, text }) => { write(files, dirs, norm(path), text); return null; },
    fs_write_text_versioned: ({ path, text }) => { write(files, dirs, norm(path), text); return version(files.get(norm(path))); },
    fs_write: ({ path, bytes }) => { write(files, dirs, norm(path), new TextDecoder().decode(new Uint8Array(bytes || []))); return null; },
    fs_create_dir: ({ path }) => { dirs.add(norm(path)); addDirs(dirs, norm(path) + "/x"); return null; },
    fs_remove: ({ path }) => { remove(files, dirs, norm(path)); return null; },
    fs_rename: ({ from, to }) => { rename(files, dirs, norm(from), norm(to)); return null; },
    fs_list_recursive: ({ path }) => { const p = norm(path); return [...files].filter(([k]) => k.startsWith(p + "/")).map(([k, f]) => entry(k, false, f)); },
    fs_referenced_assets: () => [],
    indexed_note_catalog: ({ prefix = "" }) => dataNotes().filter(n => n.rel.startsWith(prefix)).map(({ rel, f }) => ({
      path: rel, name: base(rel), title: titleOf(base(rel), f.text), tags: tagsOf(f.text), kind: rel.startsWith("tasks/") ? "task" : "note", modifiedAt: f.mtime,
    })),
    task_files: ({ prefix = "" }) => dataNotes().filter(n => n.rel.startsWith(prefix + "tasks/") && !n.rel.includes("/archived/")).map(({ rel, f }) => ({
      path: rel.slice(prefix.length), folder: "tasks", name: base(rel), content: f.text, modifiedAt: f.mtime, inWorking: rel.includes("/working/"),
    })),
    search_notes: ({ query, prefix = "" }) => {
      const q = String(query).toLowerCase();
      return dataNotes().filter(n => n.rel.startsWith(prefix) && n.f.text.toLowerCase().includes(q)).map(({ rel, f }) => ({ path: rel, name: base(rel), snippet: f.text.slice(0, 120) }));
    },
    search_knowledge: ({ query, prefix = "", limit = 80, offset = 0 }) => {
      const q = String(query).toLowerCase().replace(/\b\w+:\S*/g, "").trim();
      const hits = dataNotes().filter(n => n.rel.startsWith(prefix) && (!q || n.f.text.toLowerCase().includes(q) || n.rel.toLowerCase().includes(q)));
      const results = hits.slice(offset, offset + limit).map(({ rel, f }) => ({
        path: rel, name: base(rel), title: titleOf(base(rel), f.text), snippet: f.text.replace(/\s+/g, " ").slice(0, 140), tags: tagsOf(f.text),
        kind: rel.startsWith("tasks/") ? "task" : "note", folder: rel.split("/").slice(0, -1).join("/"), status: null, priority: null, dueDate: null, modifiedAt: f.mtime,
      }));
      return { results, total: hits.length, offset, hasMore: offset + limit < hits.length };
    },
    backlinks: ({ path }) => {
      const title = titleOf(base(norm(path)), files.get("Data/" + norm(path))?.text || "");
      const stem = base(norm(path)).replace(/\.md$/i, "");
      return dataNotes().filter(n => n.f.text.includes(`[[${stem}]]`) || n.f.text.includes(`[[${title}]]`))
        .map(({ rel, f }) => ({ sourcePath: rel, sourceTitle: titleOf(base(rel), f.text), anchor: null, kind: "wikilink" }));
    },
    list_saved_searches: () => [], save_search: () => 1, delete_saved_search: () => null,
    load_draft: () => null, save_draft: () => null, clear_draft: () => null,
    reconcile_workspace: () => null, set_foreground: () => null, rebuild_index: () => null, cancel_index: () => null,
    index_health: () => ({ schemaVersion: 1, files: files.size, tags: 0, links: 0, lastReconciled: null }),
    git_status: () => null, check_workspace: () => ({ ok: true }), portable_read_text: ({ name }) => notFound(name),
    reveal_path: () => null, open_workspace_folder: () => null, external_reveal: () => null,
    pick_workspace: () => ROOT, close_app: () => null, read_clipboard_image: () => null,
    // External (Outputs + temporary files): absolute paths.
    external_fs_list: ({ path }) => list(ext, extDirs, normAbs(path), true),
    external_fs_entry: ({ path }) => { const p = normAbs(path); return ext.has(p) ? entry(p, false, ext.get(p)) : extDirs.has(p) ? entry(p, true) : null; },
    external_fs_stat: ({ path }) => { const f = ext.get(normAbs(path)) || notFound(path); return { name: base(normAbs(path)), size: f.text.length, modifiedAt: f.mtime }; },
    external_fs_read_text: ({ path }) => ext.get(normAbs(path))?.text ?? notFound(path),
    external_fs_read: ({ path }) => Array.from(new TextEncoder().encode(ext.get(normAbs(path))?.text ?? notFound(path))),
    external_fs_write_text: ({ path, text }) => { write(ext, extDirs, normAbs(path), text, true); return null; },
    external_fs_create_dir: ({ path }) => { extDirs.add(normAbs(path)); return null; },
    external_fs_remove: ({ path }) => { remove(ext, extDirs, normAbs(path)); return null; },
    external_fs_rename: ({ from, to }) => { rename(ext, extDirs, normAbs(from), normAbs(to)); return null; },
    external_fs_list_recursive: ({ path }) => { const p = normAbs(path); return [...ext].filter(([k]) => k.startsWith(p + "/")).map(([k, f]) => ({ ...entry(k, false, f), relativePath: k.slice(p.length + 1) })); },
    external_fs_copy_to_downloads: () => "/harness/Downloads/copy.md",
  };

  let callbackId = 1;
  async function invoke(cmd, args = {}) {
    if (cmd.startsWith("plugin:")) {
      if (cmd === "plugin:dialog|open") return ROOT;
      if (cmd === "plugin:event|listen") return callbackId++;
      return null;
    }
    const fn = commands[cmd];
    log.push(cmd);
    if (!fn) { console.warn(`[harness] unhandled command ${cmd}`); return null; }
    await new Promise(r => setTimeout(r, 0));
    return fn(args || {});
  }

  window.__TAURI_INTERNALS__ = {
    invoke,
    transformCallback(cb) { const id = callbackId++; window[`_${id}`] = cb; return id; },
    unregisterCallback() {},
    convertFileSrc: p => p,
    metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
  };
  window.__TAURI__ = {
    core: { invoke },
    event: { listen: async () => () => {} },
    dialog: { open: async () => ROOT },
  };
  window.__HARNESS__ = { files, dirs, ext, ROOT, OUTPUTS };
  try {
    if (!localStorage.getItem("recallstack-desktop-workspace-path")) {
      localStorage.setItem("recallstack-desktop-workspace-path", ROOT);
      localStorage.setItem("recallstack-workspace-root-path", ROOT);
      localStorage.setItem("recallstack-outputs-folder-path", OUTPUTS);
    }
  } catch { /* storage unavailable */ }
})();
