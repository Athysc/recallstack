// Folder page (v3): the main-area listing for a workspace folder. Pure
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
}

export interface FolderChip {
  label: string;
  /** "nav" opens another folder (key = tree key); "sub" filters to a nested dir. */
  kind: "nav" | "sub";
  key: string;
  count?: number;
}

export interface FolderPageModel {
  workspace: string;
  /** Breadcrumb trail after the workspace: tree keys ("l1", "l1/l2"). */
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
}

export type IconFn = (name: string, cls?: string) => string;

const esc = (value: string) => value.replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);

export function displayName(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 && name.slice(dot).toLowerCase() === ".md" ? name.slice(0, dot) : name;
}

/** Filter (title, sub-path, loaded excerpt), restrict to a nested dir, then sort. */
export function visibleNotes(notes: FolderNote[], filter: string, sort: FolderSort, sub = ""): FolderNote[] {
  const q = filter.trim().toLowerCase();
  const out = notes.filter(note =>
    (!sub || note.dir === sub || note.dir.startsWith(sub + "/"))
    && (!q || displayName(note.name).toLowerCase().includes(q) || note.dir.toLowerCase().includes(q)
      || (note.excerpt ?? "").toLowerCase().includes(q)));
  return out.sort(sort === "alpha"
    ? (a, b) => displayName(a.name).localeCompare(displayName(b.name), undefined, { numeric: true, sensitivity: "base" })
    : (a, b) => b.mtime - a.mtime);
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
  const title = displayName(note.name);
  const pinned = model.isPinned(note);
  const sub = note.dir && note.dir !== model.activeSub ? note.dir.slice(model.activeSub ? model.activeSub.length + 1 : 0) : "";
  return `<div class="fp-row" role="option" tabindex="-1" data-index="${index}" title="${esc(note.dir ? `${note.dir}/${note.name}` : note.name)}">`
    + `<span class="r-ico">${icon("file")}</span>`
    + `<span class="r-main"><span class="r-title">${esc(title)}</span><span class="r-excerpt">${esc(note.excerpt ?? "")}</span></span>`
    + `<span class="r-meta">${sub ? `<span class="ui-chip muted">${icon("folder")}${esc(sub.replace(/\//g, " / "))}</span>` : ""}`
    + `<span class="r-actions">`
    + `<button class="ui-icon-btn sm${pinned ? " on" : ""}" data-act="row-pin" title="${pinned ? "Unpin from sidebar" : "Pin to sidebar"}">${icon("pin")}</button>`
    + `<button class="ui-icon-btn sm" data-act="row-archive" title="${model.archived ? "Restore" : "Archive"}">${icon(model.archived ? "refresh" : "archive")}</button>`
    + `</span></span>`
    + `<span class="r-time">${esc(relativeTime(note.mtime, model.now))}</span></div>`;
}

function cardHtml(note: FolderNote, index: number, model: FolderPageModel): string {
  return `<div class="fp-card" role="option" tabindex="-1" data-index="${index}" title="${esc(note.dir ? `${note.dir}/${note.name}` : note.name)}">`
    + `<span class="c-title">${esc(displayName(note.name))}</span>`
    + `<span class="c-excerpt">${esc(note.excerpt ?? "")}</span>`
    + `<span class="c-foot">${note.dir ? esc(note.dir) : ""}<span class="grow"></span>${esc(relativeTime(note.mtime, model.now))}</span></div>`;
}

/** The scrolling body (rows/cards or empty state) for already-visible notes. */
export function renderFolderBody(model: FolderPageModel, visible: FolderNote[], icon: IconFn): string {
  if (!visible.length) {
    const q = model.filter.trim();
    const [ico, heading, text] = model.archived
      ? ["archive", "Nothing archived", "Archived notes from this folder show up here."]
      : q ? ["search", "No matches", `Nothing in ${esc(model.title)} matches “${esc(q)}”.`]
      : ["file", "No notes here yet", "Notes you create in this folder appear here."];
    const action = !model.archived && !q && model.canCreate
      ? `<button class="ui-btn primary" data-act="new">${icon("plus")}New note in ${esc(model.title)}</button>` : "";
    return `<div class="ui-empty"><div class="e-ico">${icon(ico)}</div><h3>${heading}</h3><p>${text}</p>${action}</div>`;
  }
  return model.layout === "cards"
    ? `<div class="fp-cards" role="listbox" aria-label="Notes">${visible.map((note, i) => cardHtml(note, i, model)).join("")}</div>`
    : `<div class="fp-rows" role="listbox" aria-label="Notes">${visible.map((note, i) => rowHtml(note, i, model, icon)).join("")}</div>`;
}

export function folderCountLabel(model: FolderPageModel, shown: number): string {
  const noun = `${model.archived ? "archived " : ""}note${shown === 1 ? "" : "s"}`;
  const total = model.notes.length;
  return `${model.parentLabel} · ${shown === total ? shown : `${shown} of ${total}`} ${noun}`;
}

export function renderFolderPage(model: FolderPageModel, visible: FolderNote[], icon: IconFn): string {
  const crumbs = `<nav class="fp-crumbs" aria-label="Folder path"><button data-act="ws">${esc(model.workspace)}</button>`
    + model.crumbs.map(c => `<span class="sep">${icon("chevR")}</span><button data-act="crumb" data-key="${esc(c.key)}">${esc(c.label)}</button>`).join("")
    + `</nav>`;
  const chips = model.chips.length
    ? `<div class="fp-chips">${model.chips.map(c => `<button class="ui-chip${c.kind === "sub" && c.key === model.activeSub ? " on" : ""}" data-act="chip" data-kind="${c.kind}" data-key="${esc(c.key)}">${icon("folder")}${esc(c.label)}${c.count != null ? ` <span class="n">${c.count}</span>` : ""}</button>`).join("")}</div>`
    : "";
  return `<div class="fp-head">${crumbs}${model.canCreate && !model.archived ? `<button class="ui-btn primary" data-act="new" title="New note (Ctrl+N)">${icon("plus")}New note</button>` : ""}</div>`
    + `<div class="fp-scroll">`
    + `<h1 class="fp-title">${esc(model.title)}</h1>`
    + `<div class="fp-sub" id="fp-count">${esc(folderCountLabel(model, visible.length))}</div>`
    + chips
    + `<div class="fp-toolbar">`
    + `<label class="fp-filter">${icon("search")}<input id="fp-filter" type="text" placeholder="Filter notes…" autocomplete="off" spellcheck="false" aria-label="Filter notes" value="${esc(model.filter)}"><span class="ui-kbd">Ctrl L</span></label>`
    + `<span class="grow"></span>`
    + `<button class="ui-btn ghost" data-act="sort" title="Change sort">${icon("sort")}${model.sort === "alpha" ? "A–Z" : "Last modified"}</button>`
    + `<button class="ui-btn ghost${model.archived ? " on" : ""}" data-act="archived" aria-pressed="${model.archived}">${icon("archive")}${model.archived ? "Showing archived" : "Archived"}</button>`
    + `<div class="ui-seg" role="group" aria-label="Layout"><button class="${model.layout === "list" ? "on" : ""}" data-act="layout" data-v="list" title="List">${icon("list")}</button><button class="${model.layout === "cards" ? "on" : ""}" data-act="layout" data-v="cards" title="Cards">${icon("grid")}</button></div>`
    + `</div>`
    + `<div class="fp-body" id="fp-body">${renderFolderBody(model, visible, icon)}</div>`
    + `<div class="fp-hint"><span>Click to preview</span><span>Ctrl+click or double-click to keep the tab</span><span>↑↓ move · Enter open</span></div>`
    + `</div>`;
}
