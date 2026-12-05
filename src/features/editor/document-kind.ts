/** "code" covers every non-Markdown text document without a dedicated editor grammar (JSON, YAML, shell, config). */
export type DocumentKind = "markdown" | "sql" | "powershell" | "code";

/**
 * Non-Markdown text documents listed next to Markdown while "Show non-markdown
 * files" is on. Windows PowerShell 5.1 and PowerShell 7 share ps1/psm1/psd1
 * (script, module, manifest). `.config` is the .NET XML config convention.
 */
export const DEFAULT_EXTRA_DOCUMENT_EXTENSIONS: readonly string[] = Object.freeze([
  "sql", "json", "ps1", "psm1", "psd1", "yaml", "yml",
  "conf", "cfg", "ini", "toml", "config", "sh", "bash", "fish",
]);

/** Same rules as the native backend (src-tauri `sanitize_extensions`). */
const MAX_EXTRA_EXTENSIONS = 64;
const EXTENSION_RE = /^[a-z0-9][a-z0-9_+-]{0,15}$/;
const POWERSHELL_EXTENSIONS = new Set(["ps1", "psm1", "psd1"]);
const PREVIEW_LANGUAGE: Readonly<Record<string, string>> = {
  json: "json", yaml: "yaml", yml: "yaml", sh: "bash", bash: "bash", fish: "bash",
  conf: "ini", cfg: "ini", ini: "ini", toml: "ini", config: "xml",
};

let showNonMarkdown = true;
let listedExtras: ReadonlySet<string> = new Set(DEFAULT_EXTRA_DOCUMENT_EXTENSIONS);
// Opening, saving and title-stripping keep working for every known type even
// while the listing is Markdown-only, so links to a .sql file still open.
let editableExtensions: ReadonlySet<string> = new Set(["md", ...DEFAULT_EXTRA_DOCUMENT_EXTENSIONS]);

/** Parse a user-entered list (".json, yaml  *.sh") into clean lowercase extensions without "md". */
export function parseDocumentExtensions(text: string): string[] {
  const result: string[] = [];
  for (const raw of text.split(/[\s,;]+/)) {
    const extension = raw.replace(/^\*?\.+/, "").toLowerCase();
    if (extension === "md" || !EXTENSION_RE.test(extension) || result.includes(extension)) continue;
    result.push(extension);
    if (result.length === MAX_EXTRA_EXTENSIONS) break;
  }
  return result;
}

export function formatDocumentExtensions(extensions: readonly string[]): string {
  return extensions.join(", ");
}

export interface DocumentListingSettings {
  showNonMarkdown: boolean;
  extensions: string[];
}

/** Settings as persisted: missing values (older saved settings) fall back to ON and the default list. */
export function documentListingFromPreferences(show: string | null, extensions: string | null): DocumentListingSettings {
  return {
    showNonMarkdown: show !== "off",
    extensions: extensions === null ? [...DEFAULT_EXTRA_DOCUMENT_EXTENSIONS] : parseDocumentExtensions(extensions),
  };
}

export function configureDocumentListing(settings: DocumentListingSettings): void {
  showNonMarkdown = settings.showNonMarkdown;
  const extras = parseDocumentExtensions(settings.extensions.join(","));
  listedExtras = new Set(extras);
  editableExtensions = new Set(["md", ...DEFAULT_EXTRA_DOCUMENT_EXTENSIONS, ...extras]);
}

function extensionOf(name: string): string {
  return /\.([^./\\]+)$/.exec(name)?.[1].toLowerCase() ?? "";
}

export function documentKind(name: string): DocumentKind {
  const extension = extensionOf(name);
  if (extension === "sql") return "sql";
  if (POWERSHELL_EXTENSIONS.has(extension)) return "powershell";
  return extension === "md" || !editableExtensions.has(extension) ? "markdown" : "code";
}

export function isSqlName(name: string): boolean {
  return documentKind(name) === "sql";
}

export function isPowerShellName(name: string): boolean {
  return documentKind(name) === "powershell";
}

/** Source-code documents (everything editable that is not Markdown). */
export function isCodeName(name: string): boolean {
  return documentKind(name) !== "markdown";
}

/** highlight.js language used to preview a code document as a fenced block. */
export function previewFenceLanguage(name: string): string {
  const kind = documentKind(name);
  if (kind !== "code") return kind === "markdown" ? "" : kind;
  return PREVIEW_LANGUAGE[extensionOf(name)] ?? "plaintext";
}

/** Text documents the editor opens and saves: Markdown, the default extras and any configured extras. */
export function isEditableDocumentName(name: string): boolean {
  return editableExtensions.has(extensionOf(name));
}

/** Documents that file listings, search and quick-open show under the current settings. */
export function isListedDocumentName(name: string): boolean {
  const extension = extensionOf(name);
  return extension === "md" || (showNonMarkdown && listedExtras.has(extension));
}

/** Drop a trailing editable extension so the remainder can be shown as a title. */
export function stripDocumentExtension(name: string): string {
  return isEditableDocumentName(name) ? name.slice(0, name.lastIndexOf(".")) : name;
}

/** The lowercased editable extension of a name (".ps1"), or "" when it has none. */
export function documentExtension(name: string): string {
  return isEditableDocumentName(name) ? `.${extensionOf(name)}` : "";
}

/** Keep an existing editable extension; otherwise append the fallback's (default .md). */
export function ensureDocumentExtension(name: string, fallbackFrom = ""): string {
  if (isEditableDocumentName(name)) return name;
  return `${name}${documentExtension(fallbackFrom) || ".md"}`;
}
