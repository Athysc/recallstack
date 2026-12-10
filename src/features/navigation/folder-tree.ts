// Sidebar folder tree (v3). Pure model + HTML rendering; the runtime owns the
// filesystem access (children are loaded lazily when a folder is expanded)
// and handles clicks through event delegation on the tree container.
//
// Keys are slash-joined folder paths ("Projects", "Projects/Atlas"). The
// workspace tree mirrors the app's two navigation levels (maxDepth 2); the
// Outputs tree shows up to three (maxDepth 3).

export interface TreeFolder { name: string }

export interface TreeModel {
  top: readonly TreeFolder[];
  /** Loaded subfolders by folder key; missing = not loaded yet. */
  children: ReadonlyMap<string, readonly TreeFolder[]>;
  expanded: ReadonlySet<string>;
  activeKey: string | null;
  /** Levels shown, counting the top level (default 2). 1 = flat list. */
  maxDepth?: number;
  /** Treat `expanded` as the collapsed set: folders start open. */
  openByDefault?: boolean;
}

export interface TreeRow {
  key: string;
  name: string;
  depth: number;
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
  const maxDepth = model.maxDepth ?? 2;
  const walk = (folders: readonly TreeFolder[], parent: string | null, depth: number) => {
    for (const folder of folders) {
      const key = parent ? folderKey(parent, folder.name) : folder.name;
      const leafLevel = depth >= maxDepth - 1;
      const loaded = leafLevel ? undefined : model.children.get(key);
      const expanded = !leafLevel && (model.openByDefault ? !model.expanded.has(key) : model.expanded.has(key));
      const open = expanded && !!loaded?.length;
      rows.push({
        key,
        name: folder.name,
        depth,
        hasChildren: leafLevel ? false : loaded ? loaded.length > 0 : null,
        expanded: open,
        active: model.activeKey === key,
        containsActive: !!model.activeKey && model.activeKey.startsWith(key + "/") && !open,
      });
      if (open) walk(loaded!, key, depth + 1);
    }
  };
  walk(model.top, null, 0);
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
