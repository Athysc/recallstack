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
    ["11-catppuccin", async () => {
      await page.eval(() => { const select = document.getElementById("theme-select"); select.value = "catppuccin"; select.dispatchEvent(new Event("change", { bubbles: true })); });
    }],
  ];
  for (const [name, run] of steps) {
    try { await run(); await page.shot(name); }
    catch (error) { console.warn(`  step ${name} skipped: ${error.message}`); }
  }
}
