# Theme Catalogs

RecallStack builds its theme list from up to three layers. The first layer that
claims a given theme `id` wins.

1. **Built-in themes**: **Mocha Dark** (`catppuccin`, the default) and **Mocha
   Light** (`catppuccin-latte`), Catppuccin Mocha/Latte palettes compiled into the
   app (`src/features/themes/runtime.ts`). Nothing is fetched at startup.
2. **`theme.json` overlay**: optional additions read from `theme.json` beside the
   executable, then `<workspace>/Apps/theme.json`. Ids that collide with a
   built-in are ignored.
3. **External theme file**: a JSON file chosen in **Settings → External theme
   file**, merged last. **Use Additional themes** loads the bundled `theme-pack.json`
   (10 themes in the **Additional** group: Moonlit Orchard, Firefly Lagoon, Cotton
   Candy Sky, Lemon Sorbet Meadow, Vapor, Superhero, Minty and their variants).

The portable archives ship `theme-pack.json` beside the executable. To load it
automatically on every machine, copy or rename it to `theme.json` there.

A saved theme that is no longer available (including the retired Omarchy themes)
falls back to Mocha Light if it was a light theme, otherwise Mocha Dark. RecallStack never rewrites these files.

## File Format

A theme file is either a bare array of theme entries or `{ "version": 1, "themes": [ ... ] }`
(see `theme-pack.json`).

Each theme has selector metadata and a CSS-variable palette:

```json
{
  "id": "example-night",
  "name": "Example Night",
  "group": "Custom",
  "mode": "dark",
  "variables": {
    "--base": "#1e1e2e",
    "--mantle": "#181825",
    "--crust": "#11111b",
    "--surface0": "#313244",
    "--surface1": "#45475a",
    "--surface2": "#585b70",
    "--overlay0": "#6c7086",
    "--overlay1": "#7f849c",
    "--subtext0": "#a6adc8",
    "--subtext1": "#bac2de",
    "--text": "#cdd6f4",
    "--lavender": "#b4befe",
    "--blue": "#89b4fa",
    "--sapphire": "#74c7ec",
    "--green": "#a6e3a1",
    "--yellow": "#f9e2af",
    "--peach": "#fab387",
    "--red": "#f38ba8",
    "--mauve": "#cba6f7",
    "--pink": "#f5c2e7"
  }
}
```

## Rules

- `id` must be unique and contain lowercase letters, numbers, and hyphens only.
- `name` is the text displayed in the theme selector.
- `group` creates or selects a theme-selector group.
- `mode` must be `light` or `dark`; RecallStack no longer guesses mode from the ID.
- Every base palette variable shown above is required and must be a six-digit hex colour.
- Optional variables: `--btn-save-bg/-color`, `--btn-cancel-bg/-color`,
  `--btn-new-bg/-color`, `--btn-glow-idle/-hover`, `--input-glow-idle/-focus` and
  `--font-family`. Defaults are derived from the palette.
- Every shipped theme (built-ins and the Additional themes) uses a distinct colour for each
  of the twenty base roles; no colour is reused for two roles.
- `defaultTheme` must match one of the theme IDs (full-catalog form only).
- A full catalog is limited to 200 themes and 1 MB; an overlay or external file to 100.
