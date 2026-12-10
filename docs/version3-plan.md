# RecallStack v3: UI re-architecture plan

Branch: `version3` (from `master` at `f9d8b63`).
Design reference: `mockup/` (open `mockup/index.html`; see `mockup/README.md`).

This document is the source of truth for resuming the work. **Update the status
table and the "Resume notes" section at the end of every phase.**

---

## 1. Goals

1. Ship the mockup's layout and style in the real desktop app: sidebar
   navigation, pinned documents, folder/task/output pages, task board, unified
   Ctrl+K palette, document header with Read/Edit/Split, an inspector, a status bar.
2. Keep every existing capability: workspaces, Extra Data Folder, `sys`
   workspace, tasks/working/journal, Outputs, external (temporary) files, assets,
   archive, move/copy/convert, search, backlinks, calendar, themes (built-in +
   external JSON), drafts, the watcher, backups/safety tools, presentation.
3. Make it faster and smaller while we're at it. Every phase removes the code
   and CSS it replaces, and nothing new may regress the size budgets.
4. One codebase for Windows and Linux (see §3).

Non-goals: changing the on-disk file model (Markdown + task filename metadata +
status suffix tags + `tasks/working/` + `dailylogs/YYYY/MM/`), the Rust
filesystem/index commands (except where noted), or adding a browser target.

## 2. Decisions

| Topic | Decision |
|---|---|
| Codebase | **One** Tauri codebase. The UI and Rust backend are already cross-platform; OS differences stay in Rust `cfg` branches (clipboard, reveal, paths) and in `packaging/`. Two copies would double the work for no gain. |
| Approach | **Rebuild the UI, reuse the plumbing.** Services (`src/services/*`), the editor (`markdown-editor.ts`, CodeMirror lazy chunks), the preview pipeline, search/index, the watcher, themes and task metadata stay. Shell, navigation, listings, document chrome and styles are rebuilt. |
| Monolith | `src/app/recallstack-runtime.ts` (~10k lines) shrinks phase by phase: each rebuilt area moves into `src/features/<area>/` or `src/ui/` modules with unit tests. The runtime keeps cross-feature coordination only. |
| Themes | New CSS reads the **existing theme variables** (`--base`, `--mantle`, `--crust`, `--surface0..2`, `--overlay0..1`, `--subtext0..1`, `--text`, `--mauve`, `--blue`, …) through a semantic layer (`--bg`, `--bg-sunk`, `--line`, `--text-2`, `--accent`, …). Built-in and external theme JSON keep working unchanged. |
| "Pinned" naming | **Sidebar "Pinned"** = documents pinned permanently (persisted, cross-workspace). The pin button in a document header toggles it. **Tabs** keep today's preview/kept behaviour (Ctrl+click or double-click keeps a tab open); in the UI they're called "kept" tabs to avoid the clash. |
| Task board columns | Map to the existing model: **Backlog** (`- (Backlog)`), **To do** (no tag, not completed), **Working** (`tasks/working/`), **Waiting** (`- (Waiting)`), **QA** (`- (In QA Review)`), **Deployment** (`- (Marked for Deployment)`), **Deployed** (`- (Deployed YYYY-MM-DD)`), **Completed** (completed date set). Dragging a card reuses `updateTaskStatus()` / `toggleWorkingTaskFromList()` so renames stay identical. Blocked/On hold stay priorities (card styling + filter). |
| Shortcuts | Keep the current keymap (`src/features/commands/keymap.ts`) and add: Ctrl+\\ sidebar, Alt+I inspector, Alt+S split, Ctrl+. focus. |
| Verification | Every phase: `npm run test:frontend`, `npx tsc --noEmit`, `npm run build`, `npm run test:performance-build`; `cargo test --locked` when Rust changes; a headless visual smoke via the UI harness (§4). Commit only when green. |

## 3. Windows and Linux

- Same frontend bundle on both. Platform-only code paths already exist and stay
  isolated: Rust clipboard (wl-clipboard/xclip vs arboard), `reveal_item_in_dir`
  (FileManager1/portal vs Explorer), path separators handled in
  `desktop-bridge.ts` and the Rust commands.
- Builds: Linux via `npm run build:linux` / `package:linux:tar` /
  `package:linux:appimage` / Arch `PKGBUILD`; Windows via
  `build:windows:portable` + `package:windows:portable`, produced by
  `.github/workflows/release-artifacts.yml` (no Windows toolchain on this Linux box).
- UI work must not assume a platform: no hover-only affordances without a
  keyboard path, and native-feel text sizes on WebView2 and WebKitGTK alike.

## 4. Tooling added for this rewrite

**UI harness** (`scripts/ui-harness/`, dev-only, never bundled): runs the built
`dist/` in headless Chromium (playwright-core + system Chromium) with a fake
`window.__TAURI_INTERNALS__` that serves `tests/e2e/fixtures/workspace` from
memory. It lets each phase capture screenshots and click through the real UI
without a display or the Tauri binary. Usage: `node scripts/ui-harness/run.mjs`
(writes `.visual-output/harness/*.png`). Optional; it is skipped if Chromium
isn't installed.

Native E2E (`npm run test:frontend:e2e`) still needs a display (`xvfb-run` on
Linux: `sudo pacman -S xorg-server-xvfb`) and is updated in Phase 11. CI runs it.

## 5. Phases

Each phase lists **scope**, **files**, and **done when**. Commit message format:
`v3 phase N: <summary>`.

### Phase 0: Branch, baseline, plan
- Create `version3`; commit the pending fixes (tab-close robustness, empty
  listings stay open, reveal-in-file-manager button) and the `mockup/` folder
  (with the Pinned section).
- Add this plan.
- **Done when:** tests/build/budget green; committed.

### Phase 1: Design foundation and UI harness
- `src/ui/styles/v3/tokens.css`: semantic tokens derived from theme variables;
  density and editor-size variables; radius, shadow, motion.
- `src/ui/styles/v3/primitives.css`: `.btn`, `.icon-btn`, `.seg`, `.chip`,
  `.menu`/popover, `.dialog`, `.toast`, `kbd`, empty state, rows/cards.
- `src/ui/icons.ts`: one icon registry (path strings) + `icon(name)`. Replaces
  inline SVG strings as areas are rebuilt (smaller HTML/JS).
- `src/ui/components/menu.ts`: popover menu (positioning, keyboard nav,
  outside-click/Esc close) with tests for the positioning maths.
- UI harness (`scripts/ui-harness/`).
- **Done when:** primitives are available, the harness screenshots the current
  app, and tests pass. No user-visible change yet.

### Phase 2: App shell and sidebar
- `index.html`: replace `#app-header` (app bar + `#nav-row-1/2` +
  workspace chips) with a grid: `#sidebar` | `main` (`#tab-strip`, `#page`
  holding the existing views, `#statusbar`) | `#inspector` (empty until Phase 7).
- `src/features/shell/sidebar.ts`: workspace switcher dropdown (Data
  workspaces, Extra Data Folder, `sys`, plus "Open another workspace…" /
  "Refresh"), search trigger (opens the palette), New button, primary nav
  (Today, Tasks, Working, Calendar, Outputs, with counts), footer (Settings,
  theme, shortcuts, collapse). Ctrl+\\ toggles collapse (persisted); rail mode
  below 760px.
- `src/features/navigation/folder-tree.ts`: lazy folder tree that replaces nav
  rows 1/2 and their combo/button modes. Expanding loads children with `listDirs`;
  expansion state persists per workspace; counts come from the note catalog;
  hover "+" creates a note there; context actions rename/new subfolder (reusing
  the existing modals); the archive toggle moves to the folder page.
- Remove the nav-mode preferences/UI (`nav1-mode`/`nav2-mode`, row-mode toggle
  buttons) and the obsolete header buttons (their actions move to the sidebar,
  the ⋯ menu or the palette).
- `src/features/shell/statusbar.ts`: workspace, save state, mode, Ln/Col,
  words, palette hint. Absorbs `#dep-status-bar` (library status moves to the
  Settings "About" pane).
- **Done when:** every navigation previously reachable from the header and
  nav rows is reachable from the sidebar; the harness shows the new shell; the
  legacy header/nav CSS is deleted.

### Phase 3: Pinned documents and Recent
- `src/features/pins/pins.ts`: model `{ workspace | null, path, kind }`
  persisted under `recallstack-pinned-docs` (global tasks/journals have
  `workspace: null`); add/remove/reorder; remap on rename/move (hook into
  `remapTabPaths` callers and file-move/rename paths); prune entries whose
  file is gone (on click, offer removal).
- Sidebar "Pinned" section above Folders: other-workspace entries show a
  workspace dot and switch workspace on open; drag to reorder; × to unpin.
- Pin toggles: document header pin button, folder/task row action, palette
  command ("Pin to sidebar").
- "Recent" section (last 5 opened in this workspace, excluding pinned).
- **Done when:** pins survive restart, workspace switch, rename and move;
  tests cover the model.

### Phase 4: Folder pages
- Replace the file-card grid in `#file-list-view` and the Notes listing modal
  (Ctrl+L) with a folder page: breadcrumbs, title, counts, subfolder chips,
  filter, sort (modified/A–Z), Archived toggle, list/cards toggle, recursive
  listing (existing behaviour), empty state with "New note in …".
- Rows: click = preview tab, Ctrl+click/double-click = kept tab; row actions
  pin-to-sidebar / archive|restore.
- Ctrl+L focuses the page filter. Remove `listing-modal.ts` usage for notes
  (kept for Tasks until Phase 5, then deleted).
- **Done when:** folder browsing has parity with today (incl. Extra Data and
  `sys` workspaces, non-Markdown extensions setting); old grid CSS removed.

### Phase 5: Tasks board, task list, Working
- `src/features/tasks/board.ts`: columns per §2, cards (title, due/overdue,
  priority bar, Blocked/On hold badge), HTML5 drag-and-drop → status change via
  the existing rename functions; per-column "+".
- List view grouped by status, with row actions (→ Working / ← To do,
  Archive). Filters: All / High priority / Due this week; text filter;
  Archived toggle.
- Working page: list of `tasks/working/` with an empty state and "New working
  task" (keeps the earlier fix's intent).
- Replace Task/Working listing modals (Ctrl+T / Ctrl+W open the pages) and
  the in-folder task grid + task count bar. Delete `listing-modal.ts` if unused.
- **Done when:** every status transition possible today is possible on the
  board/list, and files are renamed exactly as before (unit-tested).

### Phase 6: Document view
- Page header: breadcrumbs (workspace › folders, Tasks › Working, Journal ›
  year › month, Outputs › folder, External), Read/Edit/Split segmented control
  (maps onto the existing reading-view/split layout), pin-to-sidebar, focus
  mode, inspector toggle, ⋯ menu.
- ⋯ menu absorbs the editor toolbar: copy Markdown/HTML/path/internal link, open
  containing folder, present, stamp date, move, make a copy, convert to
  task/note, archive/restore, delete, orphan assets. Contextual availability
  rules stay identical (external/outputs/journal restrictions).
- Large title field (rename on Enter/Save, as today); property chips: task
  status (menu), priority (menu), start/due/completed (date popover), tags; journal
  prev/next day + "Today". Replaces `#task-date-bar`.
- Hide the leading `# Title` heading in the preview when it repeats the title.
- **Done when:** every toolbar action is reachable; the old toolbar markup and
  CSS are removed; presentation mode still works.

### Phase 7: Inspector
- `src/features/inspector/`: Outline (headings → scroll/flash), Links
  (backlinks from the native index + outgoing `[[links]]`, missing links offer
  create), Info (path, type, workspace, modified, words/chars/reading time,
  quick actions). Alt+I toggles (persisted); auto-hidden below 1100px.
- Removes the backlinks block appended under the preview.
- **Done when:** parity with current backlinks; outline updates while editing
  (debounced, no full re-render).

### Phase 8: Command palette and search
- One palette (Ctrl+K / Ctrl+P): recent docs, fuzzy titles, full-text via the
  native FTS (`search_notes`), commands (registry), tags; scopes `>` `@` `#`;
  Enter opens preview, Ctrl+Enter keeps the tab; "Search all results" opens the
  results page (the existing search view, restyled).
- Fold the quick tab switcher (Ctrl+Space) into a palette scope ("Open tabs").
- Tag page (`#tag` → list of documents).
- **Done when:** sidebar search, palette and old search box behaviours are
  covered; old search-box markup removed.

### Phase 9: Calendar, Outputs, dialogs, settings
- Calendar restyle (month grid, journal dots, due/completed chips, click day →
  journal), keep the task panel.
- Outputs page (folders + files, "Open in file manager", non-Markdown files
  open in the default app as today).
- All modals adopt the dialog primitive (new file kind picker, new folder,
  rename, move, delete confirm, open/import, outputs-saved, safety tools,
  Markdown reference, README/changelog, keyboard sheet).
- Settings reorganised into panes (Appearance: theme swatches + external
  theme, density, editor size; Editor: wrap, cursor position, collapse
  defaults, remote media; Files: non-Markdown extensions, Extra Data, System,
  Outputs folders; About: library status, versions).
- **Done when:** no legacy modal CSS remains.

### Phase 10: Performance and size
- Lazy-load rarely used features with dynamic `import()`: settings, Markdown
  reference, README/changelog, safety tools, open/import, calendar, theme
  switcher, orphan assets, board drag-and-drop helpers. Target: initial JS
  **≤ 330 KB** (from ~385 KB) and lower the budget in
  `scripts/verify-performance-build.mjs` to the measured value + 4 KB.
- Add a CSS budget (target ≤ 60 KB from 87 KB) to the same script.
- `public/lib`: stop shipping the duplicate `highlight.full.min.js` copy and
  `marked.min.js` if unused at runtime (marked is bundled).
- Rust `[profile.release]`: `lto = true`, `codegen-units = 1`,
  `strip = true`, `opt-level = 3`, `panic = "abort"` only if no code relies on
  unwinding (check `catch_unwind`). Measure the binary size before and after.
- Rendering: event delegation for lists/board/tree (no per-row listeners),
  keyed incremental updates for the tab strip and tree, virtualised long lists
  (>300 rows), no layout thrash in the status bar (rAF-batched).
- **Done when:** budgets lowered and enforced; measurements recorded below.

### Phase 11: Tests, docs, release
- Update `tests/e2e/specs/*.e2e.mjs` selectors and flows for the new shell;
  refresh diagnostics. Run on CI (or locally with Xvfb).
- Docs: `HowToUse.md`, `README.md`, `portable/readme.md` (+ `public/` copies via
  sync), `CHANGELOG.md`, `portable/changes.md`, `docs/frontend-architecture.md`.
- Version 3.0.0 across `package.json`, `src-tauri/Cargo.toml`,
  `tauri.conf.json` (`npm run check:versions`).
- Build Linux artifacts locally; Windows via the release workflow.
- **Done when:** `npm run release:verify` passes on CI; branch ready to merge.

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Hidden coupling in the 10k-line runtime (DOM ids used far from their markup) | Before deleting markup, grep for every id/class it uses; keep ids that tests or other features need until their phase. |
| E2E can't run locally | UI harness per phase; E2E updated in Phase 11 and run in CI. |
| Task renames are data-affecting | Board/list call the same rename helpers; add unit tests around the status→filename mapping before rewiring. |
| Theme regressions | Semantic tokens only reference existing theme variables; the harness screenshots every built-in theme in Phase 9. |
| Size budget during transition | Each phase deletes what it replaces in the same commit; budget checked every phase. |

## 7. Status

| Phase | Status | Commit | Notes |
|---|---|---|---|
| 0 Branch, baseline, plan | done | (see git log) | Pending fixes + mockup + plan committed |
| 1 Design foundation + harness | done | (see git log) | v3 tokens/primitives (`ui-` prefix), icon registry, menu component, UI harness |
| 2 App shell + sidebar | done | (see git log) | Sidebar (workspace menu, search, nav, folder tree, footer), status bar, Ctrl+\\ rail; nav rows removed |
| 3 Pinned + Recent | done | (see git log) | Sidebar Pinned (cross-workspace, drag reorder, ⋯ menu) + per-workspace Recent; toolbar pin; Outputs folders nest under the Outputs item; migration + orphan view lazy-loaded |
| 4 Folder pages | done | (see git log) | Folder page replaces Notes modal + note-card grid; Ctrl+L focuses filter; hljs core stub freed 21 KB |
| 5 Tasks board / Working | pending | | |
| 6 Document view | pending | | |
| 7 Inspector | pending | | |
| 8 Palette + search | pending | | |
| 9 Calendar / Outputs / dialogs / settings | pending | | |
| 10 Performance + size | pending | | |
| 11 Tests, docs, release | pending | | |

## 8. Baseline measurements (Phase 0)

- Initial JS graph: 385,916 bytes (budget 390,000).
- CSS: `main-*.css` 87.07 KB (14.67 KB gzip).
- `recallstack-runtime` chunk: 296.36 KB; `main` chunk: 69.76 KB.
- `public/lib`: highlight.min.js 127 KB ×2 (duplicate copy), marked.min.js 73 KB,
  mermaid.min.js 3.5 MB (lazy).
- Frontend unit tests: 129 passing.

## 9. Resume notes

_Update at the end of each phase: what's done, what's half-done, gotchas._

- Phase 0 complete.
- Phase 1 complete:
  - `src/ui/styles/v3/tokens.css` maps the semantic tokens onto the theme palette;
    `themes/runtime.ts` now sets `data-theme-mode` on `<html>` for light/dark tweaks.
  - Primitives are prefixed `ui-` (`.ui-btn`, `.ui-icon-btn`, `.ui-seg`, `.ui-chip`,
    `.ui-menu`, `.ui-dialog`, `.ui-overlay`, `.ui-field`, `.ui-empty`) because the
    legacy UI already uses `.btn`, `.chip`, `.dialog`, `.toast`, `.row`, `.card`.
    Use the class `v3` on new containers to opt into `kbd` styling.
  - `src/ui/icons.ts` (generated from `mockup/app.js`): `icon(name)`, `hydrateIcons()`
    for `<i data-icon="…">` placeholders.
  - `src/ui/components/menu.ts`: `openMenu(anchor, entries)`, pure `placePopover()`.
  - Harness: `npm run build && npm run ui:harness` → `.visual-output/harness/*.png`.
    Fake backend in `scripts/ui-harness/fake-tauri.js` (add commands there if new
    ones are introduced); scenario in `scripts/ui-harness/scenarios/smoke.mjs`.
  - Tested modules must import siblings with explicit `.ts` extensions
    (node --test type stripping).
  - CSS is 94.5 KB until the legacy styles are removed in Phase 2+.
- Phase 2 complete:
  - `index.html`: `#app-header` → `<aside id="sidebar">`, `#dep-status-bar` footer →
    `<footer id="statusbar">` (library status shown as dots; `#dep-status-bar` id kept on the inner group).
    Existing button ids were **moved, not renamed** (`#btn-return-to-tab`, `#btn-task-listing`,
    `#btn-working-tasks`, `#btn-calendar`, `#btn-outputs-top`, `#btn-settings`, `#btn-safety-tools`,
    `#btn-open-import`, `#btn-refresh-workspace`, `#search-input`, `#btn-search`, `#btn-search-clear`,
    `#app-title`, `#btn-edit-title`) so their runtime listeners and sync code are untouched.
  - Folder tree: `src/features/navigation/folder-tree.ts` (pure model/render, tested) + runtime glue
    in the "v3 sidebar" block after `clearOutputsNavActive`. The tree mirrors l1Active/l2Active;
    clicking a top folder opens its root listing, a subfolder its listing (Notes listing modal until
    Phase 4). `scheduleSidebarRender()` (rAF-batched) is the single re-render hook — call it whenever
    nav state changes; `invalidateSidebarTree()` when folders are created/renamed/removed.
    Expansion persists per workspace under `recallstack-tree-expanded:<ws>`.
  - Nav rows, nav-mode settings/preferences, `features/navigation/dom.ts` and their CSS are deleted.
    Orphan assets and the inline archive toggle moved to the folder ⋯ menu (+ palette command
    `folder.orphan-assets`).
  - Sidebar collapse: `#app.sb-collapsed`, Ctrl+\\, palette `view.sidebar`, persisted in
    `recallstack-sidebar-collapsed`; windows ≤760px use the rail without changing the saved choice.
  - Budget: the menu module is lazy (`openMenu` wrapper in the runtime); the icon registry ships only
    icons in use (copy more from `mockup/app.js`). Initial JS 389,542 bytes (budget 390,000).
  - `scripts/ui-harness/prune-css.py file.css 'regex'…` deletes whole legacy CSS rules by selector —
    use it whenever markup is removed.
  - **E2E specs are stale** (they were already stale on master: they expect inline `#file-grid`
    cards for regular folders and Outputs in nav row 1). They now also reference `#nav-row-1/2`.
    Rewrite in Phase 11 against the sidebar: `#sb-tree .tree-row[data-key="project/notes"]`,
    `#btn-outputs-top`, `#sb-outputs-tree .tree-row[data-key="reports"]` (Outputs folders now
    render in `#sb-outputs-tree` under the Outputs item, not in `#sb-tree`).
- Phase 3 (done):
  - Model: `src/features/pins/pins.ts` (pure, tested in `tests/frontend/pins.test.ts`).
    `DocRef { kind: note|outputs|external, workspace|null, path }`. Pins are global under
    `recallstack-pinned-docs` (max 50); Recent is per workspace under
    `recallstack-recent-docs:<ws>` (max 12 stored, 5 shown, pinned + active excluded).
  - Runtime glue sits after `sbNewFolder` in the v3 sidebar block: `currentDocRef()`,
    `updateDocRefs(change)`, `notePathMoved(from, to)`, `togglePinCurrent()`, `renderDocLists()`
    (called from `renderSidebar`, which also records Recent), `openDocRef()`.
    `openWorkspaceDocument(ws|null, relPath, keep)` was extracted from `openRecallStackPath` and is
    the shared "open a note anywhere" entry point.
  - Rename/move/archive/restore/convert/working-toggle/listing-archive sites call `notePathMoved`;
    delete calls `removeRef`; folder renames remap by prefix inside `remapTabPaths`.
  - UI: `#btn-pin-doc` in the editor toolbar (`.on` when pinned), palette `doc.pin`; rows are
    `.sb-doc` (click = preview tab, Ctrl+click/double-click = keep tab, right-click menu, × unpins,
    drag reorders). Missing files: Recent entries drop silently, Pinned asks before removing.
  - Naming: the sidebar list is shown to users as **Starred** with a star icon (toolbar
    `#btn-pin-doc`, folder-row star, palette "Star / Unstar Document", toasts, menus), so
    "pin" now only means keeping a tab open. Internal names stay `pins`/`pinnedDocs`/
    `#sb-pinned*`/`recallstack-pinned-docs`, so no data migration was needed.
  - Budget work: `migrateGlobalTasksOnce` → lazy `features/tasks/migrate-global.ts`; orphan assets
    → lazy `features/assets/orphans-view.ts`; duplicate inline SVGs → registry (`copy`, `move`
    added); dead code removed (`npx tsc --noEmit --noUnusedLocals` is a quick way to find more).
    **Initial JS is 389,999 bytes, 1 byte under budget: Phase 4 must free headroom before adding
    code** (candidates: `performOpenImportAction`, `openExternalLink`, `postProcessPreview`,
    `revealCurrentFileInFileManager`, calendar view → lazy modules).
  - Harness: `Emulation.setFocusEmulationEnabled` is on (without it, focus was lost after the
    resize step and keyboard steps silently did nothing). Smoke steps 12–13 cover pinning and
    opening a pin from another view.
- Themes (between Phases 3 and 4, at Athy's request):
  - Built-ins are only **Mocha Dark** (`catppuccin`) and **Mocha Light** (`catppuccin-latte`),
    compiled in as `BUILTIN_THEME_CATALOG` in `src/features/themes/runtime.ts`; the startup fetch
    of the 65 KB `builtin-themes.json` is gone.
  - The other 29 themes live in `theme-pack.json` (repo root → `public/` via
    `sync-desktop-assets.mjs`, shipped beside the executable by `package-release.mjs`), with 26
    dead variables per theme stripped (`--appbar-*`, `--nav1/2-*`, `--btn-presentation-*`).
    Settings → **Use theme pack** loads it (the stored source key is still `__bundled-sample__`).
  - Removed: `builtin-themes.json`, `themes.json`, `external-themes.sample.json`,
    `parseThemeCatalog`, the bundled `theme.json` fallback. `theme.json` beside the exe or in
    `Apps/` still works as an overlay.
  - Button/glow variables now default from the palette in `src/ui/styles/tokens.css`.
  - Saved ids that are gone fall back via `LEGACY_LIGHT_THEME_IDS` (light → Mocha Light, else Dark).
  - Phase 9 settings work: the theme picker only needs to show two built-ins plus any extras.
- Phase 4 (done):
  - Pure renderer `src/features/notes/folder-page.ts` (tested in `tests/frontend/folder-page.test.ts`):
    `visibleNotes`, `nestedDirChips`, `excerptFrom`, `relativeTime`, `renderFolderPage/Body`.
    CSS in `src/ui/styles/v3/folder.css`.
  - The page lives in `#folder-page` inside `#file-list-view`; `.as-folder` on the list view hides
    the legacy header/grid. `showView()` always clears `.as-folder`, `showFolderPage()` sets it, so
    every other list writer (Outputs, inbox, tasks, orphans) keeps working untouched.
  - Runtime block "Folder page (v3)" (after the task listing toggles): state `fp`, `showFolderPage`,
    `focusFolderPage` (Ctrl+L + palette `navigation.notes-list`), row pin / archive / restore,
    keyboard (filter ↓/Enter/Esc, rows ↑↓/Enter/Ctrl+Enter/Esc), excerpts read lazily (first 120).
  - `loadFiles()` now only serves folders named `inbox`/`tasks` (`isInlineFolderName`,
    `activeFolderInline()`); any other call delegates to `showFolderPage()`, so rename/cancel/
    reload paths needed no changes. `reloadActiveList` refreshes the page when it is showing.
  - Top-level folder click shows its root page (direct files + subfolder chips that navigate);
    subfolders list recursively with nested-dir chips that filter.
  - Removed: Notes listing modal (`notesListing`, `openNotesListing`, `buildNotesSections`,
    `toggleNotesListing`), `renderNoteCards`, runtime `sortFiles`. The listing modal remains for
    Tasks/Working until Phase 5.
  - Size: the bundled highlight.js core (no grammars) was replaced by a two-function stub in
    `app/bootstrap.ts` (the full bundle still loads on the first code block): −21 KB initial.
    Initial JS 377,977 bytes.
  - Also fixed: Outputs sub-tree and status bar no longer claim Outputs while another document
    is open; status bar shows the open document's location.
- Phase 5a (done; user-directed, list part of Phase 5):
  - Tasks and Working are folder pages (`fp.kind` = `folder | tasks | working`, `showTaskPage`,
    `focusTaskPage` for Ctrl+T / Ctrl+W / palette, `reloadFolderPage`). `folder-page.ts` gained
    `noun`, `sections`, `noArchive`, per-note `title/section/rank/prio/action`; rows render a
    `row-move` button (→ Working / ← Task / Archive) and `data-prio` colors. Task metadata
    lines are stripped from excerpts.
  - Deleted: `listing-modal.ts` (+ tests, `.listing-*` CSS), the task card grid, task count bar,
    `#btn-view-journal`, workspace inline `tasks` folder mode (only `inbox` stays inline).
  - Sidebar: Working sits above Tasks; both get `.active` while their page shows.
  - Outputs: sidebar tree shows up to 3 levels (`buildTreeRows` is recursive with `maxDepth`,
    `openByDefault`; collapsed set persisted in `recallstack-outputs-collapsed`); selecting a
    nested folder lists everything under it (`filesUnder`), deeper paths shown as a sub-path
    label. "Show all files" was removed (always on); `#btn-outputs-group` toggles grouping by
    file type (default off, `recallstack-outputs-grouped`).
  - Initial JS 361,692 bytes.
- Follow-ups (done): sidebar top-level click → first non-system subfolder
  (`refreshFolderNavigation(l1, null, false, true)`; `selectL1` no longer falls back to a system
  folder); folder-page / tree "New note" → `createNoteHere()` (no picker, no name modal; Ctrl+N
  keeps the picker); `.sb-nav` moved inside `.sb-scroll` so views + Outputs tree + Starred +
  Folders + Recent scroll as one; `.file-ext` is a `--blue` chip.
- Search tab (done): `searchTabItem()` renders a strip entry while `lastSearchBuffer` is set
  (not part of `tabs`, so Ctrl+1–9 and the editor document are untouched); `showView` calls
  `syncTabStripActive()`; results open via `openSearchResult()` as kept tabs (Ctrl = stay on
  results); `closeSearchTab()` clears query + buffer. Phase 6 can restyle `#search-view` as a page.
- 3.0.0 (done): version bumped in package.json/-lock, Cargo.toml/.lock, tauri.conf.json; readme,
  HowToUse, README, CHANGELOG, changes.md and docs/themes.md describe the v3 sidebar. theme-pack.json
  is the "Additional" group (Omarchy removed; 4 new themes, colours unique within and across them,
  tested). Collapsed rail shows starred documents as icons. Palette hint fixed to Ctrl+P.
- Next: Phase 5b (tasks board with drag-and-drop status changes, task filters).
