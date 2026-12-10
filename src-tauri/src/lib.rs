mod commands;
mod error_log;

use commands::{backup, bridge, health, safety, workspace};
use parking_lot::Mutex;
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::Manager;

fn parse_byte_range(value: &str, size: u64) -> Option<(u64, u64)> {
    let range = value.strip_prefix("bytes=")?.split(',').next()?.trim();
    let (start, end) = range.split_once('-')?;
    if start.is_empty() {
        let suffix = end.parse::<u64>().ok()?.min(size);
        return (suffix > 0).then_some((size - suffix, size.saturating_sub(1)));
    }
    let start = start.parse::<u64>().ok()?;
    if start >= size {
        return None;
    }
    let end = if end.is_empty() {
        size - 1
    } else {
        end.parse::<u64>().ok()?.min(size - 1)
    };
    (start <= end).then_some((start, end))
}

fn read_asset_range(path: &std::path::Path, range: Option<(u64, u64)>) -> Result<Vec<u8>, String> {
    use std::io::{Read, Seek, SeekFrom};
    let mut file = std::fs::File::open(path).map_err(|error| error.to_string())?;
    if let Some((start, end)) = range {
        file.seek(SeekFrom::Start(start))
            .map_err(|error| error.to_string())?;
        let mut body = vec![0; (end - start + 1) as usize];
        file.read_exact(&mut body)
            .map_err(|error| error.to_string())?;
        Ok(body)
    } else {
        let mut body = Vec::new();
        file.read_to_end(&mut body)
            .map_err(|error| error.to_string())?;
        Ok(body)
    }
}

fn asset_content_type(path: &std::path::Path) -> &'static str {
    match path
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase()
        .as_str()
    {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "pdf" => "application/pdf",
        "mp3" => "audio/mpeg",
        "mp4" => "video/mp4",
        "txt" => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

fn asset_request_path(uri_path: &str) -> Result<String, String> {
    percent_encoding::percent_decode_str(uri_path.trim_start_matches('/'))
        .decode_utf8()
        .map(|value| value.into_owned())
        .map_err(|_| "Asset URL is not valid UTF-8".to_string())
}

pub struct AppState {
    pub workspace: Mutex<Option<PathBuf>>,
    pub watcher: Mutex<Option<workspace::WorkspaceWatcher>>,
    pub watcher_health: Mutex<String>,
    internal_writes: Mutex<HashMap<String, (Instant, Duration)>>,
    watcher_sequences: Mutex<HashMap<String, u64>>,
    watcher_generation: Mutex<u64>,
    pub backup_cancel: AtomicBool,
    pub index_cancel: AtomicBool,
    pub index_reconcile_workspaces: Mutex<HashSet<String>>,
    /// False while the window is hidden/minimized: the watcher then defers
    /// per-file indexing and stops emitting change events, and only records
    /// that a catch-up is due. See `set_foreground`.
    pub watcher_foreground: AtomicBool,
    /// Set when the watcher saw changes while backgrounded; cleared by the
    /// foreground transition that schedules the catch-up reconcile.
    pub watcher_missed_changes: AtomicBool,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            workspace: Mutex::new(None),
            watcher: Mutex::new(None),
            watcher_health: Mutex::new("stopped".to_string()),
            internal_writes: Mutex::new(HashMap::new()),
            watcher_sequences: Mutex::new(HashMap::new()),
            watcher_generation: Mutex::new(0),
            backup_cancel: AtomicBool::new(false),
            index_cancel: AtomicBool::new(false),
            index_reconcile_workspaces: Mutex::new(HashSet::new()),
            watcher_foreground: AtomicBool::new(true),
            watcher_missed_changes: AtomicBool::new(false),
        }
    }
}

impl AppState {
    // Baseline suppression window for a write of negligible duration. Also the
    // floor for the adaptive window below, so a fast write never gets *less*
    // grace than the old fixed behavior did.
    const DEFAULT_INTERNAL_WRITE_WINDOW: Duration = Duration::from_millis(900);
    // Upper bound so one pathologically slow write can't suppress a genuine
    // external edit to the same path for an unreasonable amount of time.
    const MAX_INTERNAL_WRITE_WINDOW: Duration = Duration::from_secs(10);
    const INTERNAL_WRITE_RETENTION: Duration = Duration::from_secs(12);

    pub fn record_internal_write(&self, relative_path: &str) {
        self.record_internal_write_with_window(relative_path, Self::DEFAULT_INTERNAL_WRITE_WINDOW);
    }

    // Call after a content write completes, sized to how long that specific
    // write actually took rather than a fixed guess. Watcher event delivery
    // latency tracks disk/IPC latency, not a constant — on a slow or just-woken
    // disk, or a reconnecting network/encrypted mount, the OS change event for
    // our own save can legitimately arrive well after a short fixed window,
    // which misclassifies it as an external change and triggers an unnecessary
    // reload/reconcile right as the user resumes typing.
    pub fn record_internal_write_timed(&self, relative_path: &str, write_duration: Duration) {
        let window = (write_duration * 3).clamp(Self::DEFAULT_INTERNAL_WRITE_WINDOW, Self::MAX_INTERNAL_WRITE_WINDOW);
        self.record_internal_write_with_window(relative_path, window);
    }

    fn record_internal_write_with_window(&self, relative_path: &str, window: Duration) {
        let now = Instant::now();
        let mut writes = self.internal_writes.lock();
        writes.retain(|_, (recorded, _)| now.duration_since(*recorded) < Self::INTERNAL_WRITE_RETENTION);
        writes.insert(relative_path.replace('\\', "/"), (now, window));
    }

    pub fn is_recent_internal_write(&self, relative_path: &str) -> bool {
        let now = Instant::now();
        let mut writes = self.internal_writes.lock();
        writes.retain(|_, (recorded, _)| now.duration_since(*recorded) < Self::INTERNAL_WRITE_RETENTION);
        writes
            .get(&relative_path.replace('\\', "/"))
            .is_some_and(|(recorded, window)| now.duration_since(*recorded) < *window)
    }

    pub fn next_watcher_sequence(&self, workspace_id: &str) -> u64 {
        let mut sequences = self.watcher_sequences.lock();
        let sequence = sequences.entry(workspace_id.to_string()).or_default();
        *sequence = sequence.saturating_add(1);
        *sequence
    }

    pub fn start_watcher_generation(&self) -> u64 {
        let mut generation = self.watcher_generation.lock();
        *generation = generation.saturating_add(1);
        *generation
    }

    pub fn is_current_watcher_generation(&self, generation: u64) -> bool {
        *self.watcher_generation.lock() == generation
    }

    pub fn is_watcher_foreground(&self) -> bool {
        self.watcher_foreground
            .load(std::sync::atomic::Ordering::SeqCst)
    }

    /// Records that the watcher observed changes while backgrounded.
    pub fn mark_watcher_missed_changes(&self) {
        self.watcher_missed_changes
            .store(true, std::sync::atomic::Ordering::SeqCst);
    }

    /// Sets the foreground flag. Returns `true` when this is a background→
    /// foreground transition that had missed changes, i.e. a catch-up is due.
    pub fn set_watcher_foreground(&self, foreground: bool) -> bool {
        let was_foreground = self
            .watcher_foreground
            .swap(foreground, std::sync::atomic::Ordering::SeqCst);
        if foreground && !was_foreground {
            return self
                .watcher_missed_changes
                .swap(false, std::sync::atomic::Ordering::SeqCst);
        }
        false
    }

    pub fn reset_watcher_activity(&self) {
        self.watcher_foreground
            .store(true, std::sync::atomic::Ordering::SeqCst);
        self.watcher_missed_changes
            .store(false, std::sync::atomic::Ordering::SeqCst);
    }
}

/// Linux/WebKitGTK graphics-stack teardown guard.
///
/// On Linux, `libEGL.so` is libglvnd's vendor-neutral dispatch. It loads every
/// vendor library listed in `/usr/share/glvnd/egl_vendor.d/*.json` (NVIDIA's
/// `10_nvidia.json` sorts ahead of Mesa's `50_mesa.json`). On a machine that has
/// NVIDIA *userspace* packages installed but **no** NVIDIA GPU/driver, WebKitGTK
/// still dlopen()s `libEGL_nvidia`, and its `atexit` teardown then faults with
/// SIGSEGV during the webview process's `exit(0)` (a fault inside proprietary
/// `libnvidia-eglcore` / `libnvidia-gpucomp`, not RecallStack code). It recurs
/// on every clean shutdown.
///
/// Mitigation, only in that exact broken shape: pin libglvnd to Mesa's vendor
/// JSON so `libEGL_nvidia` is never loaded into the process. This is a no-op on
/// a real NVIDIA machine, on a machine with no NVIDIA vendor file, and on the
/// Windows portable build (WebView2, compiled out entirely). Set
/// `RECALLSTACK_NO_EGL_VENDOR_PIN=1`, or any `__EGL_VENDOR_LIBRARY_*` var, to
/// opt out.
/// Pure decision for [`pin_egl_vendor_if_stale_nvidia`]: pin only when NVIDIA has
/// a libglvnd EGL vendor file but no GPU/driver, the user has not opted out or
/// set their own vendor, and a Mesa vendor JSON actually exists to pin to.
#[cfg(target_os = "linux")]
fn egl_vendor_pin_target(
    opt_out: bool,
    explicit_vendor_env: bool,
    nvidia_driver_present: bool,
    nvidia_vendor_json_present: bool,
    mesa_vendor_json: Option<std::path::PathBuf>,
) -> Option<std::path::PathBuf> {
    if opt_out || explicit_vendor_env || nvidia_driver_present || !nvidia_vendor_json_present {
        return None;
    }
    mesa_vendor_json
}

#[cfg(target_os = "linux")]
fn pin_egl_vendor_if_stale_nvidia() {
    use std::path::{Path, PathBuf};

    let opt_out = std::env::var_os("RECALLSTACK_NO_EGL_VENDOR_PIN").is_some();
    let explicit_vendor_env = std::env::var_os("__EGL_VENDOR_LIBRARY_FILENAMES").is_some()
        || std::env::var_os("__EGL_VENDOR_LIBRARY_DIRS").is_some();
    let nvidia_driver_present = Path::new("/proc/driver/nvidia/version").exists()
        || Path::new("/sys/module/nvidia").exists()
        || Path::new("/dev/nvidia0").exists();

    let mut nvidia_vendor_json_present = false;
    let mut mesa_vendor_json: Option<PathBuf> = None;
    for dir in ["/usr/share/glvnd/egl_vendor.d", "/etc/glvnd/egl_vendor.d"] {
        let Ok(entries) = std::fs::read_dir(dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
            if !name.ends_with(".json") {
                continue;
            }
            if name.contains("nvidia") {
                nvidia_vendor_json_present = true;
            } else if name.contains("mesa") && mesa_vendor_json.is_none() {
                mesa_vendor_json = Some(entry.path());
            }
        }
    }

    if let Some(mesa) = egl_vendor_pin_target(
        opt_out,
        explicit_vendor_env,
        nvidia_driver_present,
        nvidia_vendor_json_present,
        mesa_vendor_json,
    ) {
        eprintln!(
            "RecallStack: stale NVIDIA EGL vendor detected with no NVIDIA GPU; \
             pinning libglvnd to {} to avoid a WebKit shutdown crash",
            mesa.display()
        );
        // Safe on edition 2021, and this runs before any thread or the Tauri
        // builder; libglvnd reads the variable lazily on first eglInitialize().
        std::env::set_var("__EGL_VENDOR_LIBRARY_FILENAMES", &mesa);
    }
}

pub fn run() {
    // Always on, independent of the e2e-only tracing subscriber below: logs
    // a Rust panic to today's daily error log beside the executable before
    // running Rust's own default hook. Without this a panic in a portable
    // release build (Windows release builds are GUI-subsystem, see
    // main.rs — no attached console at all) would be completely invisible.
    // See task_20260815_0003.
    error_log::install_panic_hook();

    #[cfg(target_os = "linux")]
    pin_egl_vendor_if_stale_nvidia();

    // e2e-only: without a `tracing` subscriber, tauri-plugin-wdio-webdriver's
    // startup/bind errors (tracing::error! in its embedded server thread) go
    // nowhere — see the tracing-subscriber dependency comment in Cargo.toml
    // and task_20260815_0002. Stdout is what CI actually captures per-step,
    // independent of whether @wdio/tauri-service's own captureBackendLogs
    // log-scraping recognizes the format.
    #[cfg(feature = "e2e")]
    tracing_subscriber::fmt().with_writer(std::io::stdout).init();

    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .register_uri_scheme_protocol("recallstack-asset", |context, request| {
            let response = (|| {
                let relative = asset_request_path(request.uri().path())?;
                let state = context.app_handle().state::<Arc<AppState>>();
                let path = bridge::safe_path(&state, &relative)?;
                if !path.is_file() {
                    return Err("Asset does not exist".to_string());
                }
                let size = std::fs::metadata(&path)
                    .map_err(|error| error.to_string())?
                    .len();
                let range = request
                    .headers()
                    .get("Range")
                    .and_then(|value| value.to_str().ok())
                    .and_then(|value| parse_byte_range(value, size));
                let content_type = asset_content_type(&path);
                let body = read_asset_range(&path, range)?;
                let mut response = tauri::http::Response::builder()
                    .status(if range.is_some() { 206 } else { 200 })
                    .header("Content-Type", content_type)
                    .header("Cache-Control", "no-store")
                    .header("X-Content-Type-Options", "nosniff")
                    .header("Access-Control-Allow-Origin", "*")
                    .header("Accept-Ranges", "bytes");
                if let Some((start, end)) = range {
                    response =
                        response.header("Content-Range", format!("bytes {start}-{end}/{size}"));
                }
                response.body(body).map_err(|error| error.to_string())
            })();
            response.unwrap_or_else(|message| {
                tauri::http::Response::builder()
                    .status(404)
                    .header("Content-Type", "text/plain; charset=utf-8")
                    .header("X-Content-Type-Options", "nosniff")
                    .body(message.into_bytes())
                    .expect("static asset error response")
            })
        });
    #[cfg(feature = "e2e")]
    let builder = builder
        .plugin(tauri_plugin_wdio::init())
        .plugin(tauri_plugin_wdio_webdriver::init());
    builder
        .manage(Arc::new(AppState::default()))
        .setup(|app| {
            let app_data = app.path().app_data_dir()?;
            std::fs::create_dir_all(app_data)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            workspace::workspace_summary,
            workspace::pick_workspace,
            workspace::set_workspace,
            workspace::recent_workspaces,
            workspace::remove_recent_workspace,
            workspace::list_entries,
            workspace::read_note,
            workspace::write_note,
            workspace::create_note,
            workspace::reconcile_workspace,
            workspace::set_note_filter,
            workspace::set_foreground,
            workspace::index_health,
            workspace::rebuild_index,
            workspace::cancel_index,
            workspace::search_notes,
            workspace::search_knowledge,
            workspace::indexed_note_catalog,
            workspace::backlinks,
            workspace::list_saved_searches,
            workspace::save_search,
            workspace::delete_saved_search,
            workspace::task_files,
            workspace::reveal_path,
            workspace::open_workspace_folder,
            bridge::fs_list,
            bridge::fs_list_recursive,
            bridge::fs_referenced_assets,
            bridge::fs_rename,
            bridge::fs_stat,
            bridge::fs_read,
            bridge::fs_read_text,
            bridge::fs_read_text_versioned,
            bridge::fs_write,
            bridge::fs_write_text,
            bridge::fs_write_text_versioned,
            bridge::fs_create_dir,
            bridge::fs_remove,
            bridge::fs_exists,
            bridge::portable_read_text,
            bridge::external_fs_stat,
            bridge::external_fs_entry,
            bridge::external_fs_read_text,
            bridge::external_reveal,
            bridge::external_fs_read,
            bridge::read_clipboard_image,
            bridge::external_fs_write_text,
            bridge::external_fs_create_dir,
            bridge::external_fs_rename,
            bridge::external_fs_list,
            bridge::external_fs_list_recursive,
            bridge::external_fs_remove,
            bridge::external_fs_copy_to_downloads,
            bridge::close_app,
            safety::save_draft,
            safety::load_draft,
            safety::clear_draft,
            backup::backup_workspace,
            backup::cancel_backup,
            backup::verify_backup,
            backup::restore_backup_dry_run,
            health::check_workspace,
            health::git_status
        ])
        .run(tauri::generate_context!())
        .expect("error while running RecallStack");
}

#[cfg(test)]
mod asset_protocol_tests {
    use super::*;

    #[test]
    fn asset_request_paths_decode_spaces_without_normalizing_traversal() {
        assert_eq!(
            asset_request_path("/Data/notes/assets/My%20Image.png").unwrap(),
            "Data/notes/assets/My Image.png"
        );
        assert_eq!(
            asset_request_path("/%2e%2e/secret.txt").unwrap(),
            "../secret.txt"
        );
    }

    #[test]
    fn asset_content_types_are_bounded() {
        assert_eq!(
            asset_content_type(std::path::Path::new("image.svg")),
            "image/svg+xml"
        );
        assert_eq!(
            asset_content_type(std::path::Path::new("payload.html")),
            "application/octet-stream"
        );
    }

    #[test]
    fn byte_ranges_are_bounded_to_the_asset() {
        assert_eq!(parse_byte_range("bytes=2-5", 10), Some((2, 5)));
        assert_eq!(parse_byte_range("bytes=7-", 10), Some((7, 9)));
        assert_eq!(parse_byte_range("bytes=-3", 10), Some((7, 9)));
        assert_eq!(parse_byte_range("bytes=20-30", 10), None);
    }
}

#[cfg(all(test, target_os = "linux"))]
mod egl_vendor_pin_tests {
    use super::egl_vendor_pin_target;
    use std::path::PathBuf;

    fn mesa() -> Option<PathBuf> {
        Some(PathBuf::from("/usr/share/glvnd/egl_vendor.d/50_mesa.json"))
    }

    #[test]
    fn pins_to_mesa_only_in_the_stale_nvidia_shape() {
        // NVIDIA vendor file present, no driver, not opted out, Mesa available.
        assert_eq!(
            egl_vendor_pin_target(false, false, false, true, mesa()),
            mesa()
        );
    }

    #[test]
    fn leaves_a_real_nvidia_machine_alone() {
        assert_eq!(
            egl_vendor_pin_target(false, false, true, true, mesa()),
            None
        );
    }

    #[test]
    fn no_op_without_a_stale_nvidia_vendor_file() {
        assert_eq!(
            egl_vendor_pin_target(false, false, false, false, mesa()),
            None
        );
    }

    #[test]
    fn respects_opt_out_and_explicit_vendor_env() {
        assert_eq!(
            egl_vendor_pin_target(true, false, false, true, mesa()),
            None
        );
        assert_eq!(
            egl_vendor_pin_target(false, true, false, true, mesa()),
            None
        );
    }

    #[test]
    fn does_not_pin_when_no_mesa_vendor_file_exists() {
        assert_eq!(
            egl_vendor_pin_target(false, false, false, true, None),
            None
        );
    }
}
