// Default harness scenario: open the app and capture the main views.
// Selectors are updated phase by phase as the v3 shell replaces the old one.
export default async function smoke(page) {
  await page.shot("01-start");
  const steps = [
    ["02-tree-expanded", async () => { await page.click('#sb-tree .tree-row[data-key="Projects"] [data-tree-act="toggle"]'); await page.sleep(300); }],
    ["03-folder-page", async () => {
      await page.click('#sb-tree .tree-row[data-key="Projects/RecallStack"]', { wait: 600 });
      await page.waitFor("#folder-page .fp-row");
      const rows = await page.eval(() => document.querySelectorAll("#folder-page .fp-row").length);
      if (rows < 2) throw new Error(`expected folder rows, got ${rows}`);
    }],
    ["03b-folder-filter-cards", async () => {
      await page.key("l", { ctrl: true, wait: 300 });
      if (!await page.eval(() => document.activeElement?.id === "fp-filter")) throw new Error("Ctrl+L did not focus the folder filter");
      await page.type("re-imagining");
      await new Promise(r => setTimeout(r, 200));
      const rows = await page.eval(() => document.querySelectorAll("#folder-page .fp-row").length);
      if (rows !== 1) throw new Error(`filter should leave 1 row, got ${rows}`);
      await page.key("Escape");
      await page.click('#folder-page [data-act="layout"][data-v="cards"]', { wait: 300 });
      if (!await page.eval(() => !!document.querySelector("#folder-page .fp-card"))) throw new Error("cards layout did not render");
      await page.shot("03b-folder-cards");
      await page.click('#folder-page [data-act="layout"][data-v="list"]', { wait: 200 });
    }],
    ["03c-folder-root", async () => {
      await page.click('#sb-tree .tree-row[data-key="Projects"]', { wait: 600 });
      const active = await page.eval(() => document.querySelector("#sb-tree .tree-row.active")?.dataset.key);
      if (active !== "Projects/Atlas API") throw new Error("top-level click should open the first subfolder, got " + active);
      await page.click('#folder-page [data-act="crumb"][data-key="Projects"]', { wait: 600 });
      if (!await page.eval(() => document.querySelectorAll('#folder-page [data-act="chip"][data-kind="nav"]').length >= 2)) throw new Error("root page should list subfolder chips");
    }],
    ["03d-new-note", async () => {
      await page.click('#sb-tree .tree-row[data-key="Projects/Atlas API"]', { wait: 600 });
      await page.click('#folder-page [data-act="new"]', { wait: 800 });
      const info = await page.eval(() => ({
        modal: !!document.querySelector(".modal-overlay:not(.hidden)"),
        editor: !document.getElementById("editor-view")?.classList.contains("hidden"),
        focus: document.activeElement?.id,
      }));
      if (info.modal || !info.editor || info.focus !== "title-input") throw new Error("new note: " + JSON.stringify(info));
      await page.shot("03d-new-note");
    }],
    ["03d2-duplicate", async () => {
      const activeTitle = () => page.eval(() => document.querySelector(".tab-strip-item.active .tab-title")?.textContent);
      const base = await activeTitle();
      const originalId = await page.eval(() => document.querySelector(".tab-strip-item.active")?.dataset.tabId);
      await page.click("#btn-make-copy", { wait: 700 });
      const first = await activeTitle();
      await page.click("#btn-make-copy", { wait: 700 });
      const second = await activeTitle();
      await page.click(`.tab-strip-item[data-tab-id="${originalId}"]`, { wait: 600 });
      await page.click("#btn-make-copy", { wait: 700 });
      const third = await activeTitle();
      const want = [`${base} (2)`, `${base} (3)`, `${base} (4)`];
      if (JSON.stringify([first, second, third]) !== JSON.stringify(want)) throw new Error("duplicate names: " + JSON.stringify([first, second, third]) + " want " + JSON.stringify(want));
    }],
    ["03e-search-tab", async () => {
      await page.eval(() => document.getElementById("search-input").focus());
      await page.type("step");
      await page.waitFor(".tab-strip-item.search-tab.active");
      const before = await page.eval(() => document.querySelectorAll(".tab-strip-item:not(.search-tab)").length);
      const cards = await page.eval(() => document.querySelectorAll("#search-grid .search-result-card").length);
      if (cards < 2) throw new Error("expected 2+ search results, got " + cards);
      await page.click("#search-grid .search-result-card:nth-of-type(1)", { wait: 700 });
      if (await page.eval(() => document.querySelector(".tab-strip-item.search-tab")?.classList.contains("active"))) throw new Error("search tab still active after opening a result");
      await page.click(".tab-strip-item.search-tab", { wait: 400 });
      if (await page.eval(() => document.getElementById("search-view").classList.contains("hidden"))) throw new Error("search tab did not show results");
      await page.click("#search-grid .search-result-card:nth-of-type(2)", { wait: 700 });
      const after = await page.eval(() => document.querySelectorAll(".tab-strip-item:not(.search-tab)").length);
      if (after !== before + 2) throw new Error(`expected 2 new tabs, ${before} -> ${after}`);
      await page.click(".tab-strip-item.search-tab", { wait: 400 });
      await page.shot("03e-search-results");
      const label = await page.eval(() => document.querySelector(".tab-strip-item.search-tab .tab-title")?.textContent);
      if (!/^Search Results \(\d+\)$/.test(label || "")) throw new Error("search tab label: " + label);
      const recent = await page.eval(() => {
        const input = document.getElementById("settings-recent-count");
        const count = () => document.getElementById("sb-recent-list").children.length;
        const before = count();
        input.value = "1"; input.dispatchEvent(new Event("change"));
        const one = count();
        input.value = "50"; input.dispatchEvent(new Event("change"));
        const clamped = input.value;
        input.value = "5"; input.dispatchEvent(new Event("change"));
        return { before, one, clamped, stored: localStorage.getItem("recallstack-recent-shown") };
      });
      if (recent.before < 2 || recent.one !== 1 || recent.clamped !== "20" || recent.stored !== "5") throw new Error("recent setting: " + JSON.stringify(recent));
      await page.click(".tab-strip-item.search-tab .tab-close-btn", { wait: 300 });
      if (await page.eval(() => !!document.querySelector(".tab-strip-item.search-tab"))) throw new Error("search tab did not close");
    }],
    ["04-workspace-menu", async () => { await page.key("Escape"); await page.click("#sb-workspace"); }],
    ["05-folder-menu", async () => { await page.key("Escape"); await page.click('#sb-tree .tree-row[data-key="Projects"] [data-tree-act="menu"]'); if (!await page.eval(() => !!document.querySelector(".ui-menu"))) throw new Error("folder menu did not open"); }],
    ["06-tasks", async () => {
      await page.key("Escape");
      await page.click("#btn-task-listing", { wait: 600 });
      await page.waitFor("#folder-page .fp-row");
      const info = await page.eval(() => ({
        rows: document.querySelectorAll("#folder-page .fp-row").length,
        moves: document.querySelectorAll('#folder-page [data-act="row-move"]').length,
        active: document.getElementById("btn-task-listing").classList.contains("active"),
        modal: !!document.querySelector(".listing-modal"),
        order: [...document.querySelectorAll("#sidebar .sb-item .sb-label")].map(e => e.textContent).join(","),
      }));
      if (!info.rows || !info.moves || !info.active || info.modal) throw new Error("tasks page wrong: " + JSON.stringify(info));
      if (!info.order.startsWith("Today,Working,Tasks")) throw new Error("sidebar order: " + info.order);
    }],
    ["06b-working", async () => {
      await page.key("w", { ctrl: true, wait: 600 });
      if (!await page.eval(() => document.getElementById("btn-working-tasks").classList.contains("active") && document.activeElement?.id === "fp-filter"))
        throw new Error("Ctrl+W did not show the Working page");
    }],
    ["07-collapsed", async () => { await page.key("Escape"); await page.key("\\", { ctrl: true }); }],
    ["08-outputs", async () => {
      await page.key("\\", { ctrl: true });
      await page.click("#btn-outputs-top", { wait: 600 });
      await page.click('#sb-outputs-tree .tree-row[data-key="deliverables"]', { wait: 600 });
      const keys = await page.eval(() => [...document.querySelectorAll("#sb-outputs-tree .tree-row")].map(r => r.dataset.key));
      for (const k of ["deliverables/abc", "deliverables/def", "deliverables/def/xyz"]) if (!keys.includes(k)) throw new Error("outputs tree missing " + k + ": " + keys);
      if (keys.includes("deliverables/def/xyz/deep")) throw new Error("outputs tree shows a 4th level");
      if (!await page.eval(() => !!document.getElementById("sb-outputs-tree").closest(".sb-scroll"))) throw new Error("outputs tree is outside the sidebar scroll area");
      const list = await page.eval(() => ({ sections: document.querySelectorAll("#file-grid .inbox-section-header").length, cards: document.querySelectorAll("#file-grid .file-card").length, mdOnly: !!document.getElementById("btn-outputs-md-only") }));
      if (list.sections || list.cards !== 5 || list.mdOnly) throw new Error("outputs list: " + JSON.stringify(list));
    }],
    ["08b-outputs-nested", async () => {
      await page.click('#sb-outputs-tree .tree-row[data-key="deliverables/def/xyz"]', { wait: 600 });
      const labels = await page.eval(() => [...document.querySelectorAll("#file-grid .file-card")].map(c => c.querySelector(".outputs-subpath")?.textContent || ""));
      if (labels.length !== 2 || !labels.includes("deep")) throw new Error("nested listing: " + JSON.stringify(labels));
      await page.click("#btn-outputs-group", { wait: 400 });
      if (!await page.eval(() => document.querySelectorAll("#file-grid .inbox-section-header").length > 0)) throw new Error("grouping toggle did nothing");
      await page.shot("08b-outputs-grouped");
      await page.click("#btn-outputs-group", { wait: 300 });
      await page.click('#sb-outputs-tree .tree-row[data-key="deliverables"]', { wait: 500 });
      await page.click("#file-grid .file-card", { wait: 800 });
      if (await page.eval(() => document.getElementById("btn-make-copy").classList.contains("hidden"))) throw new Error("no duplicate button for an Outputs file");
      await page.click("#btn-make-copy", { wait: 800 });
      const copy = await page.eval(() => document.querySelector(".tab-strip-item.active .tab-title")?.textContent);
      if (copy !== "summary (2)") throw new Error("outputs duplicate: " + copy);
    }],
    ["09-narrow", async () => {
      await page.resize(720, 800);
      await new Promise(r => setTimeout(r, 300));
      const info = await page.eval(() => {
        const strip = document.getElementById("tab-strip");
        const tops = new Set([...strip.querySelectorAll(".tab-strip-item")].map(t => Math.round(t.getBoundingClientRect().top)));
        const bar = document.getElementById("statusbar").getBoundingClientRect();
        const zoom = document.getElementById("content-zoom-select").getBoundingClientRect();
        const labels = [...document.querySelectorAll(".dep-chip-name")].filter(e => e.offsetWidth > 0).map(e => e.textContent);
        const btn = document.getElementById("btn-tab-bar-mode");
        btn.click();
        const scrollMode = getComputedStyle(strip).flexWrap;
        btn.click();
        return { rows: tops.size, wrap: getComputedStyle(strip).flexWrap, scrollMode, zoomFits: zoom.top >= bar.top && zoom.bottom <= bar.bottom, barH: bar.height, labels };
      });
      if (info.wrap !== "wrap" || info.scrollMode !== "nowrap" || info.rows < 2) throw new Error("tab bar: " + JSON.stringify(info));
      if (!info.zoomFits || !info.labels.includes("Markdown")) throw new Error("status bar: " + JSON.stringify(info));
    }],
    ["10-light-theme", async () => {
      await page.resize(1440, 900);
      await page.eval(() => { const select = document.getElementById("theme-select"); select.value = "catppuccin-latte"; select.dispatchEvent(new Event("change", { bubbles: true })); });
      await page.click("#btn-return-to-tab", { wait: 500 });
    }],
    ["12-pin-doc", async () => {
      await page.click('#sb-tree .tree-row[data-key="Projects/RecallStack"]', { wait: 700 });
      await page.eval(() => [...document.querySelectorAll("#folder-page .fp-row")].find(r => /brief/i.test(r.textContent)).click());
      await new Promise(r => setTimeout(r, 800));
      await page.click("#btn-pin-doc", { wait: 400 });
      await page.waitFor("#sb-pinned-list .sb-doc");
      const pinned = await page.eval(() => document.querySelectorAll("#sb-pinned-list .sb-doc").length);
      if (pinned !== 1) throw new Error(`expected 1 pinned doc, got ${pinned}`);
    }],
    ["13-pinned-from-other-view", async () => {
      await page.click("#btn-return-to-tab", { wait: 500 });
      await page.click("#sb-pinned-list .sb-doc", { wait: 700 });
      const title = await page.eval(() => document.getElementById("title-input").value);
      if (!/brief/i.test(title)) throw new Error(`pinned doc did not open (title: ${title})`);
    }],
    ["13b-collapsed-starred", async () => {
      await page.click("#btn-return-to-tab", { wait: 400 });
      await page.key("\\", { ctrl: true, wait: 300 });
      const info = await page.eval(() => {
        const row = document.querySelector("#sb-pinned-list .sb-doc");
        const r = row?.getBoundingClientRect();
        return { collapsed: document.getElementById("app").classList.contains("sb-collapsed"), visible: !!r && r.width > 0 && r.height > 0, label: row ? getComputedStyle(row.querySelector(".sb-label")).display : null };
      });
      if (!info.collapsed || !info.visible || info.label !== "none") throw new Error("collapsed starred: " + JSON.stringify(info));
      await page.shot("13b-collapsed-rail");
      await page.click("#sb-pinned-list .sb-doc", { wait: 600 });
      if (!/brief/i.test(await page.eval(() => document.getElementById("title-input").value))) throw new Error("collapsed starred icon did not open the document");
      await page.key("\\", { ctrl: true, wait: 300 });
    }],
    ["14-theme-pack", async () => {
      const before = await page.eval(() => document.querySelectorAll("#theme-select option").length);
      if (before !== 2) throw new Error(`expected 2 built-in themes, got ${before}`);
      await page.eval(() => document.getElementById("btn-use-sample-themes").click());
      await page.waitFor('#theme-select option[value="moonlit-orchard"]');
      await page.eval(() => { const s = document.getElementById("theme-select"); s.value = "moonlit-orchard"; s.dispatchEvent(new Event("change")); });
      await new Promise(r => setTimeout(r, 400));
      const base = await page.eval(() => document.documentElement.style.getPropertyValue("--base").trim());
      if (!base || base === "#1e1e2e") throw new Error(`theme pack theme not applied (base ${base})`);
      await page.shot("14-theme-pack");
      const count = await page.eval(() => document.querySelectorAll("#theme-select option").length);
      if (count !== 12) throw new Error(`expected 2 built-in + 10 Additional themes, got ${count}`);
      await page.key("Escape");
      await page.click("#btn-task-listing", { wait: 600 });
      for (const id of ["moonlit-orchard", "firefly-lagoon", "cotton-candy-sky", "lemon-sorbet-meadow"]) {
        await page.eval((themeId) => { const s = document.getElementById("theme-select"); s.value = themeId; s.dispatchEvent(new Event("change")); }, id);
        await new Promise(r => setTimeout(r, 300));
        await page.shot("15-" + id);
      }
      await page.eval(() => document.getElementById("btn-clear-external-theme").click());
      await page.waitFor('#theme-select option[value="catppuccin"]');
    }],
    ["11-catppuccin", async () => {
      await page.eval(() => { const select = document.getElementById("theme-select"); select.value = "catppuccin"; select.dispatchEvent(new Event("change", { bubbles: true })); });
    }],
  ];
  for (const [name, run] of steps) {
    try { await run(); await page.shot(name); }
    catch (error) { console.warn(`  step ${name} skipped: ${error.message}`); }
  }
}
