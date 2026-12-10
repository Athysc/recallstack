import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { parseExternalThemeCatalog } from "../../src/features/themes/catalog.ts";
import {
  BUILTIN_THEME_CATALOG, LEGACY_LIGHT_THEME_IDS, colorContrastRatio, darkenHex, hexToRgba, mixHex,
  readableThemeAccent, themeRuntimeState,
} from "../../src/features/themes/runtime.ts";

const ROLES = [
  "--base", "--mantle", "--crust", "--surface0", "--surface1", "--surface2",
  "--overlay0", "--overlay1", "--subtext0", "--subtext1", "--text",
  "--lavender", "--blue", "--sapphire", "--green", "--yellow", "--peach",
  "--red", "--mauve", "--pink",
];

async function allThemes() {
  const pack = parseExternalThemeCatalog(await readFile(new URL("../../theme-pack.json", import.meta.url), "utf8"));
  return [...BUILTIN_THEME_CATALOG.themes, ...pack];
}

test("built-ins are exactly Mocha Dark and Mocha Light and pass validation", () => {
  const themes = BUILTIN_THEME_CATALOG.themes;
  assert.deepEqual(themes.map(theme => [theme.id, theme.mode]), [["catppuccin", "dark"], ["catppuccin-latte", "light"]]);
  assert.equal(BUILTIN_THEME_CATALOG.defaultTheme, "catppuccin");
  // Round-trip through the user-file validator so built-ins obey the same rules.
  assert.equal(parseExternalThemeCatalog(JSON.stringify(themes)).length, 2);
});

test("the theme pack is valid, carries no dead variables and does not shadow built-ins", async () => {
  const pack = parseExternalThemeCatalog(await readFile(new URL("../../theme-pack.json", import.meta.url), "utf8"));
  assert.equal(pack.length, 10, "Additional pack: 4 whimsical + 6 kept themes");
  assert.ok(pack.every(theme => theme.group === "Additional"));
  const builtinIds = new Set(BUILTIN_THEME_CATALOG.themes.map(theme => theme.id));
  for (const theme of pack) {
    assert.ok(!builtinIds.has(theme.id), `${theme.id} shadows a built-in`);
    for (const key of Object.keys(theme.variables)) assert.doesNotMatch(key, /^--(appbar-|nav1-|nav2-|btn-presentation-)/, `${theme.id} ${key}`);
  }
  const packLight = pack.filter(theme => theme.mode === "light").map(theme => theme.id).sort();
  for (const id of packLight) assert.ok(LEGACY_LIGHT_THEME_IDS.has(id), `${id} falls back to Mocha Light`);
});

test("active-tab accents retain readable contrast in every theme", async () => {
  for (const theme of await allThemes()) {
    const background = mixHex(theme.variables["--mauve"], theme.variables["--mantle"], 0.14);
    const accent = readableThemeAccent(theme.variables["--mauve"], background);
    assert.ok(colorContrastRatio(accent, background) >= 4.5, theme.id);
  }
});

test("no theme reuses one colour for two palette roles", async () => {
  for (const theme of await allThemes()) {
    const used = ROLES.map((role) => theme.variables[role].toLowerCase());
    assert.equal(new Set(used).size, ROLES.length, `${theme.id} repeats a colour across roles`);
  }
});

test("the four whimsical themes never repeat a colour, within or across themes", async () => {
  const pack = parseExternalThemeCatalog(await readFile(new URL("../../theme-pack.json", import.meta.url), "utf8"));
  const ids = ["moonlit-orchard", "firefly-lagoon", "cotton-candy-sky", "lemon-sorbet-meadow"];
  const themes = ids.map(id => pack.find(theme => theme.id === id)!);
  assert.deepEqual(themes.map(theme => theme.mode), ["dark", "dark", "light", "light"]);
  const all = themes.flatMap(theme => Object.values(theme.variables).map(value => value.toLowerCase()));
  assert.equal(new Set(all).size, all.length);
  for (const theme of themes) {
    const v = theme.variables;
    assert.ok(colorContrastRatio(v["--text"], v["--base"]) >= 12, theme.id);
    for (const role of ROLES.slice(11)) assert.ok(colorContrastRatio(v[role], v["--base"]) >= 4.5, `${theme.id} ${role}`);
  }
});

test("theme validation rejects duplicate ids and missing colors", () => {
  const themes = structuredClone(BUILTIN_THEME_CATALOG.themes);
  const duplicate = structuredClone(themes);
  duplicate[1].id = duplicate[0].id;
  assert.throws(() => parseExternalThemeCatalog(JSON.stringify({ themes: duplicate })), /duplicated/);

  delete themes[0].variables["--base"];
  assert.throws(() => parseExternalThemeCatalog(JSON.stringify(themes)), /missing required variable --base/);
});

test("theme runtime derives indexed state and color tints", () => {
  const catalog = BUILTIN_THEME_CATALOG;
  const state = themeRuntimeState(catalog);
  assert.equal(state.defaultTheme, catalog.defaultTheme);
  assert.equal(state.details[catalog.defaultTheme].id, catalog.defaultTheme);
  assert.equal(state.details["catppuccin-latte"].mode, "light");
  assert.equal(state.variables[catalog.defaultTheme]["--blue"], "#89b4fa");
  assert.equal(hexToRgba("#89b4fa", 0.2), "rgba(137,180,250,0.2)");
  assert.equal(darkenHex("#ffffff"), "rgb(140,140,140)");
});

test("parseExternalThemeCatalog accepts a bare array or a themes object", async () => {
  const source = await readFile(new URL("../../theme-pack.json", import.meta.url), "utf8");
  const pack = JSON.parse(source);
  assert.equal(parseExternalThemeCatalog(JSON.stringify(pack.themes)).length, pack.themes.length);
  assert.equal(parseExternalThemeCatalog(JSON.stringify({ themes: pack.themes.slice(0, 2) })).length, 2);
});

test("parseExternalThemeCatalog rejects malformed input", () => {
  assert.throws(() => parseExternalThemeCatalog("not json"), /not valid JSON/);
  assert.throws(() => parseExternalThemeCatalog("{}"), /themes array/);
  assert.throws(() => parseExternalThemeCatalog("[]"), /between 1 and 100/);
  assert.throws(
    () => parseExternalThemeCatalog(JSON.stringify([{ id: "x", name: "X", group: "G", mode: "dark", variables: {} }])),
    /missing required variable/,
  );
});
