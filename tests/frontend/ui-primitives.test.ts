import assert from "node:assert/strict";
import test from "node:test";
import { nextEnabledIndex, placePopover } from "../../src/ui/components/menu.ts";
import { hasIcon, icon } from "../../src/ui/icons.ts";

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height });
const viewport = { width: 1000, height: 800 };

test("placePopover opens below and left-aligned by default", () => {
  assert.deepEqual(placePopover(rect(100, 100, 40, 20), { width: 200, height: 150 }, viewport),
    { left: 100, top: 124, placement: "bottom-start" });
});

test("placePopover end alignment lines up right edges", () => {
  const p = placePopover(rect(500, 100, 40, 20), { width: 200, height: 150 }, viewport, "bottom-end");
  assert.equal(p.left, 340);
});

test("placePopover flips above when there is no room below", () => {
  const p = placePopover(rect(100, 700, 40, 20), { width: 200, height: 150 }, viewport);
  assert.equal(p.placement, "top-start");
  assert.equal(p.top, 700 - 4 - 150);
});

test("placePopover stays below and clamps when neither side fits", () => {
  const p = placePopover(rect(100, 300, 40, 20), { width: 200, height: 700 }, viewport);
  assert.equal(p.placement, "bottom-start");
  assert.equal(p.top, 800 - 700 - 6);
});

test("placePopover clamps horizontally inside the viewport", () => {
  assert.equal(placePopover(rect(950, 100, 40, 20), { width: 200, height: 100 }, viewport).left, 1000 - 200 - 6);
  assert.equal(placePopover(rect(0, 100, 40, 20), { width: 200, height: 100 }, viewport, "bottom-end").left, 6);
});

test("placePopover right-start flips to the left side when needed", () => {
  assert.equal(placePopover(rect(100, 100, 40, 20), { width: 200, height: 100 }, viewport, "right-start").left, 144);
  assert.equal(placePopover(rect(900, 100, 40, 20), { width: 200, height: 100 }, viewport, "right-start").left, 900 - 4 - 200);
});

test("nextEnabledIndex skips disabled items and wraps", () => {
  const disabled = [false, true, false, true];
  assert.equal(nextEnabledIndex(disabled, -1, 1), 0);
  assert.equal(nextEnabledIndex(disabled, 0, 1), 2);
  assert.equal(nextEnabledIndex(disabled, 2, 1), 0);
  assert.equal(nextEnabledIndex(disabled, 0, -1), 2);
  assert.equal(nextEnabledIndex([true, true], 0, 1), -1);
  assert.equal(nextEnabledIndex([], 0, 1), -1);
});

test("icon renders the requested glyph with extra classes", () => {
  const svg = icon("pin", "accent");
  assert.match(svg, /^<svg [^>]*class="i accent"/);
  assert.match(svg, /<\/svg>$/);
  assert.ok(hasIcon("folder"));
  assert.ok(!hasIcon("nope"));
});
