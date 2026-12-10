// Sidebar "Pinned" documents and the per-workspace "Recent" list (v3).
// Pure data helpers; the runtime persists them in localStorage and renders.
//
// A pin identifies a document independent of the active workspace:
//   note     — workspace-relative path inside `workspace`, or a global
//              tasks/dailylogs path with `workspace: null`
//   outputs  — "outputs/<folder>/<sub path>" inside the Outputs folder
//   external — absolute OS path of a file outside the workspace (desktop)

export type PinKind = "note" | "outputs" | "external";

export interface DocRef {
  kind: PinKind;
  workspace: string | null;
  path: string;
}

export const PINS_STORAGE_KEY = "recallstack-pinned-docs";
export const MAX_PINS = 50;
// Stored per workspace; more than the largest visible count, since pinned
// documents and the active document are filtered out of the visible list.
export const MAX_RECENT = 32;
export const RECENT_SHOWN_DEFAULT = 5;
export const RECENT_SHOWN_MAX = 20;
export const RECENT_SHOWN_KEY = "recallstack-recent-shown";

/** Sidebar Recent count from storage or input: an integer 0–20, default 5. */
export function clampRecentShown(value: unknown): number {
  const n = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return RECENT_SHOWN_DEFAULT;
  return Math.min(RECENT_SHOWN_MAX, Math.max(0, Math.round(n)));
}

export const recentStorageKey = (workspace: string) => `recallstack-recent-docs:${workspace}`;

export function refKey(ref: DocRef): string {
  return `${ref.kind}|${ref.workspace ?? ""}|${ref.path}`;
}

export function sameRef(a: DocRef, b: DocRef): boolean {
  return a.kind === b.kind && (a.workspace ?? null) === (b.workspace ?? null) && a.path === b.path;
}

function isRef(value: unknown): value is DocRef {
  if (!value || typeof value !== "object") return false;
  const ref = value as Record<string, unknown>;
  return (ref.kind === "note" || ref.kind === "outputs" || ref.kind === "external")
    && (ref.workspace === null || typeof ref.workspace === "string")
    && typeof ref.path === "string" && ref.path.length > 0;
}

/** Parses a stored list, dropping malformed and duplicate entries. */
export function parseRefs(raw: string | null, max = MAX_PINS): DocRef[] {
  if (!raw) return [];
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const refs: DocRef[] = [];
  for (const item of value) {
    if (!isRef(item)) continue;
    const ref: DocRef = { kind: item.kind, workspace: item.workspace ?? null, path: item.path };
    const key = refKey(ref);
    if (seen.has(key)) continue;
    seen.add(key);
    refs.push(ref);
    if (refs.length >= max) break;
  }
  return refs;
}

export function serializeRefs(refs: readonly DocRef[]): string {
  return JSON.stringify(refs.map(({ kind, workspace, path }) => ({ kind, workspace, path })));
}

export function isPinned(pins: readonly DocRef[], ref: DocRef): boolean {
  return pins.some(pin => sameRef(pin, ref));
}

/** Adds `ref` at the end, or removes it when already pinned. */
export function togglePin(pins: readonly DocRef[], ref: DocRef): DocRef[] {
  if (isPinned(pins, ref)) return pins.filter(pin => !sameRef(pin, ref));
  return [...pins, { kind: ref.kind, workspace: ref.workspace ?? null, path: ref.path }].slice(-MAX_PINS);
}

export function removeRef(refs: readonly DocRef[], ref: DocRef): DocRef[] {
  return refs.filter(item => !sameRef(item, ref));
}

/** Moves the entry at `from` so it ends up at index `to`. */
export function moveRef(refs: readonly DocRef[], from: number, to: number): DocRef[] {
  if (from === to || from < 0 || from >= refs.length) return [...refs];
  const next = [...refs];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}

/** A single document moved or was renamed (possibly changing kind/workspace). */
export function remapRef(refs: readonly DocRef[], from: DocRef, to: DocRef): DocRef[] {
  const toCopy: DocRef = { kind: to.kind, workspace: to.workspace ?? null, path: to.path };
  const result: DocRef[] = [];
  let placed = false;
  for (const ref of refs) {
    if (sameRef(ref, from) || sameRef(ref, toCopy)) {
      if (!placed) { result.push(toCopy); placed = true; }
      continue;
    }
    result.push(ref);
  }
  return placed ? result : [...refs];
}

/**
 * A folder was renamed/moved: rewrites note refs in `workspace` whose path
 * starts with `oldPrefix` (both prefixes end with "/").
 */
export function remapRefPrefix(refs: readonly DocRef[], workspace: string | null, oldPrefix: string, newPrefix: string): DocRef[] {
  return refs.map(ref => ref.kind === "note" && (ref.workspace ?? null) === workspace && ref.path.startsWith(oldPrefix)
    ? { ...ref, path: newPrefix + ref.path.slice(oldPrefix.length) }
    : ref);
}

/** Moves `ref` to the front of the recent list. */
export function recordRecent(recent: readonly DocRef[], ref: DocRef, max = MAX_RECENT): DocRef[] {
  return [{ kind: ref.kind, workspace: ref.workspace ?? null, path: ref.path }, ...recent.filter(item => !sameRef(item, ref))].slice(0, max);
}

/** Recent entries to show: not pinned, not the active document, at most `limit`. */
export function visibleRecent(recent: readonly DocRef[], pins: readonly DocRef[], active: DocRef | null, limit = RECENT_SHOWN_DEFAULT): DocRef[] {
  return recent.filter(ref => !isPinned(pins, ref) && !(active && sameRef(ref, active))).slice(0, limit);
}

/** Display name for a ref: file name without extension (and task metadata). */
export function refFileName(ref: DocRef): string {
  return ref.path.split(/[\\/]/).filter(Boolean).at(-1) || ref.path;
}
