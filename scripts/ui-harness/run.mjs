// UI harness runner (dev-only): serves dist/ to headless Chromium with an
// in-memory fake Tauri backend, runs a scenario, and saves screenshots.
//
//   npm run build && node scripts/ui-harness/run.mjs [--scenario file.mjs] [--out dir] [--width 1440 --height 900]
//
// Zero dependencies: a tiny static server + the Chrome DevTools Protocol over
// Node's built-in WebSocket. Set CHROME_PATH if Chromium isn't auto-detected.
import { createServer } from "node:http";
import { readFileSync, readdirSync, statSync, existsSync, mkdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { resolve, join, extname, relative, dirname } from "node:path";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

const root = resolve(import.meta.dirname, "../..");
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] === undefined ? "1" : all[i + 1]]] : acc), []));
const outDir = resolve(root, args.out || ".visual-output/harness");
const width = Number(args.width || 1440), height = Number(args.height || 900);
const dist = resolve(root, "dist");
if (!existsSync(join(dist, "index.html"))) { console.error("dist/ not found. Run `npm run build` first."); process.exit(1); }

// ── Workspace snapshot ─────────────────────────────────────────────────────
function walk(dir, base, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = relative(base, full).split("\\").join("/");
    if (statSync(full).isDirectory()) { out.dirs.push(rel); walk(full, base, out); }
    else out.files[rel] = { text: readFileSync(full, "utf8"), mtime: Math.floor(statSync(full).mtimeMs) };
  }
  return out;
}
const fixture = resolve(root, "tests/e2e/fixtures/workspace");
const snapshot = walk(fixture, fixture, { files: {}, dirs: [] });
snapshot.external = {};
for (const [rel, f] of Object.entries(snapshot.files)) {
  if (rel.startsWith("openbrain/outputs/")) snapshot.external["/harness/outputs/" + rel.slice("openbrain/outputs/".length)] = f;
}
const extra = (await import(pathToFileURL(resolve(import.meta.dirname, "sample-content.mjs")))).default;
const now = Date.now();
for (const [rel, text, ageHours = 1] of extra) snapshot.files[rel] = { text, mtime: now - ageHours * 3600_000 };
// Nested Outputs folders (3 sidebar levels + one deeper) and a non-Markdown file.
for (const [abs, text, ageHours] of [
  ["/harness/outputs/deliverables/summary.md", "# Summary\n", 2],
  ["/harness/outputs/deliverables/abc/plan.md", "# Plan\n", 5],
  ["/harness/outputs/deliverables/def/notes.txt", "plain text", 7],
  ["/harness/outputs/deliverables/def/xyz/spec.md", "# Spec\n", 9],
  ["/harness/outputs/deliverables/def/xyz/deep/appendix.md", "# Appendix\n", 11],
]) snapshot.external[abs] = { text, mtime: now - ageHours * 3600_000 };

// ── Static server ──────────────────────────────────────────────────────────
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".md": "text/markdown", ".woff2": "font/woff2" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = resolve(dist, "." + path);
  if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) file = join(dist, "index.html");
  res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const appUrl = `http://127.0.0.1:${server.address().port}/`;

// ── Chromium + CDP ─────────────────────────────────────────────────────────
const candidates = [process.env.CHROME_PATH, "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable",
  "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].filter(Boolean);
const chrome = candidates.find(c => existsSync(c));
if (!chrome) { console.log("UI harness skipped: no Chromium found (set CHROME_PATH)."); server.close(); process.exit(0); }
const profile = mkdtempSync(join(tmpdir(), "rs-harness-"));
const proc = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, `--window-size=${width},${height}`, "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((res, rej) => {
  let buf = "";
  proc.stderr.on("data", d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); });
  proc.on("exit", c => rej(new Error(`Chromium exited (${c})`)));
  setTimeout(() => rej(new Error("Chromium did not start")), 15000);
});
const ws = new WebSocket(wsUrl);
await new Promise(r => ws.addEventListener("open", r, { once: true }));
let msgId = 0;
const pending = new Map(), listeners = [];
ws.addEventListener("message", ev => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { const { res, rej } = pending.get(msg.id); pending.delete(msg.id); msg.error ? rej(new Error(msg.error.message)) : res(msg.result); }
  else listeners.forEach(l => l(msg));
});
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const id = ++msgId;
  const timer = setTimeout(() => { pending.delete(id); rej(new Error(`CDP ${method} timed out`)); }, method === "Page.captureScreenshot" ? 6000 : 20000);
  pending.set(id, { res: v => { clearTimeout(timer); res(v); }, rej: e => { clearTimeout(timer); rej(e); } });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});
const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
const s = (m, p) => send(m, p, sessionId);
await s("Page.enable"); await s("Runtime.enable");
await s("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
await s("Emulation.setFocusEmulationEnabled", { enabled: true });
const errors = [];
listeners.push(msg => {
  if (msg.sessionId !== sessionId) return;
  if (msg.method === "Runtime.exceptionThrown") errors.push("exception: " + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
  if (msg.method === "Page.javascriptDialogOpening") {
    console.warn(`  dialog (${msg.params.type}) auto-dismissed: ${msg.params.message}`);
    void send("Page.handleJavaScriptDialog", { accept: false }, sessionId).catch(() => {});
  }
  if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") errors.push("console.error: " + msg.params.args.map(a => a.value ?? a.description ?? "").join(" "));
});
const fake = readFileSync(resolve(import.meta.dirname, "fake-tauri.js"), "utf8");
await s("Page.addScriptToEvaluateOnNewDocument", { source: `window.__HARNESS_FS__=${JSON.stringify(snapshot)};\n${fake}` });

// ── Page API for scenarios ─────────────────────────────────────────────────
const sleep = ms => new Promise(r => setTimeout(r, ms));
mkdirSync(outDir, { recursive: true });
const page = {
  async goto() { await s("Page.navigate", { url: appUrl }); await this.waitFor("html:not(.app-booting) #app:not(.hidden)", 15000); await sleep(400); },
  async eval(fnOrExpr, ...a) {
    const expression = typeof fnOrExpr === "function" ? `(${fnOrExpr})(...${JSON.stringify(a)})` : fnOrExpr;
    const r = await s("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  },
  async waitFor(selector, timeout = 5000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await this.eval(sel => !!document.querySelector(sel), selector)) return; await sleep(80); }
    throw new Error(`Timed out waiting for ${selector}`);
  },
  async click(selector, opts = {}) {
    const ok = await this.eval((sel, o) => {
      const el = typeof sel === "string" ? document.querySelector(sel) : null;
      if (!el) return false;
      el.scrollIntoView({ block: "nearest" });
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const init = { bubbles: true, cancelable: true, clientX: x, clientY: y, ctrlKey: !!o.ctrl, metaKey: !!o.meta, detail: o.detail || 1, button: 0 };
      el.dispatchEvent(new MouseEvent("mousedown", init)); el.dispatchEvent(new MouseEvent("mouseup", init)); el.dispatchEvent(new MouseEvent("click", init));
      if (o.detail === 2) el.dispatchEvent(new MouseEvent("dblclick", init));
      return true;
    }, selector, opts);
    if (!ok) throw new Error(`No element for ${selector}`);
    await sleep(opts.wait ?? 250);
  },
  async clickText(selector, text, opts = {}) {
    const id = await this.eval((sel, t) => { const el = [...document.querySelectorAll(sel)].find(e => e.textContent.trim().includes(t)); if (!el) return null; el.setAttribute("data-harness-target", "1"); return true; }, selector, text);
    if (!id) throw new Error(`No ${selector} containing "${text}"`);
    await this.click('[data-harness-target="1"]', opts);
    await this.eval(() => document.querySelector('[data-harness-target="1"]')?.removeAttribute("data-harness-target"));
  },
  async key(key, mods = {}) {
    const modifiers = (mods.alt ? 1 : 0) | (mods.ctrl ? 2 : 0) | (mods.meta ? 4 : 0) | (mods.shift ? 8 : 0);
    const code = key.length === 1 ? (/[a-z]/i.test(key) ? "Key" + key.toUpperCase() : /\d/.test(key) ? "Digit" + key : key === "\\" ? "Backslash" : "") : key;
    const vk = key.length === 1 ? key.toUpperCase().charCodeAt(0) : ({ Escape: 27, Enter: 13, Tab: 9, ArrowDown: 40, ArrowUp: 38, Backspace: 8 }[key] || 0);
    const text = key.length === 1 && !mods.ctrl && !mods.alt && !mods.meta ? key : undefined;
    await s("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", key, code, windowsVirtualKeyCode: vk, modifiers, text });
    await s("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, modifiers });
    await sleep(mods.wait ?? 200);
  },
  async type(text) { await s("Input.insertText", { text }); await sleep(150); },
  async resize(w, h) { await s("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(400); },
  async shot(name) {
    await sleep(150);
    let data;
    for (let attempt = 0; !data; attempt++) {
      try { ({ data } = await s("Page.captureScreenshot", { format: "png", fromSurface: true })); }
      catch (error) {
        if (attempt >= 2) throw error;
        // Headless Chromium occasionally stalls frame capture; force a repaint and retry.
        await this.eval(() => new Promise(r => { document.body.style.outline = "1px solid transparent"; requestAnimationFrame(() => { document.body.style.outline = ""; r(); }); }));
      }
    }
    const file = join(outDir, `${name}.png`);
    writeFileSync(file, Buffer.from(data, "base64"));
    console.log(`  shot ${relative(root, file)}`);
  },
  sleep, errors,
};

// ── Run ────────────────────────────────────────────────────────────────────
const scenarioPath = args.scenario ? resolve(args.scenario) : resolve(import.meta.dirname, "scenarios/smoke.mjs");
let exitCode = 0;
try {
  const scenario = (await import(pathToFileURL(scenarioPath))).default;
  await page.goto();
  await scenario(page);
} catch (error) {
  console.error("Scenario failed:", error.message);
  try { await page.shot("failure"); } catch { /* ignore */ }
  exitCode = 1;
} finally {
  const unique = [...new Set(errors)];
  if (unique.length) { console.error(`Page errors (${unique.length}):\n  ` + unique.join("\n  ")); if (!args["allow-errors"]) exitCode = 1; }
  else console.log("No page errors.");
  ws.close(); proc.kill(); server.close();
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  process.exit(exitCode);
}
