// Folder page (v3): the main-area listing for a workspace folder, and for the
// Tasks / Working lists (sections, priority, a move action per row). Pure
// helpers only: the runtime owns the data (listed files), the state, and the
// event wiring; this module filters/sorts and renders HTML strings.

export type FolderSort = "mtime" | "alpha";
export type FolderLayout = "list" | "cards";

export interface FolderNote {
  name: string;
  /** Path below the folder ("" for files directly in it). */
  dir: string;
  mtime: number;
  excerpt?: string;
  /** Display title (defaults to the file name without .md). */
  title?: string;
  /** Index into FolderPageModel.sections; rows group and order by it. */
  section?: number;
  /** Sorts before mtime / A–Z inside a section (task priority). */
  rank?: number;
  /** Priority keyword for colouring (high / normal / low / blocked / onhold). */
  prio?: string;
  /** Row move action replacing Archive (e.g. → Working, ← Task, Archive). */
  action?: { kind: string; label: string };
}

export interface FolderChip {
  label: string;
  /** "nav" opens another folder (key = tree key); "sub" filters to a nested dir. */
  kind: "nav" | "sub";
  key: string;
  count?: number;
}

export interface FolderPageModel {
  /** Workspace crumb; "" omits it (shared Tasks / Working). */
  workspace: string;
  /** Breadcrumb trail after the workspace: tree keys ("l1", "l1/l2") or "@tasks" / "@working". */
  crumbs: Array<{ label: string; key: string }>;
  title: string;
  parentLabel: string;
  notes: FolderNote[];
  chips: FolderChip[];
  activeSub: string;
  filter: string;
  sort: FolderSort;
  layout: FolderLayout;
  archived: boolean;
  canCreate: boolean;
  isPinned: (note: FolderNote) => boolean;
  now: number;
  /** "note" (default) or "task", for counts and buttons. */
  noun?: string;
  /** Section titles for FolderNote.section (empty title = no header). */
  sections?: string[];
  /** Hide the Archived toggle (Working has no archive). */
  noArchive?: boolean;
  /** Shortcut shown in the filter box (default "Ctrl L"). */
  filterKey?: string;
}

export type IconFn = (name: string, cls?: string) => string;

const esc = (value: string) => value.replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);

const titleOf = (note: FolderNote) => note.title ?? displayName(note.name);

export function displayName(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 && name.slice(dot).toLowerCase() === ".md" ? name.slice(0, dot) : name;
}

/** Filter (title, sub-path, loaded excerpt), restrict to a nested dir, then sort. */
export function visibleNotes(notes: FolderNote[], filter: string, sort: FolderSort, sub = ""): FolderNote[] {
  const q = filter.trim().toLowerCase();
  const out = notes.filter(note =>
    (!sub || note.dir === sub || note.dir.startsWith(sub + "/"))
    && (!q || titleOf(note).toLowerCase().includes(q) || note.dir.toLowerCase().includes(q)
      || (note.excerpt ?? "").toLowerCase().includes(q)));
  return out.sort((a, b) => ((a.section ?? 0) - (b.section ?? 0)) || ((a.rank ?? 0) - (b.rank ?? 0))
    || (sort === "alpha"
      ? titleOf(a).localeCompare(titleOf(b), undefined, { numeric: true, sensitivity: "base" })
      : b.mtime - a.mtime));
}

/** Direct nested dirs of a recursive listing, with note counts. */
export function nestedDirChips(notes: FolderNote[]): FolderChip[] {
  const counts = new Map<string, number>();
  for (const note of notes) {
    if (!note.dir) continue;
    const top = note.dir.split("/")[0];
    counts.set(top, (counts.get(top) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => a[0].localeCompare(b[0])).map(([label, count]) => ({ label, kind: "sub", key: label, count }));
}

/** Strip Markdown noise from the head of a file for a one-line preview. */
export function excerptFrom(text: string, max = 160): string {
  return text
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    // Task metadata header lines ("Priority: High", "**Due Date:** …").
    .replace(/^[ \t>*_-]*(?:priority|status|start date|completed date|due date)[*_]*\s*:.*$/gim, "")
    .replace(/^#{1,6} .*$/m, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[( |x|X)\]/g, "")
    .replace(/[#*_`>|~[\]-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function relativeTime(mtime: number, now: number): string {
  if (!mtime) return "";
  const minutes = Math.round((now - mtime) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  const date = new Date(mtime);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString(undefined, sameYear ? { month: "short", day: "numeric" } : { year: "numeric", month: "short", day: "numeric" });
}

function rowHtml(note: FolderNote, index: number, model: FolderPageModel, icon: IconFn): string {
  const title = titleOf(note);
  const pinned = model.isPinned(note);
  const sub = note.dir && note.dir !== model.activeSub ? note.dir.slice(model.activeSub ? model.activeSub.length + 1 : 0) : "";
  return `<div class="fp-row" role="option" tabindex="-1" data-index="${index}"${note.prio ? ` data-prio="${esc(note.prio)}"` : ""} title=""${esc(note.dir ? `${note.dir}/${note.name}` : note.name)}">`
    + `<span class="r-ico">${icon("file")}</span>`
    + `<span class="r-main"><span class="r-title">${esc(title)}</span><span class="r-excerpt">${esc(note.excerpt ?? "")}</span></span>`
    + `<span class="r-meta">${sub ? `<span class="ui-chip muted">${icon("folder")}${esc(sub.replace(/\//g, " / "))}</span>` : ""}`
    + `<span class="r-actions">`
    + `<button class="ui-icon-btn sm${pinned ? " on" : ""}" data-act="row-pin" title="${pinned ? "Unstar" : "Star (show in sidebar)"}">${icon("star")}</button>`
    + (note.action
      ? `<button class="ui-btn ghost sm" data-act="row-move" title="${esc(note.action.label)}">${esc(note.action.label)}</button>`
      : `<button class="ui-icon-btn sm" data-act="row-archive" title="${model.archived ? "Restore" : "Archive"}">${icon(model.archived ? "refresh" : "archive")}</button>`)
    + `</span></span>`
    + `<span class="r-time">${esc(relativeTime(note.mtime, model.now))}</span></div>`;
}

function cardHtml(note: FolderNote, index: number, model: FolderPageModel): string {
  return `<div class="fp-card" role="option" tabindex="-1" data-index="${index}"${note.prio ? ` data-prio="${esc(note.prio)}"` : ""} title="${esc(note.dir ? `${note.dir}/${note.name}` : note.name)}">`
    + `<span class="c-title">${esc(titleOf(note))}</span>`
    + `<span class="c-excerpt">${esc(note.excerpt ?? "")}</span>`
    + `<span class="c-foot">${note.dir ? esc(note.dir) : ""}<span class="grow"></span>${esc(relativeTime(note.mtime, model.now))}</span></div>`;
}

/** The scrolling body (rows/cards or empty state) for already-visible notes. */
export function renderFolderBody(model: FolderPageModel, visible: FolderNote[], icon: IconFn): string {
  if (!visible.length) {
    const q = model.filter.trim();
    const noun = model.noun ?? "note";
    const [ico, heading, text] = model.archived
      ? ["archive", "Nothing archived", `Archived ${noun}s show up here.`]
      : q ? ["search", "No matches", `Nothing in ${esc(model.title)} matches “${esc(q)}”.`]
      : ["file", `No ${noun}s here yet`, `${noun === "task" ? "Tasks" : "Notes"} you create here appear in this list.`];
    const action = !model.archived && !q && model.canCreate
      ? `<button class="ui-btn primary" data-act="new">${icon("plus")}New ${noun} in ${esc(model.title)}</button>` : "";
    return `<div class="ui-empty"><div class="e-ico">${icon(ico)}</div><h3>${heading}</h3><p>${text}</p>${action}</div>`;
  }
  // Consecutive notes of one section form a group; titled sections get a header.
  const groups: string[] = [];
  for (let start = 0; start < visible.length;) {
    let end = start + 1;
    while (end < visible.length && (visible[end].section ?? 0) === (visible[start].section ?? 0)) end++;
    const title = model.sections?.[visible[start].section ?? 0] ?? "";
    const items = visible.slice(start, end).map((note, offset) => model.layout === "cards"
      ? cardHtml(note, start + offset, model) : rowHtml(note, start + offset, model, icon)).join("");
    groups.push((title ? `<h2 class="fp-section">${esc(title)} <span class="n">${end - start}</span></h2>` : "")
      + `<div class="${model.layout === "cards" ? "fp-cards" : "fp-rows"}" role="listbox" aria-label="${esc(title || model.title)}">${items}</div>`);
    start = end;
  }
  return groups.join("");
}

export function folderCountLabel(model: FolderPageModel, shown: number): string {
  const noun = `${model.archived ? "archived " : ""}${model.noun ?? "note"}${shown === 1 ? "" : "s"}`;
  const total = model.notes.length;
  return `${model.parentLabel} · ${shown === total ? shown : `${shown} of ${total}`} ${noun}`;
}

export function renderFolderPage(model: FolderPageModel, visible: FolderNote[], icon: IconFn): string {
  const crumbs = `<nav class="fp-crumbs" aria-label="Folder path">${model.workspace ? `<button data-act="ws">${esc(model.workspace)}</button>` : ""}`
    + model.crumbs.map((c, i) => `${model.workspace || i ? `<span class="sep">${icon("chevR")}</span>` : ""}<button data-act="crumb" data-key="${esc(c.key)}">${esc(c.label)}</button>`).join("")
    + `</nav>`;
  const chips = model.chips.length
    ? `<div class="fp-chips">${model.chips.map(c => `<button class="ui-chip${c.kind === "sub" && c.key === model.activeSub ? " on" : ""}" data-act="chip" data-kind="${c.kind}" data-key="${esc(c.key)}">${icon("folder")}${esc(c.label)}${c.count != null ? ` <span class="n">${c.count}</span>` : ""}</button>`).join("")}</div>`
    : "";
  return `<div class="fp-head">${crumbs}${model.canCreate && !model.archived ? `<button class="ui-btn primary" data-act="new" title="New ${model.noun ?? "note"} (Ctrl+N)">${icon("plus")}New ${model.noun ?? "note"}</button>` : ""}</div>`
    + `<div class="fp-scroll">`
    + `<h1 class="fp-title">${esc(model.title)}</h1>`
    + `<div class="fp-sub" id="fp-count">${esc(folderCountLabel(model, visible.length))}</div>`
    + chips
    + `<div class="fp-toolbar">`
    + `<label class="fp-filter">${icon("search")}<input id="fp-filter" type="text" placeholder="Filter ${model.noun ?? "note"}s…" autocomplete="off" spellcheck="false" aria-label="Filter ${model.noun ?? "note"}s" value="${esc(model.filter)}"><span class="ui-kbd">${esc(model.filterKey ?? "Ctrl L")}</span></label>`
    + `<span class="grow"></span>`
    + `<button class="ui-btn ghost" data-act="sort" title="Change sort">${icon("sort")}${model.sort === "alpha" ? "A–Z" : "Last modified"}</button>`
    + (model.noArchive ? "" : `<button class="ui-btn ghost${model.archived ? " on" : ""}" data-act="archived" aria-pressed="${model.archived}">${icon("archive")}${model.archived ? "Showing archived" : "Archived"}</button>`)
    + `<div class="ui-seg" role="group" aria-label="Layout"><button class="${model.layout === "list" ? "on" : ""}" data-act="layout" data-v="list" title="List">${icon("list")}</button><button class="${model.layout === "cards" ? "on" : ""}" data-act="layout" data-v="cards" title="Cards">${icon("grid")}</button></div>`
    + `</div>`
    + `<div class="fp-body" id="fp-body">${renderFolderBody(model, visible, icon)}</div>`
    + `<div class="fp-hint"><span>Click to preview</span><span>Ctrl+click or double-click to keep the tab</span><span>↑↓ move · Enter open</span></div>`
    + `</div>`;
}
