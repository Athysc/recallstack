export interface TaskFilenameMetadata {
  title: string;
  startDate: string | null;
  completedDate: string | null;
  dueDate: string | null;
  priority: string;
}

export const TASK_FILENAME_RE = /^(.*?)\s*--\s*s(\d{8})_c(\d{8})_due(\d{8})_([a-z0-9]+)$/i;

export function normalizeTaskPriority(priority: unknown): string {
  return String(priority || "normal").toLowerCase().replace(/[-_\s]+/g, "");
}

export function taskDateFromFilenameValue(value: string): string | null {
  return value && value !== "00000000" && /^\d{8}$/.test(value)
    ? `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
    : null;
}

export function taskDateToFilenameValue(value: string | null | undefined): string {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.replaceAll("-", "") : "00000000";
}

export function parseTaskFilename(name: unknown): TaskFilenameMetadata | null {
  const stem = String(name || "").replace(/\.md$/i, "");
  const match = stem.match(TASK_FILENAME_RE);
  if (!match) return null;
  return {
    title: match[1].trim(),
    startDate: taskDateFromFilenameValue(match[2]),
    completedDate: taskDateFromFilenameValue(match[3]),
    dueDate: taskDateFromFilenameValue(match[4]),
    priority: match[5].toLowerCase(),
  };
}

export function taskDisplayTitle(name: unknown): string {
  return parseTaskFilename(name)?.title || String(name).replace(/\.md$/i, "");
}

/** Remove task filename metadata when a task is moved back to a regular-note folder. */
export function regularNoteFilename(name: unknown): string {
  const value = String(name || "");
  return parseTaskFilename(value) ? `${taskDisplayTitle(value)}.md` : value;
}

export function buildTaskFilename(title: unknown, metadata: Partial<TaskFilenameMetadata>): string {
  const cleanTitle = String(title || "").replace(/\.md$/i, "").replace(TASK_FILENAME_RE, "$1").trim() || "Untitled";
  return `${cleanTitle} -- s${taskDateToFilenameValue(metadata.startDate)}_c${taskDateToFilenameValue(metadata.completedDate)}_due${taskDateToFilenameValue(metadata.dueDate)}_${normalizeTaskPriority(metadata.priority)}.md`;
}

function splitFilename(filename: string): { stem: string; extension: string } {
  const dot = filename.lastIndexOf(".");
  return dot > 0
    ? { stem: filename.slice(0, dot), extension: filename.slice(dot) }
    : { stem: filename, extension: "" };
}

/**
 * Next duplicate name: one past the highest existing "Name (N)" copy of the
 * same base (never filling gaps), starting at "Name (2)". Duplicating a copy
 * numbers from the same base ("abc (2).md" → "abc (3).md"). Task copies keep
 * their metadata parseable; any task file with the numbered title counts.
 * `existingNames` lists the files already in the destination folder.
 */
export function nextDuplicateFilename(filename: string, existingNames: Iterable<string>): string {
  const task = parseTaskFilename(filename);
  const { stem, extension } = splitFilename(filename);
  const base = (task?.title || stem).replace(/\s+\(\d+\)$/u, "").trim() || "Untitled";
  const numbered = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\((\\d+)\\)$`, "iu");
  const taken = new Set<string>();
  let highest = 1;
  for (const name of existingNames) {
    taken.add(name.toLowerCase());
    const existingTask = parseTaskFilename(name);
    const parts = splitFilename(name);
    if (!task && (existingTask || parts.extension.toLowerCase() !== extension.toLowerCase())) continue;
    if (task && !existingTask) continue;
    const match = numbered.exec(existingTask ? existingTask.title : parts.stem);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  for (let number = highest + 1; ; number += 1) {
    const numberedTitle = `${base} (${number})`;
    const candidate = task ? buildTaskFilename(numberedTitle, task) : `${numberedTitle}${extension}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}
