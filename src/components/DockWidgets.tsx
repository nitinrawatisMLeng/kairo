import { useState, useEffect, memo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { setVisibleInterval } from '../hooks/visibleInterval';
import './DockWidgets.css';

export type DockWidgetId = 'battery' | 'volume' | 'brightness' | 'clock' | 'quick-toggles' | 'system-stats' | 'media';

export const ALL_DOCK_WIDGETS: DockWidgetId[] = ['battery', 'volume', 'brightness', 'clock', 'quick-toggles', 'system-stats', 'media'];
export const DEFAULT_DOCK_WIDGETS: DockWidgetId[] = ['battery', 'volume', 'clock', 'quick-toggles'];

export function parseDockWidgets(val: string | null): DockWidgetId[] {
  if (!val) return DEFAULT_DOCK_WIDGETS;
  try {
    const parsed = JSON.parse(val);
    if (!Array.isArray(parsed)) return DEFAULT_DOCK_WIDGETS;
    return parsed.filter((id): id is DockWidgetId => ALL_DOCK_WIDGETS.includes(id as DockWidgetId));
  } catch {
    return DEFAULT_DOCK_WIDGETS;
  }
}

// ── Battery Widget ──────────────────────────────────────────────────────────

const BatteryDockWidget = memo(function BatteryDockWidget() {
  const [level, setLevel] = useState(100);
  const [charging, setCharging] = useState(false);
  const [hasBattery, setHasBattery] = useState(true);

  useEffect(() => {
    invoke<boolean>('has_battery').then(present => {
      setHasBattery(present);
    }).catch(() => {});

    let cleanup: (() => void) | undefined;
    (async () => {
      try {
        const battery = await (navigator as any).getBattery();
        const update = () => {
          setLevel(Math.round(battery.level * 100));
          setCharging(battery.charging);
        };
        update();
        battery.addEventListener('levelchange', update);
        battery.addEventListener('chargingchange', update);
        cleanup = () => {
          battery.removeEventListener('levelchange', update);
          battery.removeEventListener('chargingchange', update);
        };
      } catch {}
    })();
    return () => cleanup?.();
  }, []);

  if (!hasBattery) return null;

  const color = charging ? '#34c759' : level <= 20 ? '#ff453a' : level <= 50 ? '#ff9f0a' : 'rgba(255,255,255,0.85)';
  const fillColor = charging ? '#34c759' : level <= 20 ? '#ff453a' : level <= 50 ? '#ff9f0a' : '#30d158';

  return (
    <div className="dock-widget dock-widget-battery" title={`Battery: ${level}%${charging ? ' (Charging)' : ''}`}>
      <div className="dock-widget-battery-visual">
        <svg width="22" height="12" viewBox="0 0 22 12" fill="none">
          <rect x="0.5" y="0.5" width="18" height="11" rx="2.5" stroke="currentColor" strokeWidth="1" opacity="0.5" />
          <rect x="19" y="3.5" width="2.5" height="5" rx="1" fill="currentColor" opacity="0.3" />
          <rect x="2" y="2" width={Math.max(1, (level / 100) * 15)} height="8" rx="1.5" fill={fillColor} />
        </svg>
        {charging && (
          <svg className="dock-widget-bolt" width="8" height="11" viewBox="0 0 8 11" fill="none">
            <path d="M4.8 0L0 6.5h3L2 11l5.5-6.5H4.2L4.8 0z" fill="#ffd60a" />
          </svg>
        )}
      </div>
      <span className="dock-widget-battery-level" style={{ color }}>{level}</span>
    </div>
  );
});

// ── Volume Widget ───────────────────────────────────────────────────────────

const VolumeDockWidget = memo(function VolumeDockWidget() {
  const [volume, setVolume] = useState(0);
  const [muted, setMuted] = useState(false);
  const [deviceName, setDeviceName] = useState('Speakers');

  useEffect(() => {
    invoke<{ volume: number; is_muted: boolean }>('get_volume_state')
      .then(state => { setVolume(state.volume); setMuted(state.is_muted); })
      .catch(() => {});

    invoke<{ name: string; is_default: boolean }[]>('get_audio_devices')
      .then(devices => {
        const def = devices.find(d => d.is_default);
        if (def) {
          let name = def.name;
          const paren = name.indexOf('(');
          if (paren > 0) name = name.substring(0, paren).trim();
          if (name.length > 14) name = name.substring(0, 12) + '…';
          setDeviceName(name);
        }
      })
      .catch(() => {});

    const unlisten = listen<{ volume: number; is_muted: boolean }>('volume-change', event => {
      setVolume(event.payload.volume);
      setMuted(event.payload.is_muted);
    });
    return () => { unlisten.then(fn => fn()); };
  }, []);

  const displayVol = muted ? 0 : Math.round(volume * 100);

  const handleWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    const change = e.deltaY < 0 ? 0.02 : -0.02;
    const newVol = Math.max(0, Math.min(1, Math.round((volume + change) * 100) / 100));
    invoke('set_volume', { volume: newVol }).catch(() => {});
  };

  return (
    <div className="dock-widget dock-widget-volume" title={`${deviceName}: ${displayVol}%`} onWheel={handleWheel}>
      <div className="dock-widget-volume-top">
        <div className="dock-widget-icon">
          {muted || displayVol === 0 ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              {displayVol > 50 && <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />}
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            </svg>
          )}
        </div>
        <span className="dock-widget-volume-name">{deviceName}</span>
        <span className="dock-widget-volume-pct">{displayVol}%</span>
      </div>
      <div className="dock-widget-slider-track">
        <div className="dock-widget-slider-fill" style={{ width: `${displayVol}%` }} />
      </div>
    </div>
  );
});

// ── Brightness Widget ───────────────────────────────────────────────────────

const BrightnessDockWidget = memo(function BrightnessDockWidget() {
  const [brightness, setBrightness] = useState(50);

  useEffect(() => {
    invoke<number>('get_brightness').then(setBrightness).catch(() => {});
    const interval = setVisibleInterval(() => {
      invoke<number>('get_brightness').then(setBrightness).catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    const change = e.deltaY < 0 ? 2 : -2;
    const newVal = Math.max(0, Math.min(100, brightness + change));
    setBrightness(newVal);
    invoke('set_brightness', { brightness: newVal }).catch(() => {});
  };

  return (
    <div className="dock-widget dock-widget-brightness" title={`Brightness: ${brightness}%`} onWheel={handleWheel}>
      <div className="dock-widget-brightness-top">
        <svg className="dock-widget-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="12" r="5" />
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
        <span className="dock-widget-brightness-pct">{brightness}%</span>
      </div>
      <div className="dock-widget-slider-track">
        <div className="dock-widget-slider-fill dock-widget-slider-fill-warm" style={{ width: `${brightness}%` }} />
      </div>
    </div>
  );
});

// ── Clock Widget ────────────────────────────────────────────────────────────

const ClockDockWidget = memo(function ClockDockWidget() {
  const [time, setTime] = useState('');
  const [date, setDate] = useState('');
  const is24h = localStorage.getItem('kairo-time-format-24h') === 'true';

  useEffect(() => {
    const update = () => {
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes().toString().padStart(2, '0');
      if (is24h) {
        setTime(`${hours.toString().padStart(2, '0')}:${minutes}`);
      } else {
        const h12 = hours % 12 || 12;
        const ampm = hours < 12 ? 'AM' : 'PM';
        setTime(`${h12}:${minutes} ${ampm}`);
      }
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      setDate(`${days[now.getDay()]} ${months[now.getMonth()]} ${now.getDate()}`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [is24h]);

  return (
    <div className="dock-widget dock-widget-clock" title={date}
         onClick={() => invoke('open_calendar_window').catch(() => {})}>
      <span className="dock-widget-clock-time">{time}</span>
      <span className="dock-widget-clock-date">{date}</span>
    </div>
  );
});

// ── Quick Toggles Widget ────────────────────────────────────────────────────

interface WifiStatus {
  enabled: boolean;
  connected: boolean;
  name?: string | null;
}

const QuickTogglesDockWidget = memo(function QuickTogglesDockWidget() {
  const [wifiOn, setWifiOn] = useState(false);
  const [wifiConnected, setWifiConnected] = useState(false);
  const [wifiName, setWifiName] = useState<string | null>(null);
  const [btOn, setBtOn] = useState(false);

  useEffect(() => {
    invoke<WifiStatus>('get_wifi_status').then(status => {
      setWifiOn(status.enabled);
      setWifiConnected(status.connected);
      setWifiName(status.name ?? null);
    }).catch(() => {});

    invoke<boolean>('get_bluetooth_state').then(setBtOn).catch(() => {});

    const interval = setVisibleInterval(() => {
      invoke<WifiStatus>('get_wifi_status').then(status => {
        setWifiOn(status.enabled);
        setWifiConnected(status.connected);
        setWifiName(status.name ?? null);
      }).catch(() => {});
      invoke<boolean>('get_bluetooth_state').then(setBtOn).catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const toggleWifi = (e: React.MouseEvent) => {
    e.stopPropagation();
    invoke('set_wifi_state', { enabled: !wifiOn }).catch(() => {});
    setWifiOn(!wifiOn);
  };

  const toggleBt = (e: React.MouseEvent) => {
    e.stopPropagation();
    invoke('set_bluetooth_state', { enabled: !btOn }).catch(() => {});
    setBtOn(!btOn);
  };

  return (
    <div className="dock-widget dock-widget-toggles"
         title={`WiFi: ${wifiConnected ? wifiName ?? 'Connected' : wifiOn ? 'On' : 'Off'} · Bluetooth: ${btOn ? 'On' : 'Off'}`}>
      <button
        className={`dock-widget-toggle-btn ${wifiOn ? 'active' : ''}`}
        onClick={toggleWifi}
        aria-label="Toggle WiFi"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.55a11 11 0 0 1 14.08 0" />
          <path d="M1.42 9a16 16 0 0 1 21.16 0" />
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
          <circle cx="12" cy="20" r="1" fill="currentColor" stroke="none" />
        </svg>
      </button>
      <div className="dock-widget-toggle-sep" />
      <button
        className={`dock-widget-toggle-btn ${btOn ? 'active' : ''}`}
        onClick={toggleBt}
        aria-label="Toggle Bluetooth"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6.5 6.5 17.5 17.5 12 23 12 1 17.5 6.5 6.5 17.5" />
        </svg>
      </button>
    </div>
  );
});

// ── System Stats Widget ─────────────────────────────────────────────────────

interface SystemMetrics {
  cpu: number;
  ram: number;
  ram_used_gb: number;
  ram_total_gb: number;
  disk_free_gb: number;
  net_up: number;
  net_down: number;
}

const SystemStatsDockWidget = memo(function SystemStatsDockWidget() {
  const [cpu, setCpu] = useState(0);
  const [ram, setRam] = useState(0);

  useEffect(() => {
    const fetch = () => {
      invoke<SystemMetrics>('get_system_metrics').then(m => {
        setCpu(Math.round(m.cpu));
        setRam(Math.round(m.ram));
      }).catch(() => {});
    };
    fetch();
    const interval = setVisibleInterval(fetch, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="dock-widget dock-widget-system" title={`CPU: ${cpu}% · RAM: ${ram}%`}>
      <div className="dock-widget-gauge">
        <svg width="28" height="28" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
          <circle cx="18" cy="18" r="14" fill="none" stroke="#007aff" strokeWidth="3"
                  strokeDasharray={`${(cpu / 100) * 88} 88`}
                  strokeLinecap="round"
                  transform="rotate(-90 18 18)" />
        </svg>
        <div className="dock-widget-gauge-inner">
          <span className="dock-widget-gauge-value">{cpu}</span>
        </div>
        <span className="dock-widget-gauge-label">CPU</span>
      </div>
      <div className="dock-widget-gauge">
        <svg width="28" height="28" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
          <circle cx="18" cy="18" r="14" fill="none" stroke="#ff9f0a" strokeWidth="3"
                  strokeDasharray={`${(ram / 100) * 88} 88`}
                  strokeLinecap="round"
                  transform="rotate(-90 18 18)" />
        </svg>
        <div className="dock-widget-gauge-inner">
          <span className="dock-widget-gauge-value">{ram}</span>
        </div>
        <span className="dock-widget-gauge-label">RAM</span>
      </div>
    </div>
  );
});

// ── Media Widget ────────────────────────────────────────────────────────────

interface MediaInfo {
  title: string;
  artist: string;
  is_playing: boolean;
  has_media: boolean;
}

const MediaDockWidget = memo(function MediaDockWidget() {
  const [media, setMedia] = useState<MediaInfo | null>(null);

  useEffect(() => {
    const fetch = () => {
      invoke<MediaInfo | null>('get_media_info').then(m => {
        if (m?.has_media) setMedia(m);
        else setMedia(null);
      }).catch(() => {});
    };
    fetch();
    const interval = setVisibleInterval(fetch, 3000);
    return () => clearInterval(interval);
  }, []);

  if (!media) return null;

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    invoke('media_play_pause').catch(() => {});
    setMedia(prev => prev ? { ...prev, is_playing: !prev.is_playing } : null);
  };

  const next = (e: React.MouseEvent) => {
    e.stopPropagation();
    invoke('media_next').catch(() => {});
  };

  const prev = (e: React.MouseEvent) => {
    e.stopPropagation();
    invoke('media_previous').catch(() => {});
  };

  return (
    <div className="dock-widget dock-widget-media" title={`${media.title}${media.artist ? ` — ${media.artist}` : ''}`}>
      <div className="dock-widget-media-info">
        <span className="dock-widget-media-title">{media.title}</span>
        {media.artist && <span className="dock-widget-media-artist">{media.artist}</span>}
      </div>
      <div className="dock-widget-media-controls">
        <button onClick={prev} aria-label="Previous">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 20L9 12l10-8v16zM7 19V5H5v14h2z" />
          </svg>
        </button>
        <button onClick={togglePlay} aria-label={media.is_playing ? 'Pause' : 'Play'} className="dock-widget-media-play">
          {media.is_playing ? (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
        <button onClick={next} aria-label="Next">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
            <path d="M5 4l10 8-10 8V4zm12-1v18h2V3h-2z" />
          </svg>
        </button>
      </div>
    </div>
  );
});

// ── Widget Registry ─────────────────────────────────────────────────────────

export const WIDGET_COMPONENTS: Record<DockWidgetId, React.ComponentType> = {
  'battery': BatteryDockWidget,
  'volume': VolumeDockWidget,
  'brightness': BrightnessDockWidget,
  'clock': ClockDockWidget,
  'quick-toggles': QuickTogglesDockWidget,
  'system-stats': SystemStatsDockWidget,
  'media': MediaDockWidget,
};

export const WIDGET_LABELS: Record<DockWidgetId, string> = {
  'battery': 'Battery',
  'volume': 'Volume',
  'brightness': 'Brightness',
  'clock': 'Clock',
  'quick-toggles': 'Quick Toggles',
  'system-stats': 'System Stats',
  'media': 'Now Playing',
};
