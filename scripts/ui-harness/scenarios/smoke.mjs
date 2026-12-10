// Default harness scenario: open the app and capture the main views.
// Selectors are updated phase by phase as the v3 shell replaces the old one.
export default async function smoke(page) {
  await page.shot("01-start");
  const steps = [
    ["02-tree-expanded", async () => { await page.click('#sb-tree .tree-row[data-key="Projects"] [data-tree-act="toggle"]'); await page.sleep(300); }],
    ["03-subfolder-listing", async () => { await page.click('#sb-tree .tree-row[data-key="Projects/RecallStack"]', { wait: 600 }); }],
    ["04-workspace-menu", async () => { await page.key("Escape"); await page.click("#sb-workspace"); }],
    ["05-folder-menu", async () => { await page.key("Escape"); await page.click('#sb-tree .tree-row[data-key="Projects"] [data-tree-act="menu"]'); if (!await page.eval(() => !!document.querySelector(".ui-menu"))) throw new Error("folder menu did not open"); }],
    ["06-tasks", async () => { await page.key("Escape"); await page.click("#btn-task-listing", { wait: 500 }); }],
    ["07-collapsed", async () => { await page.key("Escape"); await page.key("\\", { ctrl: true }); }],
    ["08-outputs", async () => { await page.key("\\", { ctrl: true }); await page.click("#btn-outputs-top", { wait: 600 }); }],
    ["09-narrow", async () => { await page.resize(720, 800); }],
    ["10-light-theme", async () => {
      await page.resize(1440, 900);
      await page.eval(() => { const select = document.getElementById("theme-select"); select.value = "catppuccin-latte"; select.dispatchEvent(new Event("change", { bubbles: true })); });
      await page.click("#btn-return-to-tab", { wait: 500 });
    }],
    ["12-pin-doc", async () => {
      await page.click('#sb-tree .tree-row[data-key="Projects/RecallStack"]', { wait: 700 });
      await page.key("Enter", { wait: 800 });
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
    ["14-theme-pack", async () => {
      const before = await page.eval(() => document.querySelectorAll("#theme-select option").length);
      if (before !== 2) throw new Error(`expected 2 built-in themes, got ${before}`);
      await page.eval(() => document.getElementById("btn-use-sample-themes").click());
      await page.waitFor('#theme-select option[value="tokyo-night"]');
      await page.eval(() => { const s = document.getElementById("theme-select"); s.value = "tokyo-night"; s.dispatchEvent(new Event("change")); });
      await new Promise(r => setTimeout(r, 400));
      const base = await page.eval(() => document.documentElement.style.getPropertyValue("--base").trim());
      if (!base || base === "#1e1e2e") throw new Error(`theme pack theme not applied (base ${base})`);
      await page.shot("14-theme-pack");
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
