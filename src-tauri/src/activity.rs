use std::collections::HashSet;
use std::sync::atomic::{AtomicU32, Ordering};
use tauri::{AppHandle, Emitter};

static LAST_CLIP_SEQ: AtomicU32 = AtomicU32::new(0);

#[derive(serde::Serialize, Clone)]
pub struct ActivityEvent {
    pub kind: String,
    pub label: String,
}

const TOOLS: &[(&str, &str, &str)] = &[
    ("7z.exe", "archive", "Archiving"),
    ("7zG.exe", "archive", "Archiving"),
    ("7zFM.exe", "archive", "File Manager"),
    ("WinRAR.exe", "archive", "Archiving"),
    ("rar.exe", "archive", "Compressing"),
    ("ffmpeg.exe", "convert", "Converting media"),
    ("ffprobe.exe", "convert", "Analyzing media"),
    ("HandBrakeCLI.exe", "convert", "Encoding video"),
    ("HandBrake.exe", "convert", "Encoding video"),
    ("yt-dlp.exe", "download", "Downloading video"),
    ("youtube-dl.exe", "download", "Downloading video"),
    ("aria2c.exe", "download", "Downloading"),
    ("npm.cmd", "build", "npm install"),
    ("cargo.exe", "build", "Building project"),
    ("msbuild.exe", "build", "Building project"),
    ("cl.exe", "build", "Compiling"),
    ("rustc.exe", "build", "Compiling Rust"),
    ("node.exe", "build", "Running Node.js"),
    ("python.exe", "build", "Running Python"),
    ("robocopy.exe", "copy", "Copying files"),
    ("xcopy.exe", "copy", "Copying files"),
];

pub fn start(app: AppHandle) {
    let seq = unsafe { windows::Win32::System::DataExchange::GetClipboardSequenceNumber() };
    LAST_CLIP_SEQ.store(seq, Ordering::Relaxed);

    std::thread::spawn(move || {
        let mut known_procs: HashSet<String> = HashSet::new();
        let mut tick: u32 = 0;

        loop {
            std::thread::sleep(std::time::Duration::from_millis(500));

            // Clipboard change detection
            let seq =
                unsafe { windows::Win32::System::DataExchange::GetClipboardSequenceNumber() };
            let prev = LAST_CLIP_SEQ.swap(seq, Ordering::Relaxed);
            if seq != prev && prev != 0 {
                let _ = app.emit(
                    "system-activity",
                    ActivityEvent {
                        kind: "clipboard".into(),
                        label: "Copied to clipboard".into(),
                    },
                );
            }

            // Process scanning every ~5 seconds
            tick += 1;
            if tick % 10 == 0 {
                let current = scan_tools();
                for (key, label) in &current {
                    if !known_procs.contains(key) {
                        let _ = app.emit(
                            "system-activity",
                            ActivityEvent {
                                kind: "process".into(),
                                label: label.clone(),
                            },
                        );
                    }
                }
                let current_keys: HashSet<String> = current.into_iter().map(|(k, _)| k).collect();
                known_procs = current_keys;
            }
        }
    });
}

fn scan_tools() -> Vec<(String, String)> {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Diagnostics::ToolHelp::*;

    let mut results = Vec::new();
    unsafe {
        let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else {
            return results;
        };
        let mut entry = PROCESSENTRY32W::default();
        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;

        if Process32FirstW(snap, &mut entry).is_err() {
            let _ = CloseHandle(snap);
            return results;
        }

        let mut seen = HashSet::new();
        loop {
            let len = entry
                .szExeFile
                .iter()
                .position(|&c| c == 0)
                .unwrap_or(entry.szExeFile.len());
            let name = String::from_utf16_lossy(&entry.szExeFile[..len]);

            for &(proc_name, _kind, label) in TOOLS {
                if name.eq_ignore_ascii_case(proc_name) && seen.insert(name.to_lowercase()) {
                    results.push((name.to_lowercase(), label.to_string()));
                }
            }

            if Process32NextW(snap, &mut entry).is_err() {
                break;
            }
        }
        let _ = CloseHandle(snap);
    }
    results
}
