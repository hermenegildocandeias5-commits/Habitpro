export const THEME_COOKIE = "habitpro-tema";
export type ThemePref = "sistema" | "claro" | "escuro";
export function parseTheme(v: string | undefined): ThemePref {
  return v === "claro" || v === "escuro" ? v : "sistema";
}
