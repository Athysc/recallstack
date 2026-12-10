// RecallStack — UI re-imagining mockup.
// Pure in-browser prototype: no disk, no backend. Everything is in memory and
// resets on reload. Built to explore the feel, not to be production code.
(() => {
  "use strict";

  const M = window.MOCK;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAY = 86400000;
  const todayKey = () => M.dateKey(Date.now());
  const parseKey = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };

  // ── Icons (inline, stroke-based) ─────────────────────────────────────────
  const ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    journal: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/><path d="M8 7h8M8 11h5"/>',
    tasks: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12 3 3 5-6"/>',
    working: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2.5"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    outputs: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    folderOpen: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1"/><path d="M3 7v11a2 2 0 0 0 2 2h12.5a2 2 0 0 0 1.9-1.4L21.8 12a1.5 1.5 0 0 0-1.4-2H8.6a2 2 0 0 0-1.9 1.4L4 19"/>',
    folderPlus: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v6M9 14h6"/>',
    chevR: '<path d="m9 6 6 6-6 6"/>',
    chevL: '<path d="m15 6-6 6 6 6"/>',
    chevD: '<path d="m6 9 6 6 6-6"/>',
    chevUD: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
    pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--bg-sunk)"/><circle cx="15" cy="12" r="2" fill="var(--bg-sunk)"/><circle cx="10" cy="18" r="2" fill="var(--bg-sunk)"/>',
    sidebar: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M9 3v18"/>',
    panelRight: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M15 3v18"/>',
    more: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    columns: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M12 3v18"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    archive: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    move: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    command: '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
    sort: '<path d="M3 6h13M3 12h9M3 18h5M17 8v12M14 17l3 3 3-3"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    board: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M9 3v18M15 3v11"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    focus: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
    flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
    status: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    refresh: '<path d="M20 6v5h-5"/><path d="M4 18v-5h5"/><path d="M6.1 9a7 7 0 0 1 11.5-2.6L20 11M4 13l2.4 4.6A7 7 0 0 0 17.9 15"/>',
    convert: '<path d="m17 3 4 4-4 4"/><path d="M3 11V9a2 2 0 0 1 2-2h16M7 21l-4-4 4-4"/><path d="M21 13v2a2 2 0 0 1-2 2H3"/>',
    present: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    outline: '<path d="M4 6h16M8 12h12M12 18h8"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    tag: '<path d="M20.59 13.41 13.42 20.6a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5" fill="currentColor"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  };
  const icon = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;

  // ── Model ────────────────────────────────────────────────────────────────
  let seq = 0;
  const docs = new Map();
  const addDoc = d => { d.id = d.id || "d" + ++seq; docs.set(d.id, d); return d; };
  M.notes.forEach(n => addDoc({ kind: "note", archived: false, tags: [], ...n }));
  M.tasks.forEach(t => addDoc({ kind: "task", ws: null, tags: [], archived: false, ...t }));
  M.journals.forEach(j => addDoc({ kind: "journal", ws: null, tags: [], title: j.date, ...j }));
  M.outputs.forEach(f => f.files.forEach(file => {
    if (file.content != null) {
      file.docId = addDoc({ kind: "output", ws: null, tags: [], folder: ["outputs", f.folder], title: file.name.replace(/\.md$/, ""), content: file.content, modified: file.modified }).id;
    }
  }));

  const STATUSES = [
    { id: "todo", label: "To do" },
    { id: "working", label: "Working" },
    { id: "waiting", label: "Waiting" },
    { id: "qa", label: "QA" },
    { id: "deployment", label: "Deployment" },
    { id: "deployed", label: "Deployed" },
  ];
  const statusLabel = id => STATUSES.find(s => s.id === id)?.label || id;
  const PRIORITIES = [
    { id: "high", label: "High" },
    { id: "normal", label: "Normal" },
    { id: "low", label: "Low" },
  ];
  const wsById = id => M.workspaces.find(w => w.id === id);
  const wsKindLabel = k => ({ data: "Workspace", extra: "Extra data folder", system: "System folder" }[k] || "Workspace");

  function journalFor(key, create = false) {
    let j = [...docs.values()].find(d => d.kind === "journal" && d.date === key);
    if (!j && create) {
      j = addDoc({ kind: "journal", ws: null, tags: [], title: key, date: key, modified: Date.now(), content: `# ${key}\n\n## Focus\n- [ ] \n\n## Log\n- \n` });
    }
    return j;
  }
  function docPath(d) {
    if (d.kind === "note") return `${d.folder.join("/")}/${d.archived ? "archived/" : ""}${d.title}.md`;
    if (d.kind === "task") return `tasks/${d.status === "working" ? "working/" : ""}${d.archived ? "archived/" : ""}${d.title}.md`;
    if (d.kind === "journal") { const [y, m, dd] = d.date.split("-"); return `dailylogs/${y}/${m}/journal-${y}${m}${dd}.md`; }
    return `${d.folder.join("/")}/${d.title}.md`;
  }
  const kindIcon = d => ({ note: "file", task: "tasks", journal: "journal", output: "outputs" }[d.kind] || "file");
  function longDate(key) {
    return parseKey(key).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  }
  function displayTitle(d) {
    if (d.kind !== "journal") return d.title || "Untitled";
    if (d.date === todayKey()) return "Today";
    return parseKey(d.date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  function rel(ts) {
    const diff = Date.now() - ts;
    if (diff < 60000) return "just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < DAY) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}d ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  function dueInfo(key) {
    if (!key) return null;
    const days = Math.round((parseKey(key) - parseKey(todayKey())) / DAY);
    const short = parseKey(key).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    if (days < 0) return { label: `Overdue · ${short}`, cls: "overdue" };
    if (days === 0) return { label: "Today", cls: "soon" };
    if (days === 1) return { label: "Tomorrow", cls: "soon" };
    if (days < 7) return { label: parseKey(key).toLocaleDateString(undefined, { weekday: "short" }), cls: "" };
    return { label: short, cls: "" };
  }
  const words = s => (s.match(/[\p{L}\p{N}’']+/gu) || []).length;
  const findByTitle = t => [...docs.values()].find(d => d.kind !== "journal" && !d.archived && d.title.toLowerCase() === t.trim().toLowerCase());

  // ── State ────────────────────────────────────────────────────────────────
  const prefs = JSON.parse(localStorage.getItem("rs-mock-prefs") || "{}");
  const S = {
    ws: "work",
    tabs: [],
    active: null,
    page: { type: "doc" },
    mode: {},
    caretLine: {},
    expanded: new Set(["work:Projects", "work:Projects/RecallStack", "work:Reference"]),
    extraFolders: new Set(),
    sidebarCollapsed: prefs.sidebarCollapsed ?? false,
    inspector: prefs.inspector ?? true,
    inspTab: "outline",
    focus: false,
    theme: prefs.theme || "mocha",
    density: prefs.density || "comfortable",
    editorSize: prefs.editorSize || 14,
    defaultMode: prefs.defaultMode || "read",
    folderView: "list",
    folderSort: "mtime",
    folderArchived: false,
    folderFilter: "",
    taskLayout: "board",
    taskFilter: "all",
    taskQuery: "",
    taskArchived: false,
    calMonth: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(),
    outFolder: M.outputs[0].folder,
    recent: [],
    pinned: [],       // documents pinned to the sidebar (persist across sessions in the real app)
    save: "saved",
  };
  const savePrefs = () => localStorage.setItem("rs-mock-prefs", JSON.stringify({
    sidebarCollapsed: S.sidebarCollapsed, inspector: S.inspector, theme: S.theme, density: S.density, editorSize: S.editorSize, defaultMode: S.defaultMode,
  }));

  // ── Tabs ─────────────────────────────────────────────────────────────────
  function ensureTodayTab() {
    const j = journalFor(todayKey(), true);
    if (!S.tabs.some(t => t.id === j.id)) S.tabs.unshift({ id: j.id, pinned: true, locked: true });
    return j;
  }
  function openDoc(id, { pin = false, mode = null } = {}) {
    const d = docs.get(id);
    if (!d) return;
    let tab = S.tabs.find(t => t.id === id);
    if (tab) {
      if (pin && !tab.pinned) { tab.pinned = true; toast("Pinned", "pin"); }
    } else if (pin) {
      S.tabs.push({ id, pinned: true });
    } else {
      const preview = S.tabs.find(t => !t.pinned);
      if (preview) preview.id = id;
      else {
        const at = S.tabs.findIndex(t => t.locked) + 1;
        S.tabs.splice(at, 0, { id, pinned: false });
      }
    }
    if (d.ws && d.ws !== S.ws) S.ws = d.ws; // a pinned tab from another workspace realigns it
    if (d.kind === "note") revealInTree(d);
    S.active = id;
    S.page = { type: "doc" };
    if (mode) S.mode[id] = mode;
    S.recent = [id, ...S.recent.filter(r => r !== id)].slice(0, 12);
    renderAll();
  }
  function closeTab(id) {
    const i = S.tabs.findIndex(t => t.id === id);
    if (i < 0) return;
    if (S.tabs[i].locked) { toast("Today's journal stays open", "journal"); return; }
    S.tabs.splice(i, 1);
    if (S.active === id) {
      const next = S.tabs[i] || S.tabs[i - 1];
      S.active = next ? next.id : null;
      if (!next) S.page = { type: "home" };
    }
    renderAll();
  }
  function revealInTree(d) {
    let acc = "";
    d.folder.forEach(p => { acc = acc ? `${acc}/${p}` : p; S.expanded.add(`${d.ws}:${acc}`); });
  }
  const activeDoc = () => (S.page.type === "doc" && S.active ? docs.get(S.active) : null);

  // ── Navigation ───────────────────────────────────────────────────────────
  function go(page) {
    S.page = page;
    renderAll();
    $("#page").scrollTop = 0;
  }
  function openToday() {
    const j = ensureTodayTab();
    openDoc(j.id);
  }
  function switchWorkspace(id) {
    if (id === S.ws) return;
    S.ws = id;
    // The unpinned preview tab is scratch — dropped on switch; pinned tabs stay.
    const preview = S.tabs.find(t => !t.pinned);
    if (preview && docs.get(preview.id)?.ws && docs.get(preview.id).ws !== id) {
      S.tabs = S.tabs.filter(t => t !== preview);
      if (S.active === preview.id) S.active = null;
    }
    const top = [...folderTree(id).children.values()][0];
    S.page = top ? { type: "folder", ws: id, path: top.path } : { type: "home" };
    renderAll();
    toast(`Switched to ${wsById(id).name} — pinned tabs kept`, "layers");
  }

  // ── Folder tree ──────────────────────────────────────────────────────────
  function folderTree(ws) {
    const root = { children: new Map(), count: 0 };
    const add = (parts, count) => {
      let node = root;
      parts.forEach((p, i) => {
        if (!node.children.has(p)) node.children.set(p, { name: p, path: parts.slice(0, i + 1).join("/"), children: new Map(), count: 0 });
        node = node.children.get(p);
        if (count) node.count++;
      });
    };
    for (const d of docs.values()) if (d.kind === "note" && d.ws === ws && !d.archived) add(d.folder, true);
    for (const key of S.extraFolders) { const [w, path] = key.split(":"); if (w === ws) add(path.split("/"), false); }
    return root;
  }
  const allFolderPaths = ws => {
    const out = [];
    const walk = node => node.children.forEach(c => { out.push(c.path); walk(c); });
    walk(folderTree(ws));
    return out;
  };

  // ── Markdown (small, mockup-grade) ───────────────────────────────────────
  function inline(s) {
    const codes = [];
    s = esc(s).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
    s = s.replace(/\[\[([^\]]+)\]\]/g, (_, t) => `<a class="wiki${findByTitle(t) ? "" : " missing"}" data-act="wiki" data-title="${t}">${t}</a>`);
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*\w])\*([^*]+)\*/g, "$1<em>$2</em>");
    s = s.replace(/(^|\s)#([a-z][\w-]*)/gi, '$1<span class="tagref">#$2</span>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${codes[n]}</code>`);
  }
  // The first "# Heading" of a file usually repeats its title, which the page
  // already shows in the big title field — hide it in the preview (the file
  // keeps it). Heading ids still count it, so the outline stays aligned.
  const titleHeadingMatches = (d, text) => !!d && text.trim().toLowerCase() === (d.kind === "journal" ? d.date : d.title).trim().toLowerCase();
  function renderMarkdown(src, doc = null) {
    const lines = src.replace(/\r/g, "").split("\n");
    const out = [];
    let h = 0;
    for (let i = 0; i < lines.length;) {
      const line = lines[i];
      let m;
      if ((m = line.match(/^```(\w*)/))) {
        const start = i; const body = [];
        for (i++; i < lines.length && !lines[i].startsWith("```"); i++) body.push(lines[i]);
        i++;
        out.push(`<pre data-line="${start}">${m[1] ? `<span class="lang">${esc(m[1])}</span>` : ""}<code>${esc(body.join("\n"))}</code></pre>`);
        continue;
      }
      if ((m = line.match(/^(#{1,6})\s+(.*)/))) {
        const lvl = m[1].length;
        if (lvl === 1 && h === 0 && !out.length && titleHeadingMatches(doc, m[2])) { h++; i++; continue; }
        out.push(`<h${lvl} id="h-${h++}" data-line="${i}">${inline(m[2])}</h${lvl}>`);
        i++; continue;
      }
      if (/^(-{3,}|\*{3,})\s*$/.test(line)) { out.push("<hr>"); i++; continue; }
      if (line.startsWith(">")) {
        const start = i; const body = [];
        for (; i < lines.length && lines[i].startsWith(">"); i++) body.push(lines[i].replace(/^>\s?/, ""));
        out.push(`<blockquote data-line="${start}"><p>${inline(body.join(" "))}</p></blockquote>`);
        continue;
      }
      if (line.trim().startsWith("|") && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] || "")) {
        const cells = l => l.trim().replace(/^\||\|$/g, "").split("|").map(c => inline(c.trim()));
        const start = i;
        const head = cells(line); i += 2;
        const rows = [];
        for (; i < lines.length && lines[i].trim().startsWith("|"); i++) rows.push(cells(lines[i]));
        out.push(`<table data-line="${start}"><thead><tr>${head.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
        continue;
      }
      if ((m = line.match(/^\s*([-*+]|\d+\.)\s+(.*)/))) {
        const ordered = /\d/.test(m[1]);
        const items = [];
        for (; i < lines.length; i++) {
          const lm = lines[i].match(/^\s*([-*+]|\d+\.)\s+(.*)/);
          if (!lm) break;
          const tm = lm[2].match(/^\[( |x|X)\]\s?(.*)/);
          if (tm) {
            const done = tm[1] !== " ";
            items.push(`<li class="task${done ? " done" : ""}" data-line="${i}"><span class="cb" data-act="cb" data-line="${i}" role="checkbox" aria-checked="${done}">${done ? icon("check") : ""}</span><span>${inline(tm[2]) || "&nbsp;"}</span></li>`);
          } else items.push(`<li data-line="${i}">${inline(lm[2])}</li>`);
        }
        out.push(ordered ? `<ol>${items.join("")}</ol>` : `<ul>${items.join("")}</ul>`);
        continue;
      }
      if (!line.trim()) { i++; continue; }
      const start = i; const body = [];
      for (; i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*([-*+]|\d+\.)\s|\|)/.test(lines[i]); i++) body.push(lines[i]);
      if (!body.length) { body.push(lines[i]); i++; }
      out.push(`<p data-line="${start}">${inline(body.join(" "))}</p>`);
    }
    return out.join("\n") || `<p style="color:var(--text-3)">Empty note — press <kbd>I</kbd> to start writing.</p>`;
  }
  const headings = src => {
    const hs = []; let inFence = false;
    src.split("\n").forEach(l => {
      if (l.startsWith("```")) inFence = !inFence;
      const m = !inFence && l.match(/^(#{1,3})\s+(.*)/);
      if (m) hs.push({ level: m[1].length, text: m[2] });
    });
    return hs;
  };

  // ── Rendering: sidebar ───────────────────────────────────────────────────
  function renderSidebar() {
    const ws = wsById(S.ws);
    const openTasks = [...docs.values()].filter(d => d.kind === "task" && !d.archived && d.status !== "deployed").length;
    const working = [...docs.values()].filter(d => d.kind === "task" && !d.archived && d.status === "working").length;
    const p = S.page.type;
    const aj = activeDoc();
    const navItem = (id, ico, cls, label, count, hint, active) => `
      <button class="nav-item ${active ? "active" : ""}" data-act="nav" data-page="${id}" title="${label}${hint ? ` (${hint})` : ""}">
        ${icon(ico, cls)}<span class="label">${label}</span>
        ${hint ? `<span class="hint">${hint}</span>` : ""}
        ${count != null ? `<span class="count">${count}</span>` : ""}
      </button>`;

    const treeRows = (node, depth) => [...node.children.values()].sort((a, b) => a.name.localeCompare(b.name)).map(c => {
      const key = `${S.ws}:${c.path}`;
      const open = S.expanded.has(key);
      const active = p === "folder" && S.page.ws === S.ws && S.page.path === c.path;
      const hasKids = c.children.size > 0;
      return `
        <button class="nav-item tree-row ${open ? "open" : ""} ${active ? "active" : ""}" style="--depth:${depth}" data-act="folder" data-path="${esc(c.path)}" title="${esc(c.path)}">
          <span class="twisty" data-act="twisty" data-path="${esc(c.path)}">${hasKids ? icon("chevR") : ""}</span>
          ${icon(open && hasKids ? "folderOpen" : "folder", "folder-ico")}
          <span class="label">${esc(c.name)}</span>
          <span class="count">${c.count || ""}</span>
          <span class="row-add" data-act="folder-add" data-path="${esc(c.path)}" title="New note in ${esc(c.name)}">${icon("plus")}</span>
        </button>
        ${open && hasKids ? treeRows(c, depth + 1) : ""}`;
    }).join("");

    const pinned = S.pinned.map(id => docs.get(id)).filter(Boolean);
    const recent = S.recent.map(id => docs.get(id)).filter(d => d && !S.pinned.includes(d.id) && !(d.ws && d.ws !== S.ws)).slice(0, 5);
    const docLink = (d, removable) => {
      const other = d.ws && d.ws !== S.ws;
      const active = S.page.type === "doc" && S.active === d.id;
      return `<button class="nav-item pin-row ${active ? "active" : ""}" data-act="open" data-id="${d.id}" title="${esc(docPath(d))}${other ? ` · in ${esc(wsById(d.ws).name)}` : ""}">${icon(kindIcon(d), "folder-ico")}<span class="label">${esc(displayTitle(d))}</span>${other ? `<span class="t-dot" style="--ws-color:var(--${wsById(d.ws).color})"></span>` : ""}${removable ? `<span class="row-add" data-act="unpin-side" data-id="${d.id}" title="Unpin from sidebar">${icon("x")}</span>` : ""}</button>`;
    };

    $("#sidebar").innerHTML = `
      <button class="ws-switch" data-act="ws-menu" style="--ws-color:var(--${ws.color})" title="Switch workspace">
        <span class="ws-avatar">${esc(ws.name[0].toUpperCase())}</span>
        <span class="ws-meta"><div class="ws-name">${esc(ws.name)}</div><div class="ws-kind">${wsKindLabel(ws.kind)}</div></span>
        ${icon("chevUD", "chev")}
      </button>
      <div class="sb-actions">
        <button class="search-trigger" data-act="palette" title="Search or run a command (Ctrl+K)">${icon("search")}<span>Search or jump to…</span><kbd>Ctrl K</kbd></button>
        <button class="new-btn" data-act="new" title="New note, task or working task (Ctrl+N)">${icon("plus")}</button>
      </div>
      <div class="sb-scroll">
        <nav>
          ${navItem("today", "journal", "ico-today", "Today", null, "Ctrl+J", aj && aj.kind === "journal" && aj.date === todayKey())}
          ${navItem("tasks", "tasks", "ico-tasks", "Tasks", openTasks, "Ctrl+T", p === "tasks" && !S.page.working)}
          ${navItem("working", "working", "ico-working", "Working", working, "Ctrl+W", p === "tasks" && S.page.working)}
          ${navItem("calendar", "calendar", "ico-cal", "Calendar", null, "", p === "calendar")}
          ${navItem("outputs", "outputs", "ico-out", "Outputs", null, "", p === "outputs")}
        </nav>
        <div class="sb-section pins">
          <div class="sb-label"><span>Pinned</span></div>
          ${pinned.length ? pinned.map(d => docLink(d, true)).join("") : `<div class="pin-empty">Pin documents you open all the time — use ${icon("pin")} in a document's header.</div>`}
        </div>
        <div class="sb-section">
          <div class="sb-label"><span>Folders</span><button data-act="new-folder" title="New folder">${icon("folderPlus")}</button></div>
          <div class="tree">${treeRows(folderTree(S.ws), 0) || `<div class="insp-empty">No folders yet.</div>`}</div>
        </div>
        ${recent.length ? `
        <div class="sb-section tree">
          <div class="sb-label"><span>Recent</span></div>
          ${recent.map(d => docLink(d, false)).join("")}
        </div>` : ""}
      </div>
      <div class="sb-foot">
        <button class="icon-btn" data-act="settings" title="Settings (Ctrl+,)">${icon("settings")}</button>
        <button class="icon-btn" data-act="theme-cycle" title="Next theme">${icon("moon")}</button>
        <button class="icon-btn" data-act="shortcuts" title="Keyboard shortcuts (?)">${icon("keyboard")}</button>
        <span class="spacer"></span>
        <button class="icon-btn" data-act="toggle-sidebar" title="Collapse sidebar (Ctrl+\\)">${icon("sidebar")}</button>
      </div>`;
  }

  // ── Rendering: tabs ──────────────────────────────────────────────────────
  function renderTabs() {
    const el = $("#tabbar");
    if (!S.tabs.length) { el.innerHTML = `<span class="tab-empty">No open tabs — Ctrl+click a file to pin it</span>`; return; }
    el.innerHTML = S.tabs.map(t => {
      const d = docs.get(t.id);
      if (!d) return "";
      const other = d.ws && d.ws !== S.ws;
      const active = S.page.type === "doc" && S.active === t.id;
      const cls = ["tab", `kind-${d.kind}`, active && "active", !t.pinned && "preview", t.locked && "locked", d.dirty && "dirty"].filter(Boolean).join(" ");
      const tip = `${docPath(d)}${t.locked ? " · today's journal (always open)" : t.pinned ? " · pinned" : " · preview — double-click to pin"}${other ? ` · in ${wsById(d.ws).name}` : ""}`;
      return `<div class="${cls}" role="tab" aria-selected="${active}" tabindex="0" draggable="${t.pinned && !t.locked}" data-act="tab" data-id="${t.id}" title="${esc(tip)}">
        <span class="t-ico">${icon(kindIcon(d))}</span>
        ${other ? `<span class="t-dot" style="--ws-color:var(--${wsById(d.ws).color})"></span>` : ""}
        <span class="t-title">${esc(displayTitle(d))}</span>
        ${t.locked ? `<span class="t-pin" title="Always open">${icon("pin")}</span>` : `<span class="t-close" data-act="tab-close" data-id="${t.id}" title="Close (middle-click)">${icon("x")}</span>`}
      </div>`;
    }).join("") + `<button class="icon-btn tab-new" data-act="new" title="New (Ctrl+N)">${icon("plus")}</button>`;
  }

  // ── Rendering: pages ─────────────────────────────────────────────────────
  function renderPage() {
    const el = $("#page");
    const t = S.page.type;
    if (t === "doc") { const d = activeDoc(); el.innerHTML = d ? docPage(d) : homePage(); if (d) mountDoc(d); }
    else if (t === "folder") el.innerHTML = folderPage();
    else if (t === "tag") el.innerHTML = tagPage();
    else if (t === "tasks") { el.innerHTML = tasksPage(); mountBoard(); }
    else if (t === "calendar") el.innerHTML = calendarPage();
    else if (t === "outputs") el.innerHTML = outputsPage();
    else el.innerHTML = homePage();
  }

  function crumbsFor(d) {
    const sep = `<span class="sep">${icon("chevR")}</span>`;
    const parts = [];
    if (d.kind === "note") {
      parts.push(`<button data-act="ws-menu">${esc(wsById(d.ws).name)}</button>`);
      let acc = "";
      d.folder.forEach(f => { acc = acc ? `${acc}/${f}` : f; parts.push(`<button data-act="folder" data-path="${esc(acc)}">${esc(f)}</button>`); });
      if (d.archived) parts.push(`<button disabled>archived</button>`);
    } else if (d.kind === "task") {
      parts.push(`<button data-act="nav" data-page="tasks">Tasks</button>`);
      if (d.status === "working") parts.push(`<button data-act="nav" data-page="working">Working</button>`);
    } else if (d.kind === "journal") {
      parts.push(`<button data-act="nav" data-page="calendar">Journal</button>`);
      const [y, m] = d.date.split("-");
      parts.push(`<button data-act="nav" data-page="calendar">${y}</button>`, `<button data-act="nav" data-page="calendar">${parseKey(d.date).toLocaleDateString(undefined, { month: "long" })}</button>`);
      void m;
    } else {
      parts.push(`<button data-act="nav" data-page="outputs">Outputs</button>`, `<button data-act="out-folder" data-f="${esc(d.folder[1])}">${esc(d.folder[1])}</button>`);
    }
    return `<nav class="crumbs" aria-label="Location">${parts.join(sep)}</nav>`;
  }

  function propsFor(d) {
    const chips = [];
    if (d.kind === "task") {
      chips.push(`<button class="chip status-${d.status}" data-act="status-menu" title="Status">${icon("status")}${statusLabel(d.status)}</button>`);
      chips.push(`<button class="chip prio-${d.priority}" data-act="prio-menu" title="Priority">${icon("flag")}${PRIORITIES.find(p => p.id === d.priority).label} priority</button>`);
      const due = dueInfo(d.due);
      chips.push(`<button class="chip ${due?.cls === "overdue" ? "prio-high" : ""}" data-act="due-edit" title="Due date">${icon("calendar")}${due ? `Due ${due.label}` : "Add due date"}</button>`);
      if (d.start) chips.push(`<span class="chip muted">${icon("clock")}Started ${parseKey(d.start).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>`);
    }
    if (d.kind === "journal") {
      const isToday = d.date === todayKey();
      chips.push(`<div class="day-nav">
        <button class="icon-btn" data-act="day-step" data-step="-1" title="Previous day">${icon("chevL")}</button>
        <span class="chip muted">${icon("calendar")}${esc(longDate(d.date))}</span>
        <button class="icon-btn" data-act="day-step" data-step="1" title="Next day">${icon("chevR")}</button>
        ${isToday ? `<span class="today-pill">TODAY</span>` : `<button class="btn ghost" data-act="nav" data-page="today">Jump to today</button>`}
      </div>`);
    }
    if (d.kind === "note" || d.kind === "task") {
      d.tags.forEach(t => chips.push(`<button class="chip tag" data-act="tag" data-tag="${esc(t)}" title="Show all #${esc(t)}">#${esc(t)}</button>`));
      chips.push(`<button class="chip muted" data-act="tag-add" title="Add tag">${icon("plus")}Tag</button>`);
    }
    if (d.kind === "note") chips.push(`<span class="chip muted" title="Last modified">${icon("clock")}${rel(d.modified)}</span>`);
    return `<div class="props">${chips.join("")}</div>`;
  }

  function docPage(d) {
    const mode = S.mode[d.id] || (d.content.trim() ? S.defaultMode : "edit");
    S.mode[d.id] = mode;
    const tab = S.tabs.find(t => t.id === d.id);
    const seg = (m, ic, label, key) => `<button class="${mode === m ? "on" : ""}" data-act="mode" data-mode="${m}" title="${label} (${key})">${icon(ic)}<span class="lbl">${label}</span></button>`;
    const titleBlock = `<input class="doc-title" id="doc-title" value="${esc(d.kind === "journal" ? longDate(d.date).replace(/, \d{4}$/, "") : d.title)}" ${d.kind === "journal" ? "readonly" : ""} spellcheck="false" placeholder="Untitled" aria-label="Title">${propsFor(d)}`;
    const head = `<div class="page-head">${crumbsFor(d)}
      <div class="head-actions">
        <div class="seg">${seg("read", "eye", "Read", "Esc")}${seg("edit", "pen", "Edit", "I")}${seg("split", "columns", "Split", "Alt+S")}</div>
        <span style="width:8px"></span>
        <button class="icon-btn ${S.pinned.includes(d.id) ? "on" : ""}" data-act="pin-side" title="${S.pinned.includes(d.id) ? "Unpin from sidebar" : "Pin to sidebar"}">${icon("pin")}</button>
        <button class="icon-btn" data-act="focus" title="Focus mode (Ctrl+.)">${icon("focus")}</button>
        <button class="icon-btn ${S.inspector ? "on" : ""}" data-act="toggle-inspector" title="Inspector (Alt+I)">${icon("panelRight")}</button>
        <button class="icon-btn" data-act="doc-menu" title="More actions">${icon("more")}</button>
      </div></div>`;
    if (mode === "split") {
      return `${head}<div class="doc split"><div class="split-wrap">
        <div class="pane-edit"><textarea class="editor" id="editor" spellcheck="false" aria-label="Markdown source">${esc(d.content)}</textarea></div>
        <div class="pane-prev doc-scroll" id="doc-scroll"><div class="doc-inner">${titleBlock}<div class="md" id="preview">${renderMarkdown(d.content, d)}</div></div></div>
      </div></div>`;
    }
    const body = mode === "edit"
      ? `<div class="edit-hint">${icon("pen")} Editing Markdown · <kbd>Esc</kbd> to read · autosaves as you type</div><textarea class="editor" id="editor" spellcheck="false" aria-label="Markdown source">${esc(d.content)}</textarea>`
      : `<div class="md" id="preview">${renderMarkdown(d.content, d)}</div>`;
    return `${head}<div class="doc"><div class="doc-scroll" id="doc-scroll"><div class="doc-inner">${titleBlock}${body}</div></div></div>`;
  }

  function mountDoc(d) {
    const ed = $("#editor");
    const mode = S.mode[d.id];
    if (ed) {
      const autosize = () => { if (mode === "edit") { ed.style.height = "auto"; ed.style.height = ed.scrollHeight + "px"; } };
      autosize();
      ed.addEventListener("input", () => {
        d.content = ed.value; d.modified = Date.now();
        markDirty(d);
        autosize();
        if (mode === "split") $("#preview").innerHTML = renderMarkdown(d.content, d);
        scheduleInspector();
      });
      const caret = () => { const before = ed.value.slice(0, ed.selectionStart).split("\n"); S.cursor = { ln: before.length, col: before.at(-1).length + 1 }; renderStatus(); };
      ed.addEventListener("keyup", caret); ed.addEventListener("click", caret);
      ed.addEventListener("keydown", e => {
        if (e.key === "Tab") { e.preventDefault(); const s = ed.selectionStart; ed.setRangeText("  ", s, ed.selectionEnd, "end"); ed.dispatchEvent(new Event("input")); }
      });
      if (S.focusEditor) {
        S.focusEditor = false;
        const line = S.caretLine[d.id];
        let pos = ed.value.length;
        if (line != null) pos = ed.value.split("\n").slice(0, line).reduce((n, l) => n + l.length + 1, 0);
        ed.focus(); ed.setSelectionRange(pos, pos);
        caret();
      }
    }
    const title = $("#doc-title");
    if (title && d.kind !== "journal") {
      title.addEventListener("input", () => { d.title = title.value || "Untitled"; markDirty(d); renderTabs(); renderSidebar(); });
      title.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); toast("Renamed — file moved to match", "check"); (ed || title).focus(); } });
    }
    const prev = $("#preview");
    if (prev) prev.addEventListener("click", e => {
      const block = e.target.closest("[data-line]");
      if (block && !e.target.closest("[data-act]")) {
        S.caretLine[d.id] = Number(block.dataset.line);
        block.classList.remove("flash"); void block.offsetWidth; block.classList.add("flash");
      }
    });
  }

  let saveTimer = null;
  function markDirty(d) {
    d.dirty = true;
    S.save = "saving";
    renderStatus();
    const tabEl = $(`.tab[data-id="${d.id}"]`); if (tabEl) tabEl.classList.add("dirty");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      for (const x of docs.values()) x.dirty = false;
      S.save = "saved"; renderStatus(); $$(".tab.dirty").forEach(t => t.classList.remove("dirty"));
    }, 1400);
  }

  function homePage() {
    const recent = S.recent.map(id => docs.get(id)).filter(Boolean).slice(0, 6);
    return `<div class="list-wrap" style="padding-top:60px;max-width:720px;margin:0 auto;width:100%">
      <h1 class="list-title">Good to see you</h1>
      <div class="list-sub">Pick up where you left off, or start something new.</div>
      <div class="toolbar">
        <button class="btn primary" data-act="nav" data-page="today">${icon("journal")}Open today</button>
        <button class="btn" data-act="new">${icon("plus")}New…</button>
        <button class="btn" data-act="palette">${icon("search")}Search <kbd>Ctrl K</kbd></button>
      </div>
      ${recent.length ? `<div class="insp-h" style="margin-top:24px">Recent</div><div class="rows">${recent.map(docRow).join("")}</div>` : ""}
    </div>`;
  }

  function docRow(d, { showFolderFrom = null, actions = true } = {}) {
    const excerpt = d.content.replace(/^#.*$/m, "").replace(/\[( |x|X)\]/g, "").replace(/[#*`>\[\]|-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
    const sub = showFolderFrom != null && d.folder.join("/") !== showFolderFrom ? d.folder.slice(showFolderFrom.split("/").filter(Boolean).length).join(" / ") : "";
    return `<div class="row" data-act="open" data-id="${d.id}" title="Click to preview · Ctrl+click or double-click to pin">
      <span class="r-ico">${icon(kindIcon(d))}</span>
      <div class="r-main"><div class="r-title">${esc(displayTitle(d))}</div><div class="r-excerpt">${esc(excerpt) || "Empty"}</div></div>
      <div class="r-meta">${sub ? `<span class="chip muted">${icon("folder")}${esc(sub)}</span>` : ""}${d.tags.slice(0, 2).map(t => `<span class="chip tag">#${esc(t)}</span>`).join("")}
        ${actions ? `<span class="r-actions">
          <button class="icon-btn ${S.pinned.includes(d.id) ? "on" : ""}" data-act="row-pin" data-id="${d.id}" title="${S.pinned.includes(d.id) ? "Unpin from sidebar" : "Pin to sidebar"}">${icon("pin")}</button>
          ${d.kind === "note" ? `<button class="icon-btn" data-act="row-archive" data-id="${d.id}" title="${d.archived ? "Restore" : "Archive"}">${icon(d.archived ? "refresh" : "archive")}</button>` : ""}
        </span>` : ""}</div>
      <span class="r-time">${rel(d.modified)}</span>
    </div>`;
  }

  function folderPage() {
    const { ws, path } = S.page;
    const node = path.split("/").reduce((n, p) => n?.children.get(p), folderTree(ws));
    const kids = node ? [...node.children.values()] : [];
    let items = [...docs.values()].filter(d => d.kind === "note" && d.ws === ws && (d.folder.join("/") === path || d.folder.join("/").startsWith(path + "/")) && d.archived === S.folderArchived);
    const q = S.folderFilter.trim().toLowerCase();
    if (q) items = items.filter(d => d.title.toLowerCase().includes(q) || d.content.toLowerCase().includes(q));
    items.sort(S.folderSort === "alpha" ? (a, b) => a.title.localeCompare(b.title) : (a, b) => b.modified - a.modified);
    const name = path.split("/").at(-1);
    const parent = path.includes("/") ? path.split("/").slice(0, -1).join(" / ") : wsById(ws).name;
    const listHtml = !items.length
      ? emptyState(S.folderArchived ? "archive" : "file", S.folderArchived ? "Nothing archived" : q ? "No matches" : "No notes here yet",
          S.folderArchived ? "Archived notes from this folder will show up here." : q ? `Nothing in ${esc(name)} matches “${esc(q)}”.` : "Notes you create in this folder appear here.",
          S.folderArchived || q ? "" : `<button class="btn primary" data-act="folder-add" data-path="${esc(path)}">${icon("plus")}New note in ${esc(name)}</button>`)
      : S.folderView === "grid"
        ? `<div class="grid-cards">${items.map(d => `<div class="card" data-act="open" data-id="${d.id}"><div class="c-title">${esc(d.title)}</div><div class="c-excerpt">${esc(d.content.replace(/^#.*$/m, "").replace(/\[( |x|X)\]/g, "").replace(/[#*`>\[\]|-]/g, " ").trim())}</div><div class="c-foot">${d.tags.slice(0, 2).map(t => `<span class="chip tag">#${esc(t)}</span>`).join("")}<span style="flex:1"></span>${rel(d.modified)}</div></div>`).join("")}</div>`
        : `<div class="rows">${items.map(d => docRow(d, { showFolderFrom: path })).join("")}</div>`;
    return `<div class="page-head">${`<nav class="crumbs"><button data-act="ws-menu">${esc(wsById(ws).name)}</button>${path.split("/").map((p, i, a) => `<span class="sep">${icon("chevR")}</span><button data-act="folder" data-path="${esc(a.slice(0, i + 1).join("/"))}">${esc(p)}</button>`).join("")}</nav>`}
        <div class="head-actions"><button class="btn primary" data-act="folder-add" data-path="${esc(path)}">${icon("plus")}New note</button></div></div>
      <div class="list-wrap">
        <h1 class="list-title">${esc(name)}</h1>
        <div class="list-sub">${esc(parent)} · ${items.length} ${S.folderArchived ? "archived " : ""}note${items.length === 1 ? "" : "s"}${kids.length ? ` · ${kids.length} subfolder${kids.length === 1 ? "" : "s"}` : ""}</div>
        ${kids.length ? `<div class="subfolders">${kids.map(k => `<button class="chip" data-act="folder" data-path="${esc(k.path)}">${icon("folder")}${esc(k.name)} <span style="color:var(--text-3)">${k.count}</span></button>`).join("")}</div>` : ""}
        <div class="toolbar">
          <label class="filter">${icon("search")}<input id="folder-filter" placeholder="Filter notes…" value="${esc(S.folderFilter)}"></label>
          <span class="grow"></span>
          <button class="btn ghost" data-act="folder-sort" title="Change sort">${icon("sort")}${S.folderSort === "alpha" ? "A–Z" : "Last modified"}</button>
          <button class="btn ghost ${S.folderArchived ? "on" : ""}" data-act="folder-archived" style="${S.folderArchived ? "color:var(--yellow)" : ""}">${icon("archive")}${S.folderArchived ? "Showing archived" : "Archived"}</button>
          <div class="seg"><button class="${S.folderView === "list" ? "on" : ""}" data-act="folder-view" data-v="list" title="List">${icon("list")}</button><button class="${S.folderView === "grid" ? "on" : ""}" data-act="folder-view" data-v="grid" title="Cards">${icon("grid")}</button></div>
        </div>
        ${listHtml}
        ${items.length ? `<div class="list-hint"><span>Click to preview</span><span>Ctrl+click or double-click to pin</span></div>` : ""}
      </div>`;
  }

  function tagPage() {
    const tag = S.page.tag;
    const items = [...docs.values()].filter(d => !d.archived && d.tags.includes(tag)).sort((a, b) => b.modified - a.modified);
    return `<div class="page-head"><nav class="crumbs"><button>Tags</button><span class="sep">${icon("chevR")}</span><button>#${esc(tag)}</button></nav></div>
      <div class="list-wrap"><h1 class="list-title">#${esc(tag)}</h1><div class="list-sub">${items.length} item${items.length === 1 ? "" : "s"} across all workspaces</div>
      <div class="rows">${items.map(d => docRow(d, { actions: false })).join("")}</div></div>`;
  }

  function emptyState(ico, title, text, action = "") {
    return `<div class="empty"><div class="e-ico">${icon(ico)}</div><h3>${title}</h3><p>${text}</p>${action}</div>`;
  }

  function filteredTasks() {
    const q = S.taskQuery.trim().toLowerCase();
    return [...docs.values()].filter(d => d.kind === "task" && d.archived === S.taskArchived)
      .filter(d => !S.page.working || d.status === "working")
      .filter(d => S.page.working || S.taskFilter === "all" ? true
        : S.taskFilter === "high" ? d.priority === "high"
        : S.taskFilter === "week" ? d.due && (parseKey(d.due) - parseKey(todayKey())) / DAY <= 7 && d.status !== "deployed"
        : true)
      .filter(d => !q || d.title.toLowerCase().includes(q))
      .sort((a, b) => ({ high: 0, normal: 1, low: 2 }[a.priority] - { high: 0, normal: 1, low: 2 }[b.priority]) || (a.due || "9").localeCompare(b.due || "9"));
  }
  function taskCard(d) {
    const due = dueInfo(d.due);
    return `<div class="tcard" draggable="true" data-act="open" data-id="${d.id}" style="--prio:var(--${{ high: "red", normal: "blue", low: "surface-2" }[d.priority]})">
      <div class="tc-title">${esc(d.title)}</div>
      <div class="tc-meta">
        ${due ? `<span class="due ${due.cls}">${icon("calendar")}${due.label}</span>` : ""}
        ${d.status === "deployed" && d.completed ? `<span class="due" style="color:var(--green)">${icon("check")}Done</span>` : ""}
        <span style="flex:1"></span><span class="prio-${d.priority}">${icon("flag")}</span>
      </div></div>`;
  }
  function tasksPage() {
    const working = !!S.page.working;
    const items = filteredTasks();
    const layout = working ? "list" : S.taskLayout;
    const all = [...docs.values()].filter(d => d.kind === "task" && !d.archived);
    const head = `<div class="page-head"><nav class="crumbs"><button data-act="nav" data-page="tasks">Tasks</button>${working ? `<span class="sep">${icon("chevR")}</span><button>Working</button>` : ""}</nav>
      <div class="head-actions"><button class="btn primary" data-act="new" data-kind="${working ? "working" : "task"}">${icon("plus")}${working ? "New working task" : "New task"}</button></div></div>`;
    const intro = `<div class="list-wrap" style="flex:0 0 auto;overflow:visible;padding-bottom:0">
        <h1 class="list-title">${working ? "Working" : "Tasks"}</h1>
        <div class="list-sub">${working ? "What you're actively on right now · tasks/working/" : `${all.filter(d => d.status !== "deployed").length} open · ${all.filter(d => d.status === "working").length} working · ${all.filter(d => d.due && d.due < todayKey() && d.status !== "deployed").length} overdue`}</div>
        <div class="toolbar">
          <label class="filter">${icon("search")}<input id="task-filter" placeholder="Filter tasks…" value="${esc(S.taskQuery)}"></label>
          ${working ? "" : `<div class="seg">${["all:All", "high:High priority", "week:Due this week"].map(x => { const [v, l] = x.split(":"); return `<button class="${S.taskFilter === v ? "on" : ""}" data-act="task-filter" data-v="${v}">${l}</button>`; }).join("")}</div>`}
          <span class="grow"></span>
          <button class="btn ghost" data-act="task-archived" style="${S.taskArchived ? "color:var(--yellow)" : ""}">${icon("archive")}${S.taskArchived ? "Showing archived" : "Archived"}</button>
          ${working ? "" : `<div class="seg"><button class="${layout === "board" ? "on" : ""}" data-act="task-layout" data-v="board" title="Board">${icon("board")}<span class="lbl">Board</span></button><button class="${layout === "list" ? "on" : ""}" data-act="task-layout" data-v="list" title="List">${icon("list")}<span class="lbl">List</span></button></div>`}
        </div></div>`;
    if (layout === "board") {
      const cols = STATUSES.map(s => {
        const list = items.filter(d => d.status === s.id);
        return `<div class="col" data-status="${s.id}">
          <div class="col-head status-${s.id}"><span class="dot"></span><span style="color:var(--text)">${s.label}</span><span class="n">${list.length}</span><span class="grow"></span>
            <button class="icon-btn" data-act="new" data-kind="${s.id === "working" ? "working" : "task"}" data-status="${s.id}" title="Add to ${s.label}">${icon("plus")}</button></div>
          <div class="col-body">${list.map(taskCard).join("") || `<div class="col-empty">Drop tasks here</div>`}</div></div>`;
      }).join("");
      return `${head}${intro}<div class="board" style="padding-top:4px">${cols}</div>`;
    }
    const groups = (working ? [STATUSES[1]] : STATUSES).map(s => ({ s, list: items.filter(d => d.status === s.id) })).filter(g => g.list.length);
    const listHtml = !items.length
      ? emptyState(working ? "working" : "tasks", working ? "Nothing in Working" : "No tasks", working
          ? "Working is for the handful of tasks you're actively on. Create one here, or move a task in from the board."
          : "Tasks you create appear here.",
          `<div style="display:flex;gap:8px"><button class="btn primary" data-act="new" data-kind="${working ? "working" : "task"}">${icon("plus")}${working ? "New working task" : "New task"}</button>${working ? `<button class="btn" data-act="nav" data-page="tasks">${icon("board")}Open board</button>` : ""}</div>`)
      : groups.map(g => `<div class="insp-h status-${g.s.id}" style="margin:18px 4px 8px">${g.s.label} · ${g.list.length}</div><div class="rows">${g.list.map(d => {
          const due = dueInfo(d.due);
          return `<div class="row" data-act="open" data-id="${d.id}" title="Click to preview · Ctrl+click to pin">
            <span class="r-ico prio-${d.priority}">${icon("flag")}</span>
            <div class="r-main"><div class="r-title">${esc(d.title)}</div><div class="r-excerpt">${statusLabel(d.status)} · ${PRIORITIES.find(p => p.id === d.priority).label} priority</div></div>
            <div class="r-meta">${due ? `<span class="chip ${due.cls === "overdue" ? "prio-high" : ""}">${icon("calendar")}${due.label}</span>` : ""}
              <span class="r-actions">
                ${d.status === "working" ? `<button class="btn ghost" data-act="task-move" data-id="${d.id}" data-to="todo">← To do</button>` : `<button class="btn ghost" data-act="task-move" data-id="${d.id}" data-to="working">→ Working</button>`}
                <button class="icon-btn" data-act="task-archive" data-id="${d.id}" title="${d.archived ? "Restore" : "Archive"}">${icon(d.archived ? "refresh" : "archive")}</button>
              </span></div>
            <span class="r-time">${rel(d.modified)}</span></div>`;
        }).join("")}</div>`).join("");
    return `${head}${intro}<div class="list-wrap" style="padding-top:0">${listHtml}</div>`;
  }
  function mountBoard() {
    $$(".tcard").forEach(c => {
      c.addEventListener("dragstart", e => { S.dragTask = c.dataset.id; c.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", c.dataset.id); });
      c.addEventListener("dragend", () => { c.classList.remove("dragging"); $$(".col.drop").forEach(x => x.classList.remove("drop")); });
    });
    $$(".col").forEach(col => {
      col.addEventListener("dragover", e => { if (!S.dragTask) return; e.preventDefault(); col.classList.add("drop"); });
      col.addEventListener("dragleave", e => { if (!col.contains(e.relatedTarget)) col.classList.remove("drop"); });
      col.addEventListener("drop", e => {
        e.preventDefault(); col.classList.remove("drop");
        const d = docs.get(S.dragTask); S.dragTask = null;
        if (!d || d.status === col.dataset.status) return;
        setStatus(d, col.dataset.status);
      });
    });
    const f = $("#task-filter");
    if (f) f.addEventListener("input", () => { S.taskQuery = f.value; const pos = f.selectionStart; renderPage(); const g = $("#task-filter"); g.focus(); g.setSelectionRange(pos, pos); });
  }
  function setStatus(d, status) {
    d.status = status; d.modified = Date.now();
    if (status === "deployed") d.completed = todayKey(); else delete d.completed;
    renderAll();
    toast(status === "working" ? `“${d.title}” → Working (moved to tasks/working/)` : `“${d.title}” → ${statusLabel(status)}`, "check");
  }

  function calendarPage() {
    const m = S.calMonth;
    const first = new Date(m.getFullYear(), m.getMonth(), 1);
    const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7)); // weeks start Monday
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const day = new Date(start); day.setDate(start.getDate() + i);
      const key = M.dateKey(day);
      const tasks = [...docs.values()].filter(d => d.kind === "task" && !d.archived && (d.due === key || d.completed === key));
      const j = journalFor(key);
      cells.push(`<div class="cal-day ${day.getMonth() !== m.getMonth() ? "out" : ""} ${key === todayKey() ? "today" : ""}" data-act="cal-day" data-date="${key}" title="Open journal for ${esc(longDate(key))}">
        <div class="dnum"><span>${day.getDate()}</span>${j ? `<i class="jdot" title="Journal entry"></i>` : ""}</div>
        ${tasks.slice(0, 3).map(t => `<div class="cal-ev ${t.completed === key ? "status-deployed" : "prio-" + t.priority}" data-act="open" data-id="${t.id}">${t.completed === key ? "✓ " : ""}${esc(t.title)}</div>`).join("")}
        ${tasks.length > 3 ? `<div class="cal-ev" style="color:var(--text-3)">+${tasks.length - 3} more</div>` : ""}
      </div>`);
    }
    const dows = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => `<div class="cal-dow">${d}</div>`).join("");
    return `<div class="page-head"><nav class="crumbs"><button>Calendar</button></nav>
        <div class="head-actions">
          <button class="icon-btn" data-act="cal-step" data-step="-1" title="Previous month">${icon("chevL")}</button>
          <button class="btn ghost" data-act="cal-today">Today</button>
          <button class="icon-btn" data-act="cal-step" data-step="1" title="Next month">${icon("chevR")}</button>
        </div></div>
      <div class="list-wrap" style="flex:0 0 auto;overflow:visible;padding-bottom:10px">
        <h1 class="list-title">${m.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h1>
        <div class="list-sub">Tasks by due date, completions, and journal entries. Click a day to open its journal.</div>
      </div>
      <div class="cal"><div class="cal-grid" style="grid-template-rows:auto repeat(6,1fr)">${dows}${cells.join("")}</div>
        <div class="cal-legend"><span><i style="background:var(--peach)"></i>Journal entry</span><span><i style="background:var(--red)"></i>High priority due</span><span><i style="background:var(--blue)"></i>Normal due</span><span><i style="background:var(--green)"></i>Completed</span></div>
      </div>`;
  }

  function outputsPage() {
    const folder = M.outputs.find(f => f.folder === S.outFolder) || M.outputs[0];
    const files = folder.files.slice().sort((a, b) => b.modified - a.modified);
    return `<div class="page-head"><nav class="crumbs"><button>Outputs</button><span class="sep">${icon("chevR")}</span><button>${esc(folder.folder)}</button></nav>
        <div class="head-actions"><button class="btn" data-act="reveal-outputs">${icon("folderOpen")}Open in file manager</button></div></div>
      <div class="list-wrap">
        <h1 class="list-title">Outputs</h1>
        <div class="list-sub">~/exports/recallstack · exports and generated files, outside the workspace</div>
        <div class="out-layout">
          <div class="out-folders">${M.outputs.map(f => `<button class="nav-item ${f.folder === folder.folder ? "active" : ""}" data-act="out-folder" data-f="${esc(f.folder)}">${icon("folder", "folder-ico")}<span class="label">${esc(f.folder)}</span><span class="count">${f.files.length}</span></button>`).join("")}</div>
          <div>${files.length ? `<div class="rows">${files.map(f => `<div class="row" data-act="out-file" data-f="${esc(folder.folder)}" data-name="${esc(f.name)}">
              <span class="r-ico">${icon(f.name.endsWith(".md") ? "file" : "outputs")}</span>
              <div class="r-main"><div class="r-title">${esc(f.name)}</div><div class="r-excerpt">${f.name.endsWith(".md") ? "Markdown · opens in a tab" : "Opens in the default app"}</div></div>
              <div class="r-meta"></div><span class="r-time">${rel(f.modified)}</span></div>`).join("")}</div>`
            : emptyState("inbox", "Empty folder", "Files exported to this folder will appear here.")}</div>
        </div>
      </div>`;
  }

  // ── Rendering: inspector & status ────────────────────────────────────────
  let inspTimer = null;
  const scheduleInspector = () => { clearTimeout(inspTimer); inspTimer = setTimeout(renderInspector, 300); };
  function renderInspector() {
    const el = $("#inspector");
    const d = activeDoc();
    const tabs = d ? [["outline", "Outline"], ["links", "Links"], ["info", "Info"]] : [["info", "Overview"]];
    if (!d) S.inspTabEff = "info"; else S.inspTabEff = S.inspTab;
    let body = "";
    if (d && S.inspTabEff === "outline") {
      const hs = headings(d.content).map((x, i) => ({ ...x, i })).filter((x, n) => !(n === 0 && x.level === 1 && titleHeadingMatches(d, x.text)));
      body = hs.length ? `<div class="outline">${hs.map(h => `<a class="l${h.level}" data-act="outline" data-h="${h.i}">${esc(h.text)}</a>`).join("")}</div>` : `<div class="insp-empty">Add headings (#, ##) to build an outline.</div>`;
    } else if (d && S.inspTabEff === "links") {
      const back = [...docs.values()].filter(x => x !== d && x.content.includes(`[[${d.title}]]`));
      const out = [...d.content.matchAll(/\[\[([^\]]+)\]\]/g)].map(m => m[1]);
      body = `<div class="insp-h">Backlinks · ${back.length}</div>${back.map(x => {
          const line = x.content.split("\n").find(l => l.includes(`[[${d.title}]]`)) || "";
          return `<div class="link-card" data-act="open" data-id="${x.id}"><div class="lc-title">${esc(displayTitle(x))}</div><div class="lc-ctx">${esc(line.replace(/[#>*-]/g, "").trim().slice(0, 90))}</div></div>`;
        }).join("") || `<div class="insp-empty">No notes link here yet. Link with [[${esc(d.title)}]].</div>`}
        <div class="insp-h">Links out · ${out.length}</div>${out.map(t => { const x = findByTitle(t); return `<div class="link-card" data-act="wiki" data-title="${esc(t)}"><div class="lc-title" style="${x ? "" : "color:var(--text-3)"}">${esc(t)}</div><div class="lc-ctx">${x ? esc(docPath(x)) : "Not created yet — click to create"}</div></div>`; }).join("") || `<div class="insp-empty">No outgoing links.</div>`}`;
    } else if (d) {
      body = `<div class="insp-h">File</div><dl class="kv">
        <dt>Path</dt><dd>${esc(docPath(d))}</dd>
        <dt>Type</dt><dd>${{ note: "Note", task: "Task", journal: "Daily journal", output: "Output file" }[d.kind]}</dd>
        ${d.ws ? `<dt>Workspace</dt><dd>${esc(wsById(d.ws).name)}</dd>` : ""}
        <dt>Modified</dt><dd>${rel(d.modified)}</dd></dl>
        <div class="insp-h">Stats</div><dl class="kv">
        <dt>Words</dt><dd>${words(d.content)}</dd><dt>Characters</dt><dd>${d.content.length}</dd>
        <dt>Reading</dt><dd>${Math.max(1, Math.round(words(d.content) / 220))} min</dd></dl>
        <div class="insp-h">Quick actions</div>
        <button class="menu-item" data-act="reveal">${icon("folderOpen")}Open containing folder</button>
        <button class="menu-item" data-act="copy" data-what="Markdown">${icon("copy")}Copy Markdown</button>
        <button class="menu-item" data-act="copy" data-what="internal link">${icon("link")}Copy internal link</button>`;
    } else if (S.page.type === "tasks") {
      const all = [...docs.values()].filter(x => x.kind === "task" && !x.archived);
      const soon = all.filter(x => x.due && x.status !== "deployed").sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
      body = `<div class="insp-h">By status</div><dl class="kv">${STATUSES.map(s => `<dt class="status-${s.id}">${s.label}</dt><dd>${all.filter(x => x.status === s.id).length}</dd>`).join("")}</dl>
        <div class="insp-h">Coming up</div>${soon.map(x => `<div class="link-card" data-act="open" data-id="${x.id}"><div class="lc-title">${esc(x.title)}</div><div class="lc-ctx">${dueInfo(x.due).label} · ${statusLabel(x.status)}</div></div>`).join("")}`;
    } else if (S.page.type === "calendar") {
      const upcoming = [...docs.values()].filter(x => x.kind === "task" && !x.archived && x.due && x.due >= todayKey() && x.status !== "deployed").sort((a, b) => a.due.localeCompare(b.due)).slice(0, 6);
      body = `<div class="insp-h">Upcoming</div>${upcoming.map(x => `<div class="link-card" data-act="open" data-id="${x.id}"><div class="lc-title">${esc(x.title)}</div><div class="lc-ctx">${dueInfo(x.due).label}</div></div>`).join("") || `<div class="insp-empty">Nothing due.</div>`}
        <div class="insp-h">Journal streak</div><div class="insp-empty">${[...docs.values()].filter(x => x.kind === "journal").length} entries this month</div>`;
    } else {
      body = `<div class="insp-empty">Select a note to see its outline, links and details.</div>
        <div class="insp-h">Tips</div>
        <div class="insp-empty"><kbd>Ctrl K</kbd> search everything<br><br><kbd>Ctrl J</kbd> today's journal<br><br><kbd>Ctrl</kbd>+click to pin a tab</div>`;
    }
    el.innerHTML = `<div class="insp-tabs">${tabs.map(([id, label]) => `<button class="${S.inspTabEff === id ? "on" : ""}" data-act="insp-tab" data-tab="${id}">${label}</button>`).join("")}<span class="grow"></span>
      <button class="icon-btn" data-act="toggle-inspector" title="Hide inspector (Alt+I)" style="width:26px;height:26px">${icon("x")}</button></div>
      <div class="insp-body">${body}</div>`;
  }

  function renderStatus() {
    const d = activeDoc();
    const ws = wsById(S.ws);
    const mode = d ? S.mode[d.id] : null;
    $("#statusbar").innerHTML = `
      <span class="sb-item" style="--ws-color:var(--${ws.color})"><span class="t-dot" style="width:7px;height:7px;border-radius:50%;background:var(--${ws.color});display:inline-block"></span>${esc(ws.name)}</span>
      <span class="sb-item ${S.save === "saving" ? "saving" : "saved"}">${S.save === "saving" ? `${icon("refresh")}Saving…` : `${icon("check")}All changes saved`}</span>
      <span class="grow"></span>
      ${d ? `<span class="sb-item">${{ read: "Reading", edit: "Editing", split: "Split view" }[mode]}</span>
        ${mode !== "read" && S.cursor ? `<span class="sb-item">Ln ${S.cursor.ln}, Col ${S.cursor.col}</span>` : ""}
        <span class="sb-item">${words(d.content)} words</span><span class="sb-item">Markdown</span>` : ""}
      <button class="sb-item" data-act="palette">${icon("command")}Ctrl K</button>`;
  }

  function applyShell() {
    document.body.dataset.theme = S.theme;
    document.body.dataset.density = S.density;
    document.documentElement.style.setProperty("--editor-size", S.editorSize + "px");
    const app = $("#app");
    app.classList.toggle("sb-collapsed", S.sidebarCollapsed || innerWidth < 760);
    app.classList.toggle("no-inspector", !S.inspector);
    app.classList.toggle("force-inspector", S.inspector && S.inspectorForced);
    app.classList.toggle("focus", S.focus);
  }
  function renderAll() {
    applyShell();
    renderSidebar(); renderTabs(); renderPage(); renderInspector(); renderStatus();
  }

  // ── Overlays: dialogs, menus, toasts ─────────────────────────────────────
  function showDialog(html, mount) {
    const o = $("#overlay");
    o.innerHTML = html; o.classList.remove("hidden");
    mount && mount(o);
  }
  function closeDialog() { const o = $("#overlay"); o.classList.add("hidden"); o.innerHTML = ""; S.pal = null; }
  const dialogOpen = () => !$("#overlay").classList.contains("hidden");

  let menuItems = [];
  function openMenu(anchor, items, { html = null, align = "left" } = {}) {
    const pop = $("#popover");
    menuItems = items || [];
    pop.innerHTML = html || items.map((it, i) => it === "sep" ? `<div class="menu-sep"></div>`
      : it.header ? `<div class="menu-label">${esc(it.header)}</div>`
      : `<button class="menu-item ${it.danger ? "danger" : ""} ${it.on ? "on" : ""}" data-menu="${i}">${it.icon ? icon(it.icon) : ""}${it.swatch ? `<span class="ws-avatar" style="width:20px;height:20px;flex-basis:20px;font-size:10px;border-radius:5px;--ws-color:var(--${it.swatch})">${esc(it.label[0])}</span>` : ""}<span class="grow">${esc(it.label)}${it.sub ? `<div style="font-size:11px;color:var(--text-3)">${esc(it.sub)}</div>` : ""}</span>${it.on ? icon("check", "check") : ""}${it.kbd ? `<kbd>${esc(it.kbd)}</kbd>` : ""}</button>`).join("");
    pop.classList.remove("hidden");
    const r = anchor.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = align === "right" ? r.right - pw : r.left;
    let top = r.bottom + 6;
    if (left + pw > innerWidth - 8) left = innerWidth - pw - 8;
    if (top + ph > innerHeight - 8) top = Math.max(8, r.top - ph - 6);
    pop.style.left = Math.max(8, left) + "px"; pop.style.top = top + "px";
  }
  const closeMenu = () => $("#popover").classList.add("hidden");
  const menuOpen = () => !$("#popover").classList.contains("hidden");

  function toast(msg, ico = "check") {
    const t = document.createElement("div");
    t.className = "toast"; t.innerHTML = `${icon(ico)}<span>${esc(msg)}</span>`;
    $("#toasts").appendChild(t);
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 250); }, 2200);
  }

  // ── Command palette ──────────────────────────────────────────────────────
  const COMMANDS = [
    { title: "Go to Today", icon: "journal", kbd: "Ctrl+J", run: openToday },
    { title: "Open Tasks board", icon: "tasks", kbd: "Ctrl+T", run: () => go({ type: "tasks" }) },
    { title: "Open Working", icon: "working", kbd: "Ctrl+W", run: () => go({ type: "tasks", working: true }) },
    { title: "Open Calendar", icon: "calendar", run: () => go({ type: "calendar" }) },
    { title: "Open Outputs", icon: "outputs", run: () => go({ type: "outputs" }) },
    { title: "New note", icon: "file", kbd: "Ctrl+N", run: () => openNew("note") },
    { title: "New task", icon: "tasks", run: () => openNew("task") },
    { title: "New working task", icon: "working", run: () => openNew("working") },
    { title: "New folder", icon: "folderPlus", run: () => openNewFolder() },
    { title: "Toggle sidebar", icon: "sidebar", kbd: "Ctrl+\\", run: () => toggle("sidebar") },
    { title: "Toggle inspector", icon: "panelRight", kbd: "Alt+I", run: () => toggle("inspector") },
    { title: "Focus mode", icon: "focus", kbd: "Ctrl+.", run: () => toggle("focus") },
    { title: "Switch theme", icon: "moon", run: () => cycleTheme() },
    { title: "Settings", icon: "settings", kbd: "Ctrl+,", run: () => openSettings() },
    { title: "Keyboard shortcuts", icon: "keyboard", kbd: "?", run: () => openShortcuts() },
    { title: "Open containing folder", icon: "folderOpen", when: () => !!activeDoc(), run: () => act.reveal() },
    { title: "Copy Markdown", icon: "copy", when: () => !!activeDoc(), run: () => toast("Copied Markdown", "copy") },
    { title: "Pin to sidebar / unpin", icon: "pin", when: () => !!activeDoc(), run: () => togglePinned(S.active) },
    { title: "Keep current tab open", icon: "pin", when: () => !!activeDoc(), run: () => act["pin-doc"]() },
    { title: "Close current tab", icon: "x", when: () => !!activeDoc(), run: () => closeTab(S.active) },
    ...M.workspaces.map(w => ({ title: `Switch to workspace: ${w.name}`, icon: "layers", run: () => switchWorkspace(w.id) })),
  ];

  function fuzzy(text, q) {
    if (!q) return { score: 1, html: esc(text) };
    const t = text.toLowerCase(), ql = q.toLowerCase();
    const idx = t.indexOf(ql);
    if (idx >= 0) return { score: 100 - idx + (idx === 0 ? 50 : 0), html: esc(text.slice(0, idx)) + `<mark>${esc(text.slice(idx, idx + q.length))}</mark>` + esc(text.slice(idx + q.length)) };
    let ti = 0, score = 0, html = "", last = -2;
    for (const ch of ql) {
      const found = t.indexOf(ch, ti);
      if (found < 0) return null;
      html += esc(text.slice(ti, found)) + `<mark>${esc(text[found])}</mark>`;
      score += found === last + 1 ? 5 : 1;
      last = found; ti = found + 1;
    }
    return { score, html: html + esc(text.slice(ti)) };
  }
  function paletteResults(raw) {
    let scope = "all", q = raw;
    if (raw.startsWith(">")) { scope = "cmd"; q = raw.slice(1); }
    else if (raw.startsWith("@")) { scope = "docs"; q = raw.slice(1); }
    else if (raw.startsWith("#")) { scope = "tags"; q = raw.slice(1); }
    q = q.trim();
    const groups = [];
    const docItem = (d, m, sub) => ({ type: "doc", id: d.id, icon: kindIcon(d), html: m.html, sub: sub || `${docPath(d)}${d.ws ? ` · ${wsById(d.ws).name}` : ""}`, score: m.score + (d.ws === S.ws || !d.ws ? 5 : 0) });
    if (!q && scope === "all") {
      const recent = S.recent.map(id => docs.get(id)).filter(Boolean).slice(0, 5);
      if (recent.length) groups.push({ title: "Recent", items: recent.map(d => docItem(d, { html: esc(displayTitle(d)), score: 0 })) });
      groups.push({ title: "Suggested", items: COMMANDS.filter(c => !c.when || c.when()).slice(0, 6).map(c => ({ type: "cmd", cmd: c, icon: c.icon, html: esc(c.title), kbd: c.kbd })) });
      return groups;
    }
    if (scope === "all" || scope === "docs") {
      const hits = [];
      for (const d of docs.values()) {
        if (d.archived) continue;
        const m = fuzzy(displayTitle(d) + (d.kind === "journal" ? ` ${d.date}` : ""), q);
        if (m) hits.push(docItem(d, m));
        else if (q.length >= 3) {
          const i = d.content.toLowerCase().indexOf(q.toLowerCase());
          if (i >= 0) {
            const snip = d.content.slice(Math.max(0, i - 30), i + 60).replace(/\s+/g, " ");
            hits.push(docItem(d, { html: esc(displayTitle(d)), score: -5 }, `…${snip}…`));
          }
        }
      }
      hits.sort((a, b) => b.score - a.score);
      if (hits.length) groups.push({ title: "Notes & tasks", items: hits.slice(0, scope === "docs" ? 30 : 8) });
    }
    if (scope === "all" || scope === "cmd") {
      const hits = COMMANDS.filter(c => !c.when || c.when()).map(c => ({ c, m: fuzzy(c.title, q) })).filter(x => x.m).sort((a, b) => b.m.score - a.m.score);
      if (hits.length) groups.push({ title: "Commands", items: hits.slice(0, scope === "cmd" ? 30 : 5).map(({ c, m }) => ({ type: "cmd", cmd: c, icon: c.icon, html: m.html, kbd: c.kbd })) });
    }
    if (scope === "all" || scope === "tags") {
      const counts = new Map();
      for (const d of docs.values()) if (!d.archived) d.tags.forEach(t => counts.set(t, (counts.get(t) || 0) + 1));
      const hits = [...counts].map(([t, n]) => ({ t, n, m: fuzzy(t, q) })).filter(x => x.m).sort((a, b) => b.m.score - a.m.score);
      if (hits.length && (scope === "tags" || q)) groups.push({ title: "Tags", items: hits.slice(0, scope === "tags" ? 30 : 4).map(x => ({ type: "tag", tag: x.t, icon: "hash", html: x.m.html, sub: `${x.n} item${x.n === 1 ? "" : "s"}` })) });
    }
    return groups;
  }
  function openPalette(initial = "") {
    S.pal = { sel: 0, flat: [] };
    showDialog(`<div class="dialog" role="dialog" aria-label="Command palette">
      <div class="palette-input">${icon("search")}<input id="pal-input" placeholder="Search notes, tasks and commands…" value="${esc(initial)}" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div>
      <div class="palette-scopes" id="pal-scopes"></div>
      <div class="palette-list" id="pal-list" role="listbox"></div>
      <div class="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Ctrl</kbd><kbd>Enter</kbd> open pinned</span><span style="flex:1"></span><span><kbd>&gt;</kbd> commands · <kbd>@</kbd> notes · <kbd>#</kbd> tags</span></div>
    </div>`, o => {
      const input = $("#pal-input", o);
      const draw = () => {
        const raw = input.value;
        const scope = raw[0] === ">" ? ">" : raw[0] === "@" ? "@" : raw[0] === "#" ? "#" : "";
        $("#pal-scopes", o).innerHTML = [["", "All"], [">", "Commands"], ["@", "Notes"], ["#", "Tags"]].map(([p, l]) => `<button class="${scope === p ? "on" : ""}" data-scope="${p}">${l}</button>`).join("");
        const groups = paletteResults(raw);
        S.pal.flat = groups.flatMap(g => g.items);
        S.pal.sel = Math.min(S.pal.sel, Math.max(0, S.pal.flat.length - 1));
        let n = 0;
        $("#pal-list", o).innerHTML = groups.map(g => `<div class="p-group">${g.title}</div>${g.items.map(it => {
          const i = n++;
          return `<div class="p-item ${i === S.pal.sel ? "sel" : ""}" data-pi="${i}" role="option">${icon(it.icon, "p-ico")}<div class="p-main"><div class="p-title">${it.html}</div>${it.sub ? `<div class="p-sub">${esc(it.sub)}</div>` : ""}</div>${it.kbd ? `<kbd>${esc(it.kbd)}</kbd>` : ""}</div>`;
        }).join("")}`).join("") || `<div class="insp-empty" style="padding:24px;text-align:center">No results for “${esc(raw)}”.<br><br><button class="btn" data-act="new" data-title="${esc(raw.replace(/^[>@#]/, ""))}">${icon("plus")}Create note “${esc(raw.replace(/^[>@#]/, ""))}”</button></div>`;
        $(".p-item.sel", o)?.scrollIntoView({ block: "nearest" });
      };
      const choose = (i, pin) => {
        const it = S.pal.flat[i]; if (!it) return;
        closeDialog();
        if (it.type === "doc") openDoc(it.id, { pin });
        else if (it.type === "cmd") it.cmd.run();
        else if (it.type === "tag") go({ type: "tag", tag: it.tag });
      };
      input.addEventListener("input", () => { S.pal.sel = 0; draw(); });
      input.addEventListener("keydown", e => {
        if (e.key === "ArrowDown") { e.preventDefault(); S.pal.sel = Math.min(S.pal.sel + 1, S.pal.flat.length - 1); draw(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); S.pal.sel = Math.max(S.pal.sel - 1, 0); draw(); }
        else if (e.key === "Enter") { e.preventDefault(); choose(S.pal.sel, e.ctrlKey || e.metaKey); }
      });
      o.addEventListener("click", e => {
        const item = e.target.closest(".p-item"); if (item) return choose(Number(item.dataset.pi), e.ctrlKey || e.metaKey);
        const sc = e.target.closest("[data-scope]"); if (sc) { input.value = sc.dataset.scope; input.focus(); S.pal.sel = 0; draw(); }
      });
      o.addEventListener("mousemove", e => { const item = e.target.closest(".p-item"); if (item && Number(item.dataset.pi) !== S.pal.sel) { S.pal.sel = Number(item.dataset.pi); $$(".p-item", o).forEach(x => x.classList.toggle("sel", Number(x.dataset.pi) === S.pal.sel)); } });
      draw();
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
  }

  // ── Dialogs ──────────────────────────────────────────────────────────────
  function openNew(kind = "note", opts = {}) {
    let k = kind;
    const folders = allFolderPaths(S.ws);
    const curFolder = opts.path || (S.page.type === "folder" ? S.page.path : activeDoc()?.kind === "note" ? activeDoc().folder.join("/") : folders[0]);
    const draw = o => {
      $("#new-kinds", o).innerHTML = [["note", "file", "Note", `In a folder of ${wsById(S.ws).name}`], ["task", "tasks", "Task", "Goes to tasks/, on the board"], ["working", "working", "Working task", "Something you're on right now"]]
        .map(([id, ic, label, sub]) => `<button class="${k === id ? "on" : ""}" data-kind="${id}">${icon(ic)}<b>${label}</b><small>${sub}</small></button>`).join("");
      $("#new-fields", o).innerHTML = k === "note"
        ? `<div class="field"><label for="new-folder">Location</label><select id="new-folder">${folders.map(f => `<option ${f === curFolder ? "selected" : ""}>${esc(f)}</option>`).join("")}</select></div>`
        : `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div class="field"><label for="new-prio">Priority</label><select id="new-prio">${PRIORITIES.map(p => `<option value="${p.id}" ${p.id === "normal" ? "selected" : ""}>${p.label}</option>`).join("")}</select></div>
           <div class="field"><label for="new-due">Due date</label><input id="new-due" type="date"></div></div>`;
      $("#new-hint", o).textContent = k === "note" ? "Creates a Markdown file and opens it pinned, ready to type." : k === "working" ? "Saved under tasks/working/ — shows in the Working view and the board's Working lane." : "Saved under tasks/ — shows on the board in To do.";
    };
    showDialog(`<div class="dialog sm" role="dialog" aria-label="Create new">
      <div class="dialog-head"><h2>Create new</h2><button class="icon-btn" data-close>${icon("x")}</button></div>
      <div class="dialog-body">
        <div class="kind-picker" id="new-kinds"></div>
        <div class="field"><label for="new-title">Title</label><input id="new-title" placeholder="What is it about?" value="${esc(opts.title || "")}" autocomplete="off"><div class="help" id="new-err" style="color:var(--red)"></div></div>
        <div id="new-fields"></div>
        <div class="help" id="new-hint" style="font-size:11.5px;color:var(--text-3)"></div>
      </div>
      <div class="dialog-foot"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="new-go">Create <kbd style="background:transparent;color:inherit;border-color:currentColor;opacity:.6">Enter</kbd></button></div>
    </div>`, o => {
      draw(o);
      const title = $("#new-title", o);
      title.focus(); title.select();
      o.addEventListener("click", e => { const b = e.target.closest("[data-kind]"); if (b) { k = b.dataset.kind; draw(o); title.focus(); } });
      const create = () => {
        const t = title.value.trim();
        if (!t) { $("#new-err", o).textContent = "Give it a title first."; title.focus(); return; }
        let d;
        if (k === "note") {
          const folder = $("#new-folder", o).value.split("/");
          if ([...docs.values()].some(x => x.kind === "note" && x.ws === S.ws && x.folder.join("/") === folder.join("/") && x.title.toLowerCase() === t.toLowerCase())) { $("#new-err", o).textContent = `“${t}.md” already exists in ${folder.join("/")}.`; return; }
          d = addDoc({ kind: "note", ws: S.ws, folder, title: t, tags: [], archived: false, modified: Date.now(), content: `# ${t}\n\n` });
        } else {
          d = addDoc({ kind: "task", ws: null, tags: [], archived: false, title: t, status: k === "working" ? "working" : (opts.status && opts.status !== "working" ? opts.status : "todo"), priority: $("#new-prio", o).value, due: $("#new-due", o).value || undefined, modified: Date.now(), content: `# ${t}\n\n## Context\n\n## Checklist\n- [ ] \n` });
        }
        closeDialog();
        S.focusEditor = true;
        openDoc(d.id, { pin: true, mode: "edit" });
        toast(k === "note" ? `Created ${d.title}.md` : k === "working" ? "New working task created" : "New task created", "check");
      };
      $("#new-go", o).addEventListener("click", create);
      o.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.tagName !== "SELECT") { e.preventDefault(); create(); } });
      if (opts.status === "working") { k = "working"; draw(o); }
    });
  }
  function openNewFolder(parent = "") {
    showDialog(`<div class="dialog sm"><div class="dialog-head"><h2>New folder</h2><button class="icon-btn" data-close>${icon("x")}</button></div>
      <div class="dialog-body">
        <div class="field"><label for="nf-parent">Inside</label><select id="nf-parent"><option value="">${esc(wsById(S.ws).name)} (top level)</option>${allFolderPaths(S.ws).map(f => `<option ${f === parent ? "selected" : ""}>${esc(f)}</option>`).join("")}</select></div>
        <div class="field"><label for="nf-name">Name</label><input id="nf-name" placeholder="e.g. Clients" autocomplete="off"><div class="help">Creates a real folder on disk. It shows in the sidebar right away.</div></div>
      </div>
      <div class="dialog-foot"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="nf-go">Create folder</button></div></div>`, o => {
      const name = $("#nf-name", o); name.focus();
      const go2 = () => {
        const n = name.value.trim().replace(/[\\/]/g, "-"); if (!n) return name.focus();
        const p = $("#nf-parent", o).value;
        const path = p ? `${p}/${n}` : n;
        S.extraFolders.add(`${S.ws}:${path}`);
        let acc = ""; path.split("/").forEach(x => { acc = acc ? `${acc}/${x}` : x; S.expanded.add(`${S.ws}:${acc}`); });
        closeDialog(); go({ type: "folder", ws: S.ws, path }); toast(`Folder “${n}” created`, "folderPlus");
      };
      $("#nf-go", o).addEventListener("click", go2);
      name.addEventListener("keydown", e => { if (e.key === "Enter") go2(); });
    });
  }
  function openMove(d) {
    showDialog(`<div class="dialog sm"><div class="dialog-head"><h2>Move “${esc(d.title)}”</h2><button class="icon-btn" data-close>${icon("x")}</button></div>
      <div class="dialog-body"><div class="field"><label for="mv-to">Destination</label><select id="mv-to">${allFolderPaths(d.ws).map(f => `<option ${f === d.folder.join("/") ? "selected" : ""}>${esc(f)}</option>`).join("")}</select></div></div>
      <div class="dialog-foot"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="mv-go">${icon("move")}Move</button></div></div>`, o => {
      $("#mv-go", o).addEventListener("click", () => { d.folder = $("#mv-to", o).value.split("/"); closeDialog(); revealInTree(d); renderAll(); toast(`Moved to ${d.folder.join(" / ")}`, "move"); });
    });
  }
  function openSettings() {
    const themes = [["mocha", "Mocha", "#1e1e2e", "#cba6f7", "#45475a", "#181825"], ["latte", "Latte", "#fbfbfd", "#8839ef", "#d5d8e2", "#f1f2f6"], ["fjord", "Fjord", "#232a36", "#88c0d0", "#434c5e", "#1d232e"], ["paper", "Paper", "#faf7f2", "#b5562a", "#ddd4c4", "#f2ede4"]];
    const draw = o => {
      $("#set-body", o).innerHTML = `
        <div class="field"><label>Theme</label><div class="theme-swatches">${themes.map(([id, name, bg, acc, line, side]) => `<div class="swatch ${S.theme === id ? "on" : ""}" data-theme-pick="${id}"><div class="sw-prev" style="--sw-accent:${acc};--sw-line:${line}"><i style="background:${side}"></i><b style="background:${bg}"></b></div>${name}</div>`).join("")}</div></div>
        <div class="field"><label>Density</label><div class="seg" style="align-self:flex-start">${["comfortable:Comfortable", "compact:Compact"].map(x => { const [v, l] = x.split(":"); return `<button class="${S.density === v ? "on" : ""}" data-density="${v}">${l}</button>`; }).join("")}</div></div>
        <div class="field"><label>Notes open in</label><div class="seg" style="align-self:flex-start">${["read:Read mode", "edit:Edit mode"].map(x => { const [v, l] = x.split(":"); return `<button class="${S.defaultMode === v ? "on" : ""}" data-dmode="${v}">${l}</button>`; }).join("")}</div><div class="help">Empty notes always open ready to type.</div></div>
        <div class="field"><label for="set-size">Editor font size · ${S.editorSize}px</label><input id="set-size" type="range" min="12" max="20" value="${S.editorSize}" style="padding:0;height:auto;border:0;background:none"></div>
        <div class="field"><label>Folders</label><div class="help" style="display:grid;gap:6px">
          <span>${icon("layers")} Workspace root · <code>~/Notes</code></span>
          <span>${icon("folder")} Extra data folder · <code>~/Research Vault</code></span>
          <span>${icon("outputs")} Outputs folder · <code>~/exports/recallstack</code></span></div></div>`;
      const size = $("#set-size", o);
      size.addEventListener("input", () => { S.editorSize = Number(size.value); applyShell(); savePrefs(); size.previousElementSibling && (o.querySelector('label[for="set-size"]').textContent = `Editor font size · ${S.editorSize}px`); });
    };
    showDialog(`<div class="dialog" role="dialog" aria-label="Settings"><div class="dialog-head"><h2>Settings</h2><button class="icon-btn" data-close>${icon("x")}</button></div>
      <div class="dialog-body" id="set-body"></div>
      <div class="dialog-foot"><button class="btn ghost" id="set-reset">${icon("refresh")}Reset mockup</button><span style="flex:1"></span><button class="btn primary" data-close>Done</button></div></div>`, o => {
      draw(o);
      o.addEventListener("click", e => {
        const t = e.target.closest("[data-theme-pick]"); if (t) { S.theme = t.dataset.themePick; savePrefs(); applyShell(); draw(o); }
        const dn = e.target.closest("[data-density]"); if (dn) { S.density = dn.dataset.density; savePrefs(); applyShell(); draw(o); }
        const dm = e.target.closest("[data-dmode]"); if (dm) { S.defaultMode = dm.dataset.dmode; savePrefs(); draw(o); }
      });
      $("#set-reset", o).addEventListener("click", () => { localStorage.removeItem("rs-mock-prefs"); location.reload(); });
    });
  }
  function openShortcuts() {
    const sc = (a, k) => `<div class="sc"><span>${a}</span><span>${k.split(" ").map(x => `<kbd>${esc(x)}</kbd>`).join(" ")}</span></div>`;
    showDialog(`<div class="dialog" role="dialog" aria-label="Keyboard shortcuts"><div class="dialog-head"><h2>Keyboard shortcuts</h2><button class="icon-btn" data-close>${icon("x")}</button></div>
      <div class="dialog-body"><div class="shortcuts">
        <h4>Everywhere</h4>
        ${sc("Search & commands", "Ctrl K")}${sc("Today's journal", "Ctrl J")}
        ${sc("Tasks board", "Ctrl T")}${sc("Working", "Ctrl W")}
        ${sc("New…", "Ctrl N")}${sc("Settings", "Ctrl ,")}
        ${sc("Toggle sidebar", "Ctrl \\")}${sc("Toggle inspector", "Alt I")}
        ${sc("Focus mode", "Ctrl .")}${sc("This sheet", "?")}
        <h4>Documents</h4>
        ${sc("Edit", "I")}${sc("Back to reading", "Esc")}
        ${sc("Split view", "Alt S")}${sc("Save now", "Ctrl S")}
        ${sc("Jump to tab 1–9", "Alt 1…9")}${sc("Close tab", "Alt X")}
        <h4>Tabs & lists</h4>
        ${sc("Preview (reuses one tab)", "Click")}${sc("Pin in its own tab", "Ctrl Click")}
        ${sc("Pin a preview tab", "Double-click")}${sc("Close a tab", "Middle-click")}
      </div>
      <p class="help" style="font-size:11.5px;color:var(--text-3);margin:14px 0 0">In a browser, Ctrl+T / Ctrl+W / Ctrl+N belong to the browser — use <kbd>Alt T</kbd> <kbd>Alt W</kbd> <kbd>Alt N</kbd> in this mockup.</p></div></div>`);
  }

  // ── Actions ──────────────────────────────────────────────────────────────
  function togglePinned(id) {
    const d = docs.get(id); if (!d) return;
    const on = S.pinned.includes(id);
    S.pinned = on ? S.pinned.filter(x => x !== id) : [...S.pinned, id];
    renderAll();
    toast(on ? `Unpinned “${displayTitle(d)}”` : `Pinned “${displayTitle(d)}” to the sidebar`, "pin");
  }
  function toggle(what) {
    if (what === "sidebar") S.sidebarCollapsed = !S.sidebarCollapsed;
    if (what === "inspector") { S.inspector = !S.inspector; S.inspectorForced = S.inspector; }
    if (what === "focus") { S.focus = !S.focus; if (S.focus) toast("Focus mode — Esc to exit", "focus"); }
    savePrefs(); applyShell();
  }
  function cycleTheme() {
    const order = ["mocha", "latte", "fjord", "paper"];
    S.theme = order[(order.indexOf(S.theme) + 1) % order.length];
    savePrefs(); applyShell();
    toast(`Theme: ${S.theme[0].toUpperCase()}${S.theme.slice(1)}`, "moon");
  }
  function setMode(m) {
    const d = activeDoc(); if (!d) return;
    S.mode[d.id] = m;
    if (m !== "read") S.focusEditor = true;
    renderPage(); renderStatus();
  }

  const act = {
    nav: el => {
      const p = el.dataset.page;
      if (p === "today") openToday();
      else if (p === "tasks") go({ type: "tasks" });
      else if (p === "working") go({ type: "tasks", working: true });
      else go({ type: p });
    },
    folder: (el, e) => {
      const path = el.dataset.path;
      const key = `${S.ws}:${path}`;
      if (e.target.closest(".twisty")) { S.expanded.has(key) ? S.expanded.delete(key) : S.expanded.add(key); renderSidebar(); return; }
      S.expanded.add(key);
      S.folderFilter = ""; S.folderArchived = false;
      go({ type: "folder", ws: S.ws, path });
    },
    twisty: el => { const key = `${S.ws}:${el.dataset.path}`; S.expanded.has(key) ? S.expanded.delete(key) : S.expanded.add(key); renderSidebar(); },
    "folder-add": el => openNew("note", { path: el.dataset.path }),
    "new-folder": () => openNewFolder(S.page.type === "folder" ? S.page.path : ""),
    open: (el, e) => openDoc(el.dataset.id, { pin: e.ctrlKey || e.metaKey }),
    "row-pin": el => togglePinned(el.dataset.id),
    "pin-side": () => togglePinned(S.active),
    "unpin-side": el => togglePinned(el.dataset.id),
    "row-archive": el => { const d = docs.get(el.dataset.id); d.archived = !d.archived; renderAll(); toast(d.archived ? `Archived “${d.title}”` : `Restored “${d.title}”`, d.archived ? "archive" : "refresh"); },
    tab: (el, e) => { const id = el.dataset.id; if (e.detail === 2) { const t = S.tabs.find(x => x.id === id); if (t && !t.pinned) { t.pinned = true; renderTabs(); toast("Pinned", "pin"); } return; } openDoc(id); },
    "tab-close": el => closeTab(el.dataset.id),
    mode: el => setMode(el.dataset.mode),
    "pin-doc": () => {
      const t = S.tabs.find(x => x.id === S.active); if (!t || t.locked) return;
      if (t.pinned) {
        // Unpinning turns it back into the single preview tab.
        const other = S.tabs.find(x => !x.pinned && x !== t);
        if (other) S.tabs = S.tabs.filter(x => x !== other);
        t.pinned = false; toast("Unpinned — now the preview tab", "pin");
      } else { t.pinned = true; toast("Pinned", "pin"); }
      renderAll();
    },
    "toggle-inspector": () => { toggle("inspector"); renderInspector(); renderPage(); },
    "toggle-sidebar": () => toggle("sidebar"),
    focus: () => toggle("focus"),
    palette: () => openPalette(),
    new: el => openNew(el.dataset.kind || "note", { status: el.dataset.status, title: el.dataset.title }),
    settings: () => openSettings(),
    "theme-cycle": () => cycleTheme(),
    shortcuts: () => openShortcuts(),
    "insp-tab": el => { S.inspTab = el.dataset.tab; renderInspector(); },
    outline: el => {
      const target = $(`#preview #h-${el.dataset.h}`);
      if (!target) { setMode("read"); setTimeout(() => $(`#preview #h-${el.dataset.h}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 30); return; }
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      target.classList.remove("flash"); void target.offsetWidth; target.classList.add("flash");
    },
    wiki: (el, e) => {
      e.preventDefault();
      const d = findByTitle(el.dataset.title);
      if (d) openDoc(d.id, { pin: e.ctrlKey || e.metaKey });
      else openNew("note", { title: el.dataset.title });
    },
    cb: el => {
      const d = activeDoc(); if (!d) return;
      const lines = d.content.split("\n"); const i = Number(el.dataset.line);
      lines[i] = lines[i].replace(/\[( |x|X)\]/, m => (m === "[ ]" ? "[x]" : "[ ]"));
      d.content = lines.join("\n"); markDirty(d);
      const keep = $("#doc-scroll")?.scrollTop;
      renderPage(); if (keep != null) $("#doc-scroll").scrollTop = keep;
      scheduleInspector();
    },
    tag: el => go({ type: "tag", tag: el.dataset.tag }),
    "tag-add": el => {
      const d = activeDoc();
      openMenu(el, null, { html: `<div style="padding:6px"><div class="menu-label" style="padding:2px 4px 6px">Add tag</div><input id="tag-in" placeholder="tag name" style="width:200px;height:30px;padding:0 8px;border-radius:6px;border:1px solid var(--line-strong);background:var(--bg);outline:none"></div>` });
      const input = $("#tag-in"); input.focus();
      input.addEventListener("keydown", e => {
        if (e.key === "Enter" && input.value.trim()) { const t = input.value.trim().replace(/^#/, "").replace(/\s+/g, "-").toLowerCase(); if (!d.tags.includes(t)) d.tags.push(t); closeMenu(); renderPage(); markDirty(d); }
      });
    },
    "status-menu": el => { const d = activeDoc(); openMenu(el, [{ header: "Status" }, ...STATUSES.map(s => ({ label: s.label, icon: "status", on: d.status === s.id, run: () => setStatus(d, s.id) }))]); },
    "prio-menu": el => { const d = activeDoc(); openMenu(el, [{ header: "Priority" }, ...PRIORITIES.map(p => ({ label: p.label, icon: "flag", on: d.priority === p.id, run: () => { d.priority = p.id; renderAll(); } }))]); },
    "due-edit": el => {
      const d = activeDoc();
      openMenu(el, null, { html: `<div style="padding:6px;display:grid;gap:8px"><div class="menu-label" style="padding:2px 4px 0">Due date</div><input id="due-in" type="date" value="${d.due || ""}" style="height:30px;padding:0 8px;border-radius:6px;border:1px solid var(--line-strong);background:var(--bg)">
        <div style="display:flex;gap:6px">${[["Today", 0], ["Tomorrow", 1], ["Next week", 7]].map(([l, n]) => `<button class="btn" style="height:26px;padding:0 8px" data-due="${n}">${l}</button>`).join("")}<button class="btn ghost" style="height:26px;padding:0 8px" data-due="clear">Clear</button></div></div>` });
      const pop = $("#popover");
      const set = v => { d.due = v || undefined; closeMenu(); renderAll(); toast(v ? `Due ${dueInfo(v).label}` : "Due date cleared", "calendar"); };
      $("#due-in").addEventListener("change", e => set(e.target.value));
      pop.querySelectorAll("[data-due]").forEach(b => b.addEventListener("click", () => set(b.dataset.due === "clear" ? null : M.inDays(Number(b.dataset.due)))));
    },
    "day-step": el => {
      const d = activeDoc();
      const next = new Date(parseKey(d.date).getTime() + Number(el.dataset.step) * DAY);
      const j = journalFor(M.dateKey(next), true);
      openDoc(j.id);
    },
    "cal-step": el => { const m = S.calMonth; S.calMonth = new Date(m.getFullYear(), m.getMonth() + Number(el.dataset.step), 1); renderPage(); },
    "cal-today": () => { const d = new Date(); S.calMonth = new Date(d.getFullYear(), d.getMonth(), 1); renderPage(); },
    "cal-day": (el, e) => { const existed = !!journalFor(el.dataset.date); const j = journalFor(el.dataset.date, true); openDoc(j.id, { pin: e.ctrlKey || e.metaKey }); if (!existed) toast(`Created journal for ${longDate(el.dataset.date)}`, "journal"); },
    "task-layout": el => { S.taskLayout = el.dataset.v; renderPage(); },
    "task-filter": el => { S.taskFilter = el.dataset.v; renderPage(); },
    "task-archived": () => { S.taskArchived = !S.taskArchived; renderPage(); },
    "task-move": el => setStatus(docs.get(el.dataset.id), el.dataset.to),
    "task-archive": el => { const d = docs.get(el.dataset.id); d.archived = !d.archived; renderAll(); toast(d.archived ? "Task archived" : "Task restored", "archive"); },
    "folder-view": el => { S.folderView = el.dataset.v; renderPage(); },
    "folder-sort": () => { S.folderSort = S.folderSort === "alpha" ? "mtime" : "alpha"; renderPage(); },
    "folder-archived": () => { S.folderArchived = !S.folderArchived; renderPage(); },
    "out-folder": el => { S.outFolder = el.dataset.f; go({ type: "outputs" }); },
    "out-file": (el, e) => {
      const f = M.outputs.find(x => x.folder === el.dataset.f).files.find(x => x.name === el.dataset.name);
      if (f.docId) openDoc(f.docId, { pin: e.ctrlKey || e.metaKey });
      else toast(`Opening ${f.name} in its default app`, "outputs");
    },
    "reveal-outputs": () => toast("Opened Outputs folder in your file manager", "folderOpen"),
    reveal: () => { const d = activeDoc(); if (d) toast(`Opened ${docPath(d).split("/").slice(0, -1).join("/") || "folder"} in file manager`, "folderOpen"); },
    copy: el => toast(`Copied ${el.dataset.what}`, "copy"),
    "ws-menu": el => openMenu(el, [
      { header: "Workspaces" },
      ...M.workspaces.map(w => ({ label: w.name, sub: wsKindLabel(w.kind), swatch: w.color, on: w.id === S.ws, run: () => switchWorkspace(w.id) })),
      "sep",
      { label: "Open another workspace…", icon: "folderOpen", run: () => toast("Would open a folder picker", "folderOpen") },
      { label: "Refresh folders", icon: "refresh", run: () => toast("Workspace refreshed", "refresh") },
    ]),
    "doc-menu": el => {
      const d = activeDoc(); if (!d) return;
      const items = [
        { label: "Copy Markdown", icon: "copy", kbd: "Ctrl+Shift+C", run: () => toast("Copied Markdown", "copy") },
        { label: "Copy as HTML", icon: "code", run: () => toast("Copied rendered HTML", "code") },
        { label: "Copy file path", icon: "file", run: () => toast("Copied path", "file") },
        { label: "Copy internal link", icon: "link", run: () => toast(`Copied [[${d.title}]]`, "link") },
        { label: "Open containing folder", icon: "folderOpen", run: () => act.reveal() },
        { label: "Present", icon: "present", run: () => { S.mode[d.id] = "read"; toggle("focus"); renderPage(); } },
        "sep",
      ];
      if (d.kind === "note") items.push(
        { label: "Move to…", icon: "move", run: () => openMove(d) },
        { label: "Make a copy", icon: "copy", run: () => { const c = addDoc({ ...d, id: null, tags: [...d.tags], title: `${d.title} (copy)`, modified: Date.now() }); openDoc(c.id, { pin: true }); toast("Copy created", "copy"); } },
        { label: "Convert to task", icon: "convert", run: () => { Object.assign(d, { kind: "task", ws: null, status: "todo", priority: "normal" }); renderAll(); toast("Converted to a task — it's on the board", "tasks"); } },
        "sep",
        { label: d.archived ? "Restore from archive" : "Archive", icon: "archive", run: () => { d.archived = !d.archived; if (d.archived) closeTab(d.id); renderAll(); toast(d.archived ? "Archived" : "Restored", "archive"); } },
      );
      if (d.kind === "task") items.push(
        { label: "Convert to note…", icon: "convert", run: () => { const folder = allFolderPaths(S.ws)[0].split("/"); Object.assign(d, { kind: "note", ws: S.ws, folder }); revealInTree(d); renderAll(); toast(`Converted to a note in ${folder.join(" / ")}`, "file"); } },
        "sep",
        { label: d.archived ? "Restore task" : "Archive task", icon: "archive", run: () => { d.archived = !d.archived; if (d.archived) closeTab(d.id); renderAll(); toast(d.archived ? "Task archived" : "Task restored", "archive"); } },
      );
      if (d.kind !== "journal") items.push({ label: "Move to trash", icon: "trash", danger: true, run: () => { closeTab(d.id); docs.delete(d.id); renderAll(); toast("Moved to system trash", "trash"); } });
      openMenu(el, items, { align: "right" });
    },
  };

  // ── Global events ────────────────────────────────────────────────────────
  document.addEventListener("click", e => {
    const menuBtn = e.target.closest("[data-menu]");
    if (menuBtn) { const it = menuItems[Number(menuBtn.dataset.menu)]; closeMenu(); it?.run?.(); return; }
    if (menuOpen() && !e.target.closest("#popover")) closeMenu();
    if (e.target.closest("[data-close]") || e.target.id === "overlay") { closeDialog(); return; }
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const fn = act[el.dataset.act];
    if (fn) { e.stopPropagation(); fn(el, e); }
  });
  document.addEventListener("dblclick", e => {
    const row = e.target.closest(".row[data-act='open'], .card[data-act='open'], .tcard");
    if (row) openDoc(row.dataset.id, { pin: true });
  });
  document.addEventListener("auxclick", e => {
    const tab = e.target.closest(".tab");
    if (tab && e.button === 1) { e.preventDefault(); closeTab(tab.dataset.id); }
  });
  document.addEventListener("input", e => {
    if (e.target.id === "folder-filter") {
      S.folderFilter = e.target.value; const pos = e.target.selectionStart;
      renderPage(); const f = $("#folder-filter"); f.focus(); f.setSelectionRange(pos, pos);
    }
  });

  // Tab drag-to-reorder (pinned tabs only; today's journal stays first).
  let dragTab = null;
  const tabbar = $("#tabbar");
  tabbar.addEventListener("dragstart", e => { const t = e.target.closest(".tab"); if (!t) return; dragTab = t.dataset.id; t.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; });
  tabbar.addEventListener("dragend", () => { dragTab = null; $$(".tab").forEach(t => t.classList.remove("dragging", "drop-before", "drop-after")); });
  tabbar.addEventListener("dragover", e => {
    const t = e.target.closest(".tab"); if (!dragTab || !t || t.dataset.id === dragTab || t.classList.contains("locked")) return;
    e.preventDefault();
    const after = e.clientX > t.getBoundingClientRect().left + t.offsetWidth / 2;
    $$(".tab").forEach(x => x.classList.remove("drop-before", "drop-after"));
    t.classList.add(after ? "drop-after" : "drop-before");
  });
  tabbar.addEventListener("drop", e => {
    const t = e.target.closest(".tab"); if (!dragTab || !t) return;
    e.preventDefault();
    const after = t.classList.contains("drop-after");
    const moving = S.tabs.find(x => x.id === dragTab);
    S.tabs = S.tabs.filter(x => x !== moving);
    const at = S.tabs.findIndex(x => x.id === t.dataset.id) + (after ? 1 : 0);
    S.tabs.splice(Math.max(1, at), 0, moving);
    renderTabs();
  });

  document.addEventListener("keydown", e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (e.key === "Escape") {
      if (menuOpen()) { closeMenu(); return; }
      if (dialogOpen()) { closeDialog(); return; }
      const d = activeDoc();
      if (d && S.mode[d.id] !== "read") { e.preventDefault(); setMode("read"); return; }
      if (S.focus) { toggle("focus"); return; }
      return;
    }
    if (dialogOpen() && !(mod && key === "k")) return;
    if (mod && (key === "k" || key === "p")) { e.preventDefault(); dialogOpen() ? closeDialog() : openPalette(); return; }
    if (mod && key === "j") { e.preventDefault(); openToday(); return; }
    if ((mod || e.altKey) && key === "t") { e.preventDefault(); go({ type: "tasks" }); return; }
    if (e.altKey && key === "w") { e.preventDefault(); go({ type: "tasks", working: true }); return; }
    if ((mod || e.altKey) && key === "n") { e.preventDefault(); openNew("note"); return; }
    if (mod && e.key === "\\") { e.preventDefault(); toggle("sidebar"); return; }
    if (mod && e.key === ".") { e.preventDefault(); toggle("focus"); return; }
    if (mod && e.key === ",") { e.preventDefault(); openSettings(); return; }
    if (mod && key === "s") { e.preventDefault(); S.save = "saved"; for (const x of docs.values()) x.dirty = false; renderStatus(); renderTabs(); toast("Saved", "check"); return; }
    if (e.altKey && key === "i") { e.preventDefault(); toggle("inspector"); renderInspector(); return; }
    if (e.altKey && key === "s") { e.preventDefault(); setMode(activeDoc() && S.mode[S.active] === "split" ? "read" : "split"); return; }
    if (e.altKey && key === "x") { e.preventDefault(); if (S.active) closeTab(S.active); return; }
    if (e.altKey && /^[1-9]$/.test(e.key)) { e.preventDefault(); const t = S.tabs[Number(e.key) - 1]; if (t) openDoc(t.id); return; }
    if (typing || mod || e.altKey) return;
    if (key === "i" && activeDoc()) { e.preventDefault(); setMode("edit"); return; }
    if (e.key === "?") { e.preventDefault(); openShortcuts(); return; }
    if (e.key === "/") { e.preventDefault(); openPalette(); }
  });
  addEventListener("resize", () => applyShell());

  // ── Boot ─────────────────────────────────────────────────────────────────
  ensureTodayTab();
  const brief = [...docs.values()].find(d => d.title === "UI re-imagining brief");
  const sync = [...docs.values()].find(d => d.title === "Weekly sync — platform");
  S.tabs.push({ id: brief.id, pinned: true });
  S.recent = [sync.id, brief.id];
  S.pinned = ["UI re-imagining brief", "Keyboard map", "Release 0.9 notes"].map(t => [...docs.values()].find(d => d.title === t)?.id).filter(Boolean);
  openDoc(sync.id);           // preview tab (italic)
  openDoc(brief.id);          // land on the brief
  const banner = document.createElement("div");
  banner.className = "mock-banner"; banner.textContent = "Mockup · nothing is saved to disk";
  document.body.appendChild(banner);
  setTimeout(() => toast("Tip: press Ctrl K to search everything", "command"), 600);
})();
