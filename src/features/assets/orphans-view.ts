// Orphan assets view (lazy-loaded): lists files in a folder's assets/ that no
// Markdown file in that folder (recursively, including archived/) references,
// with preview and move-to-trash actions.
import { collectReferencedAssets, formatAssetSize, isImageFilename, orphanAssetNames } from "./catalog";

export interface OrphanAssetsDeps {
  /** Native bridge (desktop) for the indexed reference lookup, or null. */
  native: { referencedAssets(path: string): Promise<string[]> } | null;
  toast(message: string, type?: "success" | "error"): void;
  /** Called after an asset was trashed, with its "assets/<name>" key. */
  onDeleted(key: string): void;
}

export async function renderOrphanAssets(
  grid: HTMLElement,
  dirHandle: FileSystemDirectoryHandle,
  folderPath: string,
  { native, toast, onDeleted }: OrphanAssetsDeps,
): Promise<void> {
  // Try to get assets/ subfolder
  let assetsDir;
  try { assetsDir = await dirHandle.getDirectoryHandle('assets'); }
  catch {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">🗂️</div><div class="empty-text">No <code>assets/</code> folder found here.</div></div>`;
    return;
  }

  // Collect all files in assets/
  const assetFiles: FileSystemFileHandle[] = [];
  for await (const entry of assetsDir.values()) {
    if (entry.kind === 'file') assetFiles.push(entry);
  }
  if (!assetFiles.length) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><div class="empty-text">The <code>assets/</code> folder is empty.</div></div>`;
    return;
  }

  // Collect all references from .md files in this folder recursively (including archived/)
  const allRefs = native
    ? new Set(await native.referencedAssets(folderPath))
    : await collectReferencedAssets(dirHandle);

  const orphanNames = orphanAssetNames(assetFiles.map(entry => entry.name), allRefs);
  const orphans = orphanNames
    .map(name => assetFiles.find(entry => entry.name === name))
    .filter((entry): entry is FileSystemFileHandle => entry != null);

  if (!orphans.length) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">✅</div><div class="empty-text">No orphan assets — every file in <code>assets/</code> is referenced.</div></div>`;
    return;
  }

  for (const entry of orphans) {
    const isImg = isImageFilename(entry.name);
    const icon  = isImg ? '🖼️' : '📎';

    const card = document.createElement('div');
    card.className = 'file-card';

    // Icon
    const iconEl = document.createElement('span');
    iconEl.className   = 'file-icon';
    iconEl.textContent = icon;
    card.appendChild(iconEl);

    // Name
    const nameEl = document.createElement('span');
    nameEl.className   = 'file-name';
    nameEl.textContent = entry.name;
    nameEl.title       = entry.name;
    card.appendChild(nameEl);

    // File size
    const metaEl = document.createElement('span');
    metaEl.className = 'file-meta';
    try {
      const f = await entry.getFile();
      metaEl.textContent = formatAssetSize(f.size);
    } catch { metaEl.textContent = ''; }
    card.appendChild(metaEl);

    // Action buttons
    const actions = document.createElement('div');
    actions.className = 'file-card-actions';

    // Preview (images only)
    if (isImg) {
      const previewBtn = document.createElement('button');
      previewBtn.className = 'btn-icon preview';
      previewBtn.title     = 'Open image in new tab';
      previewBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
      previewBtn.addEventListener('click', async (e: any) => {
        e.stopPropagation();
        try {
          const file = await entry.getFile();
          const url  = URL.createObjectURL(file);
          window.open(url, '_blank', 'noopener');
          setTimeout(() => URL.revokeObjectURL(url), 10000);
        } catch (err: any) { toast('Could not open image: ' + err.message, 'error'); }
      });
      actions.appendChild(previewBtn);
    }

    // Delete
    const delBtn = document.createElement('button');
    delBtn.className = 'btn-icon danger';
    delBtn.title     = 'Move this file to the system trash';
    delBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>`;
    delBtn.addEventListener('click', async (e: any) => {
      e.stopPropagation();
      if (!confirm(`Move "${entry.name}" to the system trash?`)) return;
      try {
        await assetsDir.removeEntry(entry.name);
        const key = 'assets/' + entry.name;
        onDeleted(key);
        card.remove();
        toast(`Moved to Trash: ${entry.name}`);
        if (!grid.querySelector('.file-card')) {
          grid.innerHTML = `<div class="empty-state"><div class="empty-icon">✅</div><div class="empty-text">No orphan assets — every file in <code>assets/</code> is referenced.</div></div>`;
        }
      } catch (err: any) { toast('Delete failed: ' + err.message, 'error'); }
    });
    actions.appendChild(delBtn);

    card.appendChild(actions);
    grid.appendChild(card);
  }
}
