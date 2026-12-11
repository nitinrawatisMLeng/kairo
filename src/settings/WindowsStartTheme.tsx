import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Monitor } from "lucide-react";
import { SettingRow } from "./SettingRow";
import { useT } from "../i18n";

const KEY = "kairo-sync-windows-theme";

export function WindowsStartTheme({ themeMode }: { themeMode: string }) {
  const t = useT();
  const [on, setOn] = useState(() => localStorage.getItem(KEY) === "true");
  const [error, setError] = useState("");
  const first = useRef(true);

  const isLight = themeMode === "light" || (themeMode === "custom" && (() => {
    const b = parseFloat(localStorage.getItem("kairo-theme-brightness") || "0.15");
    return b > 0.55;
  })());

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (on) invoke("sync_windows_theme", { light: isLight }).catch(() => {});
  }, [themeMode, isLight]);

  const toggle = async () => {
    const next = !on;
    setError("");
    try {
      if (next) await invoke("sync_windows_theme", { light: isLight });
      else await invoke("restore_windows_theme");
    } catch (e) {
      setError(String(e));
      return;
    }
    setOn(next);
    localStorage.setItem(KEY, String(next));
    invoke("save_setting", { key: KEY, value: String(next) }).catch(() => {});
  };

  return (
    <SettingRow icon={Monitor} label={t("appearance.syncWindowsTheme")} desc={error || t("appearance.syncWindowsTheme.desc")}>
      <label className="toggle-switch">
        <input type="checkbox" checked={on} onChange={toggle} />
        <span className="slider"></span>
      </label>
    </SettingRow>
  );
}
