// Sidebar folder tree (v3). Pure model + HTML rendering; the runtime owns the
// filesystem access (children are loaded lazily when a folder is expanded)
// and handles clicks through event delegation on the tree container.
//
// Keys are workspace-relative folder paths ("Projects", "Projects/Atlas").
// The tree mirrors the app's two navigation levels: top-level folders and
// their subfolders.

export interface TreeFolder { name: string }

export interface TreeModel {
  top: readonly TreeFolder[];
  /** Loaded subfolders by top-level key; missing = not loaded yet. */
  children: ReadonlyMap<string, readonly TreeFolder[]>;
  expanded: ReadonlySet<string>;
  activeKey: string | null;
  /** Folders cannot be expanded (e.g. the Outputs list). */
  flat?: boolean;
}

export interface TreeRow {
  key: string;
  name: string;
  depth: 0 | 1;
  /** null = not loaded yet (a twisty is still shown). */
  hasChildren: boolean | null;
  expanded: boolean;
  active: boolean;
  /** An ancestor of the active folder (the active row is collapsed inside it). */
  containsActive: boolean;
}

export function folderKey(top: string, sub?: string | null): string {
  return sub ? `${top}/${sub}` : top;
}

export function buildTreeRows(model: TreeModel): TreeRow[] {
  const rows: TreeRow[] = [];
  for (const folder of model.top) {
    const key = folder.name;
    const loaded = model.children.get(key);
    const expanded = !model.flat && model.expanded.has(key);
    const activeInside = !!model.activeKey && model.activeKey.startsWith(key + "/");
    rows.push({
      key,
      name: folder.name,
      depth: 0,
      hasChildren: model.flat ? false : loaded ? loaded.length > 0 : null,
      expanded: expanded && !!loaded?.length,
      active: model.activeKey === key,
      containsActive: activeInside && !expanded,
    });
    if (!expanded || !loaded) continue;
    for (const child of loaded) {
      const childKey = folderKey(key, child.name);
      rows.push({ key: childKey, name: child.name, depth: 1, hasChildren: false, expanded: false, active: model.activeKey === childKey, containsActive: false });
    }
  }
  return rows;
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export interface TreeIcons { chevron: string; folder: string; folderOpen: string; plus: string; more: string }

/** Renders rows as `role="treeitem"` buttons; actions are `data-tree-act` attributes. */
export function renderTreeRows(rows: readonly TreeRow[], icons: TreeIcons, options: { canCreate: boolean }): string {
  return rows.map(row => {
    const key = escapeHtml(row.key);
    const twisty = row.hasChildren === false
      ? '<span class="tree-twisty"></span>'
      : `<span class="tree-twisty" data-tree-act="toggle">${icons.chevron}</span>`;
    const actions = options.canCreate
      ? `<span class="tree-actions"><span class="tree-act" role="button" tabindex="-1" data-tree-act="new" title="New note here">${icons.plus}</span><span class="tree-act" role="button" tabindex="-1" data-tree-act="menu" title="Folder actions">${icons.more}</span></span>`
      : "";
    const classes = ["tree-row", row.active ? "active" : "", row.containsActive ? "contains-active" : "", row.expanded ? "open" : ""].filter(Boolean).join(" ");
    return `<div class="${classes}" role="treeitem" tabindex="${row.active ? 0 : -1}" data-key="${key}" data-depth="${row.depth}"`
      + `${row.hasChildren === false ? "" : ` aria-expanded="${row.expanded}"`}${row.active ? ' aria-current="true"' : ""} style="--depth:${row.depth}">`
      + `${twisty}${row.expanded ? icons.folderOpen : icons.folder}<span class="tree-label">${escapeHtml(row.name)}</span>${actions}</div>`;
  }).join("");
}

/** Parses a stored expansion list (JSON array of keys), tolerating bad data. */
export function parseExpanded(raw: string | null): Set<string> {
  if (!raw) return new Set();
  try {
    const value = JSON.parse(raw);
    return new Set(Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 200) : []);
  } catch {
    return new Set();
  }
}
