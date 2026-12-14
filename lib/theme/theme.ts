export const themes = [
  { id: "classic", name: "VARK Classic", description: "Crema, azul petróleo y verde." },
  { id: "ocean", name: "Ocean Blue", description: "Fondos claros, azul marino y azul." },
  { id: "lavender", name: "Lavender", description: "Neutros suaves, violeta y lavanda." },
  { id: "terracotta", name: "Terracotta", description: "Arena, marrón y terracota." },
  { id: "graphite", name: "Graphite", description: "Grafito oscuro y acentos cian." },
] as const;

export const modes = [
  { id: "light", label: "Claro" },
  { id: "dark", label: "Oscuro" },
  { id: "system", label: "Automático" },
] as const;

export type ThemeId = typeof themes[number]["id"];
export type ColorMode = typeof modes[number]["id"];
export type Appearance = { theme: ThemeId; mode: ColorMode };

export const defaultAppearance: Appearance = { theme: "classic", mode: "system" };

export function isThemeId(value: unknown): value is ThemeId {
  return themes.some(theme => theme.id === value);
}

export function isColorMode(value: unknown): value is ColorMode {
  return modes.some(mode => mode.id === value);
}

export function normalizeAppearance(theme: unknown, mode: unknown): Appearance {
  return {
    theme: isThemeId(theme) ? theme : defaultAppearance.theme,
    mode: isColorMode(mode) ? mode : defaultAppearance.mode,
  };
}
