use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};
use windows::core::PCWSTR;
use windows::Win32::System::Registry::{
    RegCloseKey, RegCreateKeyExW, RegOpenKeyExW, RegQueryValueExW, RegSetValueExW, HKEY,
    HKEY_CURRENT_USER, KEY_READ, KEY_SET_VALUE, REG_DWORD, REG_OPTION_NON_VOLATILE,
};
use windows::Win32::UI::WindowsAndMessaging::{
    SendMessageTimeoutW, HWND_BROADCAST, SMTO_ABORTIFHUNG, WM_SETTINGCHANGE,
};

const PERSONALIZE: &str =
    r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize";

const VALUES: &[&str] = &[
    "SystemUsesLightTheme",
    "AppsUseLightTheme",
];

#[derive(Serialize, Deserialize, Clone)]
#[serde(tag = "type", content = "value")]
enum Saved {
    Dword(u32),
    Missing,
}

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

fn backup_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|d| d.join("windows-theme-backup.json"))
}

fn read_dword(key: &str, name: &str) -> Saved {
    unsafe {
        let key_w = wide(key);
        let name_w = wide(name);
        let mut hkey = HKEY::default();
        if RegOpenKeyExW(
            HKEY_CURRENT_USER,
            PCWSTR(key_w.as_ptr()),
            Some(0),
            KEY_READ,
            &mut hkey,
        )
        .is_err()
        {
            return Saved::Missing;
        }
        let mut buf = [0u8; 4];
        let mut size = 4u32;
        let mut kind = REG_DWORD;
        let ok = RegQueryValueExW(
            hkey,
            PCWSTR(name_w.as_ptr()),
            None,
            Some(&mut kind),
            Some(buf.as_mut_ptr()),
            Some(&mut size),
        )
        .is_ok();
        let _ = RegCloseKey(hkey);
        if ok {
            Saved::Dword(u32::from_le_bytes(buf))
        } else {
            Saved::Missing
        }
    }
}

fn write_dword(key: &str, name: &str, value: u32) -> bool {
    unsafe {
        let key_w = wide(key);
        let name_w = wide(name);
        let mut hkey = HKEY::default();
        if RegCreateKeyExW(
            HKEY_CURRENT_USER,
            PCWSTR(key_w.as_ptr()),
            Some(0),
            PCWSTR::null(),
            REG_OPTION_NON_VOLATILE,
            KEY_SET_VALUE,
            None,
            &mut hkey,
            None,
        )
        .is_err()
        {
            return false;
        }
        let ok = RegSetValueExW(
            hkey,
            PCWSTR(name_w.as_ptr()),
            Some(0),
            REG_DWORD,
            Some(&value.to_le_bytes()),
        )
        .is_ok();
        let _ = RegCloseKey(hkey);
        ok
    }
}

fn broadcast() {
    let setting = wide("ImmersiveColorSet");
    unsafe {
        let mut result = 0usize;
        let _ = SendMessageTimeoutW(
            HWND_BROADCAST,
            WM_SETTINGCHANGE,
            windows::Win32::Foundation::WPARAM(0),
            windows::Win32::Foundation::LPARAM(setting.as_ptr() as isize),
            SMTO_ABORTIFHUNG,
            200,
            Some(&mut result),
        );
    }
}

pub fn has_backup(app: &AppHandle) -> bool {
    backup_path(app).is_some_and(|p| p.is_file())
}

/// Set the Windows Start menu / taskbar dark or light mode.
/// `light` = true → light mode, false → dark mode.
pub fn sync(app: &AppHandle, light: bool) -> Result<(), String> {
    let path = backup_path(app).ok_or("No settings folder")?;
    if !path.is_file() {
        let saved: BTreeMap<String, Saved> = VALUES
            .iter()
            .map(|name| (name.to_string(), read_dword(PERSONALIZE, name)))
            .collect();
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let json = serde_json::to_string_pretty(&saved).map_err(|e| e.to_string())?;
        std::fs::write(&path, json).map_err(|e| e.to_string())?;
    }

    let val = if light { 1u32 } else { 0u32 };
    for name in VALUES {
        write_dword(PERSONALIZE, name, val);
    }
    broadcast();
    Ok(())
}

pub fn restore(app: &AppHandle) -> Result<(), String> {
    let path = backup_path(app).ok_or("No settings folder")?;
    let text = std::fs::read_to_string(&path)
        .map_err(|_| "There is no saved Windows theme to restore".to_string())?;
    let saved: BTreeMap<String, Saved> =
        serde_json::from_str(&text).map_err(|e| e.to_string())?;
    for name in VALUES {
        if let Some(Saved::Dword(v)) = saved.get(*name) {
            write_dword(PERSONALIZE, name, *v);
        }
    }
    let _ = std::fs::remove_file(&path);
    broadcast();
    Ok(())
}

/// Returns true if Windows is currently in light mode (Start menu / taskbar).
pub fn is_light() -> bool {
    matches!(read_dword(PERSONALIZE, "SystemUsesLightTheme"), Saved::Dword(1))
}
