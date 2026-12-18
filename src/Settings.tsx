import { StrictMode, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { Effect, EffectState } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Settings, Palette, Monitor, Layers, Info } from "lucide-react";
import { WindowControls } from "./components/WindowControls";
import {
  useSettings,
  GeneralTab,
  AppearanceTab,
  DockTab,
  OverlaysTab,
  AboutTab,
} from "./settings/index";
import type { SettingsTab } from "./settings/index";
import { initTheme } from "./theme";
import { useT } from "./i18n";
import "./Settings.css";

const appWindow = getCurrentWebviewWindow();

const TABS: { id: SettingsTab; labelKey: string; icon: typeof Settings }[] = [
  { id: "general", labelKey: "tabs.general", icon: Settings },
  { id: "appearance", labelKey: "tabs.appearance", icon: Palette },
  { id: "dock", labelKey: "tabs.dock", icon: Monitor },
  { id: "overlays", labelKey: "tabs.overlays", icon: Layers },
  { id: "about", labelKey: "tabs.about", icon: Info },
];

function SettingsApp() {
  const t = useT();
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const settings = useSettings();

  useEffect(() => {
    return initTheme();
  }, []);

  useEffect(() => {
    const unlisten = listen<string>("settings-navigate", () => {});
    return () => {
      unlisten.then((fn) => fn());
    };
  }, []);

  useEffect(() => {
    const preventContext = (e: MouseEvent) => e.preventDefault();
    document.addEventListener("contextmenu", preventContext as any);

    appWindow.setEffects({ effects: [Effect.Acrylic], state: EffectState.Active, color: [10, 10, 15, 20] }).catch(() => {})
      .finally(() => {
      requestAnimationFrame(() => requestAnimationFrame(() => invoke("on_demand_window_ready").catch(() => {})));
    });

    return () => {
      document.removeEventListener("contextmenu", preventContext as any);
    };
  }, []);

  useEffect(() => {
    invoke("resize_settings_window", {
      width: 620 * settings.scale,
      height: 480 * settings.scale,
    }).catch(console.error);
  }, [settings.scale]);

  return (
    <div className="settings-container" style={{ zoom: settings.scale }}>
      <div className="title-bar" data-tauri-drag-region>
        <span className="title-text" data-tauri-drag-region>
          {t("settings.title")}
        </span>
        <WindowControls />
      </div>

      <div className="settings-body">
        <div className="settings-sidebar">
          {TABS.map(({ id, labelKey, icon: Icon }) => (
            <button
              key={id}
              className={`sidebar-tab ${activeTab === id ? "active" : ""}`}
              onClick={() => setActiveTab(id)}
            >
              <div className="sidebar-tab-icon">
                <Icon size={14} strokeWidth={1.5} />
              </div>
              <span>{t(labelKey)}</span>
            </button>
          ))}
        </div>

        <div className="settings-content">
          {activeTab === "general" && (
            <GeneralTab
              autostart={settings.autostart}
              toggleAutostart={settings.toggleAutostart}
              timeFormat24h={settings.timeFormat24h}
              toggleTimeFormat24h={settings.toggleTimeFormat24h}
              legacyMode={settings.legacyMode}
              toggleLegacyMode={settings.toggleLegacyMode}
              ramSaver={settings.ramSaver}
              toggleRamSaver={settings.toggleRamSaver}
              ramUltra={settings.ramUltra}
              toggleRamUltra={settings.toggleRamUltra}
              lowBatteryThreshold={settings.lowBatteryThreshold}
              hasBattery={settings.hasBattery}
              handleThresholdChange={settings.handleThresholdChange}
              restartKairo={settings.restartKairo}
              quitKairo={settings.quitKairo}
            />
          )}
          {activeTab === "appearance" && (
            <AppearanceTab
              themeMode={settings.themeMode}
              handleThemeModeChange={settings.handleThemeModeChange}
              themeColor={settings.themeColor}
              handleThemeColorChange={settings.handleThemeColorChange}
              themeOpacity={settings.themeOpacity}
              handleOpacityChange={settings.handleOpacityChange}
              themeSaturation={settings.themeSaturation}
              handleSaturationChange={settings.handleSaturationChange}
              themeBrightness={settings.themeBrightness}
              handleBrightnessChange={settings.handleBrightnessChange}
              themeStyle={settings.themeStyle}
              handleThemeStyleChange={settings.handleThemeStyleChange}
              themeAccent={settings.themeAccent}
              handleAccentChange={settings.handleAccentChange}
              themeAccentColor={settings.themeAccentColor}
              handleAccentColorChange={settings.handleAccentColorChange}
              applyThemePreset={settings.applyThemePreset}
              legacyMode={settings.legacyMode}
              cornersEnabled={settings.cornersEnabled}
              toggleCorners={settings.toggleCorners}
              scale={settings.scale}
              handleScaleChange={settings.handleScaleChange}
            />
          )}
          {activeTab === "dock" && (
            <DockTab
              dockEnabled={settings.dockEnabled}
              toggleDock={settings.toggleDock}
              dockMode={settings.dockMode}
              setDockModeValue={settings.setDockModeValue}
              dockPreviewEnabled={settings.dockPreviewEnabled}
              toggleDockPreview={settings.toggleDockPreview}
              dockAttentionEnabled={settings.dockAttentionEnabled}
              toggleDockAttention={settings.toggleDockAttention}
              dockSearchEnabled={settings.dockSearchEnabled}
              toggleDockSearch={settings.toggleDockSearch}
              dockSearchProvider={settings.dockSearchProvider}
              handleDockSearchProviderChange={settings.handleDockSearchProviderChange}
              dockSearchShortcut={settings.dockSearchShortcut}
              handleDockSearchShortcutChange={settings.handleDockSearchShortcutChange}
              dockCalendarEnabled={settings.dockCalendarEnabled}
              toggleDockCalendar={settings.toggleDockCalendar}
              legacyMode={settings.legacyMode}
              dockTray={settings.dockTray}
              toggleDockTray={settings.toggleDockTray}
              dockTaskView={settings.dockTaskView}
              toggleDockTaskView={settings.toggleDockTaskView}
              dockShowDesktop={settings.dockShowDesktop}
              toggleDockShowDesktop={settings.toggleDockShowDesktop}
              dockRecycle={settings.dockRecycle}
              toggleDockRecycle={settings.toggleDockRecycle}
              dockDrives={settings.dockDrives}
              toggleDockDrive={settings.toggleDockDrive}
              hiddenDockApps={settings.hiddenDockApps}
              restoreHiddenDockApp={settings.restoreHiddenDockApp}
              dockIconOnly={settings.dockIconOnly}
              toggleDockIconOnly={settings.toggleDockIconOnly}
              dockAdaptive={settings.dockAdaptive}
              toggleDockAdaptive={settings.toggleDockAdaptive}
              autoPopupInterval={settings.autoPopupInterval}
              setAutoPopupIntervalValue={settings.setAutoPopupIntervalValue}
              startIcon={settings.startIcon}
              handleStartIconChange={settings.handleStartIconChange}
              dockWinNumberEnabled={settings.dockWinNumberEnabled}
              toggleDockWinNumber={settings.toggleDockWinNumber}
              dockMixedReorder={settings.dockMixedReorder}
              toggleDockMixedReorder={settings.toggleDockMixedReorder}
              monitors={settings.monitors}
              dockMonitorMode={settings.dockMonitorMode}
              setDockMonitorModeValue={settings.setDockMonitorModeValue}
              dockMonitorId={settings.dockMonitorId}
              setDockMonitorIdValue={settings.setDockMonitorIdValue}
              dockModeByMonitor={settings.dockModeByMonitor}
              setDockModeForMonitor={settings.setDockModeForMonitor}
              replaceDockModes={settings.replaceDockModesByMonitor}
              dockWidgetsEnabled={settings.dockWidgetsEnabled}
              toggleDockWidgets={settings.toggleDockWidgets}
              dockWidgets={settings.dockWidgets}
              toggleDockWidget={settings.toggleDockWidget}
            />
          )}
          {activeTab === "overlays" && (
            <OverlaysTab
              volumeOverlayEnabled={settings.volumeOverlayEnabled}
              toggleVolumeOverlay={settings.toggleVolumeOverlay}
              volumeEdgeEnabled={settings.volumeEdgeEnabled}
              toggleVolumeEdge={settings.toggleVolumeEdge}
              brightnessOverlayEnabled={settings.brightnessOverlayEnabled}
              toggleBrightnessOverlay={settings.toggleBrightnessOverlay}
              brightnessEdgeEnabled={settings.brightnessEdgeEnabled}
              toggleBrightnessEdge={settings.toggleBrightnessEdge}
            />
          )}
          {activeTab === "about" && (
            <AboutTab
              appVersion={settings.appVersion}
              exportStatus={settings.exportStatus}
              importStatus={settings.importStatus}
              handleExportSettings={settings.handleExportSettings}
              handleImportSettings={settings.handleImportSettings}
              resetStatus={settings.resetStatus}
              handleResetSettings={settings.handleResetSettings}
              uninstallStatus={settings.uninstallStatus}
              uninstallError={settings.uninstallError}
              handleUninstallKairo={settings.handleUninstallKairo}
            />
          )}
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <SettingsApp />
  </StrictMode>
);
