# RecallStack — UI re-imagining (mockup)

A clickable, pure HTML/CSS/JS prototype for exploring a calmer RecallStack UI.
Nothing here is wired to the real app: all data is in memory (`data.js`) and
resets on reload. Only UI preferences (theme, density, sidebar/inspector) are
remembered, in `localStorage`.

**Run it:** open `index.html` in a browser. No build step and no server needed.

## What changed, and why

| Today | In the mockup |
|---|---|
| Two rows of folder buttons + workspace chips | One **sidebar**: workspace switcher, Today / Tasks / Working / Calendar / Outputs, **Pinned** documents, a collapsible **folder tree**, Recent |
| No quick access to everyday documents | **Pinned** sidebar section: pin any note, task or journal from its header; it stays across sessions and workspaces |
| Notes/Tasks listings open as modals | Folders, tasks and outputs are **pages** in the main area (filter, sort, archived, list/cards) |
| Task listing modal grouped by status | A **board** you drag between To do → Working → Waiting → QA → Deployment → Deployed; list view too |
| Working is a separate folder/modal | Working is a **board lane** and its own focused view (still `tasks/working/` on disk), with an empty state + "New working task" |
| ~15 always-visible editor toolbar icons | **Read / Edit / Split** switch + pin + focus + inspector; everything else in one **⋯ menu** |
| Separate search box, palette, tab switcher | One **Ctrl+K** palette: notes, tasks, full-text, commands (`>`), notes only (`@`), tags (`#`) |
| Backlinks appended under the preview | A right-hand **inspector**: Outline · Links (backlinks + outgoing) · Info |
| Task metadata in the filename only | Status, priority and due date as clickable **chips** under the title |

Kept on purpose: Markdown files stay canonical; preview tab (italic) vs pinned
tabs; today's journal locked first; pinned tabs survive workspace switches
(tabs from another workspace show a coloured dot); `I` to edit, `Esc` to read.

## Things to try

- Click a note in a folder (preview tab), then **Ctrl+click** or double-click one (pinned tab)
- **Ctrl+K**, type `rate`, or `>theme`, or `#design`
- **Tasks**: drag cards between columns; open one and change its status/priority/due chips
- **Working** with nothing in it; **+ folder** in the sidebar to see empty states
- Click a spot in the preview, press **I**: the caret lands on that line
- **Alt+S** split view, **Ctrl+.** focus mode, **Ctrl+\\** collapse the sidebar
- Settings (sliders icon, bottom-left): themes Mocha / Latte / Fjord / Paper, density, font size
- Calendar: click a day to open (or create) its journal

In a browser, Ctrl+T / Ctrl+W / Ctrl+N belong to the browser, so use **Alt+T**,
**Alt+W** and **Alt+N** here. The desktop app could keep the Ctrl versions.

## Files

- `index.html`: the page shell
- `styles.css`: themes (CSS variables) and all components
- `data.js`: sample workspaces, notes, tasks, journals, outputs
- `app.js`: state, rendering, a mini Markdown renderer, interactions
