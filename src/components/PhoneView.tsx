import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { ChevronLeft, Copy, Check, Pencil } from "lucide-react";
import { useT } from "../i18n";
import { setVisibleInterval } from "../hooks/visibleInterval";

interface PhoneStatus {
  connected: boolean;
  clientName: string | null;
  localIp: string;
  wsPort: number;
  httpPort: number;
  httpsPort: number;
  wssPort: number;
  pin: string;
}

interface Props {
  onBack: () => void;
}

export function PhoneView({ onBack }: Props) {
  const t = useT();
  const [status, setStatus] = useState<PhoneStatus | null>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editPin, setEditPin] = useState("");
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const refresh = useCallback(() => {
    invoke<PhoneStatus>("get_phone_status").then(setStatus).catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
    const timer = setVisibleInterval(refresh, 8000);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    const unConnected = listen("phone-connected", () => refresh());
    const unDisconnected = listen("phone-disconnected", () => refresh());
    return () => { unConnected.then(f => f()); unDisconnected.then(f => f()); };
  }, [refresh]);

  const url = status ? `https://${status.localIp}:${status.httpsPort}/connect` : "";

  const copyUrl = useCallback(async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }, [url]);

  const disconnect = useCallback(() => {
    invoke("phone_disconnect").then(refresh).catch(() => {});
  }, [refresh]);

  const startEditing = useCallback(() => {
    setEditPin(status?.pin ?? "");
    setEditing(true);
    setTimeout(() => inputRefs.current[0]?.focus(), 50);
  }, [status?.pin]);

  const savePin = useCallback(() => {
    if (editPin.length < 4 || !/^\d+$/.test(editPin)) return;
    invoke("set_phone_pin", { pin: editPin }).then(() => {
      setEditing(false);
      refresh();
    }).catch(() => {});
  }, [editPin, refresh]);

  const handleDigitChange = useCallback((idx: number, val: string) => {
    if (val && !/^\d$/.test(val)) return;
    setEditPin(prev => {
      const digits = prev.split("");
      digits[idx] = val;
      return digits.join("");
    });
    if (val && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  }, []);

  const handleDigitKey = useCallback((idx: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !editPin[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === "Enter") {
      savePin();
    } else if (e.key === "Escape") {
      setEditing(false);
    }
  }, [editPin, savePin]);

  return (
    <div className="cv-root">
      <div className="cv-header">
        <button className="cv-back" onClick={onBack}>
          <ChevronLeft size={16} />
        </button>
        <span className="cv-title">{t("phone.title")}</span>
      </div>

      <div className="cv-list">
        {status?.connected ? (
          <>
            <div className="cv-section">{t("phone.connected")}</div>
            <div className="cv-row connected">
              <span className="cv-name">{status.clientName ?? t("phone.title")}</span>
              <button className="cv-action danger" onClick={disconnect}>
                {t("phone.disconnect")}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="cv-section">{t("phone.url")}</div>
            <div className="cv-row" style={{ gap: 6 }}>
              <span className="cv-name" style={{ fontFamily: "monospace", fontSize: 11 }}>{url || "…"}</span>
              <button className="cv-icon-btn" onClick={copyUrl} title={copied ? t("phone.copied") : t("phone.copy")}>
                {copied ? <Check size={12} /> : <Copy size={12} />}
              </button>
            </div>
            <div className="cv-hint" style={{ fontSize: 10, opacity: 0.5, padding: "2px 4px 6px" }}>
              {t("phone.instructions")} Accept the certificate warning on first visit.
            </div>

            <div className="cv-section" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span>{t("phone.pin")}</span>
              {!editing && (
                <button className="cv-icon-btn" onClick={startEditing} title={t("phone.editPin")} style={{ marginRight: 2 }}>
                  <Pencil size={11} />
                </button>
              )}
            </div>
            <div className="cv-row" style={{ justifyContent: "center", padding: "10px 8px", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <span style={{
                display: "flex", gap: 6, fontFamily: "monospace",
                fontSize: 22, fontWeight: 700, letterSpacing: 2,
                color: "var(--kairo-text, rgba(255,255,255,0.9))",
              }}>
                {editing
                  ? [0, 1, 2, 3].map(i => (
                      <input
                        key={i}
                        ref={el => { inputRefs.current[i] = el; }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={editPin[i] ?? ""}
                        onChange={e => handleDigitChange(i, e.target.value)}
                        onKeyDown={e => handleDigitKey(i, e)}
                        style={{
                          width: 28, height: 36, textAlign: "center",
                          background: "var(--kairo-group-bg, rgba(255,255,255,0.08))",
                          border: "1px solid var(--kairo-accent, rgba(255,255,255,0.25))",
                          borderRadius: 6, color: "inherit", fontSize: 22, fontWeight: 700,
                          fontFamily: "monospace", outline: "none", padding: 0,
                        }}
                      />
                    ))
                  : (status?.pin ?? "----").split("").map((ch, i) => (
                      <span key={ch + i} style={{
                        width: 28, height: 36, display: "flex", alignItems: "center", justifyContent: "center",
                        background: "var(--kairo-group-bg, rgba(255,255,255,0.08))",
                        borderRadius: 6,
                      }}>{ch}</span>
                    ))
                }
              </span>
              {editing && (
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="cv-action" onClick={savePin} style={{ fontSize: 10, padding: "3px 10px" }}>
                    {t("phone.savePin")}
                  </button>
                  <button className="cv-action" onClick={() => setEditing(false)} style={{ fontSize: 10, padding: "3px 10px", opacity: 0.6 }}>
                    {t("phone.cancel")}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
