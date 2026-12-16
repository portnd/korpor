/** Light for everyone until they choose otherwise: the product is meant to feel like morning. */
export const THEMES = ['light', 'dark', 'auto'] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_COOKIE = 'korpor_theme';
export const themeOf = (value: string | undefined): Theme => THEMES.find((t) => t === value) ?? 'light';
/** Paints the page at once and remembers the choice on this device. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset['theme'] = theme;
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
}
