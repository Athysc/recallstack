// One-time migration (lazy-loaded): per-workspace tasks/ + dailylogs/ → the
// global Data/tasks and Data/dailylogs roots. Older installs kept a tasks/
// and dailylogs/ folder inside every workspace (Data/<ws>/tasks, …). Every
// per-workspace copy moves up one level; same-name task files from different
// workspaces get a " (from <ws>)" suffix; same-date journals are merged with
// a divider. Preceded by a full backup; the caller guards it with a marker.
import { getDirHandle, listDirs, type NamedDirectory } from "../../services/filesystem";
import { ensureGlobalTasksRoots } from "../workspaces/catalog";
import { rewriteAssetLinks } from "../editor/lifecycle";

export interface MigrationNative {
  backup(destination: string | null, includeCache: boolean): Promise<unknown>;
  listFilesRecursive(path: string): Promise<unknown[]>;
  rebuildIndex(): Promise<unknown>;
}

export async function migrateGlobalTasks(
  data: FileSystemDirectoryHandle,
  native: MigrationNative,
  markerKey: string,
  toast: (message: string, type?: "success" | "error") => void,
): Promise<void> {

  const ROOTS = ['tasks', 'dailylogs'] as const;

  async function collectRelFiles(dir: FileSystemDirectoryHandle, prefix: string, out: string[]): Promise<void> {
    for await (const entry of (dir as any).values() as AsyncIterable<any>) {
      if (entry.name.startsWith('.')) continue;
      if (entry.kind === 'directory') {
        await collectRelFiles(entry as FileSystemDirectoryHandle, prefix + entry.name + '/', out);
      } else {
        out.push(prefix + entry.name);
      }
    }
  }
  async function writeFile(dir: FileSystemDirectoryHandle, name: string, data: ArrayBuffer | Uint8Array | string): Promise<void> {
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await (fh as any).createWritable();
    try { await w.write(data); } finally { await w.close(); }
  }
  async function hasEntry(dir: FileSystemDirectoryHandle, name: string): Promise<boolean> {
    try { await dir.getFileHandle(name); return true; } catch { return false; }
  }

  try {
    const wsDirs = (await listDirs(data))
      .filter(d => !(ROOTS as readonly string[]).includes(d.name.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name));

    type Item = { ws: NamedDirectory; root: 'tasks' | 'dailylogs'; tail: string };
    const items: Item[] = [];
    for (const ws of wsDirs) {
      for (const root of ROOTS) {
        let srcRoot: FileSystemDirectoryHandle;
        try { srcRoot = await ws.handle.getDirectoryHandle(root); } catch { continue; }
        const rels: string[] = [];
        await collectRelFiles(srcRoot, '', rels);
        for (const tail of rels) items.push({ ws, root, tail });
      }
    }
    if (!items.length) { localStorage.setItem(markerKey, '1'); return; }

    try {
      const backup = await native.backup(null, false);
      console.info('[global-tasks-migration] pre-migration backup', backup);
    } catch (err) {
      console.error('[global-tasks-migration] backup failed — deferring migration', err);
      toast('Task/journal migration deferred: pre-migration backup failed', 'error');
      return;
    }

    await ensureGlobalTasksRoots(data);
    const destRoots: Record<'tasks' | 'dailylogs', FileSystemDirectoryHandle> = {
      tasks: await data.getDirectoryHandle('tasks', { create: true }),
      dailylogs: await data.getDirectoryHandle('dailylogs', { create: true }),
    };

    let moved = 0;
    const mergedJournals: string[] = [];
    const assetRenames = new Map<string, string>();   // `${ws}|${oldName}` -> newName
    const migratedMd: Array<{ ws: string; dir: FileSystemDirectoryHandle; name: string }> = [];

    for (const item of items) {
      const parts = item.tail.split('/');
      const name = parts.at(-1)!;
      const dirParts = parts.slice(0, -1);
      const srcRoot = await (await data.getDirectoryHandle(item.ws.name)).getDirectoryHandle(item.root);
      const srcDir = await getDirHandle(srcRoot, dirParts);
      const bytes = await (await (await srcDir.getFileHandle(name)).getFile()).arrayBuffer();
      const destDir = await getDirHandle(destRoots[item.root], dirParts, true);
      const isJournalFile = item.root === 'dailylogs' && /^journal-\d{8}\.md$/i.test(name);

      if (isJournalFile && await hasEntry(destDir, name)) {
        const base = await (await (await destDir.getFileHandle(name)).getFile()).text();
        const add = new TextDecoder().decode(bytes);
        if (!base.includes(add.trim())) {
          await writeFile(destDir, name, base.replace(/\s*$/, '') + '\n\n---\n\n' + add.replace(/^\s*/, ''));
          mergedJournals.push(`${item.root}/${item.tail} (+ ${item.ws.name})`);
        }
        await srcDir.removeEntry(name);
        moved++;
        continue;
      }

      let destName = name;
      if (await hasEntry(destDir, name)) {
        const dot = name.lastIndexOf('.');
        const stem = dot > 0 ? name.slice(0, dot) : name;
        const ext = dot > 0 ? name.slice(dot) : '';
        destName = `${stem} (from ${item.ws.name})${ext}`;
        for (let n = 2; await hasEntry(destDir, destName); n++) destName = `${stem} (from ${item.ws.name}) ${n}${ext}`;
        if (dirParts.at(-1) === 'assets') assetRenames.set(`${item.ws.name}|${name}`, destName);
      }
      await writeFile(destDir, destName, bytes);
      await srcDir.removeEntry(name);
      moved++;
      if (destName.toLowerCase().endsWith('.md')) migratedMd.push({ ws: item.ws.name, dir: destDir, name: destName });
    }

    // Rewrite asset links in migrated markdown for any assets that were renamed.
    if (assetRenames.size) {
      for (const md of migratedMd) {
        const renames = [...assetRenames].filter(([key]) => key.startsWith(md.ws + '|'));
        if (!renames.length) continue;
        try {
          let text = await (await (await md.dir.getFileHandle(md.name)).getFile()).text();
          let changed = false;
          for (const [key, newName] of renames) {
            const oldName = key.slice(md.ws.length + 1);
            const next = rewriteAssetLinks(rewriteAssetLinks(text, `assets/${oldName}`, `assets/${newName}`), `../assets/${oldName}`, `../assets/${newName}`);
            if (next !== text) { text = next; changed = true; }
          }
          if (changed) await writeFile(md.dir, md.name, text);
        } catch (err) { console.warn('[global-tasks-migration] asset-link rewrite failed for', md.name, err); }
      }
    }

    // Drop the now-empty per-workspace roots.
    for (const ws of wsDirs) {
      for (const root of ROOTS) {
        try {
          const left = await native.listFilesRecursive(`Data/${ws.name}/${root}`);
          if (!left.length) await ws.handle.removeEntry(root, { recursive: true });
        } catch { /* already gone */ }
      }
    }

    localStorage.setItem(markerKey, '1');
    console.info('[global-tasks-migration] complete', { moved, mergedJournals, assetRenames: [...assetRenames] });
    toast(`Moved task & journal files into shared Data/tasks and Data/dailylogs (${moved} file${moved === 1 ? '' : 's'}${mergedJournals.length ? `, ${mergedJournals.length} journal${mergedJournals.length === 1 ? '' : 's'} merged` : ''})`);
    try { await native.rebuildIndex(); } catch { /* watcher reconcile will catch up */ }
  } catch (err) {
    console.error('[global-tasks-migration] incomplete — will retry next launch', err);
    toast('Task/journal migration incomplete — will retry next launch', 'error');
  }
}
