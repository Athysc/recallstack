# RecallStack 3.0 — How to Use

RecallStack is a desktop notes/tasks/journal app. Everything you write is a plain Markdown file on your computer — the app just gives you a fast, organized way to browse and edit them.

## Opening a Workspace

Click **Open Workspace** and pick a folder. That folder becomes your workspace root and is remembered for next time.

## How the UI Maps to Your Files

```
workspace-root/
├── Data/
│   └── [your-workspace-name]/
│       ├── tasks/            ← sidebar "Tasks" / Ctrl+T — all your tasks
│       │   └── working/      ← sidebar "Working" / Ctrl+W
│       ├── dailylogs/        ← sidebar "Today" / Ctrl+J
│       │   └── YYYY/MM/      ← one file per day, auto-organized by month
│       ├── [Folder Name]/    ← a top-level folder in the sidebar's Folders tree
│       │   ├── [Subfolder]/  ← nested under it in the tree
│       │   ├── assets/       ← images/attachments you drag-drop into a note
│       │   └── archived/     ← notes you've archived (Archived toggle on the folder page)
│       └── ...                 (add as many top-level folders as you like)
└── DB/
    └── index.db             ← search index — safe to delete, it rebuilds itself
```

**Rule of thumb:** every entry in the Folders tree is a real folder, and every row on a folder page is a real file. Renaming/moving in the UI renames/moves the real file on disk.

## The Sidebar

From top to bottom: the workspace switcher, the search box with a **+** (new Note / Task / Working Task), then **Today**, **Working**, **Tasks**, **Calendar** and **Outputs**, followed by **Starred**, **Folders** and **Recent**. The buttons along the bottom open Settings, the theme switcher, Open / Import Files, safety tools (with the User Guide, What's New and Markdown Reference) and the command palette. **Ctrl+\\** collapses the sidebar to an icon rail.

## The Essentials

| UI Element | What it does |
|---|---|
| **Folders tree** | Click a top-level folder to open its first subfolder; click any folder for its folder page. Hover a folder for **+** (new note) and **⋯** (rename, new subfolder, archived files, orphan assets…) |
| **Folder page** | The folder's notes with a filter (**Ctrl+L**), Last modified / A–Z sort, **Archived** toggle and list / cards layout. **New note** creates a dated note straight away |
| **Workspace switcher** (top of the sidebar) | Switch workspace. The Extra Data Folder, if set, comes after the `Data/` workspaces; the `sys` workspace, if set, is last |
| **Tasks / Ctrl+T** | The Tasks page: `tasks/`, grouped by status, colored by priority, with **→ Working** / **Archive** per row |
| **Working / Ctrl+W** | The Working page: `tasks/working/`, with a **← Task** button per row |
| **Today / Ctrl+J** | Opens/creates today's entry in `dailylogs/` |
| **Outputs** | The configured Outputs folder, with its folder tree up to three levels deep; the layers button groups files by type |
| **Starred / Recent** | Starred documents (★ in the editor toolbar) and recently opened ones (count set in Settings) |
| **Search box / Ctrl+/** | Full-text search (3+ characters). Results open in a **Search Results (N)** tab; each result opens in its own tab |
| **Ctrl+Shift+F** | Find in the open document: highlights every match; Enter / Shift+Enter (or `J` / `K`) step through them; `Esc` closes |
| **Ctrl+K** | Keyboard-shortcut reference sheet |
| **`I`** / **`Esc`** | A note opens in the preview; **`I`** switches to editing, **`Esc`** switches back |
| **Ctrl+P** | Command palette — run any command, or search notes (`@`) / tags (`#`) |
| **Ctrl+Shift+T** | Theme switcher with live preview |
| **Ctrl+Z / Ctrl+Shift+Z** | Undo / redo in the editor (up to 50 steps) |
| **Ctrl+Space** | Switch between your currently open tabs |
| **+ button / Ctrl+N** | Create a new Note, Task, or Working Task |
| **Copy icon (editor toolbar)** | Duplicate the open file as `name (N).ext`, one past the highest existing copy |
| **Task icon (editor toolbar)** | Converts the current note into a task |
| **Convert to Note icon** *(tasks only)* | Picks a folder and moves the task there as a regular note, stripping its task metadata from the filename |
| **Archive icon** | Moves the note to that folder's `archived/` subfolder |
| **Trash icon** | Moves the note to the system trash (Recycle Bin / Trash) |

## Tabs

Clicking a document opens a preview tab that the next click reuses; **Ctrl+click** or double-click keeps it as its own tab. The tab bar **wraps** onto extra rows as tabs are added; **Settings → Tab Bar** switches it to a single scrolling row.

## Extra Data Folder & System Folder

**Settings → Extra Data Folder** points RecallStack at any folder on disk outside the workspace `Data/` tree. It appears in the workspace switcher **after the `Data/` workspaces** (just before `sys`, if that's set) and works like one — its folders appear in the Folders tree, and browse / open / edit / create / rename / move / archive / delete all behave normally. It persists across sessions; **Clear** removes it.

**Settings → System folder** points at the directory holding `ai-team`, `openbrain`, `ai-team-shared`, and `openbrain-shared`. When set, a **`sys` workspace appears last** in the switcher, with those folders as its top-level folders. You switch into `sys` by click — RecallStack never lands there on its own.

Limitations for both: notes are **not** in search, the calendar, backlinks, or `[[wikilink]]` completion, and there are no Tasks. The **Daily Journal works** in both — it's the shared `Data/dailylogs/` journal.

## The editor

A note opens showing only the rendered **Preview**. Press **`I`** to edit, **`Esc`** to go back to the preview (it re-renders once). Empty notes open ready to type. **Click a spot in the preview before pressing `I`** and the caret lands on that line (the block you clicked is briefly highlighted). The preview isn't rebuilt on every keystroke while you edit, which keeps typing fast in big notes; the **Presentation** button flips back to a fresh preview first. Line numbers are always shown. Each tab remembers whether it was in edit or preview mode.

**Links:** `http://` and `https://` links in the rendered preview open in your system default browser; note links open inside RecallStack.

## Themes

Two themes are built in: **Mocha Dark** and **Mocha Light**. **Settings → External theme file → Use Additional themes** adds ten more, including the whimsical **Moonlit Orchard**, **Firefly Lagoon**, **Cotton Candy Sky** and **Lemon Sorbet Meadow**.

## Saving

You almost never need to hit Save — RecallStack autosaves ~1.5 seconds after you stop typing, and immediately on switching files or minimizing the window. Manual **Save (Ctrl+S)** is only required to confirm a title/filename change.

**Esc** only undoes a mode: it closes an open palette or modal, exits presentation, and returns from editing to the preview. With nothing to exit it does nothing — press **Ctrl+J** to jump to today's Daily Journal.

## Getting Help In-App

The **layers** button at the bottom of the sidebar opens the safety and workspace tools, including the full **User Guide**, **What's New** and the **Markdown Reference**. **Ctrl+K** shows every keyboard shortcut.
