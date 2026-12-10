import { stripDocumentExtension } from "../editor/document-kind.ts";
import { EDITABLE_GROUPS, FILE_TYPE_GROUPS, fileExt, formatMtime, inboxFileGroup, sortFiles, type FileSortMode } from "../notes/file-list.ts";

type IterableDirectory = FileSystemDirectoryHandle & {
  values(): AsyncIterableIterator<FileSystemFileHandle | FileSystemDirectoryHandle>;
};

export interface OutputFile {
  name: string;
  handle: FileSystemFileHandle;
  dirHandle: FileSystemDirectoryHandle;
  mtime: number;
  subPath: string;
}

function isNotFound(error: unknown): boolean {
  return !!error && typeof error === "object" && "name" in error && error.name === "NotFoundError";
}

export async function listOutputFiles(directory: FileSystemDirectoryHandle, prefix = "", nativeActive = false): Promise<OutputFile[]> {
  const files: OutputFile[] = [];
  for await (const entry of (directory as IterableDirectory).values()) {
    if (entry.name.startsWith(".")) continue;
    if (entry.kind === "directory") {
      files.push(...await listOutputFiles(entry, prefix ? `${prefix}/${entry.name}` : entry.name, nativeActive));
      continue;
    }
    let mtime: number;
    try {
      const metadata = (entry as FileSystemFileHandle & { metadata?: { modifiedAt?: number } }).metadata;
      mtime = nativeActive && metadata?.modifiedAt != null ? metadata.modifiedAt : (await entry.getFile()).lastModified;
    } catch (error) {
      if (isNotFound(error)) continue;
      throw error;
    }
    files.push({ name: entry.name, handle: entry, dirHandle: directory, mtime, subPath: prefix ? `${prefix}/${entry.name}` : entry.name });
  }
  return files;
}

export function groupOutputFiles(files: OutputFile[], mode: FileSortMode): Map<string, OutputFile[]> {
  const grouped = new Map(FILE_TYPE_GROUPS.map(group => [group.key, [] as OutputFile[]]));
  files.forEach(file => grouped.get(inboxFileGroup(file.name).key)!.push(file));
  grouped.forEach((entries, key) => grouped.set(key, sortFiles(entries, mode)));
  return grouped;
}

// Purely a stable pseudo-path used for tab identity/dedup, the editor's doc
// id, and the recovery-draft key — never a real filesystem path (Outputs
// reads/writes always go through the file's own handle, see
// currentOutputsFh/currentOutputsDirFh in recallstack-runtime.ts). There is
// only ever one Outputs root active, so no root-name segment is needed to
// keep these unique (previously this also encoded which of two possible
// Outputs roots — "openbrain" vs "openbrain-shared" — a file came from; that
// second root has been removed).
export function outputDocumentPath(folder: string, subPath: string): string {
  return `outputs/${folder}/${subPath}`;
}

export interface OutputRenderActions {
  openMarkdown(file: OutputFile, event: MouseEvent): void;
  openOther(file: OutputFile): void;
}

export interface OutputRenderOptions {
  /** Group into file-type sections (off = one list, the default). */
  grouped: boolean;
  /** Sub-folder of the listed folder ("" = its root); labels are shown relative to it. */
  basePrefix: string;
}

/** Files at or below `basePrefix` (a folder path inside the Outputs folder). */
export function filesUnder(files: OutputFile[], basePrefix: string): OutputFile[] {
  return basePrefix ? files.filter(file => file.subPath.startsWith(basePrefix + "/")) : files;
}

export function renderOutputFiles(
  container: HTMLElement,
  files: OutputFile[],
  mode: FileSortMode,
  escape: (value: string) => string,
  actions: OutputRenderActions,
  options: OutputRenderOptions,
): void {
  container.replaceChildren();
  const sections: Array<{ label: string | null; icon: string; entries: OutputFile[] }> = [];
  if (options.grouped) {
    const grouped = groupOutputFiles(files, mode);
    for (const group of FILE_TYPE_GROUPS) {
      const entries = grouped.get(group.key)!;
      if (entries.length) sections.push({ label: group.label, icon: group.icon, entries });
    }
  } else if (files.length) {
    sections.push({ label: null, icon: "", entries: sortFiles(files, mode) });
  }
  const strip = options.basePrefix ? options.basePrefix.length + 1 : 0;
  for (const { label, icon: groupIcon, entries } of sections) {
    const section = document.createElement("div");
    section.className = "inbox-section";
    if (label) {
      const header = document.createElement("div");
      header.className = "inbox-section-header";
      header.innerHTML = `<span class="inbox-section-title">${groupIcon} ${escape(label)}</span><span class="inbox-section-count">${entries.length} file${entries.length !== 1 ? "s" : ""}</span>`;
      section.appendChild(header);
    }
    for (const file of entries) {
      const group = inboxFileGroup(file.name);
      const markdown = EDITABLE_GROUPS.has(group.key);
      const extension = `.${fileExt(file.name)}`;
      const displayName = markdown ? stripDocumentExtension(file.name) : file.name.slice(0, -extension.length) || file.name;
      const folder = file.subPath.slice(strip).split("/").slice(0, -1).join("/");
      const card = document.createElement("div");
      card.className = "file-card";
      if (!markdown) {
        card.classList.add("file-card-inbox-nonmd");
        card.tabIndex = 0;
        card.title = "Click to save a copy to Downloads";
      }
      const iconEl = document.createElement("span");
      iconEl.className = "file-icon";
      iconEl.textContent = group.icon;
      const name = document.createElement("span");
      name.className = "file-name";
      name.textContent = displayName;
      card.append(iconEl, name);
      if (folder) {
        const subpath = document.createElement("span");
        subpath.className = "outputs-subpath";
        subpath.title = folder;
        subpath.textContent = folder;
        card.appendChild(subpath);
      }
      const metadata = document.createElement("span");
      metadata.className = "file-meta";
      metadata.textContent = formatMtime(file.mtime);
      const extensionLabel = document.createElement("span");
      extensionLabel.className = "file-ext";
      extensionLabel.textContent = extension;
      card.append(metadata, extensionLabel);
      if (markdown) card.addEventListener("click", event => actions.openMarkdown(file, event));
      else {
        card.addEventListener("click", () => actions.openOther(file));
        card.addEventListener("keydown", event => {
          if (event.key === "Enter") { event.preventDefault(); actions.openOther(file); }
        });
      }
      section.appendChild(card);
    }
    container.appendChild(section);
  }
}
