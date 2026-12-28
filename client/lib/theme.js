// Kept in a cookie, like the language, so the server renders the right colours at once.
// The colours themselves are in app/themes.css.
export const THEMES = [
  { id: 'sky', name: 'Sky' },
  { id: 'midnight', name: 'Midnight' },
  { id: 'blossom', name: 'Blossom' },
  { id: 'matcha', name: 'Matcha' },
  { id: 'cocoa', name: 'Cocoa' },
  { id: 'lemon', name: 'Lemon' },
];
export const DEFAULT_THEME = 'sky';
export const THEME_COOKIE = 'theme';

export const asTheme = (value) => (THEMES.some(({ id }) => id === value) ? value : DEFAULT_THEME);
