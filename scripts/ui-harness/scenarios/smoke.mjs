// Default harness scenario: open the app and capture the main views.
// Selectors are updated phase by phase as the v3 shell replaces the old one.
export default async function smoke(page) {
  await page.shot("01-start");
  const steps = [
    ["02-tasks", async () => page.key("t", { ctrl: true })],
    ["03-journal", async () => { await page.key("Escape"); await page.key("j", { ctrl: true }); }],
  ];
  for (const [name, run] of steps) {
    try { await run(); await page.shot(name); }
    catch (error) { console.warn(`  step ${name} skipped: ${error.message}`); }
  }
}
