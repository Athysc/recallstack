// Popover menu for the v3 UI: anchored placement, keyboard navigation,
// outside-click / Escape to close. One menu is open at a time.
import { icon, type IconName } from "../icons.ts";

export interface Rect { left: number; top: number; right: number; bottom: number; width: number; height: number }
export interface Size { width: number; height: number }
export type Placement = "bottom-start" | "bottom-end" | "top-start" | "top-end" | "right-start";

const MARGIN = 6;

/**
 * Pure placement maths: positions a popover of `size` next to `anchor`
 * inside a `viewport`, flipping vertically (or horizontally for right-start)
 * when the preferred side lacks room, then clamping to stay on screen.
 */
export function placePopover(anchor: Rect, size: Size, viewport: Size, placement: Placement = "bottom-start", gap = 4): { left: number; top: number; placement: Placement } {
  let resolved = placement;
  let left: number;
  let top: number;
  if (placement === "right-start") {
    left = anchor.right + gap;
    top = anchor.top;
    if (left + size.width > viewport.width - MARGIN && anchor.left - gap - size.width >= MARGIN) {
      left = anchor.left - gap - size.width;
    }
  } else {
    const [vertical, align] = placement.split("-") as ["bottom" | "top", "start" | "end"];
    const below = anchor.bottom + gap;
    const above = anchor.top - gap - size.height;
    const fitsBelow = below + size.height <= viewport.height - MARGIN;
    const fitsAbove = above >= MARGIN;
    let side = vertical;
    if (side === "bottom" && !fitsBelow && fitsAbove) side = "top";
    else if (side === "top" && !fitsAbove && fitsBelow) side = "bottom";
    top = side === "bottom" ? below : above;
    left = align === "start" ? anchor.left : anchor.right - size.width;
    resolved = `${side}-${align}` as Placement;
  }
  left = Math.max(MARGIN, Math.min(left, viewport.width - size.width - MARGIN));
  top = Math.max(MARGIN, Math.min(top, viewport.height - size.height - MARGIN));
  return { left: Math.round(left), top: Math.round(top), placement: resolved };
}

/** Index of the next enabled item when moving by `step` (wraps around). */
export function nextEnabledIndex(disabled: readonly boolean[], from: number, step: 1 | -1): number {
  const count = disabled.length;
  if (!count) return -1;
  for (let i = 1; i <= count; i++) {
    const index = (((from + step * i) % count) + count) % count;
    if (!disabled[index]) return index;
  }
  return -1;
}

export type MenuEntry =
  | { label: string; icon?: IconName; hint?: string; danger?: boolean; disabled?: boolean; checked?: boolean; run: () => void }
  | { separator: true }
  | { heading: string };

export interface MenuOptions { placement?: Placement; className?: string; onClose?: () => void }

/** The anchor's box, or its nearest ancestor's when it has none (e.g. a hover-only button). */
function visibleRect(element: Element): Rect {
  for (let node: Element | null = element; node; node = node.parentElement) {
    const rect = node.getBoundingClientRect();
    if (rect.width || rect.height) return rect;
  }
  return element.getBoundingClientRect();
}

let openMenuState: { el: HTMLElement; close: () => void } | null = null;

export function closeMenu(): void { openMenuState?.close(); }
export function isMenuOpen(): boolean { return !!openMenuState; }

const escapeHtml = (value: string) => value.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Opens a menu anchored to `anchor` (an element or a point). */
export function openMenu(anchor: Element | { x: number; y: number }, entries: MenuEntry[], options: MenuOptions = {}): HTMLElement {
  closeMenu();
  const el = document.createElement("div");
  el.className = "ui-menu" + (options.className ? " " + options.className : "");
  el.setAttribute("role", "menu");
  const actions: Array<() => void> = [];
  el.innerHTML = entries.map(entry => {
    if ("separator" in entry) return '<div class="ui-menu-sep" role="separator"></div>';
    if ("heading" in entry) return `<div class="ui-menu-heading">${escapeHtml(entry.heading)}</div>`;
    const index = actions.push(entry.run) - 1;
    return `<button type="button" role="menuitem" class="ui-menu-item${entry.danger ? " danger" : ""}" data-index="${index}"${entry.disabled ? " disabled" : ""}${entry.checked ? ' aria-checked="true"' : ""}>`
      + (entry.icon ? icon(entry.icon) : entry.checked !== undefined ? (entry.checked ? icon("check") : '<span class="i"></span>') : "")
      + `<span class="ui-menu-label">${escapeHtml(entry.label)}</span>`
      + (entry.hint ? `<kbd>${escapeHtml(entry.hint)}</kbd>` : "")
      + "</button>";
  }).join("");
  document.body.appendChild(el);

  const items = [...el.querySelectorAll<HTMLButtonElement>(".ui-menu-item")];
  const disabled = items.map(item => item.disabled);
  const anchorRect: Rect = anchor instanceof Element
    ? visibleRect(anchor)
    : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y, width: 0, height: 0 };
  const position = placePopover(anchorRect, { width: el.offsetWidth, height: el.offsetHeight },
    { width: window.innerWidth, height: window.innerHeight }, options.placement || "bottom-start");
  el.style.left = position.left + "px";
  el.style.top = position.top + "px";
  el.dataset.placement = position.placement;
  const previousFocus = document.activeElement as HTMLElement | null;
  if (anchor instanceof HTMLElement) anchor.setAttribute("aria-expanded", "true");

  const focusAt = (index: number) => { if (index >= 0) items[index]?.focus(); };
  const current = () => items.indexOf(document.activeElement as HTMLButtonElement);
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(true); }
    else if (event.key === "ArrowDown") { event.preventDefault(); focusAt(nextEnabledIndex(disabled, current(), 1)); }
    else if (event.key === "ArrowUp") { event.preventDefault(); focusAt(nextEnabledIndex(disabled, current() < 0 ? 0 : current(), -1)); }
    else if (event.key === "Home") { event.preventDefault(); focusAt(nextEnabledIndex(disabled, -1, 1)); }
    else if (event.key === "End") { event.preventDefault(); focusAt(nextEnabledIndex(disabled, 0, -1)); }
    else if (event.key === "Tab") close(false);
  };
  const onPointer = (event: PointerEvent) => {
    const target = event.target as Node;
    if (el.contains(target) || (anchor instanceof Element && anchor.contains(target))) return;
    close(false);
  };
  const onClick = (event: MouseEvent) => {
    const item = (event.target as Element).closest<HTMLButtonElement>(".ui-menu-item");
    if (!item || item.disabled) return;
    const run = actions[Number(item.dataset.index)];
    close(true);
    run?.();
  };
  function close(restoreFocus: boolean) {
    if (openMenuState?.el !== el) return;
    openMenuState = null;
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onPointer, true);
    window.removeEventListener("blur", onBlur);
    window.removeEventListener("resize", onBlur);
    if (anchor instanceof HTMLElement) anchor.removeAttribute("aria-expanded");
    el.remove();
    if (restoreFocus) previousFocus?.focus?.();
    options.onClose?.();
  }
  const onBlur = () => close(false);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onPointer, true);
  window.addEventListener("blur", onBlur);
  window.addEventListener("resize", onBlur);
  el.addEventListener("click", onClick);
  openMenuState = { el, close: () => close(false) };
  focusAt(nextEnabledIndex(disabled, -1, 1));
  return el;
}
