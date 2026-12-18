export const DEFAULT_PANEL_ORDER = ["command-center", "status", "music", "calendar", "shelf"] as const;

export type PanelId = (typeof DEFAULT_PANEL_ORDER)[number];

export function parsePanelOrder(raw: string | null | undefined): PanelId[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const known = parsed.filter((id): id is PanelId => (DEFAULT_PANEL_ORDER as readonly string[]).includes(id));
    const unique = Array.from(new Set(known));
    return [...unique, ...DEFAULT_PANEL_ORDER.filter((id) => !unique.includes(id))];
  } catch {
    return null;
  }
}

export const CC_TILES = ["network", "dock-mode", "dock-toggle", "bluetooth", "notch-mode", "phone"] as const;
export const CC_ALL_TILES = ["network", "dock-mode", "dock-toggle", "bluetooth", "notch-mode", "phone", "airplane", "mic", "hotspot", "settings", "restart"] as const;
export const CC_SLIDERS = ["volume", "brightness"] as const;

export type CcKind = "tiles" | "sliders";
export type CcLayout = Partial<Record<CcKind, string[]>>;

export const CC_DEFAULTS: Record<CcKind, readonly string[]> = {
  tiles: CC_TILES,
  sliders: CC_SLIDERS,
};

function valid(saved: unknown, allowed: readonly string[]): string[] | undefined {
  if (!Array.isArray(saved)) return undefined;
  return Array.from(new Set(saved.filter((id): id is string => allowed.includes(id as string))));
}

export function parseCcLayout(raw: string | null | undefined): CcLayout {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return {
      tiles: valid(parsed?.tiles, CC_ALL_TILES),
      sliders: valid(parsed?.sliders, CC_SLIDERS),
    };
  } catch {
    return {};
  }
}

export function resolveCcLayout(layout: CcLayout): Record<CcKind, string[]> {
  return {
    tiles: layout.tiles ?? [...CC_TILES],
    sliders: layout.sliders ?? [...CC_SLIDERS],
  };
}
